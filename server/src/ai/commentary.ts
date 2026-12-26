import { pool } from '../db/pool.js';
import { bus, matchChannel } from '../realtime/bus.js';
import type { BallEvent } from '../types.js';
import { callLlm } from './provider.js';

function deterministicBallCommentary(ball: BallEvent): string {
  const { batter, bowler, runs, extraType, wicket, wicketType, scoreboard, over, ballInOver } = ball;
  const ballStamp = `${over - 1}.${ballInOver}`;
  const score = `${scoreboard.runs}/${scoreboard.wickets}`;

  if (wicket) {
    const variants: Record<string, string> = {
      bowled: `Timber! ${bowler} beats ${batter} cleanly at ${ballStamp}, leaving ${scoreboard.battingTeam} at ${score}.`,
      caught: `In the air and taken! ${batter} falls caught off ${bowler}, ${scoreboard.battingTeam} now ${score}.`,
      lbw: `Trapped in front! ${bowler} pins ${batter} lbw and ${scoreboard.battingTeam} slip to ${score}.`,
      'run out': `Direct pressure pays off — ${batter} is run out! ${scoreboard.battingTeam} move to ${score}.`,
      stumped: `Sharp glovework! ${batter} is stumped off ${bowler}, bringing the score to ${score}.`,
    };
    return variants[wicketType ?? 'caught'] ?? `Wicket! ${batter} departs off ${bowler}, ${scoreboard.battingTeam} at ${score}.`;
  }

  if (extraType === 'wide') {
    return `Wide called against ${bowler}; ${ball.totalRuns} added and ${scoreboard.battingTeam} move to ${score}.`;
  }
  if (extraType === 'noball') {
    return `No-ball from ${bowler}! ${ball.totalRuns} off the delivery and a free hit coming up at ${score}.`;
  }
  if (runs === 6) {
    return `Launched for six! ${batter} clears the rope off ${bowler} to push ${scoreboard.battingTeam} to ${score}.`;
  }
  if (runs === 4) {
    return `Crisp boundary! ${batter} finds the fence for four off ${bowler}, taking the score to ${score}.`;
  }
  if (runs === 3) {
    return `Good running between the wickets as ${batter} collects three off ${bowler} (${score}).`;
  }
  if (runs === 2) {
    return `${batter} works ${bowler} into the gap and comes back quickly for two (${score}).`;
  }
  if (runs === 1) {
    return `Smart strike rotation: ${batter} picks up a single off ${bowler}, ${score} after ${scoreboard.overs} ov.`;
  }
  return `Dot ball from ${bowler} to ${batter}; pressure builds at ${score} (${scoreboard.overs} ov).`;
}

function validateGroundedCommentary(text: string, ball: BallEvent): boolean {
  if (!text || text.length < 8 || text.length > 220) return false;
  // Extract numbers and verify they all come from this exact ball / scoreboard context
  const allowed = new Set<string>([
    '0', '1', '2', '3', '4', '5', '6',
    String(ball.over),
    String(ball.over - 1),
    String(ball.ballInOver),
    String(ball.runs),
    String(ball.extras),
    String(ball.totalRuns),
    String(ball.scoreboard.runs),
    String(ball.scoreboard.wickets),
    String(ball.scoreboard.overs),
    String(ball.scoreboard.innings),
    String(ball.scoreboard.runRate),
    ...(ball.scoreboard.target !== null ? [String(ball.scoreboard.target)] : []),
    ...(ball.scoreboard.requiredRuns !== null ? [String(ball.scoreboard.requiredRuns)] : []),
  ]);
  const found = text.match(/\d+(?:\.\d+)?/g) ?? [];
  for (const num of found) {
    if (!allowed.has(num)) return false;
  }
  return true;
}

/**
 * Generates grounded one-line commentary asynchronously AFTER the ball is already
 * live on every WebSocket client — guarantees AI never blocks the live feed.
 */
export function enqueueBallCommentary(ball: BallEvent): void {
  setImmediate(() => {
    void generateAndPublishCommentary(ball);
  });
}

async function generateAndPublishCommentary(ball: BallEvent): Promise<void> {
  try {
    const ballFact = {
      innings: ball.innings,
      over: ball.over,
      ballInOver: ball.ballInOver,
      batter: ball.batter,
      bowler: ball.bowler,
      battingTeam: ball.battingTeam,
      bowlingTeam: ball.bowlingTeam,
      runsOffBat: ball.runs,
      extras: ball.extras,
      totalRuns: ball.totalRuns,
      extraType: ball.extraType,
      wicket: ball.wicket,
      wicketType: ball.wicketType,
      score: `${ball.scoreboard.runs}/${ball.scoreboard.wickets}`,
      overs: ball.scoreboard.overs,
      runRate: ball.scoreboard.runRate,
      target: ball.scoreboard.target,
      requiredRuns: ball.scoreboard.requiredRuns,
    };

    const llmText = await callLlm({
      system:
        'You are a crisp T20 cricket commentator. Write EXACTLY ONE lively sentence (max 24 words) describing only the ball JSON given. NEVER invent pitch details, distances in metres, ball speeds, crowd sizes, historical stats, or any number not in the JSON.',
      user: JSON.stringify(ballFact),
      maxTokens: 70,
      temperature: 0.35,
      timeoutMs: 3500,
    });

    const cleaned = llmText?.replace(/^["']|["']$/g, '').replace(/\s+/g, ' ').trim() ?? '';
    const commentary =
      cleaned && validateGroundedCommentary(cleaned, ball)
        ? cleaned
        : deterministicBallCommentary(ball);

    await pool.query(
      `UPDATE balls SET commentary = $1 WHERE match_id = $2 AND seq = $3`,
      [commentary, ball.matchId, ball.seq],
    );

    await bus.publish(matchChannel(ball.matchId), {
      type: 'commentary',
      matchId: ball.matchId,
      seq: ball.seq,
      commentary,
      source: cleaned && validateGroundedCommentary(cleaned, ball) ? 'ai' : 'grounded-template',
      ts: new Date().toISOString(),
    });
  } catch (err) {
    console.error('[commentary] failed for seq', ball.seq, (err as Error).message);
  }
}
