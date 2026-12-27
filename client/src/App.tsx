import { MotionConfig, motion } from 'framer-motion';
import {
  MessageSquare,
  Radio,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Target,
  WifiOff,
} from 'lucide-react';
import { Suspense, lazy, useEffect, useState } from 'react';
import { AskPanel } from './components/AskPanel';
import { BallFeed } from './components/BallFeed';
import { ChatPanel } from './components/ChatPanel';
import { LiveToast } from './components/LiveToast';
import { MatchPulse } from './components/MatchPulse';
import { PredictPanel } from './components/PredictPanel';
import { ScoreboardHero } from './components/ScoreboardHero';
import { SplashScreen } from './components/SplashScreen';
import { TopBar } from './components/TopBar';

// Lazy-loaded overlays & role-gated panels to keep initial mobile bundle lean
const AdminDrawer = lazy(() =>
  import('./components/AdminDrawer').then((m) => ({ default: m.AdminDrawer })),
);
const AppTour = lazy(() =>
  import('./components/AppTour').then((m) => ({ default: m.AppTour })),
);
const AuthModal = lazy(() =>
  import('./components/AuthModal').then((m) => ({ default: m.AuthModal })),
);
const ScorecardModal = lazy(() =>
  import('./components/ScorecardModal').then((m) => ({ default: m.ScorecardModal })),
);

const TOUR_STORAGE_KEY = 'krikbuzz_tour_done_v1';
import { useMatchStream } from './hooks/useMatchStream';
import { usePushAlerts } from './hooks/usePushAlerts';
import { api } from './lib/api';
import {
  clearStoredAuth,
  getStoredTheme,
  getStoredToken,
  getStoredUser,
  setStoredAuth,
  setStoredTheme,
} from './lib/storage';
import type { TabKey, ThemeMode, User } from './types';

const MATCH_ID = 'demo';
const THEME_ORDER: ThemeMode[] = ['midnight', 'india', 'pitch'];

export function App() {
  const [theme, setTheme] = useState<ThemeMode>(getStoredTheme);
  const [user, setUser] = useState<User | null>(getStoredUser);
  const [authOpen, setAuthOpen] = useState(false);
  const [scorecardOpen, setScorecardOpen] = useState(false);
  const [showSplash, setShowSplash] = useState(true);
  const [minSplashDone, setMinSplashDone] = useState(false);
  const [mobileTab, setMobileTab] = useState<TabKey>('live');
  const [desktopRailTab, setDesktopRailTab] = useState<'predict' | 'chat' | 'ask' | 'admin'>('predict');
  const [tourOpen, setTourOpen] = useState(false);
  const [tourStep, setTourStep] = useState(0);

  // Auto-open the guided app tour once for first-time visitors after the splash finishes
  useEffect(() => {
    if (showSplash) return;
    try {
      if (!window.localStorage.getItem(TOUR_STORAGE_KEY)) {
        const t = window.setTimeout(() => {
          setTourStep(0);
          setTourOpen(true);
        }, 450);
        return () => window.clearTimeout(t);
      }
    } catch {
      // ignore storage errors
    }
  }, [showSplash]);

  const openTour = () => {
    setTourStep(0);
    setTourOpen(true);
  };

  const closeTour = (markDone: boolean) => {
    setTourOpen(false);
    if (markDone) {
      try {
        window.localStorage.setItem(TOUR_STORAGE_KEY, '1');
      } catch {
        // ignore storage errors
      }
    }
  };

  const handleTourTabPreview = (tab: TabKey) => {
    setMobileTab(tab);
    if (tab === 'predict' || tab === 'chat' || tab === 'ask') {
      setDesktopRailTab(tab);
    }
  };

  // Verify stored token silently on mount
  useEffect(() => {
    if (!getStoredToken()) return;
    api
      .me()
      .then((res) => setUser(res.user))
      .catch(() => {
        clearStoredAuth();
        setUser(null);
      });
  }, []);

  // Apply theme attribute & meta theme-color
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    setStoredTheme(theme);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute(
        'content',
        theme === 'india' ? '#EFF2F0' : theme === 'pitch' ? '#072235' : '#14161A',
      );
    }
  }, [theme]);

  const cycleTheme = () => {
    setTheme((prev) => THEME_ORDER[(THEME_ORDER.indexOf(prev) + 1) % THEME_ORDER.length]);
  };

  const push = usePushAlerts(MATCH_ID);
  const stream = useMatchStream(MATCH_ID, push.notifyWicket);

  // Brief branded splash screen (~1.25s minimum, waits for initial hydration, skippable anytime)
  useEffect(() => {
    const t = window.setTimeout(() => setMinSplashDone(true), 1250);
    return () => window.clearTimeout(t);
  }, []);

  useEffect(() => {
    if (minSplashDone && !stream.loading) {
      const t = window.setTimeout(() => setShowSplash(false), 180);
      return () => window.clearTimeout(t);
    }
  }, [minSplashDone, stream.loading]);

  // Keep Manhattan over chart & Full Scorecard fresh on new overs / wickets / modal open
  useEffect(() => {
    if (!stream.scoreboard) return;
    void stream.refreshSnapshot();
  }, [stream.scoreboard?.legalBalls, stream.scoreboard?.wickets, scorecardOpen]);

  const handleAuthSuccess = (token: string, nextUser: User) => {
    setStoredAuth(token, nextUser);
    setUser(nextUser);
  };

  const handleLogout = () => {
    clearStoredAuth();
    setUser(null);
    if (mobileTab === 'admin') setMobileTab('live');
    if (desktopRailTab === 'admin') setDesktopRailTab('predict');
  };

  const mobileTabs: Array<{ key: TabKey; label: string; icon: React.ReactNode }> = [
    { key: 'live', label: 'Live', icon: <Radio className="h-4 w-4" /> },
    { key: 'predict', label: 'Predict', icon: <Target className="h-4 w-4" /> },
    { key: 'chat', label: 'Chat', icon: <MessageSquare className="h-4 w-4" /> },
    { key: 'ask', label: 'Ask', icon: <Sparkles className="h-4 w-4" /> },
    ...(user?.role === 'admin'
      ? [{ key: 'admin' as const, label: 'Admin', icon: <ShieldCheck className="h-4 w-4" /> }]
      : []),
  ];

  const railTabs: Array<{ key: 'predict' | 'chat' | 'ask' | 'admin'; label: string; icon: React.ReactNode }> = [
    { key: 'predict', label: 'Predict', icon: <Target className="h-3.5 w-3.5" /> },
    { key: 'chat', label: 'Chat', icon: <MessageSquare className="h-3.5 w-3.5" /> },
    { key: 'ask', label: 'Ask', icon: <Sparkles className="h-3.5 w-3.5" /> },
    ...(user?.role === 'admin'
      ? [{ key: 'admin' as const, label: 'Admin', icon: <ShieldCheck className="h-3.5 w-3.5" /> }]
      : []),
  ];

  const isMobileChat = mobileTab === 'chat';
  const isMobileLocked = isMobileChat || mobileTab === 'ask';

  return (
    <MotionConfig reducedMotion="user">
      <div
        className={
          isMobileLocked
            ? 'flex h-[100dvh] flex-col overflow-hidden pb-[82px] lg:block lg:h-auto lg:min-h-screen lg:overflow-visible lg:pb-8'
            : 'min-h-screen pb-24 lg:pb-8'
        }
      >
        <TopBar
          connState={stream.connState}
          latencyMs={stream.latencyMs}
          isOfflineCache={stream.isOfflineCache}
          theme={theme}
          onCycleTheme={cycleTheme}
          pushEnabled={push.enabled}
          pushBusy={push.busy}
          onTogglePush={() => void push.toggle()}
          user={user}
          onOpenAuth={() => setAuthOpen(true)}
          onLogout={handleLogout}
          onOpenTour={openTour}
          ballPopupsMuted={stream.ballPopupsMuted}
          onToggleBallPopups={stream.toggleBallPopupsMuted}
          ready={!showSplash && !tourOpen}
        />

        {/* Offline cached scorecard banner (PWA Bonus) */}
        {stream.isOfflineCache && (
          <div
            role="status"
            className="mx-auto mt-2 flex w-full max-w-6xl shrink-0 items-center justify-between gap-2 px-3 sm:px-5"
          >
            <div
              className="flex w-full items-center justify-between rounded-xl border px-3 py-2 text-xs font-medium"
              style={{ background: 'rgba(245, 166, 35, 0.14)', borderColor: 'rgba(245, 166, 35, 0.4)', color: 'var(--extra)' }}
            >
              <span className="inline-flex items-center gap-2">
                <WifiOff className="h-3.5 w-3.5" />
                Offline mode — showing last cached scorecard. Will auto-sync every missed ball once back online.
              </span>
              <button type="button" onClick={() => void stream.retry()} className="underline font-bold">
                Retry
              </button>
            </div>
          </div>
        )}

        {/* Push notification feedback note */}
        {push.note && (
          <div className="mx-auto mt-2 w-full max-w-6xl shrink-0 px-3 sm:px-5">
            <p className="rounded-lg px-3 py-1.5 text-xs" style={{ background: 'var(--surface)', color: 'var(--ink-muted)' }}>
              {push.note}
            </p>
          </div>
        )}

        {/* Fatal initial load error */}
        {stream.error && !stream.scoreboard && (
          <div className="mx-auto mt-4 w-full max-w-6xl shrink-0 px-3 sm:px-5">
            <div
              role="alert"
              className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-4 text-sm"
              style={{ background: 'var(--wicket-soft)', borderColor: 'rgba(229,72,77,0.45)', color: 'var(--ink)' }}
            >
              <span>Could not connect to Krikbuzz Live: {stream.error}</span>
              <button
                type="button"
                onClick={() => void stream.retry()}
                className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold"
                style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
              >
                <RefreshCw className="h-3.5 w-3.5" /> Retry
              </button>
            </div>
          </div>
        )}

        {/* Hero Scoreboard */}
        <ScoreboardHero
          match={stream.match}
          scoreboard={stream.scoreboard}
          loading={stream.loading}
          flash={stream.lastEventFlash}
          lastSeq={stream.lastSeq}
        />

        {/* Over-by-Over Pulse: always visible on desktop; only on Live tab on mobile so Predict/Chat/Ask sit right above the fold */}
        <div className={mobileTab === 'live' ? 'block' : 'hidden lg:block'}>
          <MatchPulse
            snapshot={stream.snapshot}
            latestBall={stream.balls[stream.balls.length - 1] ?? null}
            recentBalls={stream.balls.slice(-12)}
            onOpenScorecard={() => setScorecardOpen(true)}
          />
        </div>

        {/* Desktop Broadcast Split-View */}
        <main
          className={`mx-auto mt-3 w-full max-w-6xl px-3 sm:px-5 lg:mt-4 ${
            isMobileLocked ? 'flex min-h-0 flex-1 flex-col lg:block' : ''
          }`}
        >
          <div className="hidden gap-5 lg:grid lg:grid-cols-[minmax(0,1fr)_400px] lg:items-start">
            {/* Primary lane: Live Ball-by-Ball Commentary */}
            <div>
              <BallFeed
                balls={stream.balls}
                summaries={stream.summaries}
                loading={stream.loading}
                hasMore={stream.hasMoreBalls}
                loadingMore={stream.loadingMoreBalls}
                loadOlderError={stream.loadOlderError}
                onLoadMore={() => void stream.loadOlderBalls()}
              />
            </div>

            {/* Right Rail: Predict / Chat / Ask / Admin */}
            <aside className="sticky top-16 space-y-3">
              <div
                role="tablist"
                aria-label="Match tools"
                className="flex gap-1 rounded-2xl p-1.5"
                style={{ background: 'var(--surface)', boxShadow: 'var(--card-shadow)' }}
              >
                {railTabs.map((t) => {
                  const active = desktopRailTab === t.key;
                  return (
                    <button
                      key={t.key}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setDesktopRailTab(t.key)}
                      className="flex flex-1 items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-bold transition"
                      style={{
                        background: active ? 'var(--accent)' : 'transparent',
                        color: active ? 'var(--accent-ink)' : 'var(--ink-muted)',
                      }}
                    >
                      {t.icon}
                      {t.label}
                    </button>
                  );
                })}
              </div>

              {desktopRailTab === 'predict' && (
                <PredictPanel
                  matchId={MATCH_ID}
                  scoreboard={stream.scoreboard}
                  leaderboard={stream.leaderboard}
                  user={user}
                  onOpenAuth={() => setAuthOpen(true)}
                  onRefreshLeaderboard={() => void stream.refreshLeaderboard()}
                />
              )}
              {desktopRailTab === 'chat' && (
                <ChatPanel
                  matchId={MATCH_ID}
                  messages={stream.chat}
                  user={user}
                  onOpenAuth={() => setAuthOpen(true)}
                  onSent={stream.appendChatMessage}
                />
              )}
              {desktopRailTab === 'ask' && <AskPanel matchId={MATCH_ID} />}
              {desktopRailTab === 'admin' && user?.role === 'admin' && (
                <Suspense fallback={null}>
                  <AdminDrawer matchId={MATCH_ID} />
                </Suspense>
              )}
            </aside>
          </div>

          {/* Mobile Single-Column Tabbed View */}
          <div className={`lg:hidden ${isMobileLocked ? 'flex min-h-0 flex-1 flex-col pb-2.5' : ''}`}>
            {mobileTab === 'live' && (
              <BallFeed
                balls={stream.balls}
                summaries={stream.summaries}
                loading={stream.loading}
                hasMore={stream.hasMoreBalls}
                loadingMore={stream.loadingMoreBalls}
                loadOlderError={stream.loadOlderError}
                onLoadMore={() => void stream.loadOlderBalls()}
              />
            )}
            {mobileTab === 'predict' && (
              <PredictPanel
                matchId={MATCH_ID}
                scoreboard={stream.scoreboard}
                leaderboard={stream.leaderboard}
                user={user}
                onOpenAuth={() => setAuthOpen(true)}
                onRefreshLeaderboard={() => void stream.refreshLeaderboard()}
              />
            )}
            {mobileTab === 'chat' && (
              <ChatPanel
                matchId={MATCH_ID}
                messages={stream.chat}
                user={user}
                onOpenAuth={() => setAuthOpen(true)}
                onSent={stream.appendChatMessage}
              />
            )}
            {mobileTab === 'ask' && <AskPanel matchId={MATCH_ID} />}
            {mobileTab === 'admin' && user?.role === 'admin' && (
              <Suspense fallback={null}>
                <AdminDrawer matchId={MATCH_ID} />
              </Suspense>
            )}
          </div>
        </main>

        {/* Floating Pill Bottom Navigation (Mobile) */}
        <nav
          aria-label="Primary navigation"
          className="pointer-events-none fixed inset-x-0 bottom-0 z-30 flex justify-center px-3 pt-2 lg:hidden"
          style={{ paddingBottom: 'max(0.65rem, env(safe-area-inset-bottom))' }}
        >
          <div
            className="pointer-events-auto flex w-full max-w-md items-center justify-around gap-1 rounded-full p-1.5 backdrop-blur-lg"
            style={{
              background: 'color-mix(in srgb, var(--surface) 92%, transparent)',
              boxShadow: '0 12px 32px rgba(0,0,0,0.34), inset 0 1px 0 rgba(255,255,255,0.08)',
            }}
          >
            {mobileTabs.map((t) => {
              const active = mobileTab === t.key;
              return (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => setMobileTab(t.key)}
                  aria-current={active ? 'page' : undefined}
                  className="relative flex flex-1 flex-col items-center gap-0.5 rounded-full py-1.5 text-[10.5px] font-bold transition"
                  style={{ color: active ? 'var(--accent-ink)' : 'var(--ink-muted)' }}
                >
                  {active && (
                    <motion.span
                      layoutId="mobileNavPill"
                      transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                      className="absolute inset-0 rounded-full"
                      style={{ background: 'var(--accent)' }}
                    />
                  )}
                  <span className="relative z-[1]">{t.icon}</span>
                  <span className="relative z-[1]">{t.label}</span>
                </button>
              );
            })}
          </div>
        </nav>

        {/* Floating Live Broadcast Toast (Six / Wicket / Prediction / Replay) */}
        <LiveToast toast={stream.toast} onDismiss={stream.dismissToast} />

        <Suspense fallback={null}>
          {authOpen && (
            <AuthModal
              open={authOpen}
              onClose={() => setAuthOpen(false)}
              onSuccess={handleAuthSuccess}
            />
          )}

          {scorecardOpen && (
            <ScorecardModal
              open={scorecardOpen}
              snapshot={stream.snapshot}
              onClose={() => setScorecardOpen(false)}
            />
          )}

          {tourOpen && (
            <AppTour
              open={tourOpen}
              stepIndex={tourStep}
              onStepChange={setTourStep}
              onTabPreview={handleTourTabPreview}
              onClose={closeTour}
            />
          )}
        </Suspense>

        <SplashScreen
          visible={showSplash}
          ready={!stream.loading}
          onDismiss={() => setShowSplash(false)}
        />
      </div>
    </MotionConfig>
  );
}
