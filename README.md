# Krikbuzz Live

A real-time, mobile-first cricket match centre engineered for **sub-second WebSocket fan-out**, **gap-free reconnect replay**, **grounded AI commentary & Q&A**, **over-by-over predictions**, and **AI-moderated live fan chat**.

## Highlights

- **M1 Auth & Roles:** `scrypt` salted password hashing, `HS256` JWT Bearer auth, signup strictly forces `role: "fan"`, server-enforced `admin` role on `/simulate`.
- **M2 Live Feed & Scorecard:** Atomic monotonic `seq` per match (never resets across demo match loops), legal-balls-only overs (`0.1`–`0.6`), live run rate, batting/bowling cards, strike rotation.
- **M3 Realtime Fan-out & Replay:** Native WebSocket `/ws?matchId=<id>&since=<seq>` implementing a **BUFFERING → REPLAY → DRAIN → LIVE** state machine with zero gaps and zero duplicates. Pre-serialized frames broadcast under 1 second to 50+ concurrent clients.
- **M4 Predictions & Leaderboard:** Predict next over runs (`0-5`, `6-10`, `11+`). Locked as soon as the over starts (`409`), DB `UNIQUE` prevents duplicates (`409`), idempotent scoring (`10` exact / `3` adjacent / `0` miss), live leaderboard updates.
- **M5 Fan Chat:** Live per-match chat, sliding-window rate limit (**5 messages / 10s**, Redis ZSET-backed → `429`), and pre-filter + AI moderation blocking abuse with **HTTP `422`**.
- **M6 Grounded AI:**
  - Non-blocking one-line commentary per ball (emitted asynchronously *after* the live ball frame).
  - "Ask the match" backed by a deterministic stats snapshot + out-of-scope refusal + **post-generation numeric verifier** so the AI never invents a number.
- **M7 Product Quality:** Mobile-first responsive UI with three curated themes (*Stadium*, *Studio*, *Day*), skeleton loaders, empty/error states, `aria-live` scoreboard announcements, keyboard shortcuts (`1`/`2`/`3`, `Escape`), and reduced-motion support.
- **G1 Multi-instance Scaling:** 2 API/WS instances scaled via **Redis Pub/Sub** with distributed simulator leader lock (`docker compose --profile full up --build`).
- **G2 Innings Summary:** Automatic AI summary with 3 grounded highlights when an innings completes.
- **Bonus Features:** Web Push wicket alerts (`VAPID`), offline-capable PWA scorecard (manifest + Service Worker + cached state), and Voice "Ask the match" (Web Speech API).

## Quick Start

```bash
# 1. Configure env
cp .env.example .env

# 2. Start PostgreSQL 16 + Redis 7
docker compose up -d postgres redis

# 3. Install dependencies
npm --prefix server install
npm --prefix client install

# 4. Run API + WebSocket server (port 4001) and Vite client (port 5173)
npm run dev:server
npm run dev:client
```

### Multi-instance Redis Pub/Sub Mode (G1)

```bash
docker compose --profile full up --build -d
# API #1: http://localhost:4001
# API #2: http://localhost:4002
# Nginx LB: http://localhost:8080
```

## Required Contract

| Endpoint / Socket | Auth | Notes |
|---|---|---|
| `GET /api/health` | Public | `{ "status": "ok" }` |
| `POST /api/auth/signup` | Public | `{ email, password, name }` → `{ token, user }` (always `fan`) |
| `POST /api/auth/login` | Public | `{ email, password }` → `{ token, user }` |
| `GET /api/matches` | Public | Includes always-live `demo` match |
| `GET /api/matches/:id/balls?since=<seq>` | Public | `{ balls: [...] }` strictly after `seq` |
| `WS /ws?matchId=<id>&since=<seq>` | Public | `"type": "ball"` frames with strictly increasing integer `"seq"` |
| `POST /api/matches/:id/predictions` | Bearer | `{ innings, over, bucket }` (`0-5`, `6-10`, `11+`) |
| `GET /api/matches/:id/leaderboard` | Public | Live ranked prediction points |
| `POST /api/matches/:id/chat` | Bearer | `{ text }` — rate limited `5/10s` (`429`), moderated (`422`) |
| `POST /api/matches/:id/ask` | Optional Bearer | `{ question }` → `{ answer, grounded, refused, sources }` |
| `POST /api/matches/:id/simulate` | **Admin only** | `401` unauth, `403` fan, `200` admin |

**Default Dev Admin** (configured via `.env`): `admin@krikbuzz.live` / `AdminCricket!2026`.

## Tests & Verification

```bash
# Unit tests (scoring engine, prediction rules, AI numeric verifier, moderation, rate limiter)
npm run test:unit

# Full Required Contract integration suite (against running server on :4001)
npm run test:contract

# 50-client WebSocket fan-out latency (<1s SLA) + 10-client disconnect/replay test
npm run test:load
```

## Documentation

- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) — Catch-up replay state machine, AI grounding guardrails, prediction lifecycle
- [docs/SCALING.md](docs/SCALING.md) — What breaks first at 100,000 fans and horizontal evolution path
