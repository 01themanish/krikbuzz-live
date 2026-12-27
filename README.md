# Krikbuzz Live

A continuously simulated India–Australia T20 match centre by Manish Kumar. The team names and venue establish the setting. Player rosters and all deliveries are fictional. Watch without an account, or sign in for next-over predictions, moderated chat and grounded match questions.

**Local verification** — The production build compiled. All 12 Node tests and 14 integration tests passed with isolated MongoDB and Redis. A local run delivered 20 balls to 50 WebSocket clients each, with zero missing, duplicate or out-of-order events. Local p95 was 26 ms and maximum latency was 44 ms. Hosted latency, live Gemini, device push and microphone input still need verification.

## System

```mermaid
flowchart LR
  React["Vite + React"] -->|Axios| API["Express /api"]
  React <-->|native WebSocket| WS["ws /ws"]
  API --> DB[(MongoDB replica set)]
  Timer["T20 simulator"] -->|transaction| DB
  Timer -->|committed deliveries| WS
  API -->|rolling limits| Redis[(Redis)]
  WS <-->|Pub/Sub| Redis
  Timer -->|after broadcast| Queue["BullMQ"]
  Queue <--> Redis
  Queue --> Gemini
  API -->|moderation and match questions| Gemini
  Queue --> DB
  Queue --> WS
  Timer -->|wickets| Push["Web Push"]
```

- **client/src** contains React Router pages, contexts, the Axios and WebSocket hook, Tailwind styles, Lucide icons and Recharts over charts. **client/public** contains the installable shell and original artwork.
- **server/src** contains the Express application, Mongoose models, bcrypt and JWT authentication, Zod validation, simulator, Redis distribution, Gemini adapter, job worker and socket hub. Each web process runs the scheduler and worker. MongoDB controls which scheduler wins each tick.
- **server/scripts** contains admin seeding, browser QA, load testing and an opt-in provider check. **server/tests** contains dependency-free Node tests and Vitest integration tests with Supertest.
- **docs** covers the [HTTP contract](docs/api.md), [database](docs/database.md), [replay](docs/replay.md), [AI](docs/ai.md), [scaling](docs/scaling.md) and [interview questions](docs/interview.md).

## Local setup

Use Node 24, npm workspaces, MongoDB with replica-set transactions and Redis with Lua, Pub/Sub and BullMQ support. The server and client run on the host. The following commands are for an authorized setup. Installation and Compose may download packages or images.

1. Run `npm ci` from the root to install the versions in package-lock.json.
2. For local data services run `docker compose up -d --wait`. The Mongo health check initializes a single node named rs0. Services bind to loopback and store data in named volumes. Use `docker compose down` to stop them. Stop any other process using ports 27017 or 6379 first. Never expose this unauthenticated development stack publicly.
3. Copy server/.env.example to server/.env and client/.env.example to client/.env. Supply private values outside version control. No files containing active secrets are included.
4. Run `npm run dev`. Open http://localhost:5173 and check http://localhost:5000/api/health. On macOS, if port 5000 is busy, change PORT and both client URLs together. The demo initializes automatically. No fans need to be connected.
5. To provision a separate administrator, supply ADMIN_NAME, ADMIN_EMAIL and ADMIN_PASSWORD in the server environment. Use an unused address and a unique password of at least 14 characters within bcrypt's 72-byte limit. Run `npm run seed -w server` once, remove the seed values from the runtime environment and log in via the normal login page. The seed never upgrades existing fans.

### Settings

| Server setting | Purpose |
| --- | --- |
| MONGODB_URI | Required. For Compose use host localhost, port 27017, database krikbuzz and options replicaSet=rs0&directConnection=true with the mongodb scheme. For Atlas use its driver URI with the application database, a restricted database user and limited network access for the backend. |
| REDIS_URL | Required. For Compose use the redis scheme with localhost port 6379. For hosted Redis use its TLS connection string, authentication, persistence and noeviction. Dedicate an instance to each environment. |
| JWT_SECRET, JWT_EXPIRES_IN | Private high-entropy signing secret of at least 32 characters, shared by backend replicas. Lifetime defaults to 7d. |
| CLIENT_URL | Exact browser origin including scheme and port, without a trailing slash. Used for CORS and socket origins. |
| GEMINI_API_KEY, GEMINI_MODEL | Server-only Google Gemini API key and bare model ID accepted by generateContent with JSON string enums. Pick a model available to your Google AI Studio project. **No default model ID.** Both settings are required in production. Development without them uses factual fallback text and refuses chat. |
| PORT, NODE_ENV, TRUST_PROXY | Defaults of 5000, development and zero trusted hops. Set the exact trusted proxy hop count for the deployment to preserve rate-limit identity. |
| SIMULATOR_INTERVAL_MS | 500–3000, default 3000. The scheduler reserves one polling interval. Database delays can affect cadence. |
| VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT | Optional complete set for push. Use a matching Web Push pair and contact URI. Keep the private key on the server. |
| TEST_MONGODB_URI, TEST_REDIS_URL | Isolated integration services only. Supply a single-host replica set or SRV URL with permission for temporary test databases. |

Set VITE_API_URL to the API base ending in /api and VITE_WS_URL to the socket endpoint ending in /ws. VITE_VAPID_PUBLIC_KEY must match the server public key for notifications. All VITE variables are public build inputs. Rebuild when changing them. Use only HTTPS and WSS on public hosts.

## Verification

### Local tests without cloud credentials

Docker Desktop must be running with the mongo:8 and redis:7 images already cached. These commands use a separate Compose project with loopback ports 37187 and 16387.

```sh
docker compose -p krikbuzz-live-qa -f docker-compose.yml -f compose.test.yaml up -d --wait --pull never --no-build
npm run test:local
docker compose -p krikbuzz-live-qa -f docker-compose.yml -f compose.test.yaml stop
```

The test runner ignores local .env files and uses an ephemeral signing key. Two WebSocket hubs exchange messages via Redis within one test process. A BullMQ worker recovers pending jobs and checks three highlights for each innings using fallback text. Gemini calls are mocked. For a hosted release, also test two separate processes and the actual model.

| Command from repository root | Scope |
| --- | --- |
| `node --test server/tests/scoring.js` | No packages needed. Cricket invariants over 10,000 generated balls, state restoration, points, grounded facts, replay buffering and retry policy. |
| `npm test` | Core plus Vitest, Supertest and native sockets. Requires server configuration and isolated TEST services. The suite creates and removes a uniquely named Mongo database, uses expiring Redis keys and mocks Gemini. |
| `npm run load -w server` | With server running, 50 real sockets expect ten balls each. LOAD_ORIGIN and LOAD_BALLS override defaults. Check missing, duplicate, disordered, connection errors, p95 and maximum milliseconds. A clock-synchronized local test avoids clock skew. |
| `npm run check:gemini -w server` | Optional real billable Gemini request using the configured model. Sends a single benign cricket phrase. |
| `npm run check:ui -w server` | Requires the running app and installed Chrome. Uses Playwright Core with UI_ORIGIN and BROWSER_CHANNEL overrides. Checks public routes in light and dark at three widths, theme persistence and overflow. |
| `npm run build` | Builds client/dist. Serve that build over localhost or HTTPS for PWA and push checks. |
| `npm run format` | Formats source with Prettier after dependency installation. |

Also check authenticated prediction settlement, chat rejection, session expiry, keyboard focus, profile and admin access in both themes. Test an offline reload after the service worker controls the page, then restore connectivity and compare delivery sequences. Verify push consent and revocation using a supported browser. Restart the server mid-over and check the next sequence. Connect two backend instances to the same data services and compare their socket streams. The health route is a liveness probe. Monitor database, queue and simulator freshness independently.

## Deployment preparation

1. Complete the verification checklist, review the lockfile and provision Atlas and Redis as above. Use separate staging and production values.
2. On Render create a **continuously running paid web service** using the repository root and Dockerfile. Disable sleep and scale-to-zero. Supply the server environment, production mode, trusted proxy count, exact frontend origin and provider settings. Use /api/health and the platform PORT. Keep at least one instance running for simulation and background jobs. Use a WebSocket-capable proxy with idle timeouts above the 20-second heartbeat.
3. On Vercel use client as the Vite root, npm workspaces, the client build script and dist output. client/vercel.json supplies SPA rewrites and response headers. Supply the actual HTTPS API and WSS endpoint as build-time variables. Verify CORS and WebSocket origin against the final hostname.
4. Smoke-test the public route, authentication, replay and chat. Confirm that the sequence advances during an interval with no viewers. Keep alerting on stale scores, failed jobs, Gemini quota, rate-limit errors and database latency. The server uses driver reconnection for temporary outages. Configure process restart for startup failures.

Deployment has not been verified. After changing Redis channels or queue names, update all backend replicas together so they share the same namespace.

## Screenshots

Chrome checked ten public routes at 375, 820 and 1440 pixels in light and dark themes. Mobile offline scorecard reload and reconnection passed in both themes. The separate signed-in mobile walkthrough covered signup, logout, login, the fan role guard, a fallback match answer and prediction history.

![Desktop home page in light mode](docs/screenshots/desktop-light-home.png)

<img src="docs/screenshots/mobile-dark-match.png" alt="Mobile match centre in dark mode" width="375">

Fresh captures go to the ignored .cache/screenshots folder. Set CHECK_OFFLINE=1 with UI_ORIGIN pointing at the locally served production build to include offline recovery checks.

## Limits and future work

- One simulated match. Wickets are bowled. Extras are single wides and no-balls. No byes, run-outs, weather interruptions, reviews or Super Overs. A tied score after a completed chase is a tie.
- Gemini chooses among verified renderings. Question recognition covers the suggested prompts, common score queries and exact player names. Moderation depends on Gemini availability and classification quality.
- Profile totals are lifetime, rank is per cycle, history displays the latest 100 entries and chat displays 80. Stored balls have no automatic expiry. Budget storage and Gemini quota for about 28,800 deliveries per day at a three-second interval.
- JWTs are stored in browser local storage. Preserve a restrictive CSP, limit token lifetime and consider rotating refresh sessions and revocation. Push consent is device-specific. Web Speech support varies by browser and may use its speech service.
- Priorities for further work include measured multi-region capacity, pagination, queue and socket telemetry, moderation appeals, accessibility audits and broader cricket rules.

Made by Manish Kumar
