import { BarChart3, ChevronRight, Flame, Target, TrendingUp } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { BallEvent, MatchSnapshot, OverSummary } from '../types';
import { LivePitch } from './LivePitch';
import { PulseChart } from './pulse/PulseChart';

interface MatchPulseProps {
  snapshot: MatchSnapshot | null;
  latestBall: BallEvent | null;
  recentBalls?: BallEvent[];
  onOpenScorecard: () => void;
}

export function MatchPulse({
  snapshot,
  latestBall,
  recentBalls = [],
  onOpenScorecard,
}: MatchPulseProps) {
  const [selectedOver, setSelectedOver] = useState<OverSummary | null>(null);
  const [chartMode, setChartMode] = useState<'bars' | 'worm'>('bars');

  const activeInn = useMemo(() => {
    if (!snapshot || snapshot.inningsBreakdown.length === 0) return null;
    return (
      snapshot.inningsBreakdown.find((i) => i.innings === snapshot.scoreboard.innings) ??
      snapshot.inningsBreakdown[snapshot.inningsBreakdown.length - 1]
    );
  }, [snapshot]);

  if (!snapshot || !activeInn) return null;

  const phaseTotal = Math.max(1, activeInn.powerplayRuns + activeInn.middleRuns + activeInn.deathRuns);

  return (
    <section
      className="mx-auto mt-3 max-w-6xl px-3 sm:px-5"
      aria-label="Match pulse analytics"
    >
      <div
        className="overflow-hidden rounded-2xl p-3.5 sm:p-4"
        style={{ background: 'var(--surface)', boxShadow: 'var(--card-shadow)' }}
      >
        {/* Header Row */}
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex w-full min-w-0 items-center justify-between gap-2 sm:w-auto sm:justify-start">
            <div className="flex min-w-0 items-center gap-2">
              <BarChart3 className="h-4 w-4 shrink-0" style={{ color: 'var(--accent)' }} />
              <h2 className="whitespace-nowrap font-display text-base font-extrabold uppercase tracking-wide" style={{ color: 'var(--ink)' }}>
                Match Pulse
              </h2>
            </div>
            <span
              className="shrink-0 whitespace-nowrap rounded-full px-2 py-0.5 font-mono-num text-[10px] font-bold"
              style={{ background: 'var(--surface-subtle)', color: 'var(--ink-muted)' }}
            >
              INN {activeInn.innings} · {activeInn.battingTeam.split(' ')[0]}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <div
              className="inline-flex rounded-lg border p-0.5"
              style={{ background: 'var(--surface-subtle)', borderColor: 'var(--border)' }}
              role="group"
              aria-label="Chart mode"
            >
              {(['bars', 'worm'] as const).map((m) => {
                const active = chartMode === m;
                return (
                  <button
                    key={m}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setChartMode(m)}
                    className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-bold transition"
                    style={{
                      background: active ? 'var(--accent)' : 'transparent',
                      color: active ? 'var(--accent-ink)' : 'var(--ink-muted)',
                    }}
                  >
                    {m === 'bars' ? <BarChart3 className="h-3 w-3" /> : <TrendingUp className="h-3 w-3" />}
                    {m === 'bars' ? 'Bars' : 'Worm'}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={onOpenScorecard}
              className="inline-flex shrink-0 items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-bold transition hover:brightness-105"
              style={{
                background: 'var(--accent-soft)',
                borderColor: 'var(--accent-border)',
                color: 'var(--accent)',
              }}
            >
              Full Scorecard
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        <div className="grid min-w-0 gap-4 lg:grid-cols-[minmax(0,1fr)_290px] lg:items-end">
          {/* Interactive Live Pitch + Phases + Performers */}
          <div className="order-1 min-w-0 space-y-2.5 lg:order-2">
            <LivePitch ball={latestBall} recentBalls={recentBalls} />
            <div>
              <div className="mb-1 flex items-center justify-between text-[10px] font-bold uppercase tracking-wider" style={{ color: 'var(--ink-faint)' }}>
                <span>PP {activeInn.powerplayRuns}</span>
                <span>Mid {activeInn.middleRuns}</span>
                <span>Death {activeInn.deathRuns}</span>
              </div>
              <div className="flex h-2 w-full overflow-hidden rounded-full" style={{ background: 'var(--surface-subtle)' }}>
                <div
                  className="h-full transition-all duration-300"
                  style={{ width: `${(activeInn.powerplayRuns / phaseTotal) * 100}%`, background: 'var(--accent)' }}
                />
                <div
                  className="h-full transition-all duration-300"
                  style={{ width: `${(activeInn.middleRuns / phaseTotal) * 100}%`, background: 'var(--four)' }}
                />
                <div
                  className="h-full transition-all duration-300"
                  style={{ width: `${(activeInn.deathRuns / phaseTotal) * 100}%`, background: 'var(--extra)' }}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="rounded-xl p-2.5" style={{ background: 'var(--surface-subtle)' }}>
                <div className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider" style={{ color: 'var(--ink-faint)' }}>
                  <Flame className="h-3 w-3" style={{ color: 'var(--accent)' }} /> Top Bat
                </div>
                <div className="mt-0.5 truncate font-semibold" style={{ color: 'var(--ink)' }}>
                  {snapshot.topScorer?.name ?? '—'}
                </div>
                <div className="font-mono-num text-[11px] font-bold" style={{ color: 'var(--accent)' }}>
                  {snapshot.topScorer ? `${snapshot.topScorer.runs} (${snapshot.topScorer.balls})` : 'No runs'}
                </div>
              </div>

              <div className="rounded-xl p-2.5" style={{ background: 'var(--surface-subtle)' }}>
                <div className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider" style={{ color: 'var(--ink-faint)' }}>
                  <Target className="h-3 w-3" style={{ color: 'var(--wicket)' }} /> Top Bowl
                </div>
                <div className="mt-0.5 truncate font-semibold" style={{ color: 'var(--ink)' }}>
                  {snapshot.topWicketTaker?.name ?? '—'}
                </div>
                <div className="font-mono-num text-[11px] font-bold" style={{ color: 'var(--wicket)' }}>
                  {snapshot.topWicketTaker
                    ? `${snapshot.topWicketTaker.wickets}/${snapshot.topWicketTaker.runs} (${snapshot.topWicketTaker.overs})`
                    : 'No wickets'}
                </div>
              </div>
            </div>
          </div>

          <PulseChart
            overs={activeInn.overSummaries}
            innings={activeInn.innings}
            avgRR={activeInn.runRate || 0}
            chartMode={chartMode}
            selectedOver={selectedOver}
            onSelectOver={setSelectedOver}
          />
        </div>
      </div>
    </section>
  );
}
