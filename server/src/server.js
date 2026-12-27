import http from 'node:http';
import Redis from 'ioredis';
import mongoose from 'mongoose';
import { connect } from './models.js';
import { env } from './config.js';
import { appFor } from './app.js';
import { simulator, initialize } from './simulator.js';
import { hub } from './hub.js';
import { jobs } from './jobs.js';
import { notify } from './push.js';
await connect(env.MONGODB_URI);
await initialize();
const redis = new Redis(env.REDIS_URL, {
  maxRetriesPerRequest: 1
});
const sub = redis.duplicate(), queueRedis = redis.duplicate({
  maxRetriesPerRequest: null
});
for (const client of [
  redis,
  sub,
  queueRedis
])client.on('error', (e)=>console.error('Redis', e.name));
const server = http.createServer();
const { wss, broadcast } = hub(server);
const channel = 'krik:demo';
function publish(event) {
  broadcast(event);
  redis.publish(channel, JSON.stringify(event)).catch((e)=>console.error('Publish', e.name));
}
sub.on('message', (_, raw)=>{
  try {
    broadcast(JSON.parse(raw));
  } catch  {
    console.error('Invalid event');
  }
});
await sub.subscribe(channel);
const workers = jobs(queueRedis, publish);
const tick = simulator(publish, workers.enqueue, notify);
server.on('request', appFor({
  redis,
  publish,
  tick,
  clients: ()=>wss.clients.size
}));
const host = env.NODE_ENV === 'production' ? '0.0.0.0' : '127.0.0.1';
server.listen(env.PORT, host, ()=>console.log('Krikbuzz listening', host, env.PORT));
let nextPoll = 0;
const timer = setInterval(async ()=>{
  if (Date.now() < nextPoll) return;
  try {
    const b = await tick();
    if (b) nextPoll = new Date(b.timestamp).getTime() + env.SIMULATOR_INTERVAL_MS - 100;
    else nextPoll = Date.now() + 90;
  } catch (e) {
    nextPoll = Date.now() + 1000;
    console.error('Simulator', e.name);
  }
}, 100);
for (const signal of [
  'SIGTERM',
  'SIGINT'
])process.once(signal, async ()=>{
  clearInterval(timer);
  for (const client of wss.clients)client.close(1001);
  wss.close();
  server.close();
  await workers.close();
  await mongoose.disconnect();
  for (const client of [
    redis,
    sub,
    queueRedis
  ])client.disconnect();
});
