import { createReplay } from './replay.js';
import { WebSocketServer, WebSocket } from 'ws';
import { Ball } from './models.js';
import { snapshot, wire } from './simulator.js';
import { env } from './config.js';

export function hub(server, audience) {
  const wss = new WebSocketServer({
    server,
    path: '/ws',
    maxPayload: 1024,
    perMessageDeflate: false
  });
  const serialized = new WeakMap();
  function send(ws, data) {
    if (ws.readyState !== WebSocket.OPEN) return;
    if (ws.bufferedAmount > 1024 * 1024) return ws.close(1013, 'Reconnect to resume');
    if (!serialized.has(data)) serialized.set(data, JSON.stringify(data));
    ws.send(serialized.get(data));
  }
  const { deliver, replay } = createReplay({
    snapshot,
    wire,
    Ball,
    send
  });
  function resume(ws) {
    replay(ws).catch(()=>ws.close(1013, 'Retry'));
  }
  wss.on('connection', (ws, req)=>{
    ws.on('error', ()=>ws.terminate());
    const query = new URL(req.url, 'http://localhost').searchParams;
    ws.matchId = query.get('matchId');
    ws.last = Number(query.get('since') ?? 0);
    if (ws.matchId !== 'demo' || !Number.isSafeInteger(ws.last) || ws.last < 0 || req.headers.origin && req.headers.origin !== env.CLIENT_URL) return ws.close(1008, 'Invalid subscription');
    audience?.attach(ws);
    ws.alive = true;
    ws.on('pong', ()=>ws.alive = true);
    resume(ws);
  });
  const heartbeat = setInterval(()=>{
    for (const ws of wss.clients){
      if (!ws.alive) ws.terminate();
      else {
        ws.alive = false;
        ws.ping();
      }
    }
  }, 20000);
  const repair = setInterval(async ()=>{
    if (!wss.clients.size) return;
    try {
      const { latestSequence } = await snapshot();
      for (const ws of wss.clients)if (!ws.buffer && ws.last < latestSequence && ws.readyState === 1) resume(ws);
    } catch  {}
  }, 3000);
  wss.on('close', ()=>{
    clearInterval(heartbeat);
    clearInterval(repair);
  });
  const seen = new Set();
  function broadcast(event) {
    const key = [
      event.matchId,
      event.type,
      event.seq ?? event.message?._id
    ].join('/');
    if (seen.has(key)) return;
    seen.add(key);
    if (seen.size > 4096) seen.delete(seen.values().next().value);
    for (const ws of wss.clients){
      if (ws.matchId !== event.matchId || ws.readyState !== 1) continue;
      if (ws.buffer) {
        if (ws.buffer.length >= 5000) ws.terminate();
        else ws.buffer.push(event);
      } else if (event.type !== 'ball') send(ws, event);
      else if (event.seq > ws.last + 1) resume(ws);
      else deliver(ws, event);
    }
  }
  return {
    wss,
    broadcast
  };
}
