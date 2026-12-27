# Engineering interview guide

1. **How does a returning fan recover deliveries?** The hub buffers first, captures the committed upper sequence, reads the missing indexed range, drains buffered balls in order and resumes live traffic. Only contiguous ball sequences advance the cursor.
2. **How are invented statistics prevented?** The server computes the requested fact from a stored snapshot. Gemini selects from verified sentences. An unrecognized result is discarded. Unsupported questions receive the fixed refusal.
3. **What would fail first at 100,000 fans?** Socket write bursts, serialization and network bandwidth are likely bottlenecks. Over-end leaderboard reads and contention on the shared prediction lock are also important. Measure all of them before selecting fleet size.
4. **How are duplicates prevented?** One compound index covers fan, match, cycle, innings and over. Both the prediction request and simulator write the match record inside a transaction. Only open picks settle.
5. **How does restart work?** A single transaction stores the delivery and complete next simulator state. Initialization inserts only when absent. The next tick uses the stored legal count, striker, free hit, score and global sequence.
6. **Why native WebSocket?** The public contract requires standard browser frames and an explicit replay cursor. The ws library interoperates directly. The application owns heartbeat, reconnection and ordering.
7. **Why Redis and BullMQ?** Redis supports atomic rolling windows and distribution across socket processes. BullMQ adds persistent jobs, retry backoff and concurrency control. Durable match state stays in MongoDB.
8. **Why does AI latency leave scoring responsive?** The commit and immediate broadcast precede enqueueing. Separate asynchronous jobs patch the original sequence, and recovery scans restore missing work.
