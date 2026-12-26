export type ThemeMode = 'midnight' | 'india' | 'pitch';
export type UserRole = 'fan' | 'admin';
export type PredictionBucket = '0-5' | '6-10' | '11+';
export type TabKey = 'live' | 'predict' | 'chat' | 'ask' | 'admin';

export interface User {
  id: string;
  email: string;
  name: string;
  role: UserRole;
}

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

export interface Scoreboard {
  innings: number;
  battingTeam: string;
  bowlingTeam: string;
  runs: number;
  wickets: number;
  legalBalls: number;
  overs: string;
  runRate: number;
  target: number | null;
  requiredRuns: number | null;
  requiredRate: number | null;
  ballsRemaining: number;
  freeHit: boolean;
  thisOver: string[];
  currentOverNumber: number;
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
  over: number;
  ballInOver: number;
  label: string;
  isLegal: boolean;
  runs: number;
  extras: number;
  totalRuns: number;
  extraType: 'wide' | 'noball' | null;
  wicket: boolean;
  wicketType: string | null;
  batter: string;
  nonStriker: string;
  bowler: string;
  battingTeam: string;
  bowlingTeam: string;
  scoreboard: Scoreboard;
  commentary: string | null;
  ts: string;
}

export interface ChatMessage {
  id: number;
  matchId: string;
  userId: string;
  userName: string;
  text: string;
  ts: string;
}

export interface LeaderboardEntry {
  rank: number;
  userId: string;
  name: string;
  points: number;
  exactHits: number;
  adjacentHits: number;
  totalPredictions: number;
}

export interface PredictionRecord {
  id: number;
  cycle: number;
  innings: number;
  over: number;
  bucket: PredictionBucket;
  actualRuns: number | null;
  actualBucket: PredictionBucket | null;
  points: number | null;
  scoredAt: string | null;
}

export interface InningsSummary {
  innings: number;
  cycle: number;
  summary: string;
  highlights: string[];
  createdAt: string;
}

export interface FallOfWicket {
  wicketNumber: number;
  score: number;
  overs: string;
  batter: string;
  bowler: string;
  wicketType: string | null;
  innings: number;
}

export interface OverSummary {
  innings: number;
  over: number;
  runs: number;
  wickets: number;
  legalBalls: number;
  isComplete: boolean;
  balls: string[];
  bowler: string;
}

export interface InningsBreakdown {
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
}

export interface MatchSnapshot {
  matchId: string;
  title: string;
  cycle: number;
  status: string;
  totalOvers: number;
  scoreboard: Scoreboard;
  inningsBreakdown: InningsBreakdown[];
  topScorer: { name: string; runs: number; balls: number; team: string; innings: number } | null;
  topWicketTaker: { name: string; wickets: number; runs: number; overs: string; team: string; innings: number } | null;
  totalBoundaries: { fours: number; sixes: number };
  latestSeq: number;
}

export interface MatchInfo {
  id: string;
  title: string;
  venue: string;
  status: string;
  teamA: { code: string; name: string; shortName: string; color: string };
  teamB: { code: string; name: string; shortName: string; color: string };
  totalOvers: number;
  currentInnings: number;
  cycle: number;
  target: number | null;
  lastSeq: number;
  simulatorRunning: boolean;
}
