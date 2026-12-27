# Krikbuzz Live

A real-time, mobile-first cricket match centre engineered for **sub-second WebSocket fan-out**, **gap-free reconnect replay**, **grounded AI commentary & Q&A**, **over-by-over predictions**, and **AI-moderated live fan chat**.

- **Live App:** https://krikbuzz-live-amrit.vercel.app
- **Backend API:** https://krikbuzz-live-4vmc.onrender.com/api/health
- **Repository:** https://github.com/AmritRaj7461/Krikbuzz-Live

---

## Core Capabilities

| Area | Status | What's Built |
|---|---|---|
| **M1 · Auth & Roles** | ✅ | `scrypt` salted password hashing, `HS256` JWT Bearer auth, signup strictly forces `role: "fan"`, server-enforced `admin` RBAC on `/simulate`. |
| **M2 · Live Feed & Scorecard** | ✅ | Atomic monotonic `seq` per match (never resets across demo loops), legal-balls-only overs (`0.1`–`0.6`), live CRR/RRR/target, batting & bowling cards, strike rotation, backward-cursor lazy loading (`?before=<seq>&limit=<n>`). |
| **M3 · Realtime & Replay** | ✅ | Native WebSocket `/ws?matchId=<id>&since=<seq>` with **BUFFERING → REPLAY → DRAIN → LIVE** state machine (zero gaps, zero duplicates). Verified at **50 concurrent clients (`max=76ms` < `1s` SLA)** + **10 reconnect replays (`0` gaps, `0` dupes)**. |
| **M4 · Predictions & Leaderboard** | ✅ | Predict next over runs (`0-5`, `6-10`, `11+`). Locked when the over starts (`409`), DB `UNIQUE` blocks double picks (`409`), idempotent transactional scoring (`10` exact / `3` adjacent / `0` miss), live Top-3 podium leaderboard. |
| **M5 · Fan Chat** | ✅ | Realtime match chat, Redis ZSET sliding-window rate limit (**5 messages / 10s** → `429`), normalized pre-filter + LLM moderation blocking abuse (**HTTP `422`**). |
| **M6 · Grounded AI (Gemini 2.5 Flash)** | ✅ | Non-blocking async commentary per delivery (`thinkingBudget: 0`), **Pitch Insights** Q&A grounded against computed match snapshot, out-of-scope refusal, and post-generation numeric verifier so stats are never invented. |
| **M7 · Product Quality & UX** | ✅ | Mobile-first PWA with 3 true 60-30-10 themes (*Graphite*, *India Day*, *Teal Lime*), floating pill header/nav, illustrated broadcast `LiveToast` (session snooze on `×` + Profile toggle), 2-stage **LivePitch** wagon-wheel (`Wheel`/`Single`), 7-step spotlight **AppTour**, skeleton/empty/error states, `aria-live`, keyboard shortcuts (`1`/`2`/`3`, `Escape`, arrows), and `prefers-reduced-motion`. |
| **G1 · Multi-Instance Scaling** | ✅ | 2 stateless API/WS instances synced via **Redis Pub/Sub** with leader election for the demo simulator (`docker compose --profile full up --build`). |
| **G2 · AI Innings Summary** | ✅ | Automatic summary with 3 grounded highlights when each innings completes. |
| **Bonus Features** | ✅ | Persistent shared-VAPID **Web Push** wicket alerts (with arrival/return bell-ring nudge), **offline PWA scorecard** (`sw.js` `v2` + cached state), and **debounced Voice Ask** (`1.4s` silence debounce + live interim preview). |

---

## Architecture Overview

```text
krikbuzz-live/
├── client/                     # React 19 + Vite 6 + Tailwind v4 + Framer Motion PWA
│   ├── public/                 # manifest.webmanifest, sw.js (v2), icon.svg, stadium-banner.jpg
│   └── src/
│       ├── components/
│       │   ├── header/         # BellAlertNudge, ProfileMenu
│       │   ├── pitch/          # trajectory.ts (360° zone & bounce geometry)
│       │   ├── pulse/          # PulseChart.tsx (Bars / Worm SVG chart)
│       │   ├── feed/           # BallCard, BallSkeletonCard, InningsSummaryCard
│       │   ├── predict/        # PredictionCard, LeaderboardPodium, YourPicksList
│       │   └── *.tsx           # TopBar, ScoreboardHero, LivePitch, MatchPulse, BallFeed,
│       │                       # PredictPanel, ChatPanel, AskPanel, LiveToast, AppTour (lazy),
│       │                       # AuthModal (lazy), ScorecardModal (lazy), AdminDrawer (lazy)
│       ├── hooks/              # useMatchStream, usePushAlerts, useVoiceAsk
│       ├── lib/                # api.ts, env.ts (split-origin URLs), format.ts, ballBadge.ts, storage.ts
│       └── styles/tokens.css   # 60-30-10 design tokens for Graphite / India Day / Teal Lime
├── server/                     # Node 24 + Express + ws + PostgreSQL 16 + Redis 7
│   ├── src/
│   │   ├── auth/               # scrypt password hashing, HS256 JWT, RBAC routes
│   │   ├── cricket/            # Pure scoring engine, squads, infinite demo simulator
│   │   ├── predictions/        # Locking, transactional idempotent scoring, leaderboard
│   │   ├── chat/               # Sliding-window rate limiter + moderation routes
│   │   ├── ai/                 # Unified LLM provider (Gemini 2.5 Flash) + commentary/ask/moderation/summary
│   │   ├── realtime/           # Redis Pub/Sub bus, gap-free WS hub, Web Push broadcaster
│   │   ├── matches/            # Match state, sequenced balls & pagination REST routes
│   │   ├── db/                 # Postgres pool, schema.sql migrations, idempotent seed
│   │   ├── lib/logger.ts       # Structured JSON logger with instanceId & log levels
│   │   ├── config.ts           # Fail-fast environment validation
│   │   └── index.ts            # Express + HTTP + WS bootstrap & graceful shutdown
│   └── tests/
│       ├── unit/               # Pure engine, scoring, verifier, moderation & rate-limit tests
│       ├── contract/           # End-to-end Required Contract API + WS suite
│       └── load/               # 50-client WS fan-out SLA + 10-client reconnect replay
├── infra/nginx.conf            # Least-conn reverse proxy + WebSocket upgrade config
└── docs/                       # ARCHITECTURE.md, API.md, SCALING.md, DEPLOYMENT.md
```

---

## Quick Start

### Prerequisites
- Node.js `>= 20` (tested on `v24.18.0`)
- Docker Desktop / Engine (for PostgreSQL 16 & Redis 7)

### Local Development
```bash
# 1. Configure environment (never commit .env)
cp .env.example .env

# 2. Start PostgreSQL 16 (:5433) and Redis 7 (:6380)
docker compose up -d postgres redis

# 3. Install dependencies
npm --prefix server install
npm --prefix client install

# 4. Generate persistent Web Push VAPID keys (optional — add to .env)
npx --prefix server web-push generate-vapid-keys

# 5. Start API + WebSocket server (:4001) and Vite client (:5173)
npm run dev:server
npm run dev:client
```

Open **`http://localhost:5173`**.

> **Optional AI key:** Add `GEMINI_API_KEY=<your-key>` to `.env` for live **Gemini 2.5 Flash** commentary, moderation, and Q&A. When unset or unreachable, every AI feature falls back cleanly to the strictly grounded deterministic engine without stalling the live feed.

### Two-Instance Scaled Mode (G1)
```bash
docker compose --profile full up --build -d
# API #1:   http://localhost:4001
# API #2:   http://localhost:4002
# Nginx LB: http://localhost:8080
```

---

## Key Endpoints (Summary)

See [docs/API.md](docs/API.md) for full request/response schemas and status codes.

| Endpoint / Channel | Auth | Purpose |
|---|---|---|
| `GET /api/health` | Public | `{ "status": "ok" }` |
| `GET /api/health/details` | Public | Instance ID, Redis status, active WS count, uptime |
| `POST /api/auth/signup` · `POST /api/auth/login` | Public | Bearer JWT auth (`signup` always creates `fan`) |
| `GET /api/matches` · `GET /api/matches/:id/balls?since=<seq>` | Public | Match list + gap-free forward replay (`?before=<seq>&limit=<n>` for lazy loading) |
| `WS /ws?matchId=<id>&since=<seq>` | Public | Live JSON `"type": "ball"` stream with monotonic integer `"seq"` |
| `POST /api/matches/:id/predictions` | Bearer | `{ innings, over, bucket }` (`0-5`, `6-10`, `11+`) |
| `GET /api/matches/:id/leaderboard` | Public | Ranked live prediction points |
| `POST /api/matches/:id/chat` | Bearer | Rate-limited (`429`) & moderated (`422`) chat |
| `POST /api/matches/:id/ask` | Optional | Grounded **Pitch Insights** Q&A + honest refusals |
| `POST /api/matches/:id/simulate` | **Admin only** | Step, start, stop, or reset demo match (`401`/`403`/`200`) |

## Test Logins

- **Admin (seeded automatically on startup, override via `.env`):**
  - Email: `admin@krikbuzz.live`
  - Password: `AdminCricket!2026`
  - Unlocks the **Admin** simulation panel (`/api/matches/demo/simulate`).
- **Fan account:** Sign up directly in the app (`POST /api/auth/signup`) with any email/password — the server always enforces `role: "fan"`.

---

## AI Usage Log

This project uses AI transparently in two places:

1. **Development assistance:** Built with **Google Antigravity** (agentic coding assistant) for architecture planning, full-stack scaffolding, iterative UI/UX polish, test authoring, refactoring (`TopBar`, `PredictPanel`, `LivePitch`, `MatchPulse`, `BallFeed` modularization + `React.lazy` code-splitting), and documentation. All code, API contracts, database constraints, and visual states were verified with live unit, contract, 50-client WS load tests, and real browser QA.
2. **Runtime AI features (`Gemini 2.5 Flash`):**
   - One-line asynchronous ball commentary (`server/src/ai/commentary.ts`) — strictly non-blocking, grounded in ball JSON only.
   - **Pitch Insights** match Q&A (`server/src/ai/ask.ts`) — closed-world snapshot prompt + out-of-scope pre-guard + post-generation numeric verifier (`verifyAnswerNumbers()`).
   - Fan chat moderation (`server/src/ai/moderation.ts`) — fast local pre-filter followed by LLM safety classifier (`HTTP 422`).
   - End-of-innings summary with 3 highlights (`server/src/ai/summary.ts`).
   - Deterministic fallback ensures zero downtime and zero fabricated stats if the LLM is unconfigured or slow.
3. **Visual asset:** `client/public/stadium-banner.jpg` generated via image-generation tooling for the scoreboard hero & splash backdrop.

---

## Verification & Benchmarks

```bash
npm --prefix server run test:unit      # 7/7 passing — scoring, predictions, verifier, moderation
npm --prefix server run test:contract  # 8/8 passing — full Required Contract API + WS suite
npm --prefix server run test:load      # 50 concurrent WS clients (<1s SLA) + 10 reconnect replays
npm --prefix client run build          # Code-split production build (342 kB / 99.8 kB gzip main chunk)
```

Latest verified run:
- **Unit suite:** `7/7` passed (`551ms`)
- **Contract suite:** `8/8` passed (`9.39s`, including live Gemini-backed moderation & grounded Q&A)
- **50-client WS load test:** `p50=71ms`, `p95=76ms`, `max=76ms` (`SLA < 1000ms`), `10/10` reconnects caught up with `0` gaps & `0` duplicates
- **Client build:** zero warnings, main JS chunk `342.44 kB` (`99.82 kB` gzip) with lazy-loaded `AuthModal`, `ScorecardModal`, `AppTour`, and `AdminDrawer`

---

## Documentation

- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) — System diagrams, catch-up replay state machine, AI grounding pipeline, prediction lifecycle, and frontend architecture
- [docs/API.md](docs/API.md) — Complete REST & WebSocket contract reference with status codes
- [docs/SCALING.md](docs/SCALING.md) — Bottlenecks at 100,000 concurrent fans and horizontal scaling roadmap
- [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) — Split deployment guide (Vercel frontend + Railway/Render/Fly backend), env vars, and closed-tab Web Push checklist
