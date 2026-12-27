import { chooseLine } from './provider.js';
import { Queue, Worker } from 'bullmq';
import mongoose from 'mongoose';
import { Ball, Summary } from './models.js';
import { fresh, play, current } from './scoring.js';
import { lines, highlights } from './facts.js';
import { compose } from './ai.js';
import { aiEnabled } from './config.js';

export function jobs(connection, publish, audience) {
  const name = 'krik-commentary-' + encodeURIComponent(mongoose.connection.name);
  const queue = new Queue(name, {
    connection
  });
  async function work(job) {
    const b = await Ball.findOne({
      matchId: 'demo',
      seq: job.data.seq
    }).lean();
    if (!b) return;
    const summary = job.name === 'summary';
    let choices;
    if (summary) {
      if (await Summary.exists({
        matchCycleId: b.matchCycleId,
        innings: b.innings
      })) return;
      const balls = await Ball.find({
        matchCycleId: b.matchCycleId
      }).sort({
        seq: 1
      }).select('deliveryType').lean();
      const m = fresh();
      for (const ball of balls){
        play(m, ball.deliveryType);
        if (m.currentInnings === b.innings && m.matchStatus !== 'live') break;
      }
      const [score, bat, bowl] = highlights(current(m));
      choices = [
        [
          score,
          bat,
          bowl
        ],
        [
          bat,
          bowl,
          score
        ],
        [
          bowl,
          score,
          bat
        ]
      ].map((x)=>x.join('\n'));
    } else {
      if (b.commentaryStatus !== 'pending') return;
      choices = lines(b);
    }
    // Recheck for every retry, including jobs repaired after a restart.
    const requested = aiEnabled && await audience?.requested(b.timestamp);
    const render = summary ? compose : options => {
      const {runs, wickets, overRuns, overComplete} = b.scoreSnapshot;
      const over = overRuns + (overRuns === 1 ? ' run' : ' runs');
      return compose([
        options[0] + ' The score is now ' + runs + '/' + wickets + '.',
        options[1] + ' ' + over + (overComplete ? ' from the over.' : ' so far this over.')
      ]);
    };
    const cooldown = name + ':quota';
    const paused = requested && await connection.exists(cooldown);
    const { value, source, retrySeconds } = await chooseLine(render, choices, requested && !paused, job);
    if (retrySeconds) await connection.set(cooldown, '1', 'EX', retrySeconds);

    const { seq, matchCycleId, matchId, innings } = b;
    if (summary) {
      const result = await Summary.updateOne({
        matchCycleId,
        matchId,
        innings
      }, {
        $setOnInsert: {
          highlights: value.split('\n'),
          source
        }
      }, {
        upsert: true
      });
      if (result.upsertedCount) publish({
        type: 'innings_summary',
        matchId,
        matchCycleId,
        seq,
        innings,
        highlights: value.split('\n'),
        source
      });
    } else {
      const result = await Ball.updateOne({
        _id: b._id,
        commentaryStatus: 'pending'
      }, {
        $set: {
          commentary: value,
          commentaryStatus: source
        }
      });
      if (result.modifiedCount) publish({
        type: 'commentary',
        matchId,
        matchCycleId,
        seq,
        commentary: value,
        commentaryStatus: source,
        quotaLimited: Boolean(paused || retrySeconds)
      });
    }
  }
  const worker = new Worker(name, work, {
    connection,
    concurrency: 6
  });
  for (const obj of [
    queue,
    worker
  ])obj.on('error', (e)=>console.error('Job service', e.name));
  const add = (type, seq)=>queue.add(type, {
      seq
    }, {
      jobId: type + '-' + seq,
      attempts: 3,
      backoff: {
        type: 'exponential',
        delay: 1000
      },
      removeOnComplete: true,
      removeOnFail: true
    });
  async function enqueue(b) {
    if (b.commentaryStatus === 'pending') await add('line', b.seq);
    if (b.endsInnings) await add('summary', b.seq);
  }
  let busy = false;
  async function repair() {
    if (busy) return;
    busy = true;
    try {
      const missing = await Ball.aggregate([
        {
          $match: {
            endsInnings: true
          }
        },
        {
          $lookup: {
            from: Summary.collection.name,
            let: {
              cycle: '$matchCycleId',
              inn: '$innings'
            },
            pipeline: [
              {
                $match: {
                  $expr: {
                    $and: [
                      {
                        $eq: [
                          '$matchCycleId',
                          '$$cycle'
                        ]
                      },
                      {
                        $eq: [
                          '$innings',
                          '$$inn'
                        ]
                      }
                    ]
                  }
                }
              }
            ],
            as: 'found'
          }
        },
        {
          $match: {
            found: {
              $size: 0
            }
          }
        },
        {
          $limit: 100
        }
      ]);
      for (const b of [
        ...missing,
        ...await Ball.find({
          commentaryStatus: 'pending'
        }).limit(100).lean()
      ])await enqueue(b);
    } catch (e) {
      console.error('Repair', e.name);
    } finally{
      busy = false;
    }
  }
  repair();
  const timer = setInterval(repair, 30000);
  return {
    enqueue,
    async close () {
      clearInterval(timer);
      await worker.close();
      await queue.close();
    }
  };
}
