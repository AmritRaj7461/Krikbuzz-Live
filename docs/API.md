# API & WebSocket Contract — Krikbuzz Live

All HTTP endpoints are prefixed with `/api`. Protected endpoints require `Authorization: Bearer <token>`. Every response includes an `x-request-id` header for distributed log correlation.

---

## Health & Diagnostics

### `GET /api/health`
Public liveness check.
```json
{ "status": "ok" }
```

### `GET /api/health/details`
Public runtime diagnostics (safe metadata only).
```json
{
  "status": "ok",
  "instanceId": "api-1",
  "nodeEnv": "development",
  "redisEnabled": true,
  "wsConnections": 12,
  "uptimeSec": 184
}
```

### `GET /api/push/vapid-key`
Returns the server's shared Web Push VAPID public key for `pushManager.subscribe()`.
```json
{ "publicKey": "<base64url-vapid-public-key>" }
```

---

## Authentication & Roles

### `POST /api/auth/signup`
Always assigns `role: "fan"` (server ignores any client-supplied role).
- **Body:** `{ "email": "fan@example.com", "password": "...", "name": "Priya" }`
- **201:** `{ "token": "<jwt>", "user": { "id": "...", "email": "...", "name": "Priya", "role": "fan" } }`
- **409:** duplicate email

### `POST /api/auth/login`
- **Body:** `{ "email": "...", "password": "..." }`
- **200:** `{ "token": "<jwt>", "user": { ... } }`
- **401:** invalid credentials

### `GET /api/auth/me` *(Bearer)*
- **200:** `{ "user": { ... } }`
- **401:** missing or invalid token

---

## Matches & Live Feed

### `GET /api/matches`
Returns all matches, including the always-live `demo` match.
```json
{
  "matches": [
    { "id": "demo", "title": "Mumbai Tide vs Bengaluru Volt", "status": "live", "lastSeq": 4094, "simulatorRunning": true, "scoreboard": { ... } }
  ]
}
```

### `GET /api/matches/:id/state`
Initial hydration payload for the web client (returns latest 12 balls + `hasMoreBalls`, chat history, innings summaries, leaderboard, and `vapidPublicKey`).

### `GET /api/matches/:id/balls?since=<seq>`
Forward catch-up replay returning every delivery strictly after `seq`, ordered ascending:
```json
{ "balls": [ { "seq": 41, "type": "ball", "over": 7, "ballInOver": 5, "runs": 4, "commentary": "...", "scoreboard": { ... } } ] }
```

### `GET /api/matches/:id/balls?before=<seq>&limit=<n>`
Backward cursor pagination used by the lazy-loading ball feed (`IntersectionObserver`).
```json
{ "balls": [...], "hasMore": true, "nextBefore": 4070 }
```

---

## WebSocket Stream

### `WS /ws?matchId=<id>&since=<seq>`
Replays every missed delivery with `seq > since` in ascending order before streaming live frames.

Frame `type` values:
- `"ball"` — Live or replayed delivery with strictly increasing integer `"seq"` and full `"scoreboard"`.
- `"commentary"` — Asynchronous AI commentary enrichment `{ type: "commentary", seq, commentary }`.
- `"chat"` — Realtime fan chat message `{ type: "chat", message }`.
- `"leaderboard_update"` — Updated ranked leaderboard array.
- `"prediction_scored"` — Emitted when an over finishes and picks are scored.
- `"innings_summary"` — G2 AI summary with 3 grounded highlights.
- `"match_reset"` — Emitted when the demo simulator starts a new cycle (note `seq` never resets).
- `"pong"` — Keepalive response.

---

## Predictions & Leaderboard

### `POST /api/matches/:id/predictions` *(Bearer)*
- **Body:** `{ "innings": 1, "over": 8, "bucket": "6-10" }` *(bucket: `"0-5"` | `"6-10"` | `"11+"`)*
- **201:** `{ "prediction": { ... } }`
- **409:** over already started/completed **or** duplicate pick by this user for `(innings, over)`

### `GET /api/matches/:id/predictions/me` *(Bearer)*
Returns the signed-in user's predictions and scored outcomes.

### `GET /api/matches/:id/leaderboard`
Returns ranked prediction totals:
```json
{
  "matchId": "demo",
  "leaderboard": [
    { "rank": 1, "userId": "...", "name": "Amrit Raj", "points": 39, "exactHits": 3, "adjacentHits": 3, "totalPredictions": 8 }
  ]
}
```

---

## Fan Chat

### `POST /api/matches/:id/chat` *(Bearer)*
- **Body:** `{ "text": "What a cover drive!" }`
- **201:** `{ "message": { ... }, "remainingInWindow": 4 }`
- **422:** blocked by AI/pre-filter moderation (never saved, never broadcast)
- **429:** exceeded sliding-window rate limit (`5` messages per `10s`, includes `Retry-After`)

---

## Grounded AI ("Pitch Insights")

### `POST /api/matches/:id/ask`
- **Body:** `{ "question": "Who is the top scorer right now?" }`
- **200:**
```json
{
  "answer": "Rohan Sawant (Mumbai Tide) is the top scorer so far with 56 runs off 29 balls in innings 1.",
  "grounded": true,
  "refused": false,
  "sources": ["matchSnapshot"],
  "mode": "ai-verified"
}
```
`mode` is `"ai-verified"`, `"deterministic"`, or `"refusal"`.

---

## Web Push Subscriptions

### `POST /api/matches/:id/push/subscribe`
Saves a browser `PushSubscriptionJSON` endpoint in PostgreSQL for wicket alerts.

---

## Admin Controls

### `POST /api/matches/:id/simulate` *(Admin only)*
- **Body:** `{ "action": "step" | "start" | "stop" | "reset", "outcome"?: "0"|"1"|"2"|"3"|"4"|"6"|"W"|"Wd"|"Nb" }`
- **401:** unauthenticated
- **403:** authenticated `fan` (role enforced server-side)
- **200:** `{ "ok": true, "ball"?: { ... }, "simulatorRunning"?: true }`
