import { Bell, BellOff, ChevronDown, HelpCircle, LogOut, ShieldCheck } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { initialsOf } from '../../lib/format';
import type { User } from '../../types';

interface ProfileMenuProps {
  user: User;
  onLogout: () => void;
  onOpenTour?: () => void;
  ballPopupsMuted?: boolean;
  onToggleBallPopups?: () => void;
}

export function ProfileMenu({
  user,
  onLogout,
  onOpenTour,
  ballPopupsMuted = false,
  onToggleBallPopups,
}: ProfileMenuProps) {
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

  return (
    <div ref={menuRef} data-tour="profile" className="relative shrink-0">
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
          {initialsOf(user.name)}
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

          {onToggleBallPopups && (
            <button
              type="button"
              role="menuitemcheckbox"
              aria-checked={!ballPopupsMuted}
              onClick={onToggleBallPopups}
              className="mt-1 flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-xs font-bold transition hover:brightness-110"
              style={{ color: 'var(--ink)' }}
            >
              <span className="inline-flex items-center gap-2">
                {ballPopupsMuted ? (
                  <BellOff className="h-3.5 w-3.5" style={{ color: 'var(--ink-faint)' }} />
                ) : (
                  <Bell className="h-3.5 w-3.5" style={{ color: 'var(--accent)' }} />
                )}
                Match popups
              </span>
              <span
                className="rounded-full px-2 py-0.5 font-mono-num text-[9.5px] font-extrabold uppercase tracking-wider"
                style={{
                  background: ballPopupsMuted ? 'var(--surface-subtle)' : 'var(--accent-soft)',
                  color: ballPopupsMuted ? 'var(--ink-faint)' : 'var(--accent)',
                }}
              >
                {ballPopupsMuted ? 'Paused' : 'On'}
              </span>
            </button>
          )}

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
  );
}
