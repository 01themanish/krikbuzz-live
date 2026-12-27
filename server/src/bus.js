// Redis Pub/Sub is shared by all logical Redis databases. Scope channels explicitly.
export async function connectBus(redis, namespace, broadcast) {
  const channel = (redis.options.db ?? 0) + ":" + namespace;
  const sub = redis.duplicate();
  sub.on('error', error => console.error('Redis subscription', error.name));
  sub.on('message', (_, raw) => {
    try {
      broadcast(JSON.parse(raw));
    } catch {
      console.error('Invalid match event');
    }
  });
  try {
    await sub.subscribe(channel);
  } catch (error) {
    sub.disconnect();
    throw error;
  }
  return {
    publish(event) {
      // Local listeners get the event immediately. The hub deduplicates Redis echoes.
      broadcast(event);
      redis.publish(channel, JSON.stringify(event)).catch(error => console.error('Publish', error.name));
    },
    close: () => sub.disconnect()
  };
}
