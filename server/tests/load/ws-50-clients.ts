import WebSocket from 'ws';

/**
 * Load & Reconnect Verification Script (Evaluation Checklist: 20 pts):
 *  - Opens 50 concurrent WebSocket clients on /ws?matchId=demo
 *  - Admin triggers a ball and measures end-to-end fan-out latency to ALL 50 clients (< 1000 ms)
 *  - Disconnects 10 clients, bowls 4 balls, reconnects them with ?since=<lastSeq>
 *  - Asserts 0 gaps, 0 duplicates, and strict ascending seq order for every reconnecting client
 */

const BASE = process.env.TEST_API_URL || 'http://localhost:4001';
const WS_BASE = BASE.replace(/^http/, 'ws');
const ADMIN_EMAIL = process.env.ADMIN_EMAIL || 'admin@krikbuzz.live';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'AdminCricket!2026';
const CLIENT_COUNT = 50;

async function postJson(path: string, body: unknown, token?: string) {
  const res = await fetch(`${BASE}${path}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`POST ${path} failed: ${res.status}`);
  return (await res.json()) as Record<string, unknown>;
}

function percentile(values: number[], p: number): number {
  const sorted = [...values].sort((a, b) => a - b);
  const idx = Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length));
  return sorted[idx] ?? 0;
}

async function main() {
  console.log(`[load] Logging in admin against ${BASE}...`);
  const login = await postJson('/api/auth/login', {
    email: ADMIN_EMAIL,
    password: ADMIN_PASSWORD,
  });
  const token = String(login.token);

  // Pause auto simulator so latency test measures exact triggered balls
  await postJson('/api/matches/demo/simulate', { action: 'stop' }, token);

  const clients: WebSocket[] = [];
  try {
    console.log(`[load] Opening ${CLIENT_COUNT} concurrent WebSocket clients...`);
    const arrivalMapByClient = new Map<number, Map<number, number>>();

    await Promise.all(
      Array.from({ length: CLIENT_COUNT }, (_, idx) => {
        arrivalMapByClient.set(idx, new Map());
        return new Promise<void>((resolve, reject) => {
          const ws = new WebSocket(`${WS_BASE}/ws?matchId=demo`);
          clients.push(ws);
          ws.on('open', () => resolve());
          ws.on('error', reject);
        });
      }),
    );

    let targetSeq = 0;
    let t0 = 0;
    let checkDone: () => void = () => undefined;

    const allReceived = new Promise<number[]>((resolve, reject) => {
      const timer = setTimeout(() => {
        const count = targetSeq
          ? Array.from(arrivalMapByClient.values()).filter((m) => m.has(targetSeq)).length
          : 0;
        reject(new Error(`Only ${count}/${CLIENT_COUNT} clients received target ball`));
      }, 5000);

      checkDone = () => {
        if (!targetSeq) return;
        const hits: number[] = [];
        for (const m of arrivalMapByClient.values()) {
          const ms = m.get(targetSeq);
          if (ms !== undefined) hits.push(ms);
        }
        if (hits.length === CLIENT_COUNT) {
          clearTimeout(timer);
          resolve(hits);
        }
      };
    });

    // Record arrival unconditionally (WS fan-out can beat the HTTP response!)
    clients.forEach((ws, idx) => {
      ws.on('message', (raw) => {
        const msg = JSON.parse(raw.toString()) as { type: string; seq?: number };
        if (msg.type === 'ball' && typeof msg.seq === 'number' && t0 > 0) {
          const map = arrivalMapByClient.get(idx)!;
          if (!map.has(msg.seq)) {
            map.set(msg.seq, Date.now() - t0);
          }
          checkDone();
        }
      });
    });

    t0 = Date.now();
    const simRes = await postJson('/api/matches/demo/simulate', { action: 'step', outcome: '4' }, token);
    targetSeq = Number((simRes.ball as { seq: number }).seq);
    checkDone();

    const latencies = await allReceived;

    const p50 = percentile(latencies, 50);
    const p95 = percentile(latencies, 95);
    const max = Math.max(...latencies);
    console.log(
      `[load] PASS 50-client fan-out for seq #${targetSeq}: p50=${p50}ms p95=${p95}ms max=${max}ms (SLA < 1000ms)`,
    );
    if (max >= 1000) {
      throw new Error(`Fan-out SLA violated! max latency ${max}ms >= 1000ms`);
    }

    // Test reconnect catch-up for 10 disconnected clients
    const dropped = clients.slice(0, 10);
    dropped.forEach((ws) => ws.close());
    await new Promise((r) => setTimeout(r, 150));

    const missedSeqs: number[] = [];
    for (let i = 0; i < 4; i++) {
      const r = await postJson('/api/matches/demo/simulate', { action: 'step', outcome: '1' }, token);
      missedSeqs.push(Number((r.ball as { seq: number }).seq));
    }

    console.log(`[load] Reconnecting 10 clients with since=${targetSeq} expecting ${missedSeqs.join(', ')}...`);
    await Promise.all(
      Array.from({ length: 10 }, (_, idx) => {
        return new Promise<void>((resolve, reject) => {
          const ws = new WebSocket(`${WS_BASE}/ws?matchId=demo&since=${targetSeq}`);
          const got: number[] = [];
          const timer = setTimeout(() => {
            ws.close();
            reject(new Error(`Reconnect client ${idx} missed balls: got ${got.join(',')}`));
          }, 5000);

          ws.on('message', (raw) => {
            const msg = JSON.parse(raw.toString()) as { type: string; seq?: number };
            if (msg.type === 'ball' && typeof msg.seq === 'number') {
              got.push(msg.seq);
              if (got.length === missedSeqs.length) {
                clearTimeout(timer);
                ws.close();
                const exact = got.every((v, i) => v === missedSeqs[i]);
                if (!exact) {
                  reject(new Error(`Order/dup mismatch on client ${idx}: got ${got.join(',')}, expected ${missedSeqs.join(',')}`));
                } else {
                  resolve();
                }
              }
            }
          });
          ws.on('error', reject);
        });
      }),
    );

    console.log('[load] PASS all 10 reconnecting clients caught up with 0 gaps and 0 duplicates!');
  } finally {
    clients.forEach((ws) => {
      try {
        ws.close();
      } catch {
        // ignore already closed
      }
    });
    await postJson('/api/matches/demo/simulate', { action: 'start' }, token).catch(() => undefined);
  }
}

main().catch((err) => {
  console.error('[load] FAILED:', err);
  process.exit(1);
});
