# Scaling to 100,000 Concurrent Fans

## Current Multi-Instance Design (G1)

Today Krikbuzz Live runs 2 stateless API/WebSocket instances (`api-1` `:4001`, `api-2` `:4002`) behind Nginx (`least_conn`), coordinated by **Redis Pub/Sub** (`krikbuzz:match:<id>`):

- **`api-1`** drives the `demo` simulator (`SIMULATOR_ENABLED=true`) and async AI commentary, publishing pre-serialized events once to Redis.
- **`api-2`** runs with `SIMULATOR_ENABLED=false`, receiving every ball, commentary update, chat message, and leaderboard update via Redis Pub/Sub without duplicating DB writes or LLM quota usage.
- Both instances share the exact same **VAPID keypair** and **Redis-backed sliding-window chat rate limiter** so clients can connect to either node transparently.

---

## What Breaks First at 100,000 Fans (and How We Fix It)

| Rank | Bottleneck | When It Breaks | Mitigation Already Built | Next Production Step |
|---|---|---|---|---|
| **1** | **WebSocket memory & JSON serialization** | ~5k–20k sockets/node | Pre-serialize each ball frame once (`bus.publishRaw`) instead of per socket. | Shard stateless WS gateway pods horizontally (`10 × 10k` sockets) behind an L4/L7 balancer with two-tier Redis/Kafka fan-out. |
| **2** | **Reconnect thundering herd** | Network blip affecting 50k+ mobile fans at once | Client reconnect uses exponential backoff **with random jitter** + bounded catch-up. | Serve latest 250 balls from a **Redis ring buffer** / edge cache so >99% of `?since=<seq>` replays bypass PostgreSQL; send older ranges to read replicas. |
| **3** | **Leaderboard read amplification** | Frequent `GROUP BY` + `ORDER BY` over large `predictions` tables | Indexed `UNIQUE` constraint + live WS pushes (no polling spam). | Maintain live totals in a **Redis Sorted Set** (`ZINCRBY` once per over, `ZREVRANGE` in `O(log N)`), keeping PostgreSQL as the auditable source of truth. |
| **4** | **LLM rate limits & token cost** | Popular match Q&A / chat bursts | Per-ball commentary scales with *balls* (~240 calls/match regardless of audience size); fast local moderation runs before LLM; `thinkingBudget: 0` cuts latency & cost. | Cache **Pitch Insights** answers by `(matchId, latestSeq, normalizedQuestion)` in Redis for popular questions (`"top scorer"`, `"run rate"`, etc.). |
| **5** | **Synchronous Web Push fan-out** | 100k HTTP pushes fired on one wicket | Non-blocking `Promise.allSettled` + auto-pruning `404`/`410` stale subscriptions. | Offload wicket pushes to a partitioned worker queue (BullMQ / SQS / Pub/Sub) with rate-paced batch delivery. |

---

## Current Measured Baseline

Latest local load-test snapshot (`npm --prefix server run test:load`):
- **50 concurrent WebSocket clients** receiving live `seq` fan-out: **`p50=71ms` · `p95=76ms` · `max=76ms`** (`SLA < 1000ms`)
- **10 disconnected clients** reconnecting with `?since=<seq>` after 4 missed balls: **`10/10` caught up in exact order, `0` gaps, `0` duplicates**
