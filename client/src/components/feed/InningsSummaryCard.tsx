import { Trophy } from 'lucide-react';
import type { InningsSummary } from '../../types';

interface InningsSummaryCardProps {
  summary: InningsSummary;
}

export function InningsSummaryCard({ summary }: InningsSummaryCardProps) {
  return (
    <article
      className="rounded-2xl border-l-4 p-4"
      style={{
        background: 'var(--accent-soft)',
        borderLeftColor: 'var(--accent)',
        boxShadow: 'var(--card-shadow)',
      }}
    >
      <div className="mb-1.5 flex items-center gap-2 text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--accent)' }}>
        <Trophy className="h-3.5 w-3.5" />
        Innings {summary.innings} AI Summary
      </div>
      <p className="text-sm font-semibold" style={{ color: 'var(--ink)' }}>
        {summary.summary}
      </p>
      <ul className="mt-2.5 space-y-1.5 text-xs" style={{ color: 'var(--ink-muted)' }}>
        {summary.highlights.map((h, i) => (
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
  );
}
