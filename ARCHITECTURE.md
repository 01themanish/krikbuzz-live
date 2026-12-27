# Krikbuzz Live architecture

[Live match](https://krikbuzz-live-gilt-rho.vercel.app/match) · [Setup and test access](README.md#test-logins) · [REST contract](docs/api.md) · [Socket events](docs/replay.md)

## Components

```mermaid
flowchart LR
  Browser["React client on Vercel"] -->|HTTPS| API
  Browser <-->|WSS| Hub
  subgraph Render["Render web process"]
    API["Express and JWT"]
    Hub["Native ws hub"]
    Tick["T20 scheduler"]
    Worker["BullMQ worker"]
  end
  API -->|reads and transactions| Mongo[(MongoDB Atlas)]
  Tick -->|commit first| Mongo
  Tick -->|broadcast after commit| Hub
  Hub -->|replay by sequence| Mongo
  Hub <-->|Pub/Sub and viewer leases| Redis[(Render Key Value)]
  API -->|rolling limits| Redis
  Tick -->|enqueue after broadcast| Redis
  Redis -->|jobs| Worker
  Worker -->|verified choices| Gemini["Google Gemini"]
  Worker -->|store line or highlights| Mongo
  Worker -->|publish update| Hub
  API -->|moderation and verified answers| Gemini
```

## Durable data model

| Model | Identity and responsibility |
| --- | --- |
| User | Unique normalized email. Stores bcrypt hash, display name and server-assigned role. |
| Match | One document per publicMatchId. Contains current matchCycleId, revision, next due time, scorecards, strike, legal ball count and latestSequence. |
| Ball | Unique (matchId, seq). Indexed by cycle and sequence. Includes participants, outcome, extras, legal flag, score snapshot, timestamp and commentary status. |
| Prediction | Unique (userId, matchId, matchCycleId, innings, over). Stores the chosen bucket, actual runs, status and absolute points. |
| ChatMessage | Approved text, user ID and display name, match, cycle and creation time. Rejected text is discarded. |
| InningsSummary | Unique match, cycle and innings. Three factual highlights plus their source. |
| Metric / PushSubscription | Aggregate moderation counts and per-device push endpoints with subscription keys. |

The public ID stays `demo`. A new UUID separates each match cycle. Sequence numbers keep increasing, so one cursor covers innings changes and restarts. See [indexes and scoring](docs/database.md).

## Delivery and recovery

1. A scheduler claims a due tick through a conditional match update. The transaction inserts the ball, updates the score and settles eligible predictions. Startup retains existing state.
2. After commit the process broadcasts locally and publishes to peer hubs. It queues commentary separately. Six legal deliveries finish an over. Wides and no-balls add extras without consuming a legal ball.
3. A fan reconnects to `/ws?matchId=demo&since=100`. The hub buffers live traffic before reading the latest committed sequence. It streams stored balls above 100 through that watermark, then drains newer buffered balls in order. A gap triggers another replay. The browser retains its last contiguous sequence.
4. Pub/Sub can lose notifications. Periodic checks compare cursors to MongoDB. The REST alternative is `GET /api/matches/demo/balls?since=100`. Commentary patches reference an existing sequence and never advance the cursor.

## Concurrent writes and AI

Prediction submission and delivery creation both write the match revision. The first attempt locks an over, including a wide. The unique index blocks a second pick. Only open rows settle, for 10, 3 or 0 points. A shortened final over uses its actual total. Unplayed overs are void.

Standard commentary is available immediately. The browser sends `{"type":"ai_commentary","enabled":true}` on opt-in. Each interested hub renews one Redis lease every five seconds. The final viewer leaving removes it and a crashed hub expires after 15 seconds. A worker checks demand and quota before generation. An in-flight request may finish. MongoDB conditional writes prevent duplicate published results. Repair scans recover pending jobs.

Ask resolves supported questions to stored statistics before offering Gemini a constrained choice. Unsupported questions get a fixed refusal. Chat has an independent moderation request and a Redis rolling window. Only a safe verdict permits a write. See [AI controls](docs/ai.md).

## Trade-offs and scaling

- Native WebSocket matches the assignment protocol. The application owns heartbeat, buffering, retries and duplicate suppression.
- One free web process simplifies deployment. Idle sleep pauses simulation. Free Key Value restarts can lose rate limits, queued work and leases. MongoDB retains committed match data.
- Opt-in generation protects a shared quota. Deliveries with no demand use standard text, so AI coverage is partial.
- At 100,000 fans, outbound bandwidth, slow sockets and reconnect bursts are likely pressure points. This capacity has not been measured. Use a WebSocket-aware load balancer, multiple hubs, separate scheduler and worker processes, indexed replay and bounded socket buffers. Monitor tail latency, queued bytes and replay lag. See [scaling](docs/scaling.md).
