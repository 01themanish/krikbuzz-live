import {randomUUID} from 'node:crypto';

// One expiring entry per interested hub, independent of its number of fans.
export function commentaryAudience(redis, database, clock = Date.now) {
  const key = 'krik:' + database + ':demo:commentary-viewers';
  const id = randomUUID();
  const viewers = new Set();
  let member, timer;

  function update() {
    const now = clock();
    redis.multi().zremrangebyscore(key, '-inf', now)
      .zadd(key, now + 15000, member).expire(key, 30).exec()
      .catch(error => console.warn('Commentary presence', error.name));
  }

  function set(socket, enabled) {
    if (enabled) {
      viewers.add(socket);
      if (timer) return;
      member = clock() + ':' + id;
      update();
      timer = setInterval(update, 5000);
      timer.unref();
    } else if (viewers.delete(socket) && !viewers.size) {
      clearInterval(timer);
      timer = undefined;
      redis.zrem(key, member).catch(error => console.warn('Commentary leave', error.name));
    }
  }

  function attach(socket) {
    socket.on('message', (raw, binary) => {
      if (binary) return;
      let event;
      try { event = JSON.parse(raw.toString()); } catch { return; }
      if (event?.type === 'ai_commentary' && typeof event.enabled === 'boolean') {
        set(socket, event.enabled);
      }
    });
    socket.once('close', () => set(socket, false));
  }

  async function requested(timestamp) {
    // Never spend quota on a backlog from before the first viewer opted in.
    const active = await redis.zrangebyscore(key, clock() + 1, '+inf');
    return active.some(entry => Number(entry.split(':')[0]) <= Number(timestamp));
  }

  return {attach, requested};
}
