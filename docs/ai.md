# Gemini, evidence and moderation

The server calls Google's generateContent endpoint with the model ID provided by GEMINI_MODEL. It sends the key in a request header. No default is selected. The browser never receives the key. Each call has an eight-second deadline.

## Commentary and highlights

Commentary starts in standard mode for everyone. On the commentary tab, guests and signed-in fans can send a WebSocket message `{"type":"ai_commentary","enabled":true}`. The browser restores the choice on reconnect and revokes it on leaving the tab. Refresh starts a new session with AI off. Standard text is computed from the ball and available immediately, even when another fan requests AI.

Redis stores one lease per interested hub, renewed every five seconds. Switching off or closing the last socket removes the lease. A crashed hub expires after 15 seconds. Each BullMQ attempt checks for a current lease covering the delivery before spending Gemini quota, including innings highlights. Without demand the same jobs store factual fallback text. Finished balls are never regenerated on opt-in. In-flight requests can finish. Chat moderation and Ask are independent. This trades unconditional AI generation for lower usage. Anyone with a valid public subscription can keep demand active.

The simulator first commits MongoDB and immediately publishes the ball. Only then does it schedule the BullMQ line job keyed by sequence and, on the last delivery, an innings summary job. The worker builds a small set of factual sentence choices directly from the recorded event. Gemini selects a rendering through a JSON enum. The client adapter parses and verifies exact membership. This constrains all numbers, names and descriptions. Wording variation is limited by design.

A Gemini 429 pauses background AI across workers via Redis. The next eligible delivery after 15 minutes for a daily quota response or one minute for other limits can try again. No requests are scheduled solely to probe for recovery.

On other provider failures BullMQ tries up to three times with exponential backoff starting at one second. The final attempt stores deterministic wording with source fallback. Missing provider configuration uses fallback immediately in development. Only a pending ball can transition to completed commentary. The worker publishes its patch against the original seq. Startup and 30-second scans repair pending balls and missing summaries even after queue loss.

Summary jobs replay the relevant cycle's stored outcomes through the same scoring function up to the target innings. The worker prepares total, leading batter and bowling figures, lets Gemini order them, then stores exactly three lines under a unique innings key. Previous match highlights remain accessible from the scorecard after rollover.

## Questions

The server recognizes a limited set of anchored questions. It computes the score, run rates, chase equation, boundary count, leaders, player line, status or most recent complete over from one stored snapshot. Use the suggested questions or try “Stats for A. Kapoor”. The first player in scorecard order wins a statistical tie. Logs record snapshot sequence and whether a fact was found. Raw questions are never forwarded to the model. Only the selected fact and its allowed formulations are supplied. Exact string membership is stricter than validating digit tokens alone.

On generation failure the verified sentence is used directly. Unknown questions and unavailable figures receive “This information is not available in the current match data.”

## Chat

The server trims and validates 1–300 characters. A Lua script uses Redis time and a sorted set to permit five authenticated attempts per rolling ten seconds. Untrusted text is isolated in the user content of a separate classification request. The system instruction rejects embedded directives. The accepted JSON categories are safe, abuse, harassment, hate, threat, explicit and unsafe. Only safe permits a write and broadcast. Rejection returns 422 and service failure returns 503. Rejected content is excluded from storage. Aggregate counters track outcomes. React displays plain text.

Moderation is probabilistic. Before public launch evaluate false negatives and false positives, plan reporting and appeals, and disclose that messages are sent to Google for classification.
