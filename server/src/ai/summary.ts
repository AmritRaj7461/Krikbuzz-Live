import { pool } from '../db/pool.js';
import { bus, matchChannel } from '../realtime/bus.js';
import type { MatchSnapshotStats } from '../types.js';
import { callLlm } from './provider.js';

function deterministicSummary(
  snapshot: MatchSnapshotStats,
  innings: number,
): { summary: string; highlights: string[] } {
  const inn = snapshot.inningsBreakdown.find((i) => i.innings === innings);
  if (!inn) {
    return {
      summary: `Innings ${innings} concluded.`,
      highlights: ['Innings completed.', 'Check the scorecard for full details.', 'Next innings loading.'],
    };
  }

  const topBat = [...inn.battingCard].sort((a, b) => b.runs - a.runs)[0];
  const topBowl = [...inn.bowlingCard].sort((a, b) => b.wickets - a.wickets || a.runs - b.runs)[0];
  const bigOver = [...inn.overSummaries].sort((a, b) => b.runs - a.runs)[0];

  const highlights: string[] = [
    topBat
      ? `${topBat.name} top-scored with ${topBat.runs} (${topBat.balls} balls, ${topBat.fours}×4, ${topBat.sixes}×6).`
      : `${inn.battingTeam} struck ${inn.fours} fours and ${inn.sixes} sixes.`,
    topBowl && topBowl.wickets > 0
      ? `${topBowl.name} led the attack with ${topBowl.wickets}/${topBowl.runs} in ${topBowl.overs} overs.`
      : `${inn.bowlingTeam} conceded ${inn.extras} extras in ${inn.overs} overs.`,
    bigOver
      ? `Highest-scoring over: Over ${bigOver.over} yielded ${bigOver.runs} runs (${inn.powerplayRuns} in the powerplay).`
      : `Phase totals: PP ${inn.powerplayRuns}, Middle ${inn.middleRuns}, Death ${inn.deathRuns}.`,
  ];

  const summary = `${inn.battingTeam} posted ${inn.runs}/${inn.wickets} in ${inn.overs} overs (RR ${inn.runRate}) against ${inn.bowlingTeam}.`;
  return { summary, highlights };
}

export async function generateInningsSummary(
  snapshot: MatchSnapshotStats,
  innings: number,
): Promise<void> {
  const inn = snapshot.inningsBreakdown.find((i) => i.innings === innings);
  if (!inn) return;

  // Idempotency check
  const existing = await pool.query(
    `SELECT id FROM innings_summaries WHERE match_id = $1 AND cycle = $2 AND innings = $3`,
    [snapshot.matchId, snapshot.cycle, innings],
  );
  if ((existing.rowCount ?? 0) > 0) return;

  const fallback = deterministicSummary(snapshot, innings);
  let finalSummary = fallback.summary;
  let finalHighlights = fallback.highlights;

  const llmRaw = await callLlm({
    system:
      'Summarize a completed T20 cricket innings using ONLY the JSON provided. Return STRICT JSON: {"summary": "1 concise sentence", "highlights": ["bullet 1", "bullet 2", "bullet 3"]}. Never invent numbers.',
    user: JSON.stringify({
      innings: inn.innings,
      battingTeam: inn.battingTeam,
      bowlingTeam: inn.bowlingTeam,
      runs: inn.runs,
      wickets: inn.wickets,
      overs: inn.overs,
      runRate: inn.runRate,
      extras: inn.extras,
      fours: inn.fours,
      sixes: inn.sixes,
      powerplayRuns: inn.powerplayRuns,
      middleRuns: inn.middleRuns,
      deathRuns: inn.deathRuns,
      topBatters: [...inn.battingCard].sort((a, b) => b.runs - a.runs).slice(0, 3),
      topBowlers: [...inn.bowlingCard].sort((a, b) => b.wickets - a.wickets || a.runs - b.runs).slice(0, 3),
      highestOver: [...inn.overSummaries].sort((a, b) => b.runs - a.runs)[0] ?? null,
    }),
    maxTokens: 200,
    temperature: 0.25,
    timeoutMs: 4500,
    jsonMode: true,
  });

  if (llmRaw) {
    try {
      const parsed = JSON.parse(llmRaw) as { summary?: string; highlights?: string[] };
      if (
        typeof parsed.summary === 'string' &&
        Array.isArray(parsed.highlights) &&
        parsed.highlights.length === 3 &&
        parsed.highlights.every((h) => typeof h === 'string' && h.length > 4)
      ) {
        finalSummary = parsed.summary.trim();
        finalHighlights = parsed.highlights.map((h) => h.trim());
      }
    } catch {
      // keep deterministic fallback
    }
  }

  const inserted = await pool.query(
    `INSERT INTO innings_summaries (match_id, cycle, innings, summary, highlights)
     VALUES ($1, $2, $3, $4, $5::jsonb)
     ON CONFLICT (match_id, cycle, innings) DO NOTHING
     RETURNING innings, cycle, summary, highlights, created_at`,
    [snapshot.matchId, snapshot.cycle, innings, finalSummary, JSON.stringify(finalHighlights)],
  );

  if ((inserted.rowCount ?? 0) > 0) {
    const row = inserted.rows[0];
    await bus.publish(matchChannel(snapshot.matchId), {
      type: 'innings_summary',
      matchId: snapshot.matchId,
      summary: {
        innings: row.innings,
        cycle: row.cycle,
        summary: row.summary,
        highlights: row.highlights,
        createdAt: row.created_at,
      },
      ts: new Date().toISOString(),
    });
  }
}
