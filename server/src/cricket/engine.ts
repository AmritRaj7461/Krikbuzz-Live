import type {
  BallEvent,
  BatterLine,
  BowlerLine,
  ExtraType,
  FallOfWicket,
  MatchSnapshotStats,
  OverSummary,
  PredictionBucket,
  Scoreboard,
  TeamInfo,
  WicketType,
} from '../types.js';

export function formatOvers(legalBalls: number): string {
  const completed = Math.floor(legalBalls / 6);
  const rem = legalBalls % 6;
  return `${completed}.${rem}`;
}

export function calcRunRate(runs: number, legalBalls: number): number {
  if (legalBalls <= 0) return 0;
  return Number(((runs * 6) / legalBalls).toFixed(2));
}

export function runsToBucket(runs: number): PredictionBucket {
  if (runs <= 5) return '0-5';
  if (runs <= 10) return '6-10';
  return '11+';
}

export function scorePrediction(predicted: PredictionBucket, actualRuns: number): {
  actualBucket: PredictionBucket;
  points: number;
} {
  const order: PredictionBucket[] = ['0-5', '6-10', '11+'];
  const actualBucket = runsToBucket(actualRuns);
  const diff = Math.abs(order.indexOf(predicted) - order.indexOf(actualBucket));
  const points = diff === 0 ? 10 : diff === 1 ? 3 : 0;
  return { actualBucket, points };
}

export interface RawDeliveryInput {
  innings: number;
  over: number; // 1-indexed
  ballInOver: number;
  label: string;
  isLegal: boolean;
  runs: number;
  extras: number;
  totalRuns: number;
  extraType: ExtraType;
  wicket: boolean;
  wicketType: WicketType;
  batter: string;
  nonStriker: string;
  bowler: string;
  battingTeam: string;
  bowlingTeam: string;
}

export interface MatchEngineState {
  innings: number;
  battingTeam: TeamInfo;
  bowlingTeam: TeamInfo;
  runs: number;
  wickets: number;
  legalBalls: number;
  target: number | null;
  freeHit: boolean;
  strikerIdx: number;
  nonStrikerIdx: number;
  nextBatterIdx: number;
  currentBowlerIdx: number;
  lastBowlerIdx: number;
  firstInningsScore: { team: string; runs: number; wickets: number; overs: string } | null;
  thisOver: string[];
  totalOvers: number;
  inningsComplete: boolean;
  matchComplete: boolean;
  resultText: string | null;
}

export function createInitialEngineState(
  teamA: TeamInfo,
  teamB: TeamInfo,
  totalOvers = 20,
): MatchEngineState {
  return {
    innings: 1,
    battingTeam: teamA,
    bowlingTeam: teamB,
    runs: 0,
    wickets: 0,
    legalBalls: 0,
    target: null,
    freeHit: false,
    strikerIdx: 0,
    nonStrikerIdx: 1,
    nextBatterIdx: 2,
    currentBowlerIdx: 0,
    lastBowlerIdx: -1,
    firstInningsScore: null,
    thisOver: [],
    totalOvers,
    inningsComplete: false,
    matchComplete: false,
    resultText: null,
  };
}

export function computeBallOutcomeLabel(
  runs: number,
  extraType: ExtraType,
  wicket: boolean,
): string {
  if (wicket) return 'W';
  if (extraType === 'wide') return runs > 0 ? `Wd+${runs}` : 'Wd';
  if (extraType === 'noball') return runs > 0 ? `Nb+${runs}` : 'Nb';
  return String(runs);
}

/**
 * Compute full live batting/bowling cards, phase splits, fall of wickets, and
 * scoreboard directly from a chronologically ordered array of balls (current cycle).
 */
export function computeMatchSnapshot(
  matchId: string,
  title: string,
  cycle: number,
  status: string,
  totalOvers: number,
  teamA: TeamInfo,
  teamB: TeamInfo,
  balls: BallEvent[],
): MatchSnapshotStats {
  const byInnings = new Map<number, BallEvent[]>();
  for (const b of balls) {
    const arr = byInnings.get(b.innings) ?? [];
    arr.push(b);
    byInnings.set(b.innings, arr);
  }

  const inningsBreakdown: MatchSnapshotStats['inningsBreakdown'] = [];
  let topScorer: MatchSnapshotStats['topScorer'] = null;
  let topWicketTaker: MatchSnapshotStats['topWicketTaker'] = null;
  let totalFours = 0;
  let totalSixes = 0;

  for (const inningsNum of [1, 2]) {
    const innBalls = byInnings.get(inningsNum) ?? [];
    if (innBalls.length === 0 && inningsNum === 2) continue;

    const battingTeam = inningsNum === 1 ? teamA : teamB;
    const bowlingTeam = inningsNum === 1 ? teamB : teamA;

    const batters = new Map<string, BatterLine>();
    const bowlers = new Map<string, BowlerLine>();
    const fow: FallOfWicket[] = [];
    const oversMap = new Map<number, OverSummary>();

    let runs = 0;
    let wickets = 0;
    let legalBalls = 0;
    let extras = 0;
    let fours = 0;
    let sixes = 0;
    let dots = 0;
    let powerplayRuns = 0;
    let middleRuns = 0;
    let deathRuns = 0;

    const ensureBatter = (name: string): BatterLine => {
      let line = batters.get(name);
      if (!line) {
        line = {
          name,
          runs: 0,
          balls: 0,
          fours: 0,
          sixes: 0,
          strikeRate: 0,
          isOut: false,
          dismissal: null,
        };
        batters.set(name, line);
      }
      return line;
    };

    const ensureBowler = (name: string): BowlerLine => {
      let line = bowlers.get(name);
      if (!line) {
        line = {
          name,
          overs: '0.0',
          legalBalls: 0,
          runs: 0,
          wickets: 0,
          wides: 0,
          noBalls: 0,
          economy: 0,
        };
        bowlers.set(name, line);
      }
      return line;
    };

    for (const b of innBalls) {
      runs += b.totalRuns;
      extras += b.extras;

      if (b.over <= 6) powerplayRuns += b.totalRuns;
      else if (b.over <= 15) middleRuns += b.totalRuns;
      else deathRuns += b.totalRuns;

      const bat = ensureBatter(b.batter);
      const bowl = ensureBowler(b.bowler);

      if (b.extraType !== 'wide') {
        bat.balls += 1;
        bat.runs += b.runs;
        if (b.runs === 4) {
          bat.fours += 1;
          fours += 1;
          totalFours += 1;
        } else if (b.runs === 6) {
          bat.sixes += 1;
          sixes += 1;
          totalSixes += 1;
        }
      }

      if (b.isLegal && b.totalRuns === 0 && !b.wicket) {
        dots += 1;
      }

      bowl.runs += b.totalRuns;
      if (b.extraType === 'wide') bowl.wides += 1;
      if (b.extraType === 'noball') bowl.noBalls += 1;
      if (b.isLegal) {
        legalBalls += 1;
        bowl.legalBalls += 1;
      }

      if (b.wicket) {
        wickets += 1;
        bat.isOut = true;
        bat.dismissal = `${b.wicketType ?? 'out'} b ${b.bowler}`;
        if (b.wicketType !== 'run out') {
          bowl.wickets += 1;
        }
        fow.push({
          wicketNumber: wickets,
          score: runs,
          overs: formatOvers(legalBalls),
          batter: b.batter,
          bowler: b.bowler,
          wicketType: b.wicketType,
          innings: inningsNum,
        });
      }

      let ov = oversMap.get(b.over);
      if (!ov) {
        ov = {
          innings: inningsNum,
          over: b.over,
          runs: 0,
          wickets: 0,
          legalBalls: 0,
          isComplete: false,
          balls: [],
          bowler: b.bowler,
        };
        oversMap.set(b.over, ov);
      }
      ov.runs += b.totalRuns;
      if (b.wicket) ov.wickets += 1;
      if (b.isLegal) ov.legalBalls += 1;
      if (ov.legalBalls >= 6) ov.isComplete = true;
      ov.balls.push(b.label);
    }

    const battingCard = Array.from(batters.values()).map((line) => ({
      ...line,
      strikeRate: line.balls > 0 ? Number(((line.runs / line.balls) * 100).toFixed(1)) : 0,
    }));

    const bowlingCard = Array.from(bowlers.values()).map((line) => ({
      ...line,
      overs: formatOvers(line.legalBalls),
      economy: line.legalBalls > 0 ? Number(((line.runs * 6) / line.legalBalls).toFixed(2)) : 0,
    }));

    for (const line of battingCard) {
      if (
        !topScorer ||
        line.runs > topScorer.runs ||
        (line.runs === topScorer.runs && line.balls < topScorer.balls)
      ) {
        topScorer = {
          name: line.name,
          runs: line.runs,
          balls: line.balls,
          team: battingTeam.name,
          innings: inningsNum,
        };
      }
    }

    for (const line of bowlingCard) {
      if (
        line.wickets > 0 &&
        (!topWicketTaker ||
          line.wickets > topWicketTaker.wickets ||
          (line.wickets === topWicketTaker.wickets && line.runs < topWicketTaker.runs))
      ) {
        topWicketTaker = {
          name: line.name,
          wickets: line.wickets,
          runs: line.runs,
          overs: line.overs,
          team: bowlingTeam.name,
          innings: inningsNum,
        };
      }
    }

    const overSummaries = Array.from(oversMap.values()).sort((a, b) => a.over - b.over);

    inningsBreakdown.push({
      innings: inningsNum,
      battingTeam: battingTeam.name,
      bowlingTeam: bowlingTeam.name,
      runs,
      wickets,
      overs: formatOvers(legalBalls),
      legalBalls,
      runRate: calcRunRate(runs, legalBalls),
      extras,
      fours,
      sixes,
      dots,
      powerplayRuns,
      middleRuns,
      deathRuns,
      battingCard,
      bowlingCard,
      fallOfWickets: fow,
      overSummaries,
    });
  }

  const lastBall = balls[balls.length - 1] ?? null;
  let scoreboard: Scoreboard;
  if (lastBall) {
    scoreboard = { ...lastBall.scoreboard };
  } else {
    scoreboard = {
      innings: 1,
      battingTeam: teamA.name,
      bowlingTeam: teamB.name,
      runs: 0,
      wickets: 0,
      legalBalls: 0,
      overs: '0.0',
      runRate: 0,
      target: null,
      requiredRuns: null,
      requiredRate: null,
      ballsRemaining: totalOvers * 6,
      freeHit: false,
      thisOver: [],
      currentOverNumber: 1,
      nextPredictableOver: 1,
      currentOverStarted: false,
      inningsComplete: false,
      matchComplete: false,
      resultText: null,
      striker: null,
      nonStriker: null,
      currentBowler: null,
      firstInningsScore: null,
    };
  }

  // Enrich active batters/bowler from full computed cards
  const activeInn = inningsBreakdown.find((i) => i.innings === scoreboard.innings);
  if (activeInn && lastBall) {
    const batLine = activeInn.battingCard.find((b) => b.name === lastBall.batter) ?? null;
    const nsLine = activeInn.battingCard.find((b) => b.name === lastBall.nonStriker) ?? null;
    const bowlLine = activeInn.bowlingCard.find((b) => b.name === lastBall.bowler) ?? null;
    if (batLine && scoreboard.striker) {
      scoreboard.striker = { ...batLine, onStrike: true };
    }
    if (nsLine && scoreboard.nonStriker) {
      scoreboard.nonStriker = { ...nsLine, onStrike: false };
    }
    if (bowlLine) {
      scoreboard.currentBowler = { ...bowlLine, isCurrent: true };
    }
  }

  return {
    matchId,
    title,
    cycle,
    status,
    totalOvers,
    scoreboard,
    inningsBreakdown,
    topScorer,
    topWicketTaker,
    totalBoundaries: { fours: totalFours, sixes: totalSixes },
    lastFiveBalls: balls.slice(-5).map((b) => ({
      seq: b.seq,
      label: b.label,
      over: formatOvers(Math.max(0, (b.over - 1) * 6 + b.ballInOver)),
      batter: b.batter,
      bowler: b.bowler,
      totalRuns: b.totalRuns,
      wicket: b.wicket,
    })),
    latestSeq: lastBall?.seq ?? 0,
  };
}
