
export function createReplay({ snapshot, wire, Ball, send }) {
  function deliver(ws, event) {
    if (event.seq <= ws.last) return;
    if (event.seq !== ws.last + 1) return ws.close(1013, 'Sequence gap');
    send(ws, event);
    ws.last = event.seq;
  }
  async function replay(ws) {
    // Register before the first await so a concurrent commit cannot fall between replay and live delivery.
    ws.buffer = [];
    const high = (await snapshot()).latestSequence;
    if (ws.last > high) return ws.close(1008, 'Invalid cursor');
    const cursor = Ball.find({
      matchId: ws.matchId,
      seq: {
        $gt: ws.last,
        $lte: high
      }
    }).sort({
      seq: 1
    }).lean().cursor();
    for await (const ball of cursor){
      if (ws.readyState !== 1) return;
      while(ws.bufferedAmount > 256 * 1024 && ws.readyState === 1)await new Promise((r)=>setTimeout(r, 10));
      deliver(ws, wire(ball));
    }
    for (const b of ws.buffer.filter((e)=>e.type === 'ball').sort((a, b)=>a.seq - b.seq))deliver(ws, b);
    for (const e of ws.buffer)if (e.type !== 'ball') send(ws, e);
    ws.buffer = null;
    send(ws, {
      type: 'match_status',
      matchId: 'demo',
      ready: true,
      seq: ws.last
    });
  }
  return {
    deliver,
    replay
  };
}
