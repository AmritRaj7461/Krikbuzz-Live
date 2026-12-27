# Architecture — Krikbuzz Live

This document explains how Krikbuzz Live guarantees **sub-second live fan-out**, **gap-free reconnect catch-up**, **zero hallucinated AI stats**, and **fair prediction scoring**.

---

## 1. High-Level System Topology

```mermaid
flowchart LR
    C["Web / PWA Client\n(React 19 + SW v2)"] -->|REST + Bearer JWT| LB["Nginx LB / Vite Proxy"]
    C <-->|"WS /ws?matchId&since"| LB
    LB --> A1["API Instance 1\n(Express + wsHub + Simulator)"]
    LB --> A2["API Instance 2\n(Express + wsHub)"]
    A1 <-->|Pub/Sub + Rate Limit + Leader Lock| R["Redis 7"]
    A2 <-->|Pub/Sub + Rate Limit| R
    A1 --> PG["PostgreSQL 16\n(Source of Truth)"]
    A2 --> PG
    A1 -.->|Async non-blocking| AI["Gemini 2.5 Flash\n(fallback: deterministic)"]
    A1 -.->|On wicket| Push["Web Push (VAPID)"]
```

- **Stateless API nodes:** Any instance can serve REST requests and host WebSocket connections.
- **Single simulator leader:** Controlled by a Redis lock (or `SIMULATOR_ENABLED=false` on replicas) so only one process bowls deliveries and triggers AI commentary.
- **Structured observability:** Every server component logs structured JSON via [logger.ts](../server/src/lib/logger.ts) with ISO timestamp, `level`, `instanceId`, `scope`, and per-request `x-request-id`.

---

## 2. Reconnect Catch-Up Protocol (Zero Gaps, Zero Duplicates)

Every delivery is persisted inside a single PostgreSQL transaction that atomically increments `matches.last_seq`:

```sql
UPDATE matches SET last_seq = last_seq + 1 ... RETURNING last_seq;
INSERT INTO balls (..., seq, ...) VALUES (..., $seq, ...);
```

When a demo match finishes and loops into a new cycle, `cycle` increments while **`last_seq` never resets**. Reconnecting clients always track a single strictly increasing integer cursor (`lastSeq`).

### WebSocket State Machine (`server/src/realtime/wsHub.ts`)

```mermaid
sequenceDiagram
    participant Client
    participant Hub as MatchWsHub
    participant Redis as Redis Pub/Sub
    participant DB as PostgreSQL

    Client->>Hub: Connect /ws?matchId=demo&since=40
    Hub->>Redis: Subscribe krikbuzz:match:demo (state = BUFFERING)
    par Concurrent live ball arrives
        Redis-->>Hub: ball seq=43
        Hub->>Hub: Push seq=43 into socket pending[]
    and History replay query
        Hub->>DB: SELECT * FROM balls WHERE seq > 40 ORDER BY seq ASC
        DB-->>Hub: [41, 42, 43]
    end
    Hub->>Client: Replay [41, 42, 43] (lastSentSeq = 43)
    Hub->>Hub: Drain pending[] (drop seq <= 43, send strictly newer)
    Note over Client,Hub: State transitions to LIVE (pre-serialized JSON frames)
```

Why this matters:
- **No gap** if a ball arrives *while* the DB range scan is in flight (it lands in `pending[]`).
- **No duplicate** if that same ball was already included in the DB replay (frames with `seq <= lastSentSeq` are skipped).
- **Fast fan-out:** live balls are serialized **once** per publish instead of calling `JSON.stringify()` per connected socket.

---

## 3. Grounded AI Pipeline (Zero Invented Stats)

Both live ball commentary and **Pitch Insights** (`POST /api/matches/:id/ask`) share strict grounding guardrails in `server/src/ai/`:

1. **Deterministic snapshot first:** `computeMatchSnapshot()` derives every total, strike rate, economy, phase split (`Powerplay` / `Middle` / `Death`), fall of wicket, top scorer, and top wicket-taker strictly from persisted `balls` rows.
2. **Fast, untruncated model config:** [provider.ts](../server/src/ai/provider.ts) calls `gemini-2.5-flash` with `thinkingConfig: { thinkingBudget: 0 }` so small output budgets (`60`–`160` tokens) never truncate on hidden thinking tokens.
3. **Out-of-scope pre-guard:** `isOutOfScopeQuestion()` immediately refuses weather, salaries, career/historical stats, and future win-probability questions.
4. **Post-generation numeric verifier:** `verifyAnswerNumbers()` extracts every numeric token from the LLM reply and validates it against the whitelist of numbers present in the computed snapshot JSON. Any reply with an ungrounded number is **blocked and replaced** by the deterministic stats engine.
5. **Non-blocking ball commentary:** Every ball is committed and fanned out over WebSocket *before* `enqueueBallCommentary()` schedules LLM generation asynchronously. A slow or unavailable LLM never blocks the live feed.
6. **Innings summary (G2):** On innings completion, generates a concise summary plus 3 grounded highlights and broadcasts an `innings_summary` event.

---

## 4. Predictions & Fair Scoring (`server/src/predictions/service.ts`)

- **Over locking:** Before accepting a pick, the server checks that no delivery has been bowled in `(match_id, cycle, innings, over_number)` and the innings is still open; otherwise returns **`409 Conflict`**.
- **No double predictions:** Enforced atomically by `UNIQUE (match_id, cycle, user_id, innings, over_number)` (`409 Conflict`).
- **Idempotent scoring:** When an over completes (6th legal ball or innings end), `scoreOverPredictions()` computes actual runs (including extras) and updates only rows `WHERE scored_at IS NULL` inside a transaction:
  - **Exact bucket:** `+10 pts`
  - **Adjacent bucket:** `+3 pts`
  - **Miss:** `0 pts`
- **Live broadcast:** Emits `prediction_scored` and `leaderboard_update` over Redis Pub/Sub so every connected fan updates immediately.

---

## 5. Fan Chat Safety (`server/src/chat/`)

1. **Global sliding-window rate limit:** **5 messages per 10 seconds** per user per match, backed by a Redis sorted set (`ZREMRANGEBYSCORE` / `ZCARD` / `ZADD`) so multiple API instances share one consistent quota (`HTTP 429` + `Retry-After`).
2. **Two-stage moderation:**
   - Fast normalized local pre-filter catching profanity, obfuscation (`f*ck`, leetspeak), threats, hate speech, and spam.
   - Optional LLM JSON safety classifier when `GEMINI_API_KEY` is configured.
3. **Strict rejection:** Abusive messages return **`HTTP 422 Unprocessable Entity`**, are never persisted in `chat_messages`, and are never broadcast.

---

## 6. Frontend Architecture (`client/src/`)

- **Modular component hierarchy:** Oversized panels are split into clean, single-responsibility sub-modules (`header/`, `pitch/`, `pulse/`, `feed/`, `predict/`).
- **Split-origin transport:** [env.ts](../client/src/lib/env.ts) resolves `/api` and `/ws` from `VITE_API_URL` / `VITE_WS_URL` (falling back seamlessly to same-origin dev/Nginx proxy).
- **Performance & code-splitting:** Vite `manualChunks` (`vendor-react`, `vendor-icons`, `vendor-motion`) + `React.lazy`/`Suspense` for `AuthModal`, `ScorecardModal`, `AppTour`, and `AdminDrawer`. Main initial app chunk is **`344.04 kB` (`100.16 kB` gzip)**.
- **Smart live popup controls:** Dismissing (`×`) a `six` or `wicket` [LiveToast](../client/src/components/LiveToast.tsx) snoozes celebratory bottom popups for the current session (`sessionStorage`: `krikbuzz_popups_muted_v1`) while keeping `prediction_scored` toasts, hero `EventBurst` flashes, `LivePitch` animations, and OS Web Push alerts active. Fans can toggle them back on anytime via **Profile Menu → `Match popups`**.
- **Offline PWA & caching:** [sw.js](../client/public/sw.js) (`krikbuzz-live-v2`) uses network-first for HTML & match state APIs (caching the latest scorecard for offline fans) and cache-first for static assets. In Vite dev mode, [main.tsx](../client/src/main.tsx) automatically unregisters stale service workers so HMR is always fresh.
- **Voice Ask debouncing:** [useVoiceAsk.ts](../client/src/hooks/useVoiceAsk.ts) runs `continuous = true` + `interimResults = true` with a **`1.4s` silence debounce** and `submittedRef` single-submit guard so natural pauses between words never trigger partial or duplicate API calls.
- **Design token system:** [tokens.css](../client/src/styles/tokens.css) implements true 60-30-10 palettes (*Graphite*, *India Day*, *Teal Lime*) with dedicated `--control-bg` / `--control-shadow` elevation tokens and brand-locked `KB` mark & red `LIVE` indicator.

---

## 7. Data Model (PostgreSQL 16)

Defined in [schema.sql](../server/src/db/schema.sql) and applied automatically on startup via `runMigrations()`.

```mermaid
erDiagram
    USERS ||--o{ PREDICTIONS : submits
    USERS ||--o{ CHAT_MESSAGES : sends
    USERS ||--o{ MODERATION_EVENTS : triggers
    USERS ||--o{ PUSH_SUBSCRIPTIONS : registers
    MATCHES ||--o{ BALLS : records
    MATCHES ||--o{ PREDICTIONS : tracks
    MATCHES ||--o{ CHAT_MESSAGES : hosts
    MATCHES ||--o{ MODERATION_EVENTS : logs
    MATCHES ||--o{ INNINGS_SUMMARIES : generates
    MATCHES ||--o{ PUSH_SUBSCRIPTIONS : notifies

    USERS {
        uuid id PK
        text email UK
        text password_hash
        text name
        text role "fan | admin"
        timestamptz created_at
    }
    MATCHES {
        text id PK
        text title
        text status "upcoming | live | innings_break | completed"
        int current_innings
        int last_seq "monotonic, never resets"
        int cycle
        int target
        boolean simulator_running
    }
    BALLS {
        bigserial id PK
        text match_id FK
        int seq "UNIQUE(match_id, seq)"
        int cycle
        int innings
        int over_number
        int ball_in_over
        boolean is_legal
        int runs
        int extras
        int total_runs
        boolean wicket
        jsonb scoreboard_json
        text commentary
    }
    PREDICTIONS {
        bigserial id PK
        text match_id FK
        uuid user_id FK
        int cycle
        int innings
        int over_number
        text bucket "0-5 | 6-10 | 11+"
        int actual_runs
        int points "10 | 3 | 0"
        timestamptz scored_at
    }
    CHAT_MESSAGES {
        bigserial id PK
        text match_id FK
        uuid user_id FK
        text user_name
        text text
        timestamptz created_at
    }
    MODERATION_EVENTS {
        bigserial id PK
        text match_id FK
        uuid user_id FK
        text reason
        text source
        text snippet
    }
    INNINGS_SUMMARIES {
        bigserial id PK
        text match_id FK
        int cycle
        int innings
        text summary
        jsonb highlights
    }
    PUSH_SUBSCRIPTIONS {
        bigserial id PK
        text match_id FK
        uuid user_id FK
        text endpoint UK
        jsonb keys_json
    }
```

### Critical Integrity Constraints & Indexes
- `balls`: **`UNIQUE (match_id, seq)`** + index `(match_id, seq ASC)` for fast `?since=<seq>` and `?before=<seq>` scans.
- `predictions`: **`UNIQUE (match_id, cycle, user_id, innings, over_number)`** prevents double picks atomically; partial index `WHERE scored_at IS NULL` speeds up over-end scoring.
- `innings_summaries`: **`UNIQUE (match_id, cycle, innings)`** guarantees one summary per innings per loop.
- `push_subscriptions`: **`UNIQUE (endpoint)`** deduplicates browser push endpoints; stale `404`/`410` endpoints are pruned automatically.

---

## 8. Key Engineering Trade-offs

| Decision | Chosen | Alternative Considered | Rationale |
|---|---|---|---|
| **WebSocket library** | Native `ws` | Socket.IO | Lighter frame overhead, direct control over the `BUFFERING → REPLAY → DRAIN → LIVE` state machine, exact required `/ws?matchId&since` contract. |
| **Multi-instance event bus** | Redis Pub/Sub (with in-process fallback) | Kafka / NATS | Low ops footprint for 2–20 instances with sub-10ms fan-out; cleanly falls back in-process on single-node Free tier when `REDIS_URL` is unset. |
| **Sequence persistence** | Atomic Postgres `last_seq` increment | Redis counter / UUIDs | Zero drift between `balls` rows and cursor even across restarts or demo cycle loops; replay reads exact DB history. |
| **AI grounding** | Closed-world snapshot + numeric verifier + deterministic fallback | Raw LLM prompt | Guarantees zero fabricated statistics and keeps the live feed moving even when the LLM is slow, rate-limited, or unconfigured. |
| **Password hashing** | Node built-in `crypto.scrypt` | `bcrypt` native addon | Zero native C++ build fragility across Alpine/Linux/Render containers while remaining memory-hard and salted. |
| **Popup dismissal UX** | Session snooze on `×` + Profile toggle | Permanent mute or dismiss-only | Stops repeated `2.5s` toast spam during a hectic over without permanently hiding alerts on future visits. |
| **Hosting topology** | Split deploy (Vercel client + Render API) | Single serverless host | Vercel provides global HTTPS/CDN for PWA & Web Push, while Render holds persistent WebSockets and the continuous simulator loop. |
| **Shared TS types** | Separate `server/` & `client/` types | npm workspaces `packages/shared/` | Keeps MVP setup and independent Render/Vercel builds simple; documented as a clean next step once a second client exists. |
