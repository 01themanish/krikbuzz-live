import WebSocket from 'ws';
const origin = process.env.LOAD_ORIGIN || 'http://localhost:5000';
const count = Number(process.env.LOAD_BALLS || 10);
const read = async ()=>(await (await fetch(origin + '/api/matches/demo')).json()).latestSequence;
const since = await read();
const clients = Array.from({
  length: 50
}, ()=>{
  const socket = new WebSocket(origin.replace(/^http/, 'ws') + '/ws?matchId=demo&since=' + since);
  const state = {
    socket,
    ready: false,
    seen: new Set(),
    duplicates: 0,
    disordered: 0,
    last: since,
    latency: [],
    errors: 0
  };
  socket.on('error', ()=>state.errors++);
  socket.on('message', (data)=>{
    const b = JSON.parse(data);
    if (b.ready) state.ready = true;
    if (b.type !== 'ball' || b.seq > since + count) return;
    if (state.seen.has(b.seq)) state.duplicates++;
    if (b.seq < state.last) state.disordered++;
    state.last = b.seq;
    state.seen.add(b.seq);
    if (state.ready) state.latency.push(Date.now() - Date.parse(b.timestamp));
  });
  return state;
});
const deadline = Date.now() + count * 4000 + 15000;
while(Date.now() < deadline && !clients.every((c)=>c.seen.size === count))await new Promise((r)=>setTimeout(r, 100));
const samples = clients.flatMap((c)=>c.latency).sort((a, b)=>a - b);
const report = {
  clients: clients.length,
  expected: 50 * count,
  missing: 0,
  duplicates: 0,
  disordered: 0,
  errors: 0,
  p95Ms: samples[Math.floor(samples.length * .95)],
  maxMs: samples.at(-1)
};
for (const c of clients){
  c.socket.terminate();
  report.missing += count - c.seen.size;
  for (const key of [
    'duplicates',
    'disordered',
    'errors'
  ])report[key] += c[key];
}
console.table(report);
if (report.missing || report.duplicates || report.disordered || report.errors || !samples.length || report.maxMs >= 1000) process.exitCode = 1;
