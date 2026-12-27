import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../lib/api';
import { getWsUrl } from '../lib/env';
import {
  getStoredLastSeq,
  loadOfflineScorecard,
  saveOfflineScorecard,
  setStoredLastSeq,
} from '../lib/storage';
import type {
  BallEvent,
  ChatMessage,
  InningsSummary,
  LeaderboardEntry,
  MatchInfo,
  MatchSnapshot,
  Scoreboard,
} from '../types';

const POPUPS_MUTED_KEY = 'krikbuzz_popups_muted_v1';

export type ConnectionState = 'connecting' | 'live' | 'reconnecting' | 'offline';

export interface ToastNotice {
  id: number;
  kind: 'wicket' | 'six' | 'prediction' | 'info';
  title: string;
  body: string;
}

export function useMatchStream(
  matchId: string,
  onWicketAlert?: (title: string, body: string) => void,
) {
  const [match, setMatch] = useState<MatchInfo | null>(null);
  const [snapshot, setSnapshot] = useState<MatchSnapshot | null>(null);
  const [scoreboard, setScoreboard] = useState<Scoreboard | null>(null);
  const [balls, setBalls] = useState<BallEvent[]>([]);
  const [chat, setChat] = useState<ChatMessage[]>([]);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [summaries, setSummaries] = useState<InningsSummary[]>([]);
  const [vapidPublicKey, setVapidPublicKey] = useState<string>('');

  const [connState, setConnState] = useState<ConnectionState>('connecting');
  const [latencyMs, setLatencyMs] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [hasMoreBalls, setHasMoreBalls] = useState(false);
  const [loadingMoreBalls, setLoadingMoreBalls] = useState(false);
  const [loadOlderError, setLoadOlderError] = useState<string | null>(null);
  const [isOfflineCache, setIsOfflineCache] = useState(false);
  const [lastEventFlash, setLastEventFlash] = useState<'wicket' | 'six' | 'four' | null>(null);
  const [toast, setToast] = useState<ToastNotice | null>(null);
  const [ballPopupsMuted, setBallPopupsMuted] = useState<boolean>(() => {
    try {
      return window.sessionStorage.getItem(POPUPS_MUTED_KEY) === '1';
    } catch {
      return false;
    }
  });

  const lastSeqRef = useRef<number>(getStoredLastSeq(matchId));
  const oldestSeqRef = useRef<number | null>(null);
  const loadingMoreRef = useRef<boolean>(false);
  const wsRef = useRef<WebSocket | null>(null);
  const retryRef = useRef<number>(0);
  const reconnectTimerRef = useRef<number | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const flashTimerRef = useRef<number | null>(null);
  const mountedRef = useRef<boolean>(true);
  const wicketAlertRef = useRef(onWicketAlert);
  wicketAlertRef.current = onWicketAlert;
  const ballPopupsMutedRef = useRef(ballPopupsMuted);
  ballPopupsMutedRef.current = ballPopupsMuted;

  const setPopupsMuted = useCallback((muted: boolean) => {
    ballPopupsMutedRef.current = muted;
    setBallPopupsMuted(muted);
    try {
      if (muted) {
        window.sessionStorage.setItem(POPUPS_MUTED_KEY, '1');
      } else {
        window.sessionStorage.removeItem(POPUPS_MUTED_KEY);
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  const toggleBallPopupsMuted = useCallback(() => {
    setPopupsMuted(!ballPopupsMutedRef.current);
  }, [setPopupsMuted]);

  const pushToast = useCallback((notice: Omit<ToastNotice, 'id'>) => {
    setToast({ ...notice, id: Date.now() });
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 4200);
  }, []);

  const dismissToast = useCallback(
    (muteBallPopups = false) => {
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
        toastTimerRef.current = null;
      }
      setToast(null);
      if (muteBallPopups) {
        setPopupsMuted(true);
      }
    },
    [setPopupsMuted],
  );

  const triggerFlash = useCallback((kind: 'wicket' | 'six' | 'four') => {
    setLastEventFlash(kind);
    if (flashTimerRef.current) window.clearTimeout(flashTimerRef.current);
    flashTimerRef.current = window.setTimeout(() => setLastEventFlash(null), 1300);
  }, []);

  const hydrateFromServer = useCallback(async () => {
    setError(null);
    try {
      const data = await api.getMatchState(matchId);
      if (!mountedRef.current) return;

      setMatch(data.match);
      setSnapshot(data.snapshot ?? null);
      setScoreboard(data.snapshot?.scoreboard ?? null);
      setBalls(data.recentBalls);
      const oldest = data.recentBalls[0]?.seq ?? null;
      oldestSeqRef.current = oldest;
      setLoadOlderError(null);
      setHasMoreBalls(
        typeof data.hasMoreBalls === 'boolean'
          ? data.hasMoreBalls
          : oldest !== null && oldest > 1,
      );
      setChat(data.chat);
      setLeaderboard(data.leaderboard);
      setSummaries(data.summaries);
      if (data.vapidPublicKey) setVapidPublicKey(data.vapidPublicKey);
      setIsOfflineCache(false);

      const latest = data.recentBalls[data.recentBalls.length - 1]?.seq ?? data.match.lastSeq ?? 0;
      if (latest > lastSeqRef.current) {
        lastSeqRef.current = latest;
        setStoredLastSeq(matchId, latest);
      }

      saveOfflineScorecard(matchId, {
        match: data.match,
        scoreboard: data.snapshot?.scoreboard ?? null,
        balls: data.recentBalls.slice(-12),
        savedAt: new Date().toISOString(),
      });
    } catch (err) {
      if (!mountedRef.current) return;
      // Offline PWA fallback: serve last cached scorecard seamlessly
      const cached = loadOfflineScorecard(matchId);
      if (cached) {
        setMatch(cached.match);
        setScoreboard(cached.scoreboard);
        setBalls(cached.balls);
        setIsOfflineCache(true);
        setConnState('offline');
      } else {
        setError((err as Error).message || 'Could not reach Krikbuzz Live server.');
      }
    } finally {
      if (mountedRef.current) setLoading(false);
    }
  }, [matchId]);

  const applyBall = useCallback(
    (ball: BallEvent, isLive: boolean) => {
      // Measure real end-to-end fan-out latency on live frames
      if (isLive && ball.ts) {
        const diff = Date.now() - new Date(ball.ts).getTime();
        if (diff >= 0 && diff < 15_000) setLatencyMs(diff);
      }

      if (ball.seq > lastSeqRef.current) {
        lastSeqRef.current = ball.seq;
        setStoredLastSeq(matchId, ball.seq);
      }

      setScoreboard(ball.scoreboard);
      setBalls((prev) => {
        if (prev.some((b) => b.seq === ball.seq)) {
          return prev.map((b) => (b.seq === ball.seq ? { ...b, ...ball } : b));
        }
        const next = [...prev, ball].sort((a, b) => a.seq - b.seq);
        if (oldestSeqRef.current === null && next.length > 0) {
          oldestSeqRef.current = next[0].seq;
        }
        // Keep up to 300 loaded balls in memory so scroll-back history stays intact
        const capped = next.length > 300 ? next.slice(-300) : next;
        setMatch((m) => {
          if (m) {
            saveOfflineScorecard(matchId, {
              match: m,
              scoreboard: ball.scoreboard,
              balls: capped.slice(-12),
              savedAt: new Date().toISOString(),
            });
          }
          return m;
        });
        return capped;
      });

      if (isLive) {
        if (ball.wicket) {
          triggerFlash('wicket');
          const title = `WICKET! ${ball.battingTeam} ${ball.scoreboard.runs}/${ball.scoreboard.wickets}`;
          const body = `${ball.batter} ${ball.wicketType ?? 'out'} b ${ball.bowler}`;
          if (!ballPopupsMutedRef.current) {
            pushToast({ kind: 'wicket', title, body });
          }
          wicketAlertRef.current?.(title, body);
        } else if (ball.runs === 6) {
          triggerFlash('six');
          if (!ballPopupsMutedRef.current) {
            pushToast({
              kind: 'six',
              title: `SIX! ${ball.batter}`,
              body: `${ball.battingTeam} reach ${ball.scoreboard.runs}/${ball.scoreboard.wickets}`,
            });
          }
        } else if (ball.runs === 4) {
          triggerFlash('four');
        }
      }
    },
    [matchId, pushToast, triggerFlash],
  );

  useEffect(() => {
    mountedRef.current = true;
    void hydrateFromServer();

    const connectWs = () => {
      if (!mountedRef.current) return;
      if (!navigator.onLine) {
        setConnState('offline');
        return;
      }

      const since = lastSeqRef.current;
      const wsUrl = getWsUrl(matchId, since);
      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      let replayRemaining = 0;

      ws.onopen = () => {
        if (!mountedRef.current) return;
        retryRef.current = 0;
        setConnState('live');
        setIsOfflineCache(false);
      };

      ws.onmessage = (event) => {
        if (!mountedRef.current) return;
        try {
          const msg = JSON.parse(String(event.data)) as Record<string, unknown>;
          switch (msg.type) {
            case 'connected': {
              replayRemaining = Number(msg.replayCount ?? 0);
              if (replayRemaining > 0) {
                pushToast({
                  kind: 'info',
                  title: `Caught up ${replayRemaining} missed ball${replayRemaining === 1 ? '' : 's'}`,
                  body: 'Stream synced seamlessly from your last ball.',
                });
              }
              break;
            }
            case 'ball': {
              const ball = msg as unknown as BallEvent;
              const isLive = replayRemaining <= 0;
              if (replayRemaining > 0) replayRemaining -= 1;
              applyBall(ball, isLive);
              break;
            }
            case 'commentary': {
              const seq = Number(msg.seq);
              const commentary = String(msg.commentary ?? '');
              setBalls((prev) =>
                prev.map((b) => (b.seq === seq ? { ...b, commentary } : b)),
              );
              break;
            }
            case 'chat': {
              const chatMsg = msg.message as ChatMessage;
              setChat((prev) => {
                if (prev.some((c) => c.id === chatMsg.id)) return prev;
                return [...prev, chatMsg].slice(-80);
              });
              break;
            }
            case 'leaderboard_update': {
              if (Array.isArray(msg.leaderboard)) {
                setLeaderboard(msg.leaderboard as LeaderboardEntry[]);
              }
              break;
            }
            case 'prediction_scored': {
              pushToast({
                kind: 'prediction',
                title: `Over ${msg.over} scored (${msg.actualRuns} runs · ${msg.actualBucket})`,
                body: 'Leaderboard updated live!',
              });
              break;
            }
            case 'innings_summary': {
              const summary = msg.summary as InningsSummary;
              setSummaries((prev) => {
                if (prev.some((s) => s.cycle === summary.cycle && s.innings === summary.innings)) {
                  return prev;
                }
                return [...prev, summary];
              });
              break;
            }
            case 'match_reset': {
              setSummaries([]);
              void hydrateFromServer();
              break;
            }
            case 'pong': {
              break;
            }
          }
        } catch {
          // ignore malformed frame
        }
      };

      ws.onclose = () => {
        if (!mountedRef.current) return;
        setConnState(navigator.onLine ? 'reconnecting' : 'offline');
        const attempt = retryRef.current++;
        const base = Math.min(5000, 350 * 2 ** Math.min(attempt, 4));
        const jitter = Math.floor(Math.random() * 250);
        reconnectTimerRef.current = window.setTimeout(connectWs, base + jitter);
      };

      ws.onerror = () => {
        ws.close();
      };
    };

    const startTimer = window.setTimeout(connectWs, 120);

    const onOnline = () => {
      setConnState('reconnecting');
      void hydrateFromServer();
      if (wsRef.current?.readyState !== WebSocket.OPEN) {
        connectWs();
      }
    };
    const onOffline = () => {
      setConnState('offline');
      setIsOfflineCache(true);
    };

    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);

    return () => {
      mountedRef.current = false;
      window.clearTimeout(startTimer);
      if (reconnectTimerRef.current) window.clearTimeout(reconnectTimerRef.current);
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      if (flashTimerRef.current) window.clearTimeout(flashTimerRef.current);
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      wsRef.current?.close();
    };
  }, [applyBall, hydrateFromServer, matchId, pushToast]);

  const appendChatMessage = useCallback((message: ChatMessage) => {
    setChat((prev) => {
      if (prev.some((c) => c.id === message.id)) return prev;
      return [...prev, message].slice(-80);
    });
  }, []);

  const loadOlderBalls = useCallback(async () => {
    const before = oldestSeqRef.current;
    if (!hasMoreBalls || loadingMoreRef.current || before === null || before <= 1) return;
    loadingMoreRef.current = true;
    setLoadingMoreBalls(true);
    setLoadOlderError(null);
    try {
      const res = await api.getOlderBalls(matchId, before, 12);
      if (!mountedRef.current) return;
      if (res.balls.length > 0) {
        oldestSeqRef.current = res.balls[0].seq;
        setBalls((prev) => {
          const seen = new Set(prev.map((b) => b.seq));
          const older = res.balls.filter((b) => !seen.has(b.seq));
          return [...older, ...prev].sort((a, b) => a.seq - b.seq);
        });
      }
      setHasMoreBalls(Boolean(res.hasMore));
    } catch (err) {
      if (!mountedRef.current) return;
      setLoadOlderError((err as Error).message || 'Could not load older balls.');
    } finally {
      loadingMoreRef.current = false;
      if (mountedRef.current) setLoadingMoreBalls(false);
    }
  }, [hasMoreBalls, matchId]);

  const refreshSnapshot = useCallback(async () => {
    try {
      const data = await api.getMatchState(matchId);
      if (mountedRef.current && data.snapshot) {
        setSnapshot(data.snapshot);
      }
    } catch {
      // ignore transient error
    }
  }, [matchId]);

  const refreshLeaderboard = useCallback(async () => {
    try {
      const res = await api.getLeaderboard(matchId);
      setLeaderboard(res.leaderboard);
    } catch {
      // ignore
    }
  }, [matchId]);

  return {
    match,
    snapshot,
    scoreboard,
    balls,
    chat,
    leaderboard,
    summaries,
    vapidPublicKey,
    connState,
    latencyMs,
    loading,
    error,
    hasMoreBalls,
    loadingMoreBalls,
    loadOlderError,
    isOfflineCache,
    lastEventFlash,
    toast,
    dismissToast,
    ballPopupsMuted,
    toggleBallPopupsMuted,
    lastSeq: lastSeqRef.current,
    retry: hydrateFromServer,
    refreshSnapshot,
    loadOlderBalls,
    appendChatMessage,
    refreshLeaderboard,
  };
}
