import { scorePrediction } from '../cricket/engine.js';
import { pool } from '../db/pool.js';
import { bus, matchChannel } from '../realtime/bus.js';
import type { PredictionBucket } from '../types.js';

export interface LeaderboardEntry {
  rank: number;
  userId: string;
  name: string;
  points: number;
  exactHits: number;
  adjacentHits: number;
  totalPredictions: number;
}

export async function getLeaderboard(matchId: string): Promise<LeaderboardEntry[]> {
  const res = await pool.query(
    `SELECT u.id AS user_id,
            u.name,
            COALESCE(SUM(p.points), 0)::int AS points,
            COALESCE(SUM(CASE WHEN p.points = 10 THEN 1 ELSE 0 END), 0)::int AS exact_hits,
            COALESCE(SUM(CASE WHEN p.points = 3 THEN 1 ELSE 0 END), 0)::int AS adjacent_hits,
            COUNT(p.id)::int AS total_predictions
     FROM predictions p
     JOIN users u ON u.id = p.user_id
     WHERE p.match_id = $1
     GROUP BY u.id, u.name
     ORDER BY points DESC, exact_hits DESC, u.name ASC
     LIMIT 100`,
    [matchId],
  );

  return res.rows.map((r, idx) => ({
    rank: idx + 1,
    userId: r.user_id,
    name: r.name,
    points: r.points,
    exactHits: r.exact_hits,
    adjacentHits: r.adjacent_hits,
    totalPredictions: r.total_predictions,
  }));
}

export async function scoreOverPredictions(
  matchId: string,
  cycle: number,
  innings: number,
  overNumber: number,
): Promise<number> {
  // Compute total runs scored in this exact (match, cycle, innings, over)
  const runsRes = await pool.query(
    `SELECT COALESCE(SUM(total_runs), 0)::int AS over_runs
     FROM balls
     WHERE match_id = $1 AND cycle = $2 AND innings = $3 AND over_number = $4`,
    [matchId, cycle, innings, overNumber],
  );
  const actualRuns: number = runsRes.rows[0]?.over_runs ?? 0;

  // Idempotent update inside transaction: only rows WHERE scored_at IS NULL
  const unscored = await pool.query(
    `SELECT id, user_id, bucket
     FROM predictions
     WHERE match_id = $1 AND cycle = $2 AND innings = $3 AND over_number = $4 AND scored_at IS NULL`,
    [matchId, cycle, innings, overNumber],
  );

  if (!unscored.rowCount) return 0;

  let actualBucket: PredictionBucket = '0-5';
  const scoredResults: Array<{ userId: string; bucket: PredictionBucket; points: number }> = [];

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    for (const row of unscored.rows) {
      const predicted = row.bucket as PredictionBucket;
      const scored = scorePrediction(predicted, actualRuns);
      actualBucket = scored.actualBucket;
      const upd = await client.query(
        `UPDATE predictions
         SET actual_runs = $1, actual_bucket = $2, points = $3, scored_at = NOW()
         WHERE id = $4 AND scored_at IS NULL
         RETURNING id`,
        [actualRuns, scored.actualBucket, scored.points, row.id],
      );
      if ((upd.rowCount ?? 0) > 0) {
        scoredResults.push({ userId: row.user_id, bucket: predicted, points: scored.points });
      }
    }
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }

  if (scoredResults.length > 0) {
    const leaderboard = await getLeaderboard(matchId);
    await bus.publish(matchChannel(matchId), {
      type: 'prediction_scored',
      matchId,
      cycle,
      innings,
      over: overNumber,
      actualRuns,
      actualBucket,
      results: scoredResults,
      ts: new Date().toISOString(),
    });
    await bus.publish(matchChannel(matchId), {
      type: 'leaderboard_update',
      matchId,
      leaderboard,
      ts: new Date().toISOString(),
    });
  }

  return scoredResults.length;
}
