import { moderate, moderationFailure } from './moderation.js';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { Chat, Metric } from './models.js';
import { snapshot } from './simulator.js';
import { fail } from './auth.js';
import { generate } from './gemini.js';
const rolling = `
local t=redis.call('TIME')
local now=t[1]*1000+math.floor(t[2]/1000)
redis.call('ZREMRANGEBYSCORE',KEYS[1],'-inf',now-ARGV[1])
if redis.call('ZCARD',KEYS[1])>=tonumber(ARGV[2]) then return 0 end
redis.call('ZADD',KEYS[1],now,ARGV[3])
redis.call('PEXPIRE',KEYS[1],ARGV[1])
return 1`;

export function limit(redis, group, max, ms) {
  return async (req, res, next)=>{
    const key = 'krik:limit:' + group + ':' + (req.user?._id ?? req.ip);
    if (!await redis.eval(rolling, 1, key, ms, max, randomUUID())) fail(429, 'Too many requests. Please wait a moment.');
    next();
  };
}
const record = (key)=>Metric.updateOne({
    key
  }, {
    $inc: {
      count: 1
    }
  }, {
    upsert: true
  });

export async function chat(req, publish) {
  const text = z.string().trim().min(1, 'Type a message first.').max(300).parse(req.body?.text);
  const { matchCycleId } = await snapshot();
  let verdict = 'unsafe';
  if (!/[<>\u0000-\u0008]/.test(text)) {
    try {
      verdict = await moderate(generate, text);
    } catch (error) {
      console.warn('Chat moderation failed', error.providerStatus ?? error.name);
      await record('unavailable');
      fail(503, moderationFailure(error));
    }
  }
  if (verdict !== 'safe') {
    await record('rejected');
    fail(422, 'Message rejected. Keep chat respectful and use plain text.');
  }
  const message = await Chat.create({
    userId: req.user._id,
    name: req.user.name,
    matchCycleId,
    matchId: 'demo',
    text,
    moderationStatus: 'approved'
  });
  publish({
    type: 'chat',
    matchId: 'demo',
    message
  });
  return message;
}
