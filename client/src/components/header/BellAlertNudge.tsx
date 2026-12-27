import { AnimatePresence, motion } from 'framer-motion';
import { Bell, BellOff, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

const NUDGE_SNOOZE_KEY = 'krikbuzz_push_nudge_snooze';
const NUDGE_SNOOZE_MS = 10 * 60 * 1000; // 10 min after manual dismiss
const AWAY_RETRIGGER_MS = 30 * 1000; // shake again when returning after >= 30s away

interface BellAlertNudgeProps {
  pushEnabled: boolean;
  pushBusy: boolean;
  ready: boolean;
  onTogglePush: () => void;
}

export function BellAlertNudge({
  pushEnabled,
  pushBusy,
  ready,
  onTogglePush,
}: BellAlertNudgeProps) {
  const [bellShaking, setBellShaking] = useState(false);
  const [nudgeOpen, setNudgeOpen] = useState(false);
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
    const t = window.setTimeout(triggerBellNudge, 650);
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

  return (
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
  );
}
