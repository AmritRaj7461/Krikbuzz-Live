# Deployment Guide — Krikbuzz Live

Because Krikbuzz Live serves **persistent WebSockets (`/ws`)** and runs a **continuous `2.5s` match simulator loop**, do **not** deploy the backend to serverless platforms (such as Vercel Functions). Use a **split deployment** instead.

---

## Recommended Production Topology

| Layer | Recommended Host | Why |
|---|---|---|
| **Frontend (`client/`)** | **Vercel** or **Netlify** | Global CDN + automatic HTTPS (required for Service Worker & closed-tab Web Push). |
| **Backend (`server/`)** | **Railway**, **Render**, or **Fly.io** | Always-on container supporting persistent WebSockets, graceful shutdown, and simulator loop. |
| **Database & Pub/Sub** | Managed **PostgreSQL 16** + **Redis 7** | Durable source of truth + multi-instance WS fan-out & shared chat rate limits. |

*(Alternatively, run the entire stack on a single VM/cluster using `docker compose --profile full up --build -d` behind HTTPS termination.)*

---

## 1. Backend Environment Variables (`server/`)

Set these in your host's secret manager (never commit `.env`):

| Variable | Required | Description |
|---|---|---|
| `NODE_ENV` | Yes | `production` (enforces non-default `JWT_SECRET` ≥ 32 chars at startup). |
| `PORT` | Yes | Listening port (e.g. `4001`, or platform-injected `$PORT`). |
| `DATABASE_URL` | Yes | Must start with `postgres://` or `postgresql://`. |
| `REDIS_URL` | Multi-instance | Enables Redis Pub/Sub WS fan-out & shared rate limits. |
| `JWT_SECRET` | Yes | Cryptographically random string, `>= 32` characters. |
| `CORS_ORIGIN` | Yes | Exact frontend origin (e.g. `https://krikbuzz.vercel.app`). Comma-separate multiple origins. |
| `SIMULATOR_ENABLED` | Yes | `true` on **one** primary instance, `false` on replicas (prevents duplicate ticks & LLM calls). |
| `SIMULATOR_INTERVAL_MS` | No | Default `2500` (validated `500`–`60000`). |
| `GEMINI_API_KEY` | Optional | Enables live **Gemini 2.5 Flash** commentary, moderation & Q&A. Always rotate any key exposed during dev. |
| `GEMINI_MODEL` | No | Default `gemini-2.5-flash`. |
| `VAPID_PUBLIC_KEY` | For Web Push | Shared across all backend instances (`npx --prefix server web-push generate-vapid-keys`). |
| `VAPID_PRIVATE_KEY` | For Web Push | Secret — keep only on backend. |
| `VAPID_SUBJECT` | For Web Push | Contact URI (e.g. `mailto:alerts@yourdomain.com`). |
| `LOG_LEVEL` | No | `debug` / `info` / `warn` / `error` (defaults to `info` in production). |

---

## 2. Frontend Environment Variables (`client/`)

On Vercel / Netlify, set:
- **Root directory:** `client`
- **Build command:** `npm run build`
- **Output directory:** `dist`
- **Environment variables:**
  - `VITE_API_URL=https://api.yourdomain.com`
  - `VITE_WS_URL=wss://api.yourdomain.com/ws`

[client/src/lib/env.ts](../client/src/lib/env.ts) automatically routes all REST and WebSocket traffic through these origins (and falls back cleanly to relative `/api` & `window.location.host/ws` when using Nginx or Vite proxy).

---

## 3. Closed-Tab Web Push Checklist

1. Serve the **production build** over **HTTPS** (or `http://localhost` on desktop Chrome/Edge).
   - Dev mode (`npm run dev`) intentionally unregisters service workers to avoid stale HMR caches.
   - To test locally without deploying, run `npm run build:client && npm --prefix client run preview` (uses `preview.proxy` in [vite.config.ts](../client/vite.config.ts) on `http://localhost:4173`).
2. Confirm `VAPID_PUBLIC_KEY` and `VAPID_PRIVATE_KEY` are set identically on **every** backend instance.
3. Verify `GET /api/push/vapid-key` returns the same non-empty key on all instances.
4. Click the **Bell** icon in the header, allow browser notifications, then close the tab.
5. On the next wicket, the backend pushes via `web-push` to the browser push service, waking `sw.js` to display the OS notification.
   *(iOS Safari requires adding the PWA to the Home Screen before Web Push is available.)*
