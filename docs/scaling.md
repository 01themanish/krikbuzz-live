# Capacity plan for 100,000 concurrent fans

This is a design target. No capacity result is claimed.

At one delivery every three seconds, 100,000 fans imply roughly 33,333 individual ball sends per second on average and a burst of 100,000 at each tick. A 10 KB frame would require about 1 GB per burst before protocol overhead. Measure actual frame sizes over an innings. Current live frames include state. Reduce them to compact deltas with periodic snapshots before a large rollout. The hub already serializes each shared event once.

- Put TLS termination and WebSocket-aware load balancing in front of several long-lived Node hubs. Scale by active sockets, file descriptors, event-loop lag, buffered bytes, CPU and outbound bandwidth. Allow draining before shutdown. Any instance can replay a cursor.
- Use a Redis channel per match and one subscription per hub. Publish once per event. Bound per-socket queues, disconnect slow readers and stagger reconnects. Test subscriber loss. MongoDB remains the replay source.
- Isolate the scheduler and BullMQ workers into separately scalable processes at larger scale. Keep Mongo's conditional due-time write even with a dedicated scheduler. Limit provider concurrency globally, track retries and oldest-job age and separate queue capacity from volatile caching.
- Cache and paginate leaderboard results to prevent an over-end request burst. The current per-user transaction on the match revision also creates a hotspot at high prediction volume. Partition ingress and design an ordered submission cutoff before increasing write throughput. Preserve unique indexes and idempotent settlement.
- Protect APIs against abusive replays and socket connection storms at the edge. Pool database connections. Monitor indexed range scans and queue recovery scans. Plan archival that keeps historical sequence replay available.
- Run isolated multi-host load generators, synchronize clocks, collect p50, p95 and p99 commit-to-receive latency, and audit sequences at every client. Simulate Redis disconnects, process kills and rolling deploys. The supplied 50-client smoke test uses the earlier event timestamp, so it includes time spent committing.
