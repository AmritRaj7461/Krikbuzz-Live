import { Router } from 'express';
import { z } from 'zod';
import { askTheMatch } from '../ai/ask.js';
import { optionalAuth, requireAuth, requireRole } from '../auth/jwt.js';
import {
  bowlNextBall,
  getMatchRow,
  getMatchSnapshot,
  resetMatchCycle,
  type ForcedOutcome,
} from '../cricket/simulator.js';
import { pool } from '../db/pool.js';
import { getLeaderboard } from '../predictions/service.js';
import { getVapidPublicKey } from '../realtime/push.js';
import { rowToBallEvent } from '../realtime/wsHub.js';
import type { PredictionBucket } from '../types.js';

export const matchesRouter = Router();

matchesRouter.get('/', async (_req, res) => {
  try {
    const result = await pool.query(`SELECT * FROM matches ORDER BY id = 'demo' DESC, created_at ASC`);
    const matches = await Promise.all(
      result.rows.map(async (row) => {
        const lastBallRes = await pool.query(
          `SELECT scoreboard_json, seq FROM balls WHERE match_id = $1 ORDER BY seq DESC LIMIT 1`,
          [row.id],
        );
        const lastRow = lastBallRes.rows[0];
        return {
          id: row.id,
          title: row.title,
          venue: row.venue,
          status: row.status,
          teamA: row.team_a,
          teamB: row.team_b,
          totalOvers: row.total_overs,
          currentInnings: row.current_innings,
          cycle: row.cycle,
          target: row.target,
          lastSeq: row.last_seq,
          simulatorRunning: row.simulator_running,
          scoreboard: lastRow?.scoreboard_json ?? null,
        };
      }),
    );
    res.json({ matches });
  } catch (err) {
    console.error('[matches/list] error:', err);
    res.status(500).json({ error: 'Failed to load matches' });
  }
});

matchesRouter.get('/:id/state', async (req, res) => {
  const matchId = String(req.params.id);
  try {
    const match = await getMatchRow(matchId);
    if (!match) {
      res.status(404).json({ error: 'Match not found' });
      return;
    }

    const INITIAL_BALL_LIMIT = 12;
    const [snapshot, recentBallsRes, chatRes, summariesRes, leaderboard] = await Promise.all([
      getMatchSnapshot(matchId),
      pool.query(
        `SELECT seq, match_id, cycle, innings, over_number, ball_in_over, label, is_legal,
                runs, extras, total_runs, extra_type, wicket, wicket_type, batter, non_striker,
                bowler, batting_team, bowling_team, scoreboard_json, commentary, created_at
         FROM balls
         WHERE match_id = $1
         ORDER BY seq DESC
         LIMIT $2`,
        [matchId, INITIAL_BALL_LIMIT + 1],
      ),
      pool.query(
        `SELECT id, match_id, user_id, user_name, text, created_at
         FROM chat_messages
         WHERE match_id = $1
         ORDER BY id DESC
         LIMIT 40`,
        [matchId],
      ),
      pool.query(
        `SELECT innings, cycle, summary, highlights, created_at
         FROM innings_summaries
         WHERE match_id = $1 AND cycle = $2
         ORDER BY innings ASC`,
        [matchId, match.cycle],
      ),
      getLeaderboard(matchId),
    ]);

    const hasMoreBalls = recentBallsRes.rows.length > INITIAL_BALL_LIMIT;
    const initialRows = recentBallsRes.rows.slice(0, INITIAL_BALL_LIMIT).reverse();

    res.json({
      match: {
        id: match.id,
        title: match.title,
        venue: (match as unknown as { venue?: string }).venue ?? 'Wankhede Floodlit Arena, Mumbai',
        status: match.status,
        teamA: match.team_a,
        teamB: match.team_b,
        totalOvers: match.total_overs,
        currentInnings: match.current_innings,
        cycle: match.cycle,
        target: match.target,
        lastSeq: match.last_seq,
        simulatorRunning: match.simulator_running,
      },
      snapshot,
      recentBalls: initialRows.map(rowToBallEvent),
      hasMoreBalls,
      chat: chatRes.rows.reverse().map((r) => ({
        id: Number(r.id),
        matchId: r.match_id,
        userId: r.user_id,
        userName: r.user_name,
        text: r.text,
        ts: r.created_at,
      })),
      summaries: summariesRes.rows.map((s) => ({
        innings: s.innings,
        cycle: s.cycle,
        summary: s.summary,
        highlights: s.highlights,
        createdAt: s.created_at,
      })),
      leaderboard,
      vapidPublicKey: getVapidPublicKey(),
    });
  } catch (err) {
    console.error('[matches/state] error:', err);
    res.status(500).json({ error: 'Failed to load match state' });
  }
});

// Required contract: GET /api/matches/:id/balls?since=<seq> -> { "balls": [...] }
// Optional backward cursor pagination for lazy-loaded scroll history:
// GET /api/matches/:id/balls?before=<seq>&limit=<n> -> { "balls": [...], "hasMore": bool, "nextBefore": number | null }
matchesRouter.get('/:id/balls', async (req, res) => {
  const matchId = String(req.params.id);
  const rawBefore = req.query.before;
  const hasBefore = rawBefore !== undefined && String(rawBefore).trim() !== '';

  try {
    const match = await getMatchRow(matchId);
    if (!match) {
      res.status(404).json({ error: 'Match not found' });
      return;
    }

    if (hasBefore) {
      const before = Math.max(0, Number.parseInt(String(rawBefore), 10) || 0);
      const rawLimit = Number.parseInt(String(req.query.limit ?? '12'), 10);
      const limit = Number.isFinite(rawLimit) ? Math.min(50, Math.max(1, rawLimit)) : 12;

      const result = await pool.query(
        `SELECT seq, match_id, cycle, innings, over_number, ball_in_over, label, is_legal,
                runs, extras, total_runs, extra_type, wicket, wicket_type, batter, non_striker,
                bowler, batting_team, bowling_team, scoreboard_json, commentary, created_at
         FROM balls
         WHERE match_id = $1 AND seq < $2
         ORDER BY seq DESC
         LIMIT $3`,
        [matchId, before, limit + 1],
      );

      const hasMore = result.rows.length > limit;
      const pageRows = result.rows.slice(0, limit).reverse();
      const balls = pageRows.map(rowToBallEvent);
      res.json({
        balls,
        hasMore,
        nextBefore: balls.length > 0 ? balls[0].seq : null,
      });
      return;
    }

    const rawSince = String(req.query.since ?? '0');
    const since = Math.max(0, Number.parseInt(rawSince, 10) || 0);

    const result = await pool.query(
      `SELECT seq, match_id, cycle, innings, over_number, ball_in_over, label, is_legal,
              runs, extras, total_runs, extra_type, wicket, wicket_type, batter, non_striker,
              bowler, batting_team, bowling_team, scoreboard_json, commentary, created_at
       FROM balls
       WHERE match_id = $1 AND seq > $2
       ORDER BY seq ASC`,
      [matchId, since],
    );

    res.json({ balls: result.rows.map(rowToBallEvent) });
  } catch (err) {
    console.error('[matches/balls] error:', err);
    res.status(500).json({ error: 'Failed to fetch balls' });
  }
});

// Required contract: POST /api/matches/:id/predictions {innings, over, bucket}
const predictionSchema = z.object({
  innings: z.number().int().min(1).max(2),
  over: z.number().int().min(1).max(20),
  bucket: z.enum(['0-5', '6-10', '11+']),
});

matchesRouter.post('/:id/predictions', requireAuth, async (req, res) => {
  const matchId = String(req.params.id);
  const parsed = predictionSchema.safeParse({
    innings: Number(req.body?.innings),
    over: Number(req.body?.over),
    bucket: req.body?.bucket,
  });

  if (!parsed.success) {
    res.status(400).json({
      error: 'Invalid prediction. Provide innings (1|2), over (1-20), and bucket ("0-5"|"6-10"|"11+").',
    });
    return;
  }

  const { innings, over, bucket } = parsed.data;
  const user = req.user!;

  try {
    const match = await getMatchRow(matchId);
    if (!match) {
      res.status(404).json({ error: 'Match not found' });
      return;
    }

    // Lock check 1: cannot predict for an innings that already finished
    if (innings < match.current_innings || match.status === 'completed') {
      res.status(409).json({
        error: `Over ${over} in innings ${innings} is locked (already completed).`,
        code: 'OVER_LOCKED',
      });
      return;
    }

    // Lock check 2: cannot predict once ANY delivery of that (innings, over) has been bowled
    const startedRes = await pool.query(
      `SELECT 1 FROM balls
       WHERE match_id = $1 AND cycle = $2 AND innings = $3 AND over_number = $4
       LIMIT 1`,
      [matchId, match.cycle, innings, over],
    );
    if ((startedRes.rowCount ?? 0) > 0) {
      res.status(409).json({
        error: `Predictions for innings ${innings}, over ${over} are locked because the over has started.`,
        code: 'OVER_LOCKED',
      });
      return;
    }

    const insertRes = await pool.query(
      `INSERT INTO predictions (match_id, user_id, cycle, innings, over_number, bucket)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING id, match_id, cycle, innings, over_number, bucket, actual_runs, actual_bucket, points, scored_at, created_at`,
      [matchId, user.id, match.cycle, innings, over, bucket satisfies PredictionBucket],
    );

    const row = insertRes.rows[0];
    res.status(201).json({
      prediction: {
        id: Number(row.id),
        matchId: row.match_id,
        cycle: row.cycle,
        innings: row.innings,
        over: row.over_number,
        bucket: row.bucket,
        actualRuns: row.actual_runs,
        actualBucket: row.actual_bucket,
        points: row.points,
        scoredAt: row.scored_at,
        createdAt: row.created_at,
      },
    });
  } catch (err: unknown) {
    const pgErr = err as { code?: string };
    if (pgErr.code === '23505') {
      res.status(409).json({
        error: `You already submitted a prediction for innings ${innings}, over ${over}.`,
        code: 'DUPLICATE_PREDICTION',
      });
      return;
    }
    console.error('[predictions/create] error:', err);
    res.status(500).json({ error: 'Failed to submit prediction' });
  }
});

matchesRouter.get('/:id/predictions/me', requireAuth, async (req, res) => {
  const matchId = String(req.params.id);
  const result = await pool.query(
    `SELECT id, cycle, innings, over_number, bucket, actual_runs, actual_bucket, points, scored_at, created_at
     FROM predictions
     WHERE match_id = $1 AND user_id = $2
     ORDER BY id DESC
     LIMIT 40`,
    [matchId, req.user!.id],
  );
  res.json({
    predictions: result.rows.map((r) => ({
      id: Number(r.id),
      cycle: r.cycle,
      innings: r.innings,
      over: r.over_number,
      bucket: r.bucket,
      actualRuns: r.actual_runs,
      actualBucket: r.actual_bucket,
      points: r.points,
      scoredAt: r.scored_at,
      createdAt: r.created_at,
    })),
  });
});

// Required contract: GET /api/matches/:id/leaderboard
matchesRouter.get('/:id/leaderboard', async (req, res) => {
  const matchId = String(req.params.id);
  try {
    const leaderboard = await getLeaderboard(matchId);
    res.json({ matchId, leaderboard });
  } catch (err) {
    console.error('[leaderboard] error:', err);
    res.status(500).json({ error: 'Failed to load leaderboard' });
  }
});

// Required contract: POST /api/matches/:id/ask {question} -> { "answer": "..." }
const askSchema = z.object({
  question: z.string().trim().min(1, 'Question is required').max(300, 'Question too long'),
});

matchesRouter.post('/:id/ask', optionalAuth, async (req, res) => {
  const matchId = String(req.params.id);
  const parsed = askSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid question' });
    return;
  }

  try {
    const snapshot = await getMatchSnapshot(matchId);
    if (!snapshot) {
      res.status(404).json({ error: 'Match not found' });
      return;
    }

    const result = await askTheMatch(parsed.data.question, snapshot);
    res.json(result);
  } catch (err) {
    console.error('[ask] error:', err);
    res.status(500).json({ error: 'Failed to answer question' });
  }
});

// Required contract: POST /api/matches/:id/simulate (ADMIN ONLY)
const simulateSchema = z
  .object({
    action: z.enum(['step', 'start', 'stop', 'reset']).optional(),
    count: z.number().int().min(1).max(30).optional(),
    outcome: z.enum(['0', '1', '2', '3', '4', '6', 'W', 'wide', 'noball']).optional(),
  })
  .optional();

matchesRouter.post('/:id/simulate', requireAuth, requireRole('admin'), async (req, res) => {
  const matchId = String(req.params.id);
  const parsed = simulateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid simulation parameters' });
    return;
  }

  const action = parsed.data?.action ?? 'step';
  const count = parsed.data?.count ?? 1;
  const outcome = parsed.data?.outcome as ForcedOutcome | undefined;

  try {
    const match = await getMatchRow(matchId);
    if (!match) {
      res.status(404).json({ error: 'Match not found' });
      return;
    }

    if (action === 'start') {
      await pool.query(`UPDATE matches SET simulator_running = TRUE WHERE id = $1`, [matchId]);
      res.json({ ok: true, simulatorRunning: true });
      return;
    }
    if (action === 'stop') {
      await pool.query(`UPDATE matches SET simulator_running = FALSE WHERE id = $1`, [matchId]);
      res.json({ ok: true, simulatorRunning: false });
      return;
    }
    if (action === 'reset') {
      await resetMatchCycle(matchId);
      const firstBall = await bowlNextBall(matchId);
      res.json({ ok: true, ball: firstBall });
      return;
    }

    const balls = [];
    for (let i = 0; i < count; i++) {
      const ball = await bowlNextBall(matchId, i === 0 ? outcome : undefined);
      if (ball) balls.push(ball);
    }
    const last = balls[balls.length - 1] ?? null;
    res.json({ ok: true, ball: last, balls, scoreboard: last?.scoreboard ?? null });
  } catch (err) {
    console.error('[simulate] error:', err);
    res.status(500).json({ error: 'Simulation step failed' });
  }
});

// Bonus: Web Push subscription for wicket notifications
const pushSubSchema = z.object({
  endpoint: z.string().url(),
  keys: z.object({
    p256dh: z.string().min(1),
    auth: z.string().min(1),
  }),
});

matchesRouter.post('/:id/push/subscribe', optionalAuth, async (req, res) => {
  const matchId = String(req.params.id);
  const parsed = pushSubSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid push subscription payload' });
    return;
  }

  try {
    await pool.query(
      `INSERT INTO push_subscriptions (match_id, user_id, endpoint, keys_json)
       VALUES ($1, $2, $3, $4::jsonb)
       ON CONFLICT (endpoint) DO UPDATE SET match_id = EXCLUDED.match_id, keys_json = EXCLUDED.keys_json`,
      [matchId, req.user?.id ?? null, parsed.data.endpoint, JSON.stringify(parsed.data.keys)],
    );
    res.status(201).json({ ok: true });
  } catch (err) {
    console.error('[push/subscribe] error:', err);
    res.status(500).json({ error: 'Failed to save push subscription' });
  }
});
