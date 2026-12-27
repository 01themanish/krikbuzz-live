# Database architecture

MongoDB is authoritative. A replica set is required for multi-document transactions. Startup waits for model indexes before enabling traffic.

| Collection model | Key and state |
| --- | --- |
| User | Unique normalized email, name, passwordHash excluded by default, role and timestamps |
| Match | Unique publicMatchId, current UUID, teams, players, toss, venue, innings, score, target, wickets, legal count, status, sequence, nextAt and revision |
| Ball | Unique (matchId, seq), indexed (matchCycleId, seq), innings, over, attempt label, participants, runs, extras, outcome flags, score snapshot, commentary state and timestamp |
| Prediction | Unique (userId, matchId, matchCycleId, innings, over). Secondary indexes serve open settlements and recent user history. Stores bucket, actual bucket and runs, points, status and settlement time. |
| ChatMessage | User and display name, match and cycle, approved text and timestamps. Indexed by cycle and time. |
| InningsSummary | Unique match, cycle and innings. Three strings and generation source. |
| Metric and PushSubscription | Aggregate moderation counters by key and unique device endpoint with encryption parameters. |

The match document holds just the current cycle's bounded scorecards, overs, recent outcomes, striker indexes, free-hit state and partnerships. The delivery ledger survives rollover. A tick claims the due match with a conditional write, applies one delivery, inserts the ball, updates the snapshot and settles eligible predictions in one transaction. Every scheduler uses this same record. A competing transaction retries against the newer due time. Manual admin ticks deliberately bypass the due time but still serialize. A process-local guard prevents overlapping local executions.

Prediction insertion writes the same match revision before checking the first unstarted over. A racing ball and prediction therefore have a definite order. Settlement only changes open documents and stores an absolute award. The leaderboard sums settled rows, so replaying a settlement cannot double-credit a fan. Ties sort by correct calls then user ID.

Six legal deliveries complete an over. Floating-point over displays never enter rate arithmetic. The simulator rotates five bowlers across twenty overs and swaps ends after an odd run and at the end of an over. Non-counting extras preserve the legal index. A new cycle reuses demo and increments the existing sequence. Startup uses insert-only initialization so a persisted mid-over state is retained.
