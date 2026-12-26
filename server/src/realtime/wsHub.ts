import type http from 'node:http';
import { WebSocket, WebSocketServer } from 'ws';
import { config } from '../config.js';
import { pool } from '../db/pool.js';
import type { BallEvent } from '../types.js';
import { bus, matchChannel } from './bus.js';

interface ManagedClient {
  ws: WebSocket;
  matchId: string;
  state: 'buffering' | 'live';
  lastSentSeq: number;
  pending: Array<{ seq?: number; raw: string }>;
  isAlive: boolean;
}

/**
 * WebSocket Hub implementing the gap-free replay state machine:
 *   1. On connect with ?matchId=<id>&since=<seq>: enter BUFFERING, subscribe to live bus.
 *   2. Any live frames arriving during the DB catch-up query are buffered in pending[].
 *   3. Replay all persisted balls with seq > since ORDER BY seq ASC.
 *   4. Drain pending[], skipping any ball with seq <= lastSentSeq (no gaps, no duplicates).
 *   5. Transition to LIVE and forward pre-serialized frames straight to clients.
 */
export class MatchWsHub {
  private wss: WebSocketServer;
  private rooms = new Map<string, Set<ManagedClient>>();
  private roomUnsubs = new Map<string, () => void | Promise<void>>();
  private heartbeatTimer: NodeJS.Timeout | null = null;

  constructor(server: http.Server) {
    this.wss = new WebSocketServer({ noServer: true });

    server.on('upgrade', (req, socket, head) => {
      try {
        const url = new URL(req.url ?? '/', `http://${req.headers.host ?? 'localhost'}`);
        if (url.pathname !== '/ws') {
          socket.destroy();
          return;
        }
        this.wss.handleUpgrade(req, socket, head, (ws) => {
          this.wss.emit('connection', ws, req, url);
        });
      } catch {
        socket.destroy();
      }
    });

    this.wss.on('connection', (ws: WebSocket, _req: http.IncomingMessage, url: URL) => {
      void this.handleConnection(ws, url);
    });

    this.heartbeatTimer = setInterval(() => {
      for (const clients of this.rooms.values()) {
        for (const client of clients) {
          if (!client.isAlive) {
            client.ws.terminate();
            this.removeClient(client);
            continue;
          }
          client.isAlive = false;
          if (client.ws.readyState === WebSocket.OPEN) {
            client.ws.ping();
          }
        }
      }
    }, 25_000);
  }

  private async ensureRoomSubscription(matchId: string): Promise<void> {
    if (this.roomUnsubs.has(matchId)) return;
    const channel = matchChannel(matchId);
    const unsub = await bus.subscribe(channel, (_ch, rawPayload) => {
      this.fanOutLocal(matchId, rawPayload);
    });
    this.roomUnsubs.set(matchId, unsub);
  }

  private fanOutLocal(matchId: string, rawPayload: string): void {
    const clients = this.rooms.get(matchId);
    if (!clients || clients.size === 0) return;

    let parsedSeq: number | undefined;
    // Fast check: only parse if any client is buffering or we need seq tracking
    let needSeq = false;
    for (const c of clients) {
      if (c.state === 'buffering' || rawPayload.includes('"type":"ball"')) {
        needSeq = true;
        break;
      }
    }
    if (needSeq && rawPayload.includes('"type":"ball"')) {
      try {
        const parsed = JSON.parse(rawPayload) as { type?: string; seq?: number };
        if (parsed.type === 'ball' && typeof parsed.seq === 'number') {
          parsedSeq = parsed.seq;
        }
      } catch {
        // ignore parse failure
      }
    }

    for (const client of clients) {
      if (client.ws.readyState !== WebSocket.OPEN) continue;

      if (client.state === 'buffering') {
        client.pending.push({ seq: parsedSeq, raw: rawPayload });
        continue;
      }

      if (parsedSeq !== undefined) {
        if (parsedSeq <= client.lastSentSeq) continue;
        client.lastSentSeq = parsedSeq;
      }
      client.ws.send(rawPayload);
    }
  }

  private async handleConnection(ws: WebSocket, url: URL): Promise<void> {
    const matchId = (url.searchParams.get('matchId') || 'demo').trim();
    const rawSince = url.searchParams.get('since');
    const hasSince = rawSince !== null && rawSince !== '';
    const since = hasSince ? Math.max(0, Number.parseInt(rawSince, 10) || 0) : null;

    const client: ManagedClient = {
      ws,
      matchId,
      state: 'buffering',
      lastSentSeq: since ?? 0,
      pending: [],
      isAlive: true,
    };

    let room = this.rooms.get(matchId);
    if (!room) {
      room = new Set();
      this.rooms.set(matchId, room);
    }
    room.add(client);

    ws.on('pong', () => {
      client.isAlive = true;
    });

    ws.on('message', (data) => {
      // Lightweight client ping support
      try {
        const text = data.toString();
        if (text === 'ping') {
          ws.send(JSON.stringify({ type: 'pong', ts: Date.now() }));
          return;
        }
        const msg = JSON.parse(text) as { type?: string };
        if (msg.type === 'ping') {
          ws.send(JSON.stringify({ type: 'pong', ts: Date.now() }));
        }
      } catch {
        // ignore unrecognized client frames
      }
    });

    ws.on('close', () => this.removeClient(client));
    ws.on('error', () => this.removeClient(client));

    try {
      await this.ensureRoomSubscription(matchId);

      // Step 2 & 3: If client supplied `since`, replay all persisted balls strictly after `since`
      let replayed: BallEvent[] = [];
      let latestSeq = 0;

      if (since !== null) {
        const result = await pool.query(
          `SELECT seq, match_id, cycle, innings, over_number, ball_in_over, label, is_legal,
                  runs, extras, total_runs, extra_type, wicket, wicket_type, batter, non_striker,
                  bowler, batting_team, bowling_team, scoreboard_json, commentary, created_at
           FROM balls
           WHERE match_id = $1 AND seq > $2
           ORDER BY seq ASC`,
          [matchId, since],
        );
        replayed = result.rows.map(rowToBallEvent);
        latestSeq = replayed.length > 0 ? replayed[replayed.length - 1].seq : since;
      } else {
        const latestRes = await pool.query(
          `SELECT last_seq FROM matches WHERE id = $1`,
          [matchId],
        );
        latestSeq = latestRes.rows[0]?.last_seq ?? 0;
        // Do NOT skip live balls that arrived in client.pending while this query was in flight.
        client.lastSentSeq = 0;
      }

      if (ws.readyState !== WebSocket.OPEN) return;

      ws.send(
        JSON.stringify({
          type: 'connected',
          matchId,
          instanceId: config.instanceId,
          since,
          latestSeq,
          replayCount: replayed.length,
          ts: new Date().toISOString(),
        }),
      );

      // Send replayed balls in strict ascending order
      for (const ball of replayed) {
        if (ws.readyState !== WebSocket.OPEN) return;
        ws.send(JSON.stringify(ball));
        client.lastSentSeq = ball.seq;
      }

      // Step 4: Drain live messages buffered during DB replay, deduping balls <= lastSentSeq
      const bufferedBalls: Array<{ seq: number; raw: string }> = [];
      const bufferedOther: string[] = [];
      for (const item of client.pending) {
        if (item.seq !== undefined) {
          if (item.seq > client.lastSentSeq) {
            bufferedBalls.push({ seq: item.seq, raw: item.raw });
          }
        } else {
          bufferedOther.push(item.raw);
        }
      }
      bufferedBalls.sort((a, b) => a.seq - b.seq);
      for (const b of bufferedBalls) {
        if (b.seq <= client.lastSentSeq) continue;
        if (ws.readyState !== WebSocket.OPEN) return;
        ws.send(b.raw);
        client.lastSentSeq = b.seq;
      }
      for (const raw of bufferedOther) {
        if (ws.readyState !== WebSocket.OPEN) return;
        ws.send(raw);
      }
      if (since === null && client.lastSentSeq === 0) {
        client.lastSentSeq = latestSeq;
      }
      client.pending = [];
      client.state = 'live';
    } catch (err) {
      console.error('[wsHub] connection setup failed:', err);
      if (ws.readyState === WebSocket.OPEN) {
        ws.close(1011, 'Internal server error');
      }
      this.removeClient(client);
    }
  }

  private removeClient(client: ManagedClient): void {
    const room = this.rooms.get(client.matchId);
    if (!room) return;
    room.delete(client);
    if (room.size === 0) {
      this.rooms.delete(client.matchId);
      const unsub = this.roomUnsubs.get(client.matchId);
      if (unsub) {
        this.roomUnsubs.delete(client.matchId);
        void unsub();
      }
    }
  }

  getConnectionCount(matchId?: string): number {
    if (matchId) return this.rooms.get(matchId)?.size ?? 0;
    let total = 0;
    for (const room of this.rooms.values()) total += room.size;
    return total;
  }

  async close(): Promise<void> {
    if (this.heartbeatTimer) clearInterval(this.heartbeatTimer);
    for (const unsub of this.roomUnsubs.values()) {
      await unsub();
    }
    this.roomUnsubs.clear();
    await new Promise<void>((resolve) => this.wss.close(() => resolve()));
  }
}

export function rowToBallEvent(row: Record<string, unknown>): BallEvent {
  return {
    type: 'ball',
    seq: Number(row.seq),
    matchId: String(row.match_id),
    cycle: Number(row.cycle),
    innings: Number(row.innings),
    over: Number(row.over_number),
    ballInOver: Number(row.ball_in_over),
    label: String(row.label),
    isLegal: Boolean(row.is_legal),
    runs: Number(row.runs),
    extras: Number(row.extras),
    totalRuns: Number(row.total_runs),
    extraType: (row.extra_type as BallEvent['extraType']) ?? null,
    wicket: Boolean(row.wicket),
    wicketType: (row.wicket_type as BallEvent['wicketType']) ?? null,
    batter: String(row.batter),
    nonStriker: String(row.non_striker),
    bowler: String(row.bowler),
    battingTeam: String(row.batting_team),
    bowlingTeam: String(row.bowling_team),
    scoreboard: row.scoreboard_json as BallEvent['scoreboard'],
    commentary: (row.commentary as string | null) ?? null,
    ts: row.created_at instanceof Date ? row.created_at.toISOString() : String(row.created_at),
  };
}
