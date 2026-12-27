import { lines } from './facts.js';
import mongoose from 'mongoose';
import { Ball, Match } from './models.js';
import { fresh, play } from './scoring.js';
import { env } from './config.js';
import { settle } from './predictions.js';
export const demo = {
  publicMatchId: 'demo'
};
export const snapshot = ()=>Match.findOne(demo).select('-revision -nextAt -_id -__v').lean();
export const wire = (b)=>({
    ...b,
    standardCommentary: lines(b)[0],
    type: 'ball',
    runs: b.totalRuns
  });

export async function initialize() {
  await Match.updateOne(demo, {
    $setOnInsert: {
      ...fresh(),
      revision: 0,
      nextAt: new Date()
    }
  }, {
    upsert: true
  });
}

export function simulator(publish, enqueue, notify) {
  let active = false;
  async function tick(manual = false, kind) {
    if (active) return;
    active = true;
    try {
      const saved = await mongoose.connection.transaction(async (session)=>{
        // Prediction insertion writes the same revision to serialize with the first attempted ball.
        const m = await Match.findOneAndUpdate({
          ...demo,
          ...manual ? {} : {
            nextAt: {
              $lte: new Date()
            }
          }
        }, {
          $inc: {
            revision: 1
          }
        }, {
          session,
          new: true,
          timestamps: false
        }).lean();
        if (!m) return;
        const b = play(m, kind);
        m.nextAt = new Date(Date.now() + env.SIMULATOR_INTERVAL_MS - 100);
        const { _id, createdAt, updatedAt, __v, ...state } = m;
        await Ball.create([
          b
        ], {
          session
        });
        await Match.updateOne(demo, {
          $set: state
        }, {
          session
        });
        const changed = await settle(b, session);
        return {
          b,
          changed,
          state
        };
      });
      if (!saved) return;
      const { b, changed, state } = saved;
      const { revision, nextAt, ...publicState } = state;
      publish({
        ...wire(b),
        state: {
          ...publicState,
          updatedAt: b.timestamp
        }
      });
      publish({
        type: 'match_status',
        matchId: 'demo',
        seq: b.seq,
        matchCycleId: b.matchCycleId,
        status: state.matchStatus
      });
      if (changed) {
        publish({
          type: 'prediction_result',
          matchId: 'demo',
          matchCycleId: b.matchCycleId,
          innings: b.innings,
          over: b.over,
          actualRuns: b.scoreSnapshot.overRuns,
          seq: b.seq
        });
        publish({
          type: 'leaderboard',
          matchId: 'demo',
          seq: b.seq
        });
      }
      enqueue(b).catch((e)=>console.error('Queue', e.name));
      if (b.isWicket) notify(b).catch((e)=>console.error('Push', e.name));
      return wire(b);
    } finally{
      active = false;
    }
  }
  return tick;
}
