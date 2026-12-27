# WebSocket delivery and replay

Connect to `/ws?matchId=demo&since=100` with the last contiguous sequence. Only demo is accepted. Public reads require no token. Mutations go through authenticated HTTP requests. An invalid match, browser origin or cursor closes with 1008.

1. Register the socket and attach an empty live buffer before awaiting MongoDB.
2. Read the committed match sequence H. The simulator atomically commits the match and its delivery.
3. Read the indexed range (since, H] in order using a Mongo cursor. Pause replay if the outgoing backlog exceeds 256 KiB.
4. Synchronously sort buffered balls and discard duplicates at or below the last sent sequence. Drain other events separately. Switch to live delivery and send a ready frame.
5. The browser retains its contiguous sequence and refreshes the active snapshot, feed, chat, summaries and standings. It ignores duplicate balls, reconnects on gaps and retries with jittered exponential delay. IndexedDB retains the last scorecard. A stale banner includes the last update time.

| Type | Meaning |
| --- | --- |
| ball | matchId, matchCycleId, seq, innings, over, ballNumber, runs, totalRuns, deliveryType, participants, extras, flags, scoreSnapshot and timestamp. Live frames also carry current state. |
| commentary | Patch existing seq with commentary and commentaryStatus. Never increment the cursor. |
| chat | Approved message with persistent unique ID |
| leaderboard | Invalidate rankings and personal history after settlement |
| prediction_result | Completed or terminal over, innings and actualRuns. Only the authenticated history endpoint exposes individual picks. |
| innings_summary | Three highlights, innings, source and cycle |
| match_status | Status change or ready=true with replay position |

Example minimum delivery fields

```json
{"type":"ball","seq":101,"matchId":"demo","innings":1,"over":5,"runs":4}
```

The hub sends pings every 20 seconds and terminates sockets missing the previous pong. It closes slow consumers above 1 MiB pending output and limits the live replay buffer to 5,000 events. A bounded event-ID set suppresses local Redis echoes. Gaps trigger replay. A periodic durable sequence comparison also repairs silent Redis loss. The missed-ball HTTP endpoint is available for independent reconciliation.

Redis distributes ephemeral notifications. Non-ball events are recovered from the corresponding API state on reconnect. A crash between commit and publish can delay a ball until repair. There is no hard one-second guarantee during an outage.
