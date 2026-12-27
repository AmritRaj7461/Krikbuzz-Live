import { HelpCircle, Palette, User, WifiOff } from 'lucide-react';
import type { ConnectionState } from '../hooks/useMatchStream';
import type { ThemeMode, User as AuthUser } from '../types';
import { BellAlertNudge } from './header/BellAlertNudge';
import { ProfileMenu } from './header/ProfileMenu';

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
  ballPopupsMuted?: boolean;
  onToggleBallPopups?: () => void;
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
  ballPopupsMuted,
  onToggleBallPopups,
  ready = true,
}: TopBarProps) {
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
        <div className="flex min-w-0 items-center gap-2">
          {/* Fixed Brand Mark — circular emerald mirroring avatar on the right */}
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

          <BellAlertNudge
            pushEnabled={pushEnabled}
            pushBusy={pushBusy}
            ready={ready}
            onTogglePush={onTogglePush}
          />

          {user ? (
            <ProfileMenu
              user={user}
              onLogout={onLogout}
              onOpenTour={onOpenTour}
              ballPopupsMuted={ballPopupsMuted}
              onToggleBallPopups={onToggleBallPopups}
            />
          ) : (
            <button
              type="button"
              data-tour="profile"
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
