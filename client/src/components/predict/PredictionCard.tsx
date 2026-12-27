import { motion } from 'framer-motion';
import { CheckCircle2, Clock, Lock } from 'lucide-react';
import type { PredictionBucket, PredictionRecord, Scoreboard, User } from '../../types';
import { BatBallIllustration } from '../CricketArt';

const BUCKETS: Array<{
  value: PredictionBucket;
  label: string;
  hint: string;
  keyHint: string;
  bars: number;
}> = [
  { value: '0-5', label: '0–5', hint: 'Tight', keyHint: '1', bars: 1 },
  { value: '6-10', label: '6–10', hint: 'Par', keyHint: '2', bars: 2 },
  { value: '11+', label: '11+', hint: 'Big', keyHint: '3', bars: 3 },
];

interface PredictionCardProps {
  innings: number;
  targetOver: number;
  overOpen: boolean;
  scoreboard: Scoreboard | null;
  alreadyPicked?: PredictionRecord;
  busyBucket: PredictionBucket | null;
  feedback: { kind: 'ok' | 'err'; text: string } | null;
  user: User | null;
  onSubmit: (bucket: PredictionBucket) => void;
  onOpenAuth: () => void;
}

export function PredictionCard({
  innings,
  targetOver,
  overOpen,
  scoreboard,
  alreadyPicked,
  busyBucket,
  feedback,
  user,
  onSubmit,
  onOpenAuth,
}: PredictionCardProps) {
  const ballsDoneInOver = scoreboard ? scoreboard.legalBalls % 6 : 0;
  const ballsLeft = 6 - ballsDoneInOver;

  return (
    <section
      data-tour="predict"
      className="overflow-hidden rounded-2xl p-4"
      style={{ background: 'var(--surface)', boxShadow: 'var(--card-shadow)' }}
      aria-label="Next over prediction"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2.5">
          <BatBallIllustration className="h-11 w-11 shrink-0" />
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2 className="font-display text-xl font-extrabold uppercase leading-none tracking-wide" style={{ color: 'var(--ink)' }}>
                {overOpen ? `Predict Over ${targetOver}` : 'Over Closed'}
              </h2>
              <span
                className="inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider"
                style={{
                  background: alreadyPicked || !overOpen ? 'var(--surface-subtle)' : 'var(--accent-soft)',
                  color: alreadyPicked || !overOpen ? 'var(--ink-muted)' : 'var(--accent)',
                }}
              >
                {alreadyPicked ? (
                  <>
                    <CheckCircle2 className="h-3 w-3" /> Locked
                  </>
                ) : !overOpen ? (
                  <>
                    <Lock className="h-3 w-3" /> Closed
                  </>
                ) : (
                  <>
                    <span className="live-pulse h-1.5 w-1.5 rounded-full" style={{ background: 'currentColor' }} />
                    Open
                  </>
                )}
              </span>
            </div>
            <p className="mt-1 text-[11px]" style={{ color: 'var(--ink-faint)' }}>
              Innings {innings} · Exact <strong style={{ color: 'var(--accent)' }}>+10</strong> · Close <strong style={{ color: 'var(--extra)' }}>+3</strong>
            </p>
          </div>
        </div>
      </div>

      {/* Tactile borderless bucket cards */}
      <div className="mt-3.5 grid grid-cols-3 gap-2.5">
        {BUCKETS.map((b) => {
          const isPicked = alreadyPicked?.bucket === b.value;
          const disabled = Boolean(busyBucket) || Boolean(alreadyPicked) || !overOpen;
          return (
            <motion.button
              key={b.value}
              type="button"
              whileTap={disabled ? undefined : { scale: 0.94 }}
              whileHover={disabled ? undefined : { y: -2 }}
              disabled={disabled}
              onClick={() => onSubmit(b.value)}
              className="flex flex-col items-center justify-between rounded-2xl px-2.5 py-3 text-center transition hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-65"
              style={{
                background: isPicked ? 'var(--accent)' : 'var(--surface-elevated)',
                color: isPicked ? 'var(--accent-ink)' : 'var(--ink)',
                boxShadow: isPicked
                  ? '0 8px 22px rgba(255, 201, 40, 0.24)'
                  : 'inset 0 1px 0 rgba(255,255,255,0.06)',
              }}
            >
              <div className="flex w-full items-center justify-between text-[9px] font-bold uppercase opacity-75">
                <span>{b.hint}</span>
                <kbd
                  className="rounded px-1 font-mono-num leading-tight"
                  style={{
                    background: isPicked ? 'rgba(0,0,0,0.14)' : 'var(--surface-subtle)',
                  }}
                >
                  {b.keyHint}
                </kbd>
              </div>

              <span className="my-2 font-display font-mono-num text-2xl font-extrabold leading-none">
                {b.label}
              </span>

              <div className="flex items-end gap-1" aria-hidden="true">
                {[1, 2, 3].map((lvl) => (
                  <span
                    key={lvl}
                    className="w-2 rounded-full transition-colors"
                    style={{
                      height: `${lvl * 4 + 2}px`,
                      background:
                        lvl <= b.bars
                          ? isPicked
                            ? 'var(--accent-ink)'
                            : 'var(--accent)'
                          : isPicked
                            ? 'rgba(0,0,0,0.18)'
                            : 'var(--dot)',
                    }}
                  />
                ))}
              </div>
            </motion.button>
          );
        })}
      </div>

      {/* Over lock countdown */}
      {scoreboard && overOpen && (
        <div className="mt-3.5 space-y-1.5 rounded-xl px-3 py-2" style={{ background: 'var(--surface-subtle)' }}>
          <div className="flex items-center justify-between text-[11px] font-medium" style={{ color: 'var(--ink-muted)' }}>
            <span className="inline-flex items-center gap-1.5">
              <Clock className="h-3 w-3" style={{ color: 'var(--accent)' }} />
              Locks when Over {targetOver} starts
            </span>
            <span className="font-mono-num font-bold" style={{ color: 'var(--ink)' }}>
              {ballsLeft} ball{ballsLeft === 1 ? '' : 's'} left
            </span>
          </div>
          <div className="flex gap-1" aria-hidden="true">
            {[1, 2, 3, 4, 5, 6].map((slot) => (
              <div
                key={slot}
                className="h-1.5 flex-1 rounded-full transition-colors duration-200"
                style={{
                  background: slot <= ballsDoneInOver ? 'var(--accent)' : 'var(--dot)',
                }}
              />
            ))}
          </div>
        </div>
      )}

      {!user && (
        <p className="mt-3 text-center text-xs" style={{ color: 'var(--ink-muted)' }}>
          <button
            type="button"
            onClick={onOpenAuth}
            className="font-bold underline"
            style={{ color: 'var(--accent)' }}
          >
            Sign in
          </button>{' '}
          to lock picks and climb the live leaderboard.
        </p>
      )}

      {feedback && (
        <p
          role="status"
          className="mt-3 rounded-xl px-3 py-2 text-xs font-semibold"
          style={{
            background: feedback.kind === 'ok' ? 'var(--accent-soft)' : 'var(--wicket-soft)',
            color: feedback.kind === 'ok' ? 'var(--accent)' : 'var(--wicket)',
          }}
        >
          {feedback.text}
        </p>
      )}
    </section>
  );
}
