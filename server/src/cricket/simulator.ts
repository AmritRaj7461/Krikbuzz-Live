import { enqueueBallCommentary } from '../ai/commentary.js';
import { generateInningsSummary } from '../ai/summary.js';
import { config } from '../config.js';
import { pool } from '../db/pool.js';
import { scoreOverPredictions } from '../predictions/service.js';
import { bus, matchChannel } from '../realtime/bus.js';
import { sendWicketPushAlerts } from '../realtime/push.js';
import { rowToBallEvent } from '../realtime/wsHub.js';
import type {
  BallEvent,
  ExtraType,
  MatchSnapshotStats,
  Scoreboard,
  TeamInfo,
  WicketType,
} from '../types.js';
import {
  calcRunRate,
  computeBallOutcomeLabel,
  computeMatchSnapshot,
  formatOvers,
} from './engine.js';

export type ForcedOutcome = '0' | '1' | '2' | '3' | '4' | '6' | 'W' | 'wide' | 'noball';

interface MatchRow {
  id: string;
  title: string;
  team_a: TeamInfo;
  team_b: TeamInfo;
  status: string;
  current_innings: number;
  total_overs: number;
  last_seq: number;
  cycle: number;
  target: number | null;
  simulator_running: boolean;
}

const WICKET_TYPES: Exclude<WicketType, null>[] = [
  'caught',
  'bowled',
  'lbw',
  'caught',
  'run out',
  'stumped',
];

function pickRandomOutcome(freeHit: boolean, overNumber: number, wickets: number): {
  runs: number;
  extraType: ExtraType;
  wicket: boolean;
  wicketType: WicketType;
} {
  const isPowerplay = overNumber <= 6;
  const isDeath = overNumber >= 16;
  const r = Math.random();

  if (r < 0.035) return { runs: 0, extraType: 'wide', wicket: false, wicketType: null };
  if (r < 0.05) return { runs: 0, extraType: 'noball', wicket: false, wicketType: null };

  const wicketProb = freeHit ? 0.008 : wickets >= 7 ? 0.045 : isDeath ? 0.075 : 0.052;
  if (r < 0.05 + wicketProb) {
    const wt: WicketType = freeHit
      ? 'run out'
      : WICKET_TYPES[Math.floor(Math.random() * WICKET_TYPES.length)];
    return { runs: 0, extraType: null, wicket: true, wicketType: wt };
  }

  const p = Math.random();
  if (isDeath) {
    if (p < 0.2) return { runs: 0, extraType: null, wicket: false, wicketType: null };
    if (p < 0.45) return { runs: 1, extraType: null, wicket: false, wicketType: null };
    if (p < 0.58) return { runs: 2, extraType: null, wicket: false, wicketType: null };
    if (p < 0.6) return { runs: 3, extraType: null, wicket: false, wicketType: null };
    if (p < 0.8) return { runs: 4, extraType: null, wicket: false, wicketType: null };
    return { runs: 6, extraType: null, wicket: false, wicketType: null };
  }
  if (isPowerplay) {
    if (p < 0.34) return { runs: 0, extraType: null, wicket: false, wicketType: null };
    if (p < 0.6) return { runs: 1, extraType: null, wicket: false, wicketType: null };
    if (p < 0.69) return { runs: 2, extraType: null, wicket: false, wicketType: null };
    if (p < 0.71) return { runs: 3, extraType: null, wicket: false, wicketType: null };
    if (p < 0.9) return { runs: 4, extraType: null, wicket: false, wicketType: null };
    return { runs: 6, extraType: null, wicket: false, wicketType: null };
  }
  if (p < 0.3) return { runs: 0, extraType: null, wicket: false, wicketType: null };
  if (p < 0.67) return { runs: 1, extraType: null, wicket: false, wicketType: null };
  if (p < 0.8) return { runs: 2, extraType: null, wicket: false, wicketType: null };
  if (p < 0.82) return { runs: 3, extraType: null, wicket: false, wicketType: null };
  if (p < 0.93) return { runs: 4, extraType: null, wicket: false, wicketType: null };
  return { runs: 6, extraType: null, wicket: false, wicketType: null };
}

function parseForcedOutcome(outcome: ForcedOutcome): {
  runs: number;
  extraType: ExtraType;
  wicket: boolean;
  wicketType: WicketType;
} {
  switch (outcome) {
    case 'wide':
      return { runs: 0, extraType: 'wide', wicket: false, wicketType: null };
    case 'noball':
      return { runs: 0, extraType: 'noball', wicket: false, wicketType: null };
    case 'W':
      return { runs: 0, extraType: null, wicket: true, wicketType: 'caught' };
    default:
      return { runs: Number(outcome), extraType: null, wicket: false, wicketType: null };
  }
}

export async function getMatchRow(matchId: string): Promise<MatchRow | null> {
  const res = await pool.query(`SELECT * FROM matches WHERE id = $1`, [matchId]);
  if (!res.rowCount) return null;
  return res.rows[0] as MatchRow;
}

export async function getCycleBalls(matchId: string, cycle: number): Promise<BallEvent[]> {
  const res = await pool.query(
    `SELECT seq, match_id, cycle, innings, over_number, ball_in_over, label, is_legal,
            runs, extras, total_runs, extra_type, wicket, wicket_type, batter, non_striker,
            bowler, batting_team, bowling_team, scoreboard_json, commentary, created_at
     FROM balls
     WHERE match_id = $1 AND cycle = $2
     ORDER BY seq ASC`,
    [matchId, cycle],
  );
  return res.rows.map(rowToBallEvent);
}

export async function getMatchSnapshot(matchId: string): Promise<MatchSnapshotStats | null> {
  const match = await getMatchRow(matchId);
  if (!match) return null;
  const balls = await getCycleBalls(matchId, match.cycle);
  return computeMatchSnapshot(
    match.id,
    match.title,
    match.cycle,
    match.status,
    match.total_overs,
    match.team_a,
    match.team_b,
    balls,
  );
}

function resolveNextCreaseState(
  inningsBalls: BallEvent[],
  battingTeam: TeamInfo,
  bowlingTeam: TeamInfo,
): {
  striker: string;
  nonStriker: string;
  bowler: string;
  freeHit: boolean;
  runs: number;
  wickets: number;
  legalBalls: number;
  overNumber: number;
  thisOverLabels: string[];
} {
  let strikerIdx = 0;
  let nonStrikerIdx = 1;
  let nextBatterIdx = 2;
  let bowlerIdx = 0;
  let freeHit = false;
  let runs = 0;
  let wickets = 0;
  let legalBalls = 0;
  let thisOverLabels: string[] = [];

  for (const b of inningsBalls) {
    runs += b.totalRuns;
    if (b.wicket) {
      wickets += 1;
      if (nextBatterIdx < battingTeam.players.length) {
        strikerIdx = nextBatterIdx;
        nextBatterIdx += 1;
      }
    } else if (b.runs % 2 === 1) {
      const tmp = strikerIdx;
      strikerIdx = nonStrikerIdx;
      nonStrikerIdx = tmp;
    }

    if (b.isLegal) {
      legalBalls += 1;
      thisOverLabels.push(b.label);
      if (legalBalls % 6 === 0) {
        // End of over: swap strike and rotate bowler
        const tmp = strikerIdx;
        strikerIdx = nonStrikerIdx;
        nonStrikerIdx = tmp;
        bowlerIdx = (bowlerIdx + 1) % bowlingTeam.bowlers.length;
        thisOverLabels = [];
      }
    } else {
      thisOverLabels.push(b.label);
    }

    freeHit = b.extraType === 'noball';
  }

  return {
    striker: battingTeam.players[strikerIdx] ?? battingTeam.players[0],
    nonStriker: battingTeam.players[nonStrikerIdx] ?? battingTeam.players[1],
    bowler: bowlingTeam.bowlers[bowlerIdx] ?? bowlingTeam.bowlers[0],
    freeHit,
    runs,
    wickets,
    legalBalls,
    overNumber: Math.floor(legalBalls / 6) + 1,
    thisOverLabels,
  };
}

let pauseUntilMs = 0;
let stepMutex: Promise<unknown> = Promise.resolve();

/**
 * Bowl and persist a single delivery atomically with a strictly increasing seq.
 * Guarantees:
 *  - seq never resets when the demo match loops to a new cycle
 *  - ball is broadcast over WS/Redis BEFORE AI commentary runs
 *  - over completion triggers idempotent prediction scoring
 *  - innings completion triggers G2 AI innings summary
 *  - wickets trigger Bonus Web Push alerts
 */
export async function bowlNextBall(
  matchId: string,
  forcedOutcome?: ForcedOutcome,
): Promise<BallEvent | null> {
  // Serialize concurrent steps within the same instance
  const run = async (): Promise<BallEvent | null> => {
    const match = await getMatchRow(matchId);
    if (!match) return null;

    let cycle = match.cycle;
    let innings = match.current_innings;
    let target = match.target;
    let cycleBalls = await getCycleBalls(matchId, cycle);

    // If match was already completed, seamlessly roll into a new cycle while keeping seq rising forever
    if (match.status === 'completed') {
      cycle += 1;
      innings = 1;
      target = null;
      cycleBalls = [];
      await pool.query(
        `UPDATE matches
         SET cycle = $1, current_innings = 1, target = NULL, status = 'live', updated_at = NOW()
         WHERE id = $2`,
        [cycle, matchId],
      );
    }

    const firstInnBalls = cycleBalls.filter((b) => b.innings === 1);
    const secondInnBalls = cycleBalls.filter((b) => b.innings === 2);
    const firstInnComplete =
      innings === 2 ||
      firstInnBalls.filter((b) => b.isLegal).length >= match.total_overs * 6 ||
      firstInnBalls.filter((b) => b.wicket).length >= 10;

    if (innings === 1 && firstInnComplete && firstInnBalls.length > 0) {
      innings = 2;
      target = firstInnBalls.reduce((sum, b) => sum + b.totalRuns, 0) + 1;
      await pool.query(
        `UPDATE matches SET current_innings = 2, target = $1, status = 'live', updated_at = NOW() WHERE id = $2`,
        [target, matchId],
      );
    }

    const activeBalls = innings === 1 ? firstInnBalls : secondInnBalls;
    const battingTeam = innings === 1 ? match.team_a : match.team_b;
    const bowlingTeam = innings === 1 ? match.team_b : match.team_a;

    const crease = resolveNextCreaseState(activeBalls, battingTeam, bowlingTeam);
    const overNumber = Math.min(match.total_overs, crease.overNumber);
    const pick = forcedOutcome
      ? parseForcedOutcome(forcedOutcome)
      : pickRandomOutcome(crease.freeHit, overNumber, crease.wickets);

    const isLegal = pick.extraType === null;
    const extras = pick.extraType ? 1 : 0;
    const totalRuns = pick.runs + extras;
    const label = computeBallOutcomeLabel(pick.runs, pick.extraType, pick.wicket);

    const newLegalBalls = crease.legalBalls + (isLegal ? 1 : 0);
    const ballInOver = isLegal
      ? ((crease.legalBalls % 6) + 1)
      : Math.max(1, (crease.legalBalls % 6) + 1);
    const newRuns = crease.runs + totalRuns;
    const newWickets = crease.wickets + (pick.wicket ? 1 : 0);
    const overEnded = isLegal && newLegalBalls % 6 === 0;

    const targetHit = innings === 2 && target !== null && newRuns >= target;
    const oversDone = newLegalBalls >= match.total_overs * 6;
    const allOut = newWickets >= 10;
    const inningsComplete = targetHit || oversDone || allOut;
    const matchComplete = innings === 2 && inningsComplete;

    let resultText: string | null = null;
    if (matchComplete && target !== null) {
      if (newRuns >= target) {
        resultText = `${battingTeam.name} won by ${10 - newWickets} wickets`;
      } else if (newRuns === target - 1) {
        resultText = 'Match tied!';
      } else {
        resultText = `${bowlingTeam.name} won by ${target - 1 - newRuns} runs`;
      }
    }

    const firstInnSummary =
      innings === 2 && firstInnBalls.length > 0
        ? {
            team: match.team_a.name,
            runs: firstInnBalls.reduce((s, b) => s + b.totalRuns, 0),
            wickets: firstInnBalls.filter((b) => b.wicket).length,
            overs: formatOvers(firstInnBalls.filter((b) => b.isLegal).length),
          }
        : null;

    const ballsRemaining = Math.max(0, match.total_overs * 6 - newLegalBalls);
    const requiredRuns =
      innings === 2 && target !== null ? Math.max(0, target - newRuns) : null;
    const requiredRate =
      requiredRuns !== null && ballsRemaining > 0
        ? Number(((requiredRuns * 6) / ballsRemaining).toFixed(2))
        : null;

    const currentOverNumber = inningsComplete
      ? Math.min(match.total_overs, overNumber)
      : overEnded
        ? Math.min(match.total_overs, overNumber + 1)
        : overNumber;

    const nextPredictableOver = inningsComplete
      ? match.total_overs + 1
      : overEnded
        ? overNumber + 1
        : overNumber + 1;

    const updatedThisOver = [...crease.thisOverLabels, label];

    const tempScoreboard: Scoreboard = {
      innings,
      battingTeam: battingTeam.name,
      bowlingTeam: bowlingTeam.name,
      runs: newRuns,
      wickets: newWickets,
      legalBalls: newLegalBalls,
      overs: formatOvers(newLegalBalls),
      runRate: calcRunRate(newRuns, newLegalBalls),
      target,
      requiredRuns,
      requiredRate,
      ballsRemaining,
      freeHit: pick.extraType === 'noball',
      thisOver: updatedThisOver,
      currentOverNumber,
      nextPredictableOver,
      currentOverStarted: !overEnded && !inningsComplete,
      inningsComplete,
      matchComplete,
      resultText,
      striker: {
        name: crease.striker,
        runs: 0,
        balls: 0,
        fours: 0,
        sixes: 0,
        strikeRate: 0,
        isOut: pick.wicket,
        dismissal: pick.wicket ? `${pick.wicketType ?? 'out'} b ${crease.bowler}` : null,
        onStrike: true,
      },
      nonStriker: {
        name: crease.nonStriker,
        runs: 0,
        balls: 0,
        fours: 0,
        sixes: 0,
        strikeRate: 0,
        isOut: false,
        dismissal: null,
        onStrike: false,
      },
      currentBowler: {
        name: crease.bowler,
        overs: '0.0',
        legalBalls: 0,
        runs: 0,
        wickets: 0,
        wides: 0,
        noBalls: 0,
        economy: 0,
        isCurrent: true,
      },
      firstInningsScore: firstInnSummary,
    };

    // Atomic sequence increment + insert inside one DB transaction
    const client = await pool.connect();
    let insertedBall: BallEvent;
    try {
      await client.query('BEGIN');
      const seqRes = await client.query(
        `UPDATE matches
         SET last_seq = last_seq + 1,
             current_innings = $1,
             target = $2,
             status = $3,
             updated_at = NOW()
         WHERE id = $4
         RETURNING last_seq`,
        [
          innings,
          target,
          matchComplete ? 'completed' : inningsComplete ? 'innings_break' : 'live',
          matchId,
        ],
      );
      const seq = Number(seqRes.rows[0].last_seq);

      const provisionalBall: BallEvent = {
        type: 'ball',
        seq,
        matchId,
        cycle,
        innings,
        over: overNumber,
        ballInOver,
        label,
        isLegal,
        runs: pick.runs,
        extras,
        totalRuns,
        extraType: pick.extraType,
        wicket: pick.wicket,
        wicketType: pick.wicketType,
        batter: crease.striker,
        nonStriker: crease.nonStriker,
        bowler: crease.bowler,
        battingTeam: battingTeam.name,
        bowlingTeam: bowlingTeam.name,
        scoreboard: tempScoreboard,
        commentary: null,
        ts: new Date().toISOString(),
      };

      // Compute exact enriched batter/bowler lines so scoreboard is exact to the ball
      const snapshot = computeMatchSnapshot(
        match.id,
        match.title,
        cycle,
        matchComplete ? 'completed' : 'live',
        match.total_overs,
        match.team_a,
        match.team_b,
        [...cycleBalls, provisionalBall],
      );
      provisionalBall.scoreboard = {
        ...tempScoreboard,
        striker: snapshot.scoreboard.striker,
        nonStriker: snapshot.scoreboard.nonStriker,
        currentBowler: snapshot.scoreboard.currentBowler,
      };

      const insertRes = await client.query(
        `INSERT INTO balls (
           match_id, seq, cycle, innings, over_number, ball_in_over, label, is_legal,
           runs, extras, total_runs, extra_type, wicket, wicket_type, batter, non_striker,
           bowler, batting_team, bowling_team, scoreboard_json, commentary
         ) VALUES (
           $1, $2, $3, $4, $5, $6, $7, $8,
           $9, $10, $11, $12, $13, $14, $15, $16,
           $17, $18, $19, $20::jsonb, NULL
         )
         RETURNING seq, match_id, cycle, innings, over_number, ball_in_over, label, is_legal,
                   runs, extras, total_runs, extra_type, wicket, wicket_type, batter, non_striker,
                   bowler, batting_team, bowling_team, scoreboard_json, commentary, created_at`,
        [
          matchId,
          seq,
          cycle,
          innings,
          overNumber,
          ballInOver,
          label,
          isLegal,
          pick.runs,
          extras,
          totalRuns,
          pick.extraType,
          pick.wicket,
          pick.wicketType,
          crease.striker,
          crease.nonStriker,
          crease.bowler,
          battingTeam.name,
          bowlingTeam.name,
          JSON.stringify(provisionalBall.scoreboard),
        ],
      );
      await client.query('COMMIT');
      insertedBall = rowToBallEvent(insertRes.rows[0]);
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }

    // 1. IMMEDIATE WS/Redis fan-out (pre-serialized once — NEVER waits for AI!)
    await bus.publishRaw(matchChannel(matchId), JSON.stringify(insertedBall));

    // 2. Async non-blocking M6a AI commentary
    enqueueBallCommentary(insertedBall);

    // 3. Score predictions idempotently when an over finishes (or innings ends early)
    if (overEnded || inningsComplete) {
      void scoreOverPredictions(matchId, cycle, innings, overNumber).catch((err) =>
        console.error('[predictions] scoreOverPredictions error:', err),
      );
    }

    // 4. Bonus: Web Push notification on wickets
    if (insertedBall.wicket) {
      void sendWicketPushAlerts(insertedBall);
    }

    // 5. G2: AI innings summary with 3 highlights when an innings concludes
    if (inningsComplete) {
      pauseUntilMs = Date.now() + (matchComplete ? 12_000 : 6_000);
      void (async () => {
        const snap = await getMatchSnapshot(matchId);
        if (snap) {
          await generateInningsSummary(snap, innings);
        }
      })().catch((err) => console.error('[summary] generation error:', err));
    }

    return insertedBall;
  };

  const next = stepMutex.then(run, run);
  stepMutex = next.catch(() => undefined);
  return next;
}

export async function resetMatchCycle(matchId: string): Promise<void> {
  await pool.query(
    `UPDATE matches
     SET cycle = cycle + 1,
         current_innings = 1,
         target = NULL,
         status = 'live',
         updated_at = NOW()
     WHERE id = $1`,
    [matchId],
  );
  pauseUntilMs = 0;
  await bus.publish(matchChannel(matchId), {
    type: 'match_reset',
    matchId,
    ts: new Date().toISOString(),
  });
}

let simTimer: NodeJS.Timeout | null = null;

export function startSimulatorLoop(): void {
  if (!config.simulatorEnabled) {
    console.log('[simulator] Disabled via SIMULATOR_ENABLED=false');
    return;
  }

  console.log(
    `[simulator] Starting loop for "${config.simulatorMatchId}" every ${config.simulatorIntervalMs}ms (${config.instanceId})`,
  );

  const tick = async (): Promise<void> => {
    try {
      if (Date.now() < pauseUntilMs) return;
      const isLeader = await bus.tryAcquireLeader(
        `krikbuzz:leader:sim:${config.simulatorMatchId}`,
        Math.max(6000, config.simulatorIntervalMs * 3),
      );
      if (!isLeader) return;

      const match = await getMatchRow(config.simulatorMatchId);
      if (!match || !match.simulator_running) return;

      await bowlNextBall(config.simulatorMatchId);
    } catch (err) {
      console.error('[simulator] tick error:', (err as Error).message);
    }
  };

  // Emit one quick initial ball if match has zero balls so UI feels alive right away
  void (async () => {
    const match = await getMatchRow(config.simulatorMatchId);
    if (match && match.last_seq === 0 && match.simulator_running) {
      const isLeader = await bus.tryAcquireLeader(
        `krikbuzz:leader:sim:${config.simulatorMatchId}`,
        6000,
      );
      if (isLeader) {
        await bowlNextBall(config.simulatorMatchId);
      }
    }
  })();

  simTimer = setInterval(() => {
    void tick();
  }, config.simulatorIntervalMs);
}

export function stopSimulatorLoop(): void {
  if (simTimer) {
    clearInterval(simTimer);
    simTimer = null;
  }
}
