import { AnimatePresence, motion } from 'framer-motion';
import {
  Bell,
  ChevronLeft,
  ChevronRight,
  MessageSquare,
  Radio,
  Sparkles,
  Target,
  TrendingUp,
  User,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { TabKey } from '../types';

export const TOUR_STORAGE_KEY = 'krikbuzz_tour_done_v1';

interface TourStep {
  tab: TabKey;
  target: string; // matches [data-tour="..."]
  pad?: number;
  radius?: number;
  kicker: string;
  title: string;
  description: string;
  highlights: string[];
  icon: React.ReactNode;
}

const STEPS: TourStep[] = [
  {
    tab: 'live',
    target: 'scoreboard',
    pad: 5,
    radius: 20,
    kicker: 'Step 1 · Live Scoreboard',
    title: 'Under-a-Second Updates',
    description:
      'Streams over WebSocket with a gap-free Seq # cursor. If you lose network, every missed ball replays in order automatically.',
    highlights: ['Live runs, wickets, overs & CRR/RRR', 'Synced Seq # proof in top right'],
    icon: <Radio className="h-4 w-4" />,
  },
  {
    tab: 'live',
    target: 'livepitch',
    pad: 5,
    radius: 18,
    kicker: 'Step 2 · Live Pitch',
    title: 'Wagon-Wheel Simulator',
    description:
      'Watch every ball bowl up the 22-yard pitch and arc into named fielding zones with ghost trails from the current over.',
    highlights: ['Tap the oval to replay any ball', 'Toggle Wheel / Single trails'],
    icon: <TrendingUp className="h-4 w-4" />,
  },
  {
    tab: 'predict',
    target: 'predict',
    pad: 5,
    radius: 20,
    kicker: 'Step 3 · Predictions',
    title: 'Call the Next Over',
    description:
      'Pick 0–5, 6–10, or 11+ runs before the over starts. Locks automatically on the first ball and updates the podium live.',
    highlights: ['10 pts exact · 3 pts adjacent', 'One prediction per fan per over'],
    icon: <Target className="h-4 w-4" />,
  },
  {
    tab: 'chat',
    target: 'chat',
    pad: 4,
    radius: 20,
    kicker: 'Step 4 · Live Chat',
    title: 'Moderated Fan Stand',
    description:
      'Cheer in real time with one-tap chants or custom messages. Protected by a 5-per-10s rate limit and AI moderation.',
    highlights: ['5-dot quota meter above chat', 'Sign in to join the stand'],
    icon: <MessageSquare className="h-4 w-4" />,
  },
  {
    tab: 'ask',
    target: 'ask',
    pad: 4,
    radius: 20,
    kicker: 'Step 5 · Pitch Insights',
    title: 'Ask Stats by Text or Voice',
    description:
      'Ask live match questions grounded strictly in stored stats — zero guesswork, honest refusals when data is unavailable.',
    highlights: ['Debounced Voice Ask waits for pause', 'Tap stat chips for instant answers'],
    icon: <Sparkles className="h-4 w-4" />,
  },
  {
    tab: 'live',
    target: 'bell',
    pad: 6,
    radius: 999,
    kicker: 'Step 6 · Wicket Alerts',
    title: 'Never Miss a Wicket',
    description:
      'Tap this bell icon to enable instant wicket push notifications so you catch big moments even while away from the tab.',
    highlights: ['Live push alerts on every wicket', 'Mute anytime with one tap'],
    icon: <Bell className="h-4 w-4" />,
  },
  {
    tab: 'live',
    target: 'profile',
    pad: 5,
    radius: 999,
    kicker: 'Step 7 · Profile & Popups',
    title: 'Popups, Tour & Account',
    description:
      'Closing (×) a SIX or WICKET popup pauses celebratory popups for this session. Open your profile menu to toggle Match popups, replay this tour, or sign out.',
    highlights: ['Match popups: On / Paused toggle', 'Replay App tour anytime'],
    icon: <User className="h-4 w-4" />,
  },
];

interface Rect {
  top: number;
  left: number;
  width: number;
  height: number;
}

interface AppTourProps {
  open: boolean;
  stepIndex: number;
  onStepChange: (index: number) => void;
  onTabPreview: (tab: TabKey) => void;
  onClose: (markDone: boolean) => void;
}

function findVisibleTarget(name: string): HTMLElement | null {
  const nodes = document.querySelectorAll<HTMLElement>(`[data-tour="${name}"]`);
  for (const el of nodes) {
    const r = el.getBoundingClientRect();
    // Skip hidden responsive duplicates (display: none yields 0x0 or offsetParent === null)
    if (r.width > 0 && r.height > 0 && (el.offsetParent !== null || getComputedStyle(el).position === 'fixed')) {
      return el;
    }
  }
  return null;
}

export function AppTour({
  open,
  stepIndex,
  onStepChange,
  onTabPreview,
  onClose,
}: AppTourProps) {
  const step = STEPS[stepIndex] ?? STEPS[0];
  const isFirst = stepIndex === 0;
  const isLast = stepIndex === STEPS.length - 1;

  const [spot, setSpot] = useState<Rect | null>(null);
  const [cardHeight, setCardHeight] = useState(258);
  const cardRef = useRef<HTMLDivElement | null>(null);
  const [vw, setVw] = useState(() => (typeof window === 'undefined' ? 390 : window.innerWidth));
  const [vh, setVh] = useState(() => (typeof window === 'undefined' ? 844 : window.innerHeight));

  // Measure actual card height so top-docked placement never overlaps the spotlight
  useEffect(() => {
    if (!open) return;
    const h = cardRef.current?.offsetHeight;
    if (h && Math.abs(h - cardHeight) > 2) setCardHeight(h);
  }, [open, stepIndex, spot, cardHeight]);

  const measureTarget = useCallback((shouldScroll: boolean) => {
    const el = findVisibleTarget(step.target);
    if (!el) {
      setSpot(null);
      return;
    }
    const r0 = el.getBoundingClientRect();
    const isOffscreen = r0.top < 72 || r0.bottom > window.innerHeight - 90;
    if (shouldScroll && isOffscreen && step.target !== 'bell') {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      window.setTimeout(() => {
        const r = el.getBoundingClientRect();
        const pad = step.pad ?? 5;
        setSpot({
          top: Math.max(4, r.top - pad),
          left: Math.max(4, r.left - pad),
          width: Math.min(window.innerWidth - 8, r.width + pad * 2),
          height: r.height + pad * 2,
        });
      }, 340);
      return;
    }
    const pad = step.pad ?? 5;
    setSpot({
      top: Math.max(4, r0.top - pad),
      left: Math.max(4, r0.left - pad),
      width: Math.min(window.innerWidth - 8, r0.width + pad * 2),
      height: r0.height + pad * 2,
    });
  }, [step.target, step.pad]);

  // Switch active tab and measure after layout settles
  useEffect(() => {
    if (!open) return;
    onTabPreview(step.tab);
    const t1 = window.setTimeout(() => measureTarget(true), 120);
    const t2 = window.setTimeout(() => measureTarget(false), 380);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, stepIndex]);

  // Keep spotlight locked on resize / scroll
  useEffect(() => {
    if (!open) return;
    const onResize = () => {
      setVw(window.innerWidth);
      setVh(window.innerHeight);
      measureTarget(false);
    };
    const onScroll = () => measureTarget(false);
    window.addEventListener('resize', onResize);
    window.addEventListener('scroll', onScroll, true);
    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('scroll', onScroll, true);
    };
  }, [open, measureTarget]);

  // Keyboard navigation
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose(true);
      if (e.key === 'ArrowRight' && !isLast) onStepChange(stepIndex + 1);
      if (e.key === 'ArrowLeft' && !isFirst) onStepChange(stepIndex - 1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, stepIndex, isFirst, isLast, onClose, onStepChange]);

  // Compute smart card placement + pointer arrow aligned to target center
  const cardWidth = Math.min(344, vw - 24);
  const estCardHeight = cardHeight;
  const gap = 14;

  let cardTop = Math.max(16, (vh - estCardHeight) / 2);
  let cardLeft = Math.max(12, (vw - cardWidth) / 2);
  let arrowSide: 'top' | 'bottom' | null = null;
  let arrowLeft = cardWidth / 2;

  if (spot) {
    const targetCenterX = spot.left + spot.width / 2;
    const spaceBelow = vh - (spot.top + spot.height) - 16;
    const spaceAbove = spot.top - 16;

    // Horizontally keep card inside viewport while pointing at target center
    cardLeft = Math.min(
      Math.max(12, targetCenterX - cardWidth / 2),
      vw - cardWidth - 12,
    );
    arrowLeft = Math.min(Math.max(22, targetCenterX - cardLeft), cardWidth - 22);

    if (spaceBelow >= estCardHeight + gap) {
      cardTop = spot.top + spot.height + gap;
      arrowSide = 'top';
    } else if (spaceAbove >= estCardHeight + gap) {
      cardTop = Math.max(12, spot.top - estCardHeight - gap);
      arrowSide = 'bottom';
    } else {
      // Target fills most of the mobile viewport (e.g. Chat / Ask): dock neatly near bottom
      cardTop = Math.max(76, vh - estCardHeight - 92);
      arrowSide = null;
    }
  }

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50"
          role="dialog"
          aria-modal="true"
          aria-labelledby="app-tour-title"
        >
          {/* Click-to-skip backdrop fallback when no spotlight target is found */}
          {!spot && (
            <div
              className="absolute inset-0 bg-black/70 backdrop-blur-[2px]"
              onClick={() => onClose(true)}
            />
          )}

          {/* Animated Spotlight Cutout + Glowing Highlight Ring */}
          {spot && (
            <>
              {/* Click-outside scrim layer that never blocks the glowing ring itself */}
              <div
                className="fixed inset-0"
                onClick={() => onClose(true)}
                aria-hidden="true"
              />
              <motion.div
                aria-hidden="true"
                initial={false}
                animate={{
                  top: spot.top,
                  left: spot.left,
                  width: spot.width,
                  height: spot.height,
                  borderRadius: step.radius ?? 18,
                }}
                transition={{ type: 'spring', stiffness: 360, damping: 32 }}
                className="pointer-events-none fixed"
                style={{
                  boxShadow:
                    '0 0 0 9999px rgba(4, 12, 18, 0.72), 0 0 0 2.5px var(--accent), 0 0 22px rgba(255, 201, 40, 0.35)',
                }}
              />
            </>
          )}

          {/* Anchored Coach-Mark Callout Card */}
          <motion.div
            ref={cardRef}
            key={stepIndex}
            initial={{ opacity: 0, y: arrowSide === 'bottom' ? 8 : -8, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, scale: 0.96 }}
            transition={{ type: 'spring', stiffness: 420, damping: 30 }}
            className="fixed z-[2] rounded-3xl p-4"
            style={{
              top: cardTop,
              left: cardLeft,
              width: cardWidth,
              background: 'var(--surface)',
              color: 'var(--ink)',
              boxShadow: '0 22px 54px rgba(0, 0, 0, 0.55), inset 0 0 0 1px var(--accent-border)',
            }}
          >
            {/* Directional Pointer Caret aimed right at the highlighted element */}
            {arrowSide === 'top' && (
              <span
                aria-hidden="true"
                className="pointer-events-none absolute -top-2 h-3.5 w-3.5 -translate-x-1/2 rotate-45"
                style={{
                  left: arrowLeft,
                  background: 'var(--surface)',
                  boxShadow: '-1px -1px 0 var(--accent-border)',
                }}
              />
            )}
            {arrowSide === 'bottom' && (
              <span
                aria-hidden="true"
                className="pointer-events-none absolute -bottom-2 h-3.5 w-3.5 -translate-x-1/2 rotate-45"
                style={{
                  left: arrowLeft,
                  background: 'var(--surface)',
                  boxShadow: '1px 1px 0 var(--accent-border)',
                }}
              />
            )}

            {/* Header row */}
            <div className="flex items-start justify-between gap-2.5">
              <div className="flex min-w-0 items-center gap-2.5">
                <span
                  className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
                  style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
                >
                  {step.icon}
                </span>
                <div className="min-w-0">
                  <span
                    className="font-mono-num text-[9.5px] font-bold uppercase tracking-[0.14em]"
                    style={{ color: 'var(--accent)' }}
                  >
                    {step.kicker}
                  </span>
                  <h2
                    id="app-tour-title"
                    className="truncate font-display text-lg font-extrabold leading-tight"
                    style={{ color: 'var(--ink)' }}
                  >
                    {step.title}
                  </h2>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onClose(true)}
                aria-label="Skip app tour"
                className="-mr-1 -mt-1 shrink-0 rounded-full p-1.5 transition hover:opacity-80"
                style={{ color: 'var(--ink-faint)', background: 'var(--surface-subtle)' }}
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>

            <p className="mt-2.5 text-[12.5px] leading-snug" style={{ color: 'var(--ink-muted)' }}>
              {step.description}
            </p>

            <ul className="mt-2.5 space-y-1">
              {step.highlights.map((tip) => (
                <li
                  key={tip}
                  className="flex items-center gap-2 rounded-xl px-2.5 py-1 text-[11px] font-semibold"
                  style={{ background: 'var(--surface-subtle)', color: 'var(--ink)' }}
                >
                  <span
                    aria-hidden="true"
                    className="h-1.5 w-1.5 shrink-0 rounded-full"
                    style={{ background: 'var(--accent)' }}
                  />
                  <span>{tip}</span>
                </li>
              ))}
            </ul>

            {/* Progress dots */}
            <div className="mt-3 flex items-center justify-center gap-1.5" aria-label={`Step ${stepIndex + 1} of ${STEPS.length}`}>
              {STEPS.map((_, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => onStepChange(idx)}
                  aria-label={`Go to step ${idx + 1}`}
                  className="h-1.5 rounded-full transition-all"
                  style={{
                    width: idx === stepIndex ? 20 : 6,
                    background: idx === stepIndex ? 'var(--accent)' : 'var(--border-strong)',
                  }}
                />
              ))}
            </div>

            {/* Footer actions */}
            <div className="mt-3 flex items-center justify-between gap-2">
              {isFirst ? (
                <button
                  type="button"
                  onClick={() => onClose(true)}
                  className="rounded-full px-2.5 py-1 text-xs font-semibold transition hover:opacity-80"
                  style={{ color: 'var(--ink-faint)' }}
                >
                  Skip tour
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => onStepChange(stepIndex - 1)}
                  className="inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-bold transition hover:brightness-110"
                  style={{ background: 'var(--surface-subtle)', color: 'var(--ink)' }}
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                  Back
                </button>
              )}

              <button
                type="button"
                onClick={() => (isLast ? onClose(true) : onStepChange(stepIndex + 1))}
                className="inline-flex items-center gap-1 rounded-full px-4 py-1.5 text-xs font-extrabold transition hover:brightness-105"
                style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
              >
                {isLast ? 'Got it!' : 'Next'}
                {!isLast && <ChevronRight className="h-3.5 w-3.5" />}
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
