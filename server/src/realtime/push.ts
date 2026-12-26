import webpush from 'web-push';
import { config } from '../config.js';
import { pool } from '../db/pool.js';
import type { BallEvent } from '../types.js';

let publicKey = config.vapidPublicKey;
let privateKey = config.vapidPrivateKey;
let configured = false;

export function initWebPush(): void {
  try {
    if (!publicKey || !privateKey) {
      const keys = webpush.generateVAPIDKeys();
      publicKey = keys.publicKey;
      privateKey = keys.privateKey;
    }
    webpush.setVapidDetails(config.vapidSubject, publicKey, privateKey);
    configured = true;
  } catch (err) {
    console.warn('[push] Web Push setup skipped:', (err as Error).message);
    configured = false;
  }
}

export function getVapidPublicKey(): string {
  return publicKey;
}

export async function sendWicketPushAlerts(ball: BallEvent): Promise<void> {
  if (!configured || !ball.wicket) return;
  try {
    const res = await pool.query(
      `SELECT id, endpoint, keys_json FROM push_subscriptions WHERE match_id = $1`,
      [ball.matchId],
    );
    if (!res.rowCount) return;

    const payload = JSON.stringify({
      title: `WICKET! ${ball.battingTeam} ${ball.scoreboard.runs}/${ball.scoreboard.wickets}`,
      body: `${ball.batter} ${ball.wicketType ?? 'out'} b ${ball.bowler} (${ball.scoreboard.overs} ov)`,
      tag: `wicket-${ball.matchId}-${ball.seq}`,
      url: '/',
      seq: ball.seq,
    });

    await Promise.allSettled(
      res.rows.map(async (row) => {
        try {
          await webpush.sendNotification(
            {
              endpoint: row.endpoint,
              keys: row.keys_json,
            },
            payload,
            { TTL: 60 },
          );
        } catch (err: unknown) {
          const statusCode = (err as { statusCode?: number }).statusCode;
          if (statusCode === 404 || statusCode === 410) {
            await pool.query('DELETE FROM push_subscriptions WHERE id = $1', [row.id]);
          }
        }
      }),
    );
  } catch (err) {
    console.error('[push] broadcast failed:', (err as Error).message);
  }
}
