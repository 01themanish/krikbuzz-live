import { buckets, score } from './points.js';
import mongoose from 'mongoose';
import { z } from 'zod';
import { Match, Prediction } from './models.js';
import { current } from './scoring.js';
import { fail } from './auth.js';

export async function predict(userId, body) {
  const { innings, over, bucket, matchCycleId } = z.object({
    innings: z.union([
      z.literal(1),
      z.literal(2)
    ]),
    over: z.number().int().min(1).max(20),
    bucket: z.enum(buckets),
    matchCycleId: z.string().uuid().optional()
  }).parse(body);
  return mongoose.connection.transaction(async (session)=>{
    const m = await Match.findOneAndUpdate({
      publicMatchId: 'demo'
    }, {
      $inc: {
        revision: 1
      }
    }, {
      session,
      new: true,
      timestamps: false
    }).lean();
    const next = m.matchStatus === 'break' ? 1 : current(m).overs.length + 1;
    if (m.matchStatus === 'complete' || matchCycleId && matchCycleId !== m.matchCycleId || innings !== (m.matchStatus === 'break' ? 2 : m.currentInnings) || over !== next) fail(409, 'That prediction window is closed.');
    const [p] = await Prediction.create([
      {
        userId,
        matchId: 'demo',
        matchCycleId: m.matchCycleId,
        innings,
        over,
        bucket,
        status: 'open'
      }
    ], {
      session
    });
    return p;
  });
}

export async function settle(b, session) {
  if (!b.scoreSnapshot.overComplete && !b.endsInnings) return false;
  const filter = {
    matchCycleId: b.matchCycleId,
    innings: b.innings,
    status: 'open'
  };
  const settledAt = new Date();
  for (const bucket of buckets){
    await Prediction.updateMany({
      ...filter,
      over: b.over,
      bucket
    }, {
      $set: {
        ...score(bucket, b.scoreSnapshot.overRuns),
        status: 'settled',
        settledAt
      }
    }, {
      session
    });
  }
  if (b.endsInnings) await Prediction.updateMany(filter, {
    $set: {
      status: 'void',
      settledAt
    }
  }, {
    session
  });
  return true;
}

export function leaderboard(matchCycleId) {
  return Prediction.aggregate([
    {
      $match: {
        matchCycleId,
        status: 'settled'
      }
    },
    {
      $group: {
        _id: '$userId',
        points: {
          $sum: '$points'
        },
        total: {
          $sum: 1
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
    },
    {
      $sort: {
        points: -1,
        correct: -1,
        _id: 1
      }
    },
    {
      $lookup: {
        from: 'users',
        localField: '_id',
        foreignField: '_id',
        as: 'fan'
      }
    },
    {
      $project: {
        points: 1,
        total: 1,
        correct: 1,
        name: {
          $first: '$fan.name'
        }
      }
    }
  ]);
}
