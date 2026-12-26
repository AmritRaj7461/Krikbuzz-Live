import { Bell, BellOff, ChevronDown, LogOut, Palette, ShieldCheck, User, WifiOff } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { ConnectionState } from '../hooks/useMatchStream';
import type { ThemeMode, User as AuthUser } from '../types';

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
}: TopBarProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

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

          <button
            type="button"
            onClick={onTogglePush}
            disabled={pushBusy}
            className="inline-flex h-8 w-8 items-center justify-center rounded-full text-xs transition hover:brightness-110 disabled:opacity-50"
            style={{
              background: pushEnabled ? 'var(--accent-soft)' : 'var(--surface-elevated)',
              color: pushEnabled ? 'var(--accent)' : 'var(--ink)',
            }}
            title={pushEnabled ? 'Wicket alerts enabled' : 'Enable wicket push alerts'}
            aria-label={pushEnabled ? 'Disable wicket push alerts' : 'Enable wicket push alerts'}
            aria-pressed={pushEnabled}
          >
            {pushEnabled ? <Bell className="h-3.5 w-3.5" /> : <BellOff className="h-3.5 w-3.5" />}
          </button>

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

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false);
                      onLogout();
                    }}
                    className="mt-1 flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-bold transition hover:brightness-110"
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
