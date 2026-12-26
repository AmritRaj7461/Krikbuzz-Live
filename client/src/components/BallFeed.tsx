import { motion } from 'framer-motion';
import { Sparkles, Trophy } from 'lucide-react';
import { formatTimeShort, getBallBadgeStyle } from '../lib/ballBadge';
import type { BallEvent, InningsSummary } from '../types';

interface BallFeedProps {
  balls: BallEvent[];
  summaries: InningsSummary[];
  loading: boolean;
}

export function BallFeed({ balls, summaries, loading }: BallFeedProps) {
  const ordered = [...balls].reverse();

  return (
    <div className="space-y-3">
      {/* G2: AI Innings Summary Cards */}
      {summaries.map((sum) => (
        <article
          key={`${sum.cycle}-${sum.innings}`}
          className="rounded-2xl border p-4"
          style={{
            background: 'var(--accent-soft)',
            borderColor: 'var(--accent-border)',
          }}
        >
          <div className="mb-1.5 flex items-center gap-2 text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--accent)' }}>
            <Trophy className="h-3.5 w-3.5" />
            Innings {sum.innings} AI Summary
          </div>
          <p className="text-sm font-semibold" style={{ color: 'var(--ink)' }}>
            {sum.summary}
          </p>
          <ul className="mt-2.5 space-y-1.5 text-xs" style={{ color: 'var(--ink-muted)' }}>
            {sum.highlights.map((h, i) => (
              <li key={i} className="flex items-start gap-2">
                <span
                  className="mt-0.5 inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full font-mono-num text-[10px] font-bold"
                  style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
                >
                  {i + 1}
                </span>
                <span>{h}</span>
              </li>
            ))}
          </ul>
        </article>
      ))}

      <div className="flex items-center justify-between gap-2 px-0.5">
        <h2 className="whitespace-nowrap font-display text-xs font-bold uppercase tracking-wider sm:text-sm" style={{ color: 'var(--ink-muted)' }}>
          Ball-by-Ball
          <span className="hidden sm:inline"> Commentary</span>
        </h2>
        <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap text-[11px]" style={{ color: 'var(--ink-faint)' }}>
          <Sparkles className="h-3 w-3" style={{ color: 'var(--accent)' }} />
          Grounded AI
          <span className="hidden sm:inline"> · never blocks feed</span>
        </span>
      </div>

      {loading && ordered.length === 0 ? (
        <div className="space-y-2.5">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="rounded-xl border p-3.5" style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}>
              <div className="skeleton mb-2 h-4 w-28" />
              <div className="skeleton h-4 w-full" />
            </div>
          ))}
        </div>
      ) : ordered.length === 0 ? (
        <div
          className="rounded-xl border border-dashed p-6 text-center text-sm"
          style={{ borderColor: 'var(--border-strong)', color: 'var(--ink-muted)' }}
        >
          No deliveries yet — the match simulator bowls every few seconds.
        </div>
      ) : (
        <ol className="space-y-2" aria-label="Ball by ball feed">
          {ordered.map((b, idx) => {
            const st = getBallBadgeStyle(b.label);
            const overStamp = `${b.over - 1}.${b.ballInOver}`;
            return (
              <motion.li
                key={b.seq}
                initial={idx === 0 ? { y: -8, opacity: 0 } : false}
                animate={{ y: 0, opacity: 1 }}
                transition={{ duration: 0.18 }}
                className="rounded-xl border p-3 transition-colors"
                style={{
                  background: b.wicket
                    ? 'var(--wicket-soft)'
                    : b.runs === 6
                      ? 'var(--accent-soft)'
                      : 'var(--surface)',
                  borderColor: b.wicket
                    ? 'rgba(229, 72, 77, 0.45)'
                    : b.runs === 6
                      ? 'var(--accent-border)'
                      : 'var(--border)',
                }}
              >
                <div className="flex items-start gap-3">
                  <div className="flex shrink-0 flex-col items-center gap-1 pt-0.5">
                    <span
                      className={`inline-flex h-8 min-w-8 items-center justify-center font-mono-num text-xs font-extrabold ${st.shape}`}
                      style={{
                        background: st.bg,
                        color: st.fg,
                        boxShadow: `0 0 0 1px ${st.ring}`,
                      }}
                      aria-label={st.ariaLabel}
                    >
                      {b.label}
                    </span>
                    <span className="font-mono-num text-[10px]" style={{ color: 'var(--ink-faint)' }}>
                      {overStamp}
                    </span>
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center justify-between gap-1 text-xs">
                      <span className="font-semibold" style={{ color: 'var(--ink)' }}>
                        {b.bowler} to {b.batter}
                      </span>
                      <span className="font-mono-num text-[10px]" style={{ color: 'var(--ink-faint)' }}>
                        #{b.seq} · {formatTimeShort(b.ts)}
                      </span>
                    </div>

                    <p
                      className="mt-1 text-[13px] leading-relaxed"
                      style={{ color: b.commentary ? 'var(--ink-muted)' : 'var(--ink-faint)' }}
                    >
                      {b.commentary ?? (
                        <span className="inline-flex items-center gap-1.5 italic">
                          Generating grounded commentary…
                        </span>
                      )}
                    </p>
                  </div>
                </div>
              </motion.li>
            );
          })}
        </ol>
      )}
    </div>
  );
}
