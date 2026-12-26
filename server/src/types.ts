export type UserRole = 'fan' | 'admin';

export interface PublicUser {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  createdAt?: string;
}

export interface TeamInfo {
  code: string;
  name: string;
  shortName: string;
  color: string;
  players: string[];
  bowlers: string[];
}

export type PredictionBucket = '0-5' | '6-10' | '11+';
export type ExtraType = 'wide' | 'noball' | null;
export type WicketType = 'bowled' | 'caught' | 'lbw' | 'run out' | 'stumped' | null;

export interface BatterLine {
  name: string;
  runs: number;
  balls: number;
  fours: number;
  sixes: number;
  strikeRate: number;
  isOut: boolean;
  dismissal: string | null;
  onStrike?: boolean;
}

export interface BowlerLine {
  name: string;
  overs: string;
  legalBalls: number;
  runs: number;
  wickets: number;
  wides: number;
  noBalls: number;
  economy: number;
  isCurrent?: boolean;
}

export interface FallOfWicket {
  wicketNumber: number;
  score: number;
  overs: string;
  batter: string;
  bowler: string;
  wicketType: WicketType;
  innings: number;
}

export interface OverSummary {
  innings: number;
  over: number; // 1-indexed (over 1 = balls 0.1..0.6)
  runs: number;
  wickets: number;
  legalBalls: number;
  isComplete: boolean;
  balls: string[];
  bowler: string;
}

export interface Scoreboard {
  innings: number;
  battingTeam: string;
  bowlingTeam: string;
  runs: number;
  wickets: number;
  legalBalls: number;
  overs: string; // e.g. "7.3"
  runRate: number;
  target: number | null;
  requiredRuns: number | null;
  requiredRate: number | null;
  ballsRemaining: number;
  freeHit: boolean;
  thisOver: string[];
  currentOverNumber: number; // 1-indexed over currently in progress (or next to start)
  nextPredictableOver: number;
  currentOverStarted: boolean;
  inningsComplete: boolean;
  matchComplete: boolean;
  resultText: string | null;
  striker: BatterLine | null;
  nonStriker: BatterLine | null;
  currentBowler: BowlerLine | null;
  firstInningsScore: { team: string; runs: number; wickets: number; overs: string } | null;
}

export interface BallEvent {
  type: 'ball';
  seq: number;
  matchId: string;
  cycle: number;
  innings: number;
  over: number; // 1-indexed
  ballInOver: number; // 1..6 for legal balls, else current legal ball count
  label: string; // "0", "1", "4", "6", "W", "Wd", "Nb"
  isLegal: boolean;
  runs: number; // runs off the bat (or total bat runs on delivery)
  extras: number; // wide/no-ball penalty runs
  totalRuns: number; // runs + extras
  extraType: ExtraType;
  wicket: boolean;
  wicketType: WicketType;
  batter: string;
  nonStriker: string;
  bowler: string;
  battingTeam: string;
  bowlingTeam: string;
  scoreboard: Scoreboard;
  commentary: string | null;
  ts: string;
}

export interface MatchSnapshotStats {
  matchId: string;
  title: string;
  cycle: number;
  status: string;
  totalOvers: number;
  scoreboard: Scoreboard;
  inningsBreakdown: Array<{
    innings: number;
    battingTeam: string;
    bowlingTeam: string;
    runs: number;
    wickets: number;
    overs: string;
    legalBalls: number;
    runRate: number;
    extras: number;
    fours: number;
    sixes: number;
    dots: number;
    powerplayRuns: number;
    middleRuns: number;
    deathRuns: number;
    battingCard: BatterLine[];
    bowlingCard: BowlerLine[];
    fallOfWickets: FallOfWicket[];
    overSummaries: OverSummary[];
  }>;
  topScorer: { name: string; runs: number; balls: number; team: string; innings: number } | null;
  topWicketTaker: { name: string; wickets: number; runs: number; overs: string; team: string; innings: number } | null;
  totalBoundaries: { fours: number; sixes: number };
  lastFiveBalls: Array<{ seq: number; label: string; over: string; batter: string; bowler: string; totalRuns: number; wicket: boolean }>;
  latestSeq: number;
}

export interface InningsSummaryRecord {
  innings: number;
  cycle: number;
  summary: string;
  highlights: string[];
  createdAt: string;
}
