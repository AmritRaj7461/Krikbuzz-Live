import type {
  BallEvent,
  ChatMessage,
  InningsSummary,
  LeaderboardEntry,
  MatchInfo,
  MatchSnapshot,
  PredictionBucket,
  PredictionRecord,
  User,
} from '../types';
import { apiUrl } from './env';
import { getStoredToken } from './storage';

export class ApiError extends Error {
  status: number;
  code?: string;
  retryAfterSec?: number;

  constructor(message: string, status: number, code?: string, retryAfterSec?: number) {
    super(message);
    this.status = status;
    this.code = code;
    this.retryAfterSec = retryAfterSec;
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const headers = new Headers(init.headers);
  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const res = await fetch(apiUrl(path), { ...init, headers });
  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) {
    throw new ApiError(
      String(data.error ?? `Request failed (${res.status})`),
      res.status,
      data.code ? String(data.code) : undefined,
      typeof data.retryAfterSec === 'number' ? data.retryAfterSec : undefined,
    );
  }
  return data as T;
}

export interface MatchStateResponse {
  match: MatchInfo;
  snapshot: MatchSnapshot | null;
  recentBalls: BallEvent[];
  hasMoreBalls?: boolean;
  chat: ChatMessage[];
  summaries: InningsSummary[];
  leaderboard: LeaderboardEntry[];
  vapidPublicKey?: string;
}

export const api = {
  signup: (payload: { email: string; password: string; name: string }) =>
    request<{ token: string; user: User }>('/api/auth/signup', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  login: (payload: { email: string; password: string }) =>
    request<{ token: string; user: User }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  me: () => request<{ user: User }>('/api/auth/me'),

  getMatchState: (matchId: string) =>
    request<MatchStateResponse>(`/api/matches/${encodeURIComponent(matchId)}/state`),

  getBallsSince: (matchId: string, since: number) =>
    request<{ balls: BallEvent[] }>(`/api/matches/${encodeURIComponent(matchId)}/balls?since=${since}`),

  getOlderBalls: (matchId: string, before: number, limit = 12) =>
    request<{ balls: BallEvent[]; hasMore: boolean; nextBefore: number | null }>(
      `/api/matches/${encodeURIComponent(matchId)}/balls?before=${before}&limit=${limit}`,
    ),

  submitPrediction: (matchId: string, payload: { innings: number; over: number; bucket: PredictionBucket }) =>
    request<{ prediction: PredictionRecord }>(`/api/matches/${encodeURIComponent(matchId)}/predictions`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getMyPredictions: (matchId: string) =>
    request<{ predictions: PredictionRecord[] }>(`/api/matches/${encodeURIComponent(matchId)}/predictions/me`),

  getLeaderboard: (matchId: string) =>
    request<{ matchId: string; leaderboard: LeaderboardEntry[] }>(
      `/api/matches/${encodeURIComponent(matchId)}/leaderboard`,
    ),

  sendChat: (matchId: string, text: string) =>
    request<{ message: ChatMessage; remainingInWindow: number }>(
      `/api/matches/${encodeURIComponent(matchId)}/chat`,
      {
        method: 'POST',
        body: JSON.stringify({ text }),
      },
    ),

  askMatch: (matchId: string, question: string) =>
    request<{
      answer: string;
      grounded: boolean;
      refused: boolean;
      sources: string[];
      mode: string;
    }>(`/api/matches/${encodeURIComponent(matchId)}/ask`, {
      method: 'POST',
      body: JSON.stringify({ question }),
    }),

  simulate: (
    matchId: string,
    body: { action?: 'step' | 'start' | 'stop' | 'reset'; outcome?: string; count?: number },
  ) =>
    request<{ ok: boolean; ball?: BallEvent; simulatorRunning?: boolean }>(
      `/api/matches/${encodeURIComponent(matchId)}/simulate`,
      {
        method: 'POST',
        body: JSON.stringify(body),
      },
    ),

  getModerationEvents: (matchId: string) =>
    request<{
      events: Array<{ id: number; reason: string; source: string; snippet: string; created_at: string }>;
    }>(`/api/matches/${encodeURIComponent(matchId)}/moderation-events`),

  subscribePush: (matchId: string, subscription: PushSubscriptionJSON) =>
    request<{ ok: boolean }>(`/api/matches/${encodeURIComponent(matchId)}/push/subscribe`, {
      method: 'POST',
      body: JSON.stringify(subscription),
    }),
};
