import { Award } from 'lucide-react';
import type { PredictionRecord } from '../../types';

interface YourPicksListProps {
  picks: PredictionRecord[];
}

export function YourPicksList({ picks }: YourPicksListProps) {
  if (picks.length === 0) return null;

  return (
    <section
      className="overflow-hidden rounded-2xl p-4"
      style={{ background: 'var(--surface)', boxShadow: 'var(--card-shadow)' }}
    >
      <div className="mb-3 flex items-center justify-between">
        <h3 className="flex items-center gap-1.5 font-display text-base font-extrabold uppercase tracking-wider" style={{ color: 'var(--ink)' }}>
          <Award className="h-4 w-4" style={{ color: 'var(--accent)' }} />
          Your Picks
        </h3>
        <span className="font-mono-num text-[10px] font-bold" style={{ color: 'var(--ink-faint)' }}>
          {picks.length} total
        </span>
      </div>
      <div className="space-y-2">
        {picks.slice(0, 6).map((p) => {
          const railColor =
            p.scoredAt === null
              ? 'var(--ink-faint)'
              : p.points === 10
                ? 'var(--accent)'
                : p.points === 3
                  ? 'var(--extra)'
                  : 'var(--wicket)';
          const badge =
            p.scoredAt === null
              ? { text: 'PENDING', bg: 'var(--surface-elevated)', fg: 'var(--ink-muted)' }
              : p.points === 10
                ? { text: '+10 EXACT', bg: 'var(--accent)', fg: 'var(--accent-ink)' }
                : p.points === 3
                  ? { text: '+3 CLOSE', bg: 'var(--extra)', fg: 'var(--extra-ink)' }
                  : { text: '0 MISS', bg: 'var(--wicket-soft)', fg: 'var(--wicket)' };

          return (
            <div
              key={p.id}
              className="flex items-center justify-between gap-2 rounded-xl border-l-4 px-3 py-2.5 text-xs"
              style={{
                background: 'var(--surface-subtle)',
                borderLeftColor: railColor,
              }}
            >
              <div className="min-w-0">
                <div className="font-mono-num font-bold" style={{ color: 'var(--ink)' }}>
                  Inn {p.innings} · Ov {p.over} · Pick{' '}
                  <span style={{ color: 'var(--accent)' }}>{p.bucket}</span>
                </div>
                {p.scoredAt !== null && (
                  <div className="mt-0.5 font-mono-num text-[10px]" style={{ color: 'var(--ink-faint)' }}>
                    Actual: {p.actualRuns} runs ({p.actualBucket})
                  </div>
                )}
              </div>
              <span
                className="shrink-0 rounded-full px-2.5 py-0.5 font-mono-num text-[10px] font-extrabold"
                style={{ background: badge.bg, color: badge.fg }}
              >
                {badge.text}
              </span>
            </div>
          );
        })}
      </div>
    </section>
  );
}
