import { Router } from 'express';
import { z } from 'zod';
import { moderateChatMessage } from '../ai/moderation.js';
import { requireAuth, requireRole } from '../auth/jwt.js';
import { pool } from '../db/pool.js';
import { bus, matchChannel } from '../realtime/bus.js';
import { checkChatRateLimit } from './rateLimit.js';

export const chatRouter = Router({ mergeParams: true });

const postChatSchema = z.object({
  text: z.string().trim().min(1, 'Message cannot be empty').max(500, 'Message max length is 500 characters'),
});

chatRouter.get('/:id/chat', async (req, res) => {
  const matchId = String(req.params.id);
  try {
    const result = await pool.query(
      `SELECT id, match_id, user_id, user_name, text, created_at
       FROM chat_messages
       WHERE match_id = $1
       ORDER BY id DESC
       LIMIT 60`,
      [matchId],
    );
    const messages = result.rows.reverse().map((r) => ({
      id: Number(r.id),
      matchId: r.match_id,
      userId: r.user_id,
      userName: r.user_name,
      text: r.text,
      ts: r.created_at,
    }));
    res.json({ messages });
  } catch (err) {
    console.error('[chat/get] error:', err);
    res.status(500).json({ error: 'Failed to load chat messages' });
  }
});

chatRouter.post('/:id/chat', requireAuth, async (req, res) => {
  const matchId = String(req.params.id);
  const parsed = postChatSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid message' });
    return;
  }

  const user = req.user!;
  const text = parsed.data.text;

  // 1. Sliding window rate limit: 5 messages per 10 seconds
  const rl = await checkChatRateLimit(matchId, user.id);
  if (!rl.allowed) {
    res.setHeader('Retry-After', String(rl.retryAfterSec));
    res.status(429).json({
      error: `Slow down! Max 5 messages per 10 seconds. Try again in ${rl.retryAfterSec}s.`,
      code: 'RATE_LIMITED',
      retryAfterSec: rl.retryAfterSec,
    });
    return;
  }

  // 2. AI + rule-based moderation (HTTP 422 on abuse — never stored publicly or broadcast)
  const verdict = await moderateChatMessage(text);
  if (!verdict.allowed) {
    await pool
      .query(
        `INSERT INTO moderation_events (match_id, user_id, reason, source, snippet)
         VALUES ($1, $2, $3, $4, $5)`,
        [matchId, user.id, verdict.reason, verdict.source, text.slice(0, 120)],
      )
      .catch(() => undefined);

    res.status(422).json({
      error: `Message blocked by moderation: ${verdict.reason}`,
      code: 'MODERATION_BLOCKED',
      reason: verdict.reason,
    });
    return;
  }

  // 3. Persist & broadcast live over WS/Redis
  try {
    const insertRes = await pool.query(
      `INSERT INTO chat_messages (match_id, user_id, user_name, text)
       VALUES ($1, $2, $3, $4)
       RETURNING id, match_id, user_id, user_name, text, created_at`,
      [matchId, user.id, user.name, text],
    );
    const r = insertRes.rows[0];
    const message = {
      id: Number(r.id),
      matchId: r.match_id,
      userId: r.user_id,
      userName: r.user_name,
      text: r.text,
      ts: r.created_at instanceof Date ? r.created_at.toISOString() : String(r.created_at),
    };

    await bus.publish(matchChannel(matchId), {
      type: 'chat',
      matchId,
      message,
    });

    res.status(201).json({ message, remainingInWindow: rl.remaining });
  } catch (err) {
    console.error('[chat/post] error:', err);
    res.status(500).json({ error: 'Failed to send message' });
  }
});

chatRouter.get('/:id/moderation-events', requireAuth, requireRole('admin'), async (req, res) => {
  const matchId = String(req.params.id);
  const result = await pool.query(
    `SELECT id, reason, source, snippet, created_at
     FROM moderation_events
     WHERE match_id = $1
     ORDER BY id DESC
     LIMIT 30`,
    [matchId],
  );
  res.json({ events: result.rows });
});
