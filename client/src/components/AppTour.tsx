import { AnimatePresence, motion } from 'framer-motion';
import {
  ChevronLeft,
  ChevronRight,
  MessageSquare,
  Radio,
  Sparkles,
  Target,
  TrendingUp,
  X,
} from 'lucide-react';
import { useEffect } from 'react';
import type { TabKey } from '../types';

export const TOUR_STORAGE_KEY = 'krikbuzz_tour_done_v1';

interface TourStep {
  tab: TabKey;
  kicker: string;
  title: string;
  description: string;
  highlights: string[];
  icon: React.ReactNode;
}

const STEPS: TourStep[] = [
  {
    tab: 'live',
    kicker: 'Step 1 · Live Feed',
    title: 'Real-Time Score & Wagon-Wheel',
    description:
      'Every delivery streams over WebSocket in under a second with a gap-free Seq # cursor. If you lose network, you catch up automatically.',
    highlights: ['Tap the pitch oval to replay any ball', 'Toggle Wheel / Single shot trails'],
    icon: <Radio className="h-5 w-5" />,
  },
  {
    tab: 'live',
    kicker: 'Step 2 · Analytics',
    title: 'Match Pulse & Ball-by-Ball',
    description:
      'Switch between Bars & Worm charts, open the Full Scorecard, or tap any ball card to expand AI commentary and react live.',
    highlights: ['Filter by 4s & 6s, Wickets, or Extras', 'Scroll down to lazy-load older balls'],
    icon: <TrendingUp className="h-5 w-5" />,
  },
  {
    tab: 'predict',
    kicker: 'Step 3 · Predictions',
    title: 'Call the Next Over',
    description:
      'Before an over begins, predict its run bucket (0–5, 6–10, or 11+). Picks lock automatically when the first ball is bowled.',
    highlights: ['10 pts exact · 3 pts adjacent bucket', 'Live Top-3 podium leaderboard'],
    icon: <Target className="h-5 w-5" />,
  },
  {
    tab: 'chat',
    kicker: 'Step 4 · Fan Stand',
    title: 'Live Moderated Fan Chat',
    description:
      'React with fans in real time using one-tap chants or your own message. Protected by a 5-per-10s rate limit and AI moderation.',
    highlights: ['Live 5-dot message quota meter', 'Tap Sign in / Avatar to join'],
    icon: <MessageSquare className="h-5 w-5" />,
  },
  {
    tab: 'ask',
    kicker: 'Step 5 · AI & Alerts',
    title: 'Pitch Insights & Wicket Alerts',
    description:
      'Ask match stats by typing or using Voice Ask — every number is verified against live data, zero guesswork. Enable the bell for instant wicket alerts.',
    highlights: ['Try "Who is the top scorer?"', 'Tap the header Bell for alerts'],
    icon: <Sparkles className="h-5 w-5" />,
  },
];

interface AppTourProps {
  open: boolean;
  stepIndex: number;
  onStepChange: (index: number) => void;
  onTabPreview: (tab: TabKey) => void;
  onClose: (markDone: boolean) => void;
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

  // Sync the visible mobile tab to match the current tour step
  useEffect(() => {
    if (!open) return;
    onTabPreview(step.tab);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, stepIndex]);

  // Keyboard navigation: Left / Right / Escape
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

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center p-3 pb-6 sm:items-center sm:p-5"
          role="dialog"
          aria-modal="true"
          aria-labelledby="app-tour-title"
        >
          {/* Subtle backdrop scrim */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="absolute inset-0 bg-black/60 backdrop-blur-[2px]"
            onClick={() => onClose(true)}
          />

          {/* Floating elevated tour card */}
          <motion.div
            key={stepIndex}
            initial={{ opacity: 0, y: 18, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.97 }}
            transition={{ type: 'spring', stiffness: 420, damping: 32 }}
            className="relative z-[1] w-full max-w-[380px] overflow-hidden rounded-3xl p-4 sm:p-5"
            style={{
              background: 'var(--surface)',
              color: 'var(--ink)',
              boxShadow: '0 22px 56px rgba(0, 0, 0, 0.5), inset 0 0 0 1px var(--accent-border)',
            }}
          >
            {/* Top row: Icon badge + step kicker + close */}
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span
                  className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl"
                  style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
                >
                  {step.icon}
                </span>
                <div>
                  <span
                    className="font-mono-num text-[10px] font-bold uppercase tracking-[0.14em]"
                    style={{ color: 'var(--accent)' }}
                  >
                    {step.kicker}
                  </span>
                  <h2
                    id="app-tour-title"
                    className="font-display text-xl font-extrabold leading-tight"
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
                className="-mr-1 -mt-1 rounded-full p-1.5 transition hover:opacity-80"
                style={{ color: 'var(--ink-faint)', background: 'var(--surface-subtle)' }}
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Description */}
            <p className="mt-3 text-[13px] leading-relaxed" style={{ color: 'var(--ink-muted)' }}>
              {step.description}
            </p>

            {/* Scannable quick tips */}
            <ul className="mt-3 space-y-1.5">
              {step.highlights.map((tip) => (
                <li
                  key={tip}
                  className="flex items-center gap-2 rounded-xl px-2.5 py-1.5 text-[11.5px] font-semibold"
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
            <div className="mt-4 flex items-center justify-center gap-1.5" aria-label={`Step ${stepIndex + 1} of ${STEPS.length}`}>
              {STEPS.map((_, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => onStepChange(idx)}
                  aria-label={`Go to step ${idx + 1}`}
                  className="h-1.5 rounded-full transition-all"
                  style={{
                    width: idx === stepIndex ? 22 : 6,
                    background: idx === stepIndex ? 'var(--accent)' : 'var(--border-strong)',
                  }}
                />
              ))}
            </div>

            {/* Footer controls */}
            <div className="mt-4 flex items-center justify-between gap-2">
              {isFirst ? (
                <button
                  type="button"
                  onClick={() => onClose(true)}
                  className="rounded-full px-3 py-1.5 text-xs font-semibold transition hover:opacity-80"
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
                onClick={() => {
                  if (isLast) {
                    onClose(true);
                  } else {
                    onStepChange(stepIndex + 1);
                  }
                }}
                className="inline-flex items-center gap-1 rounded-full px-4 py-2 text-xs font-extrabold transition hover:brightness-105"
                style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
              >
                {isLast ? 'Got it — Let’s play!' : 'Next'}
                {!isLast && <ChevronRight className="h-3.5 w-3.5" />}
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
