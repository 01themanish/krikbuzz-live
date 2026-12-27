import webpush from 'web-push';
import { z } from 'zod';
import { Push } from './models.js';
import { env } from './config.js';
import { fail, authenticate } from './auth.js';
if (env.VAPID_PUBLIC_KEY) webpush.setVapidDetails(env.VAPID_SUBJECT, env.VAPID_PUBLIC_KEY, env.VAPID_PRIVATE_KEY);
const endpoint = z.string().url().max(2048).refine((value)=>{
  const u = new URL(value);
  return u.protocol === 'https:' && !u.port && !u.username && !u.password && /^(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|([\w-]+\.)*push\.apple\.com|([\w-]+\.)*notify\.windows\.com)$/.test(u.hostname);
}, 'Unsupported push provider.');

export function pushRoutes(router) {
  router.post('/push', authenticate, async (req, res)=>{
    if (!env.VAPID_PUBLIC_KEY) fail(503, 'Notifications are not configured.');
    const key = z.string().regex(/^[\w-]+$/);
    const data = z.object({
      endpoint,
      keys: z.object({
        auth: key.length(22),
        p256dh: key.length(87)
      })
    }).parse(req.body);
    await Push.updateOne({
      endpoint: data.endpoint
    }, {
      $set: data
    }, {
      upsert: true
    });
    res.sendStatus(204);
  });
  router.delete('/push', authenticate, async (req, res)=>{
    await Push.deleteOne({
      endpoint: endpoint.parse(req.body?.endpoint)
    });
    res.sendStatus(204);
  });
}

export async function notify(b) {
  if (!env.VAPID_PUBLIC_KEY) return;
  const payload = JSON.stringify({
    body: b.bowler + ' bowled ' + b.batsman + ' · ' + b.scoreSnapshot.runs + '/' + b.scoreSnapshot.wickets,
    seq: b.seq
  });
  const cursor = Push.find().lean().cursor();
  await cursor.eachAsync(async (sub)=>{
    try {
      await webpush.sendNotification(sub, payload, {
        TTL: 60,
        timeout: 5000
      });
    } catch (e) {
      if ([
        404,
        410
      ].includes(e.statusCode)) await Push.deleteOne({
        _id: sub._id
      });
    }
  }, {
    parallel: 10
  });
}
