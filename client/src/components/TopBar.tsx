import { AnimatePresence, motion } from 'framer-motion';
import { Bell, BellOff, ChevronDown, HelpCircle, LogOut, Palette, ShieldCheck, User, WifiOff, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { ConnectionState } from '../hooks/useMatchStream';
import type { ThemeMode, User as AuthUser } from '../types';

const NUDGE_SNOOZE_KEY = 'krikbuzz_push_nudge_snooze';
const NUDGE_SNOOZE_MS = 10 * 60 * 1000; // 10 min after manual dismiss
const AWAY_RETRIGGER_MS = 30 * 1000; // shake again when returning after >= 30s away

interface TopBarProps {
  connState: ConnectionState;
  latencyMs: number | null;
  isOfflineCache: boolean;
  theme: ThemeMode;
  onCycleTheme: () => void;
  pushEnabled: boolean;
  pushBusy: boolean;
  onTogglePush: () => void;
  user: AuthUser | null;
  onOpenAuth: () => void;
  onLogout: () => void;
  onOpenTour?: () => void;
  ready?: boolean;
}

const THEME_LABEL: Record<ThemeMode, string> = {
  midnight: 'Graphite',
  india: 'India Day',
  pitch: 'Teal Lime',
};

export function TopBar({
  connState,
  latencyMs,
  isOfflineCache,
  theme,
  onCycleTheme,
  pushEnabled,
  pushBusy,
  onTogglePush,
  user,
  onOpenAuth,
  onLogout,
  onOpenTour,
  ready = true,
}: TopBarProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [bellShaking, setBellShaking] = useState(false);
  const [nudgeOpen, setNudgeOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const bellRef = useRef<HTMLDivElement | null>(null);
  const hiddenAtRef = useRef<number | null>(null);
  const shakeTimerRef = useRef<number | null>(null);
  const hideTimerRef = useRef<number | null>(null);
  const mountPromptedRef = useRef(false);

  const isSnoozed = () => {
    try {
      const raw = window.localStorage.getItem(NUDGE_SNOOZE_KEY);
      return raw ? Date.now() < Number(raw) : false;
    } catch {
      return false;
    }
  };

  const snoozeNudge = () => {
    try {
      window.localStorage.setItem(NUDGE_SNOOZE_KEY, String(Date.now() + NUDGE_SNOOZE_MS));
    } catch {
      // ignore storage errors
    }
    setNudgeOpen(false);
    setBellShaking(false);
  };

  const triggerBellNudge = () => {
    if (pushEnabled || pushBusy) return;
    if (shakeTimerRef.current) window.clearTimeout(shakeTimerRef.current);
    if (hideTimerRef.current) window.clearTimeout(hideTimerRef.current);

    setBellShaking(false);
    window.requestAnimationFrame(() => {
      setBellShaking(true);
      setNudgeOpen(true);
    });

    shakeTimerRef.current = window.setTimeout(() => setBellShaking(false), 2300);
    hideTimerRef.current = window.setTimeout(() => setNudgeOpen(false), 8000);
  };

  // Gently ring + nudge once the app settles on first visit (never right after manually muting)
  useEffect(() => {
    if (!ready || mountPromptedRef.current) return;
    mountPromptedRef.current = true;
    if (pushEnabled || isSnoozed()) return;
    const t = window.setTimeout(() => {
      triggerBellNudge();
    }, 650);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready]);

  // Shake + remind again when user rejoins the tab after being away >= 30s
  useEffect(() => {
    if (pushEnabled) {
      setNudgeOpen(false);
      setBellShaking(false);
      return;
    }
    const onVisibility = () => {
      if (document.hidden) {
        hiddenAtRef.current = Date.now();
      } else {
        const awayMs = hiddenAtRef.current ? Date.now() - hiddenAtRef.current : 0;
        hiddenAtRef.current = null;
        if (awayMs >= AWAY_RETRIGGER_MS && !isSnoozed()) {
          triggerBellNudge();
        }
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pushEnabled, pushBusy]);

  // Close nudge on outside click or Escape
  useEffect(() => {
    if (!nudgeOpen) return;
    const onDocClick = (e: MouseEvent) => {
      if (bellRef.current && !bellRef.current.contains(e.target as Node)) {
        setNudgeOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') snoozeNudge();
    };
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [nudgeOpen]);

  useEffect(() => {
    return () => {
      if (shakeTimerRef.current) window.clearTimeout(shakeTimerRef.current);
      if (hideTimerRef.current) window.clearTimeout(hideTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!menuOpen) return;
    const onDocClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [menuOpen]);

  const userInitials = user
    ? user.name
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map((p) => p[0]?.toUpperCase() ?? '')
        .join('') || 'U'
    : 'U';

  return (
    <header className="sticky top-0 z-30 shrink-0 px-3 pt-2 sm:px-5 sm:pt-2.5">
      <div
        className="mx-auto flex max-w-6xl items-center justify-between gap-2 rounded-full px-2 py-1.5 backdrop-blur-lg sm:px-2.5"
        style={{
          background: 'color-mix(in srgb, var(--surface) 90%, transparent)',
          boxShadow: '0 8px 26px rgba(0, 0, 0, 0.22), inset 0 1px 0 rgba(255, 255, 255, 0.08)',
        }}
      >
        {/* Brand */}
        <div className="flex items-center gap-2 min-w-0">
          {/* Fixed Brand Mark — rounded circle mirroring profile avatar on the right */}
          <div
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full font-display text-sm font-extrabold shadow-xs"
            style={{ background: '#0E7A4D', color: '#FFFFFF' }}
            aria-hidden="true"
          >
            KB
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 sm:gap-2">
              <span className="whitespace-nowrap font-display text-sm font-bold tracking-tight sm:text-base">
                Krikbuzz<span className="hidden sm:inline"> Live</span>
              </span>
              {/* Fixed Broadcast Live status indicator — always classic red when live */}
              <span
                className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider sm:gap-1.5 sm:text-[11px]"
                style={{
                  background:
                    connState === 'live'
                      ? 'rgba(239, 68, 68, 0.14)'
                      : connState === 'offline'
                        ? 'rgba(100, 116, 139, 0.18)'
                        : 'rgba(245, 166, 35, 0.16)',
                  color:
                    connState === 'live'
                      ? '#EF4444'
                      : connState === 'offline'
                        ? 'var(--ink-muted)'
                        : '#F59E0B',
                  border:
                    connState === 'live'
                      ? '1px solid rgba(239, 68, 68, 0.5)'
                      : '1px solid currentColor',
                }}
                aria-label={`Connection status: ${connState}`}
              >
                {connState === 'offline' ? (
                  <WifiOff className="h-3 w-3" />
                ) : (
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${connState === 'live' ? 'live-pulse' : ''}`}
                    style={{ background: 'currentColor' }}
                  />
                )}
                {connState === 'live'
                  ? latencyMs !== null
                    ? (
                      <>
                        Live<span className="hidden sm:inline"> · {latencyMs}ms</span>
                      </>
                    )
                    : 'Live'
                  : connState === 'reconnecting'
                    ? 'Syncing'
                    : isOfflineCache
                      ? 'Offline'
                      : 'Connecting'}
              </span>
            </div>
          </div>
        </div>

        {/* Actions */}
        <div className="flex items-center gap-1.5">
          {onOpenTour && (
            <button
              type="button"
              onClick={onOpenTour}
              className="hidden h-8 w-8 items-center justify-center rounded-full text-xs transition hover:brightness-110 sm:inline-flex"
              style={{
                background: 'var(--surface-elevated)',
                color: 'var(--ink)',
              }}
              title="Take quick app tour"
              aria-label="Take quick app tour"
            >
              <HelpCircle className="h-3.5 w-3.5" style={{ color: 'var(--accent)' }} />
            </button>
          )}

          <button
            type="button"
            onClick={onCycleTheme}
            className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-xs font-semibold transition hover:brightness-110"
            style={{
              background: 'var(--surface-elevated)',
              color: 'var(--ink)',
            }}
            title={`Switch theme (current: ${THEME_LABEL[theme]})`}
            aria-label={`Switch theme, current theme ${THEME_LABEL[theme]}`}
          >
            <Palette className="h-3.5 w-3.5" style={{ color: 'var(--accent)' }} />
            <span className="hidden sm:inline">{THEME_LABEL[theme]}</span>
          </button>

          <div ref={bellRef} data-tour="bell" className="relative shrink-0">
            <button
              type="button"
              onClick={() => {
                setNudgeOpen(false);
                setBellShaking(false);
                onTogglePush();
              }}
              disabled={pushBusy}
              className="relative inline-flex h-8 w-8 items-center justify-center rounded-full text-xs transition hover:brightness-110 disabled:opacity-50"
              style={{
                background: pushEnabled ? 'var(--accent-soft)' : 'var(--surface-elevated)',
                color: pushEnabled ? 'var(--accent)' : 'var(--ink)',
                boxShadow: nudgeOpen ? '0 0 0 2px var(--accent)' : 'none',
              }}
              title={pushEnabled ? 'Wicket alerts enabled' : 'Enable wicket push alerts'}
              aria-label={pushEnabled ? 'Disable wicket push alerts' : 'Enable wicket push alerts'}
              aria-pressed={pushEnabled}
            >
              <span className={bellShaking ? 'bell-ring inline-flex' : 'inline-flex'}>
                {pushEnabled ? <Bell className="h-3.5 w-3.5" /> : <BellOff className="h-3.5 w-3.5" />}
              </span>
              {!pushEnabled && (
                <span
                  aria-hidden="true"
                  className="live-pulse absolute right-1 top-1 h-2 w-2 rounded-full"
                  style={{ background: 'var(--accent)', boxShadow: '0 0 0 1.5px var(--surface)' }}
                />
              )}
            </button>

            <AnimatePresence>
              {nudgeOpen && !pushEnabled && (
                <motion.div
                  role="status"
                  aria-live="polite"
                  initial={{ opacity: 0, y: -6, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -4, scale: 0.96 }}
                  transition={{ duration: 0.2 }}
                  className="absolute right-0 top-full z-50 mt-2.5 w-[244px] max-w-[calc(100vw-24px)] rounded-2xl p-3 sm:w-[264px]"
                  style={{
                    background: 'var(--surface)',
                    boxShadow: 'var(--shadow), inset 0 0 0 1px var(--accent-border)',
                  }}
                >
                  {/* Pointer triangle aligned directly under the bell button */}
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute -top-1.5 right-2.5 h-3 w-3 rotate-45"
                    style={{
                      background: 'var(--surface)',
                      boxShadow: '-1px -1px 0 var(--accent-border)',
                    }}
                  />
                  <div className="flex items-start gap-2.5">
                    <span
                      className="bell-ring mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full"
                      style={{ background: 'var(--accent-soft)', color: 'var(--accent)' }}
                    >
                      <Bell className="h-3.5 w-3.5" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-extrabold leading-tight" style={{ color: 'var(--ink)' }}>
                        Never miss a wicket
                      </p>
                      <p className="mt-0.5 text-[11px] leading-snug" style={{ color: 'var(--ink-muted)' }}>
                        Turn on alerts to get notified instantly whenever a wicket falls.
                      </p>
                      <div className="mt-2 flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setNudgeOpen(false);
                            setBellShaking(false);
                            onTogglePush();
                          }}
                          className="rounded-full px-3 py-1 text-[11px] font-bold transition hover:brightness-105"
                          style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
                        >
                          Enable alerts
                        </button>
                        <button
                          type="button"
                          onClick={snoozeNudge}
                          className="rounded-full px-2 py-1 text-[11px] font-semibold transition hover:opacity-80"
                          style={{ color: 'var(--ink-faint)' }}
                        >
                          Later
                        </button>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={snoozeNudge}
                      aria-label="Dismiss notification prompt"
                      className="-mr-1 -mt-0.5 rounded-full p-1 transition hover:opacity-80"
                      style={{ color: 'var(--ink-faint)' }}
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {user ? (
            <div ref={menuRef} className="relative shrink-0">
              <button
                type="button"
                onClick={() => setMenuOpen((o) => !o)}
                aria-haspopup="menu"
                aria-expanded={menuOpen}
                aria-label={`Account menu for ${user.name}`}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-full p-0.5 text-xs font-semibold transition hover:brightness-110 md:pr-2.5"
                style={{
                  background: 'var(--surface-elevated)',
                  color: 'var(--ink)',
                  boxShadow: menuOpen ? '0 0 0 2px var(--accent)' : 'none',
                }}
              >
                <span
                  className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full font-display text-[11px] font-extrabold"
                  style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
                >
                  {userInitials}
                </span>
                <span className="hidden max-w-[110px] truncate md:inline">
                  {user.name}
                </span>
                <ChevronDown
                  className={`hidden h-3.5 w-3.5 transition-transform md:inline ${menuOpen ? 'rotate-180' : ''}`}
                  style={{ color: 'var(--ink-faint)' }}
                />
              </button>

              {menuOpen && (
                <div
                  role="menu"
                  className="absolute right-0 top-full z-50 mt-2 w-56 overflow-hidden rounded-2xl p-1.5"
                  style={{
                    background: 'var(--surface)',
                    boxShadow: 'var(--shadow), inset 0 1px 0 rgba(255,255,255,0.08)',
                  }}
                >
                  <div className="rounded-xl px-3 py-2.5" style={{ background: 'var(--surface-subtle)' }}>
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-sm font-bold" style={{ color: 'var(--ink)' }}>
                        {user.name}
                      </span>
                      <span
                        className="inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[9.5px] font-extrabold uppercase tracking-wider"
                        style={{ background: 'var(--accent-soft)', color: 'var(--accent)' }}
                      >
                        {user.role === 'admin' && <ShieldCheck className="h-2.5 w-2.5" />}
                        {user.role}
                      </span>
                    </div>
                    <p className="mt-0.5 truncate text-[11px]" style={{ color: 'var(--ink-faint)' }}>
                      {user.email}
                    </p>
                  </div>

                  {onOpenTour && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setMenuOpen(false);
                        onOpenTour();
                      }}
                      className="mt-1 flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-bold transition hover:brightness-110"
                      style={{ color: 'var(--ink)' }}
                    >
                      <HelpCircle className="h-3.5 w-3.5" style={{ color: 'var(--accent)' }} />
                      App tour
                    </button>
                  )}

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false);
                      onLogout();
                    }}
                    className="mt-0.5 flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-bold transition hover:brightness-110"
                    style={{ color: 'var(--wicket)' }}
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    Sign out
                  </button>
                </div>
              )}
            </div>
          ) : (
            <button
              type="button"
              onClick={onOpenAuth}
              className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-bold transition hover:brightness-105"
              style={{
                background: 'var(--accent)',
                color: 'var(--accent-ink)',
              }}
            >
              <User className="h-3.5 w-3.5" />
              Sign in
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
