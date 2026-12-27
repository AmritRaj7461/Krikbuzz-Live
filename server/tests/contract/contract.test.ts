import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import WebSocket from 'ws';

const BASE = process.env.TEST_API_URL || 'http://localhost:4001';
const WS_BASE = BASE.replace(/^http/, 'ws');
const ADMIN_EMAIL = process.env.ADMIN_EMAIL || 'admin@krikbuzz.live';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'AdminCricket!2026';

async function jsonReq(path: string, init: RequestInit = {}) {
  const res = await fetch(`${BASE}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(init.headers || {}),
    },
  });
  const body = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  return { status: res.status, body };
}

describe('Required API & WebSocket Contract', () => {
  const suffix = `${Date.now()}-${Math.floor(Math.random() * 10_000)}`;
  const fanEmail = `fan-${suffix}@test.local`;
  let fanToken = '';
  let adminToken = '';

  it('GET /api/health returns { status: "ok" }', async () => {
    const r = await jsonReq('/api/health');
    assert.equal(r.status, 200);
    assert.equal(r.body.status, 'ok');
  });

  it('POST /api/auth/signup forces role=fan and POST /api/auth/login authenticates both roles', async () => {
    const signup = await jsonReq('/api/auth/signup', {
      method: 'POST',
      body: JSON.stringify({
        email: fanEmail,
        password: 'Password123!',
        name: 'Contract Fan',
        role: 'admin', // attempted privilege escalation must be ignored!
      }),
    });
    assert.equal(signup.status, 201);
    assert.equal(typeof signup.body.token, 'string');
    const user = signup.body.user as { role: string };
    assert.equal(user.role, 'fan');

    const fanLogin = await jsonReq('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: fanEmail, password: 'Password123!' }),
    });
    assert.equal(fanLogin.status, 200);
    fanToken = String(fanLogin.body.token);

    const adminLogin = await jsonReq('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: ADMIN_EMAIL, password: ADMIN_PASSWORD }),
    });
    assert.equal(adminLogin.status, 200);
    assert.equal((adminLogin.body.user as { role: string }).role, 'admin');
    adminToken = String(adminLogin.body.token);
  });

  it('POST /api/matches/demo/simulate enforces admin-only RBAC (401/403/200)', async () => {
    const unauth = await jsonReq('/api/matches/demo/simulate', { method: 'POST', body: '{}' });
    assert.equal(unauth.status, 401);

    const asFan = await jsonReq('/api/matches/demo/simulate', {
      method: 'POST',
      headers: { Authorization: `Bearer ${fanToken}` },
      body: '{}',
    });
    assert.equal(asFan.status, 403);

    const asAdmin = await jsonReq('/api/matches/demo/simulate', {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({ action: 'step', outcome: '4' }),
    });
    assert.equal(asAdmin.status, 200);
    assert.equal(asAdmin.body.ok, true);
  });

  it('GET /api/matches includes demo & GET /balls?since=<seq> replays strictly after seq', async () => {
    const matches = await jsonReq('/api/matches');
    assert.equal(matches.status, 200);
    const list = matches.body.matches as Array<{ id: string }>;
    assert.ok(list.some((m) => m.id === 'demo'));

    const all = await jsonReq('/api/matches/demo/balls?since=0');
    assert.equal(all.status, 200);
    const balls = all.body.balls as Array<{ seq: number }>;
    assert.ok(balls.length >= 1);

    const pivot = Math.max(0, balls[balls.length - 1].seq - 1);
    const step = await jsonReq('/api/matches/demo/simulate', {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({ action: 'step', outcome: '1' }),
    });
    assert.equal(step.status, 200);

    const sinceRes = await jsonReq(`/api/matches/demo/balls?since=${pivot}`);
    assert.equal(sinceRes.status, 200);
    const missed = sinceRes.body.balls as Array<{ seq: number }>;
    assert.ok(missed.length >= 2);
    for (let i = 0; i < missed.length; i++) {
      assert.ok(missed[i].seq > pivot);
      if (i > 0) assert.ok(missed[i].seq > missed[i - 1].seq);
    }

    // Backward cursor pagination for lazy-loaded scroll history
    const latestSeq = missed[missed.length - 1].seq;
    const page1 = await jsonReq(`/api/matches/demo/balls?before=${latestSeq}&limit=2`);
    assert.equal(page1.status, 200);
    const p1Balls = page1.body.balls as Array<{ seq: number }>;
    assert.equal(p1Balls.length, 2);
    assert.ok(p1Balls[1].seq < latestSeq);
    assert.ok(p1Balls[0].seq < p1Balls[1].seq);
    assert.equal(typeof page1.body.hasMore, 'boolean');
    if (page1.body.hasMore) {
      const page2 = await jsonReq(`/api/matches/demo/balls?before=${page1.body.nextBefore}&limit=2`);
      const p2Balls = page2.body.balls as Array<{ seq: number }>;
      assert.ok(p2Balls.length >= 1);
      assert.ok(p2Balls[p2Balls.length - 1].seq < p1Balls[0].seq);
    }
  });

  it('WS /ws?matchId=demo&since=<seq> replays missed balls in order before live balls', async () => {
    const before = await jsonReq('/api/matches/demo/balls?since=0');
    const beforeBalls = before.body.balls as Array<{ seq: number }>;
    const startSeq = beforeBalls[beforeBalls.length - 1].seq;

    // Bowl 2 balls while client is disconnected
    await jsonReq('/api/matches/demo/simulate', {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({ action: 'step', outcome: '2' }),
    });
    await jsonReq('/api/matches/demo/simulate', {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({ action: 'step', outcome: '6' }),
    });

    const received: number[] = [];
    await new Promise<void>((resolve, reject) => {
      const ws = new WebSocket(`${WS_BASE}/ws?matchId=demo&since=${startSeq}`);
      const timer = setTimeout(() => {
        ws.close();
        reject(new Error(`Timed out waiting for WS balls. Got: ${JSON.stringify(received)}`));
      }, 5000);

      ws.on('open', () => {
        // Trigger a live ball after connecting
        setTimeout(() => {
          void jsonReq('/api/matches/demo/simulate', {
            method: 'POST',
            headers: { Authorization: `Bearer ${adminToken}` },
            body: JSON.stringify({ action: 'step', outcome: '0' }),
          });
        }, 250);
      });

      ws.on('message', (raw) => {
        const msg = JSON.parse(raw.toString()) as { type: string; seq?: number };
        if (msg.type === 'ball' && typeof msg.seq === 'number') {
          received.push(msg.seq);
          if (received.length >= 3) {
            clearTimeout(timer);
            ws.close();
            resolve();
          }
        }
      });

      ws.on('error', (err) => {
        clearTimeout(timer);
        reject(err);
      });
    });

    assert.ok(received[0] === startSeq + 1, `Expected first replayed seq ${startSeq + 1}, got ${received[0]}`);
    for (let i = 1; i < received.length; i++) {
      assert.ok(received[i] > received[i - 1], 'WS ball seq must strictly increase without duplicates');
    }
  });

  it('Predictions enforce locking, no duplicates, scoring, and leaderboard update', async () => {
    // Pause simulator so test controls exact over boundary deterministically
    await jsonReq('/api/matches/demo/simulate', {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({ action: 'stop' }),
    });

    try {
      const state = await jsonReq('/api/matches/demo/state');
      const sb = (state.body.snapshot as {
        scoreboard: {
          innings: number;
          nextPredictableOver: number;
          currentOverNumber: number;
          currentOverStarted: boolean;
        };
      }).scoreboard;

      // Attempting to predict a started/completed over must return 409
      const lockedOver = sb.currentOverStarted
        ? sb.currentOverNumber
        : Math.max(1, sb.currentOverNumber - 1);
      if (sb.currentOverStarted || sb.currentOverNumber > 1) {
        const locked = await jsonReq('/api/matches/demo/predictions', {
          method: 'POST',
          headers: { Authorization: `Bearer ${fanToken}` },
          body: JSON.stringify({ innings: sb.innings, over: lockedOver, bucket: '6-10' }),
        });
        assert.equal(locked.status, 409);
      }

      // Valid prediction on next open over
      const openOver = sb.nextPredictableOver;
      if (openOver <= 20) {
        const ok = await jsonReq('/api/matches/demo/predictions', {
          method: 'POST',
          headers: { Authorization: `Bearer ${fanToken}` },
          body: JSON.stringify({ innings: sb.innings, over: openOver, bucket: '6-10' }),
        });
        assert.equal(ok.status, 201);

        // Duplicate prediction must return 409
        const dup = await jsonReq('/api/matches/demo/predictions', {
          method: 'POST',
          headers: { Authorization: `Bearer ${fanToken}` },
          body: JSON.stringify({ innings: sb.innings, over: openOver, bucket: '11+' }),
        });
        assert.equal(dup.status, 409);
      }

      const lb = await jsonReq('/api/matches/demo/leaderboard');
      assert.equal(lb.status, 200);
      assert.ok(Array.isArray(lb.body.leaderboard));
    } finally {
      // Always resume simulator even if an assertion fails
      await jsonReq('/api/matches/demo/simulate', {
        method: 'POST',
        headers: { Authorization: `Bearer ${adminToken}` },
        body: JSON.stringify({ action: 'start' }),
      });
    }
  });

  it('Fan chat blocks abuse (HTTP 422) and enforces 5 msgs / 10s rate limit (HTTP 429)', async () => {
    // 1. Abusive message -> HTTP 422
    const blocked = await jsonReq('/api/matches/demo/chat', {
      method: 'POST',
      headers: { Authorization: `Bearer ${fanToken}` },
      body: JSON.stringify({ text: 'you are a total idiot and loser' }),
    });
    assert.equal(blocked.status, 422);

    // 2. Clean burst: 5 allowed, 6th returns 429 (use fresh user so bucket is clean)
    const chatEmail = `chatter-${suffix}@test.local`;
    const s = await jsonReq('/api/auth/signup', {
      method: 'POST',
      body: JSON.stringify({ email: chatEmail, password: 'Password123!', name: 'Chat Tester' }),
    });
    const chatToken = String(s.body.token);

    for (let i = 1; i <= 5; i++) {
      const r = await jsonReq('/api/matches/demo/chat', {
        method: 'POST',
        headers: { Authorization: `Bearer ${chatToken}` },
        body: JSON.stringify({ text: `Great shot number ${i}!` }),
      });
      assert.equal(r.status, 201, `Clean message ${i} should succeed`);
    }

    const limited = await jsonReq('/api/matches/demo/chat', {
      method: 'POST',
      headers: { Authorization: `Bearer ${chatToken}` },
      body: JSON.stringify({ text: 'One message too fast!' }),
    });
    assert.equal(limited.status, 429);
  });

  it('POST /api/matches/demo/ask returns grounded answer & refuses unanswerable question', async () => {
    const good = await jsonReq('/api/matches/demo/ask', {
      method: 'POST',
      body: JSON.stringify({ question: 'Who is the top scorer?' }),
    });
    assert.equal(good.status, 200);
    assert.equal(typeof good.body.answer, 'string');
    assert.ok((good.body.answer as string).length > 10);

    const outOfScope = await jsonReq('/api/matches/demo/ask', {
      method: 'POST',
      body: JSON.stringify({ question: 'What will the weather be like tomorrow?' }),
    });
    assert.equal(outOfScope.status, 200);
    assert.equal(outOfScope.body.refused, true);
  });
});
