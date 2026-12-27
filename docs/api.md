# REST contract

All routes use JSON except successful notification subscription changes (204). Protected routes require `Authorization: Bearer <token>`. Errors use `{"error":"message"}`. The public match identifier is demo. Paths with :id resolve only that match.

| Method and path | Access | Input and successful result |
| --- | --- | --- |
| GET /api/health | Public | `{"status":"ok"}` |
| POST /api/auth/signup | Public | name, email, password, optional confirm. Returns token and user with _id, name, email and role. Always creates a fan. |
| POST /api/auth/login | Public | email and password. Same result as signup. |
| GET /api/matches | Public | Array of active match snapshots |
| GET /api/matches/:id | Public | Current match, rosters, score and simulatorState.cards |
| GET /api/matches/:id/balls?since=100 | Public | `{"balls":[]}` with every stored seq greater than since in increasing order across all cycles. Defaults to zero. |
| GET /api/matches/:id/feed | Public | Current matchCycleId, latestSequence, balls newest first, approved messages and summaries |
| GET /api/matches/:id/summaries | Public | Previous completed cycle's available innings highlights |
| POST /api/matches/:id/predictions | Fan | `{"innings":1,"over":5,"bucket":"6-10"}`. Optional matchCycleId rejects stale forms. Returns saved prediction. |
| GET /api/matches/:id/history | Fan | Lifetime settled stats and recent history |
| GET /api/matches/:id/leaderboard | Public | Ordered array of _id, name, correct, total and points. Index plus one gives rank. Accuracy is correct divided by settled total. |
| POST /api/matches/:id/chat | Fan | `{"text":"What a beautiful shot!"}`. Returns the approved message. |
| POST /api/matches/:id/ask | Fan | `{"question":"Who is the top scorer?"}`. Returns an object with a single answer string. |
| POST /api/matches/:id/simulate | Admin | No body required. Returns committed ball. |
| GET /api/matches/:id/admin | Admin | Match and simulator status, sequence, local sockets, user and delivery counts, predictions, moderation counts, AI configuration and backlog |
| POST or DELETE /api/matches/:id/push | Fan | Browser subscription JSON to enable or endpoint to remove |

The first eligible over is the first unstarted over. Over numbers are one-based. During over 4 fans can predict over 5. During the innings break they can predict the first over of the chase. The first attempt, including a wide, locks its own over. Buckets 0-5, 6-10 and 11+ earn 10 for exact, 3 for adjacent and 0 otherwise. The last partial over settles on its actual total including extras. Predictions for an over that never begins are void and excluded from accuracy.

Validation errors return 400, missing or invalid authentication 401, insufficient privilege 403, unknown match 404, duplicate or closed window 409, unsafe chat 422, throttling 429 and unavailable dependencies 503. The 12 KB JSON limit returns 413 for oversized requests. Chat counts all authenticated send attempts, including rejected messages. Global API limits apply per client address. See [socket events](replay.md).
