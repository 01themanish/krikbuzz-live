import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { z } from 'zod';
import { env, aiEnabled } from './config.js';
import { authenticate, admin, authRoutes, fail } from './auth.js';
import { Chat, Prediction, User, Metric, Summary, Ball } from './models.js';
import { snapshot, wire } from './simulator.js';
import { predict, leaderboard } from './predictions.js';
import { limit, chat } from './chat.js';
import { answer } from './ai.js';
import { pushRoutes } from './push.js';
export const cursor = z.coerce.number().int().min(0).max(Number.MAX_SAFE_INTEGER).default(0);

export function appFor({ redis, publish, tick, clients }) {
  const app = express(), api = express.Router({
    mergeParams: true
  });
  app.set('trust proxy', env.TRUST_PROXY);
  app.use(helmet(), cors({
    origin: env.CLIENT_URL
  }), express.json({
    limit: '12kb'
  }));
  app.get('/api/health', (req, res)=>res.json({
      status: 'ok'
    }));
  app.use('/api', limit(redis, 'api', 600, 60000));
  authRoutes(app, limit(redis, 'auth', 20, 60000));
  app.get('/api/matches', async (req, res)=>res.json([
      await snapshot()
    ]));
  app.use('/api/matches/:id', api);
  api.use((req, res, next)=>{
    if (req.params.id !== 'demo') fail(404, 'Match not found.');
    next();
  });
  api.get('/', async (req, res)=>res.json(await snapshot()));
  api.get('/balls', async (req, res)=>{
    const since = cursor.parse(req.query.since);
    const stream = Ball.find({
      matchId: 'demo',
      seq: {
        $gt: since
      }
    }).sort({
      seq: 1
    }).lean().cursor();
    res.type('json').write('{"balls":[');
    let first = true;
    for await (const b of stream){
      if (res.destroyed) break;
      if (!res.write((first ? '' : ',') + JSON.stringify(wire(b)))) await new Promise((resolve)=>{
        const done = ()=>{
          res.off('close', done);
          res.off('drain', done);
          resolve();
        };
        res.once('close', done);
        res.once('drain', done);
      });
      first = false;
    }
    res.end(']}');
  });
  api.get('/feed', async (req, res)=>{
    const m = await snapshot(), filter = {
      matchCycleId: m.matchCycleId
    };
    const [balls, messages, summaries] = await Promise.all([
      Ball.find(filter).sort({
        seq: -1
      }).lean(),
      Chat.find(filter).sort({
        createdAt: -1
      }).limit(80).lean(),
      Summary.find(filter).sort({
        innings: 1
      }).lean()
    ]);
    res.json({
      matchCycleId: m.matchCycleId,
      latestSequence: m.latestSequence,
      balls: balls.map(wire),
      messages: messages.reverse(),
      summaries
    });
  });
  api.get('/summaries', async (req, res)=>{
    const m = await snapshot();
    const last = await Ball.findOne({
      endsInnings: true,
      innings: 2,
      matchCycleId: {
        $ne: m.matchCycleId
      }
    }).sort({
      seq: -1
    }).lean();
    res.json(last ? await Summary.find({
      matchCycleId: last.matchCycleId
    }).sort({
      innings: 1
    }).lean() : []);
  });
  api.get('/leaderboard', async (req, res)=>res.json(await leaderboard((await snapshot()).matchCycleId)));
  api.post('/predictions', authenticate, async (req, res)=>res.json(await predict(req.user._id, req.body)));
  api.get('/history', authenticate, async (req, res)=>{
    const userId = req.user._id;
    const [stats] = await Prediction.aggregate([
      {
        $match: {
          userId,
          status: 'settled'
        }
      },
      {
        $group: {
          _id: null,
          total: {
            $sum: 1
          },
          points: {
            $sum: '$points'
          },
          correct: {
            $sum: {
              $cond: [
                {
                  $eq: [
                    '$points',
                    10
                  ]
                },
                1,
                0
              ]
            }
          }
        }
      }
    ]);
    res.json({
      stats,
      history: await Prediction.find({
        userId
      }).sort({
        createdAt: -1
      }).limit(100)
    });
  });
  api.post('/chat', authenticate, limit(redis, 'chat', 5, 10000), async (req, res)=>res.json(await chat(req, publish)));
  api.post('/ask', authenticate, limit(redis, 'ask', 15, 60000), async (req, res)=>res.json({
      answer: await answer(await snapshot(), z.string().trim().min(1).max(250).parse(req.body?.question))
    }));
  api.post('/simulate', authenticate, admin, async (req, res)=>res.json(await tick(true) || fail(409, 'Delivery in progress. Try again.')));
  api.get('/admin', authenticate, admin, async (req, res)=>{
    const m = await snapshot();
    res.json({
      status: m.matchStatus,
      simulator: Date.now() - m.updatedAt.getTime() < 10000 ? 'Running' : 'Delayed',
      sequence: m.latestSequence,
      connections: clients(),
      users: await User.countDocuments(),
      deliveries: await Ball.estimatedDocumentCount(),
      predictions: await Prediction.countDocuments(),
      settled: await Prediction.countDocuments({
        status: 'settled'
      }),
      approved: await Chat.countDocuments(),
      rejected: 0,
      unavailable: 0,
      ...Object.fromEntries((await Metric.find()).map((x)=>[
          x.key,
          x.count
        ])),
      AI: aiEnabled ? 'Configured' : 'Unavailable',
      pending: await Ball.countDocuments({
        commentaryStatus: 'pending'
      })
    });
  });
  pushRoutes(api);
  app.use((req, res)=>res.status(404).json({
      error: 'Route not found.'
    }));
  app.use((err, req, res, next)=>{
    if (res.headersSent) return res.destroy();
    if (err instanceof z.ZodError) return res.status(400).json({
      error: err.issues[0].message
    });
    if (err.code === 11000) return res.status(409).json({
      error: 'Email or prediction already registered.'
    });
    if (err.status >= 400 && err.status < 500) return res.status(err.status).json({
      error: err.type ? 'Invalid request body.' : err.message
    });
    console.error('Request failed', err.name);
    res.status(503).json({
      error: err.status === 503 ? err.message : 'Service temporarily unavailable. Please retry.'
    });
  });
  return app;
}
