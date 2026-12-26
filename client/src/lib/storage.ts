import type { BallEvent, MatchInfo, Scoreboard, ThemeMode, User } from '../types';

const TOKEN_KEY = 'krikbuzz.token';
const USER_KEY = 'krikbuzz.user';
const THEME_KEY = 'krikbuzz.theme';
const SEQ_PREFIX = 'krikbuzz.seq.';
const CACHE_PREFIX = 'krikbuzz.cache.';

export function getStoredToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setStoredAuth(token: string, user: User): void {
  try {
    localStorage.setItem(TOKEN_KEY, token);
    localStorage.setItem(USER_KEY, JSON.stringify(user));
  } catch {
    // ignore quota errors
  }
}

export function clearStoredAuth(): void {
  try {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
  } catch {
    // ignore
  }
}

export function getStoredUser(): User | null {
  try {
    const raw = localStorage.getItem(USER_KEY);
    return raw ? (JSON.parse(raw) as User) : null;
  } catch {
    return null;
  }
}

export function getStoredTheme(): ThemeMode {
  try {
    const t = localStorage.getItem(THEME_KEY);
    if (t === 'midnight' || t === 'india' || t === 'pitch') return t;
  } catch {
    // ignore
  }
  return 'midnight';
}

export function setStoredTheme(theme: ThemeMode): void {
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    // ignore
  }
}

export function getStoredLastSeq(matchId: string): number {
  try {
    const n = Number(localStorage.getItem(`${SEQ_PREFIX}${matchId}`) ?? '0');
    return Number.isFinite(n) && n >= 0 ? n : 0;
  } catch {
    return 0;
  }
}

export function setStoredLastSeq(matchId: string, seq: number): void {
  try {
    localStorage.setItem(`${SEQ_PREFIX}${matchId}`, String(seq));
  } catch {
    // ignore
  }
}

export interface CachedScorecard {
  match: MatchInfo;
  scoreboard: Scoreboard | null;
  balls: BallEvent[];
  savedAt: string;
}

export function saveOfflineScorecard(matchId: string, payload: CachedScorecard): void {
  try {
    localStorage.setItem(`${CACHE_PREFIX}${matchId}`, JSON.stringify(payload));
  } catch {
    // ignore quota
  }
}

export function loadOfflineScorecard(matchId: string): CachedScorecard | null {
  try {
    const raw = localStorage.getItem(`${CACHE_PREFIX}${matchId}`);
    return raw ? (JSON.parse(raw) as CachedScorecard) : null;
  } catch {
    return null;
  }
}
