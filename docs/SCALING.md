# Scaling to 100,000 Concurrent Fans

## Current Multi-Instance Design (G1)

Today Krikbuzz Live runs 2 stateless API/WebSocket instances behind Nginx (`least_conn`), coordinated by **Redis Pub/Sub** (`krikbuzz:match:<id>`) and a short-lived **Redis leader lock** (`krikbuzz:leader:sim:demo`) so only one instance drives the ball simulator while every instance fans out every ball to its local sockets.

## What Breaks First at 100,000 Fans (and How We Fix It)

1. **Single-node WebSocket memory & JSON serialization** *(breaks first around 5k–20k sockets)*
   - *Why:* Per-connection buffers, TLS termination, heartbeats, and repeated `JSON.stringify()` calls saturate RAM and CPU.
   - *Mitigation already built:* Pre-serialize each ball frame once (`bus.publishRaw`) instead of re-serializing per socket.
   - *Next step:* Shard stateless WS gateway pods horizontally (10 pods × 10k sockets) behind an L4/L7 load balancer, fanning out via a two-tier Redis Pub/Sub or Kafka topic.

2. **Reconnect thundering herd after a wicket or network blip**
   - *Why:* If a brief ISP drop hits 50,000 mobile users simultaneously, all 50,000 reconnect with `?since=<seq>` and hammer PostgreSQL with range scans.
   - *Mitigation already built:* Client reconnect uses exponential backoff **with random jitter**.
   - *Next step:* Cache the latest 250 balls in a **Redis ring buffer** / edge cache so 99.9% of reconnect replays never touch PostgreSQL. Route older replays to read replicas.

3. **Leaderboard read amplification & SQL sorting**
   - *Why:* Running `GROUP BY` + `ORDER BY` over hundreds of thousands of prediction rows on every poll.
   - *Next step:* Store live leaderboard totals in a **Redis Sorted Set** (`ZINCRBY` once per completed over, `ZREVRANGE` in `O(log N)`), keeping PostgreSQL as the source of truth for auditing.

4. **LLM rate limits & token cost**
   - *Why:* Per-ball commentary scales with *balls* (~240 LLM calls per match whether 1 fan or 10M fans watch — already cheap!). However, uncached "Ask the match" and chat moderation scale with *fans*.
   - *Next step:* Keep the fast local moderation classifier in front of the LLM, and cache "Ask the match" answers by `(matchId, latestSeq, normalizedQuestion)` for popular fan questions.

5. **Web Push fan-out & payload size**
   - *Why:* Sending 100k HTTP pushes synchronously on a wicket stalls worker threads.
   - *Next step:* Enqueue wicket alerts onto a partitioned background worker queue with batched push delivery and compact delta WS payloads.
