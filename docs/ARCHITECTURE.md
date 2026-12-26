# Architecture — Krikbuzz Live

## 1. Reconnect Catch-Up Protocol (Zero Gaps, Zero Duplicates)

Every delivery is persisted in PostgreSQL inside a single transaction that atomically increments `matches.last_seq`:

```sql
UPDATE matches SET last_seq = last_seq + 1 ... RETURNING last_seq;
INSERT INTO balls (..., seq, ...) VALUES (..., $seq, ...);
```

When a match finishes and loops to a new cycle, `cycle` increments while **`last_seq` never resets**. Reconnecting clients always compare strictly increasing integer `seq` values.

### WebSocket State Machine (`server/src/realtime/wsHub.ts`)

1. Client connects to `/ws?matchId=demo&since=40`.
2. Socket starts in **`BUFFERING`** state and subscribes to Redis channel `krikbuzz:match:demo`.
3. Any live ball arriving while the DB query is in flight is pushed into that socket's `pending[]` queue instead of being sent out of order.
4. Server queries `SELECT * FROM balls WHERE match_id = $1 AND seq > 40 ORDER BY seq ASC` and replays every missed ball, updating `lastSentSeq`.
5. Server drains `pending[]`, discarding any frame with `seq <= lastSentSeq` and sending any strictly newer frames in ascending order.
6. Socket transitions to **`LIVE`**, receiving pre-serialized JSON frames directly.

## 2. How We Stop the AI From Inventing Stats

1. **Deterministic Stats Engine First:** `computeMatchSnapshot()` computes every total, strike rate, economy, phase split (powerplay/middle/death), fall of wicket, top scorer, and top wicket-taker directly from the persisted `balls` rows.
2. **Closed-World Prompt:** The LLM receives *only* that computed JSON snapshot with strict refusal instructions for missing facts.
3. **Out-of-Scope Pre-Guard:** Weather, history, career stats, salaries, and future win-probability questions return an honest refusal immediately.
4. **Post-Generation Numeric Verifier:** `verifyAnswerNumbers()` extracts every integer/decimal number in the LLM output and checks it against the whitelist of numbers in the snapshot JSON. If even one number is ungrounded, the reply is discarded and replaced with a safe deterministic snapshot answer.
5. **Non-Blocking Commentary:** Each ball is committed and broadcast over WebSocket *before* `enqueueBallCommentary()` schedules AI generation on the next tick. A slow or unavailable LLM **never** stalls the live feed.

## 3. Predictions & Fair Scoring

- **Locking:** Before inserting a prediction, the server verifies that no delivery exists for `(match_id, cycle, innings, over_number)` and that the innings is not complete (`409 Conflict`).
- **No double predictions:** Enforced atomically by `UNIQUE (match_id, cycle, user_id, innings, over_number)` (`409 Conflict`).
- **Idempotent scoring:** When the 6th legal ball of an over (or end of innings) lands, `scoreOverPredictions()` computes actual runs (including extras) and updates only rows `WHERE scored_at IS NULL` inside a transaction (`10` exact / `3` adjacent / `0` miss).

## 4. Fan Chat Safety

1. Sliding-window rate limit (**5 messages / 10 seconds** per user per match) stored in Redis sorted sets (`ZREMRANGEBYSCORE` / `ZCARD` / `ZADD`) so multiple API instances share one global limit (`429 Too Many Requests` + `Retry-After`).
2. Fast normalized local pre-filter (catching profanity, leetspeak obfuscation, threats, hate speech, and spam) followed by an LLM JSON safety classifier when an API key is configured.
3. Blocked messages return **HTTP `422 Unprocessable Entity`**, are never stored in `chat_messages`, and are never broadcast.
