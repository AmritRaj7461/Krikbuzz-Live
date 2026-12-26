import { BarChart3, ChevronRight, Flame, Target } from 'lucide-react';
import { useState } from 'react';
import type { BallEvent, MatchSnapshot, OverSummary } from '../types';
import { LivePitch } from './LivePitch';

interface MatchPulseProps {
  snapshot: MatchSnapshot | null;
  latestBall: BallEvent | null;
  onOpenScorecard: () => void;
}

/**
 * Interactive broadcast analytics strip:
 *  - Hover/tap Manhattan Over-by-Over SVG chart with wicket markers & ball breakdown tooltip
 *  - Powerplay / Middle / Death scoring phase bar
 *  - Top performer chips + Full Scorecard button
 */
export function MatchPulse({ snapshot, latestBall, onOpenScorecard }: MatchPulseProps) {
  const [selectedOver, setSelectedOver] = useState<OverSummary | null>(null);

  if (!snapshot || snapshot.inningsBreakdown.length === 0) return null;

  const activeInn =
    snapshot.inningsBreakdown.find((i) => i.innings === snapshot.scoreboard.innings) ??
    snapshot.inningsBreakdown[snapshot.inningsBreakdown.length - 1];

  const overs = activeInn.overSummaries;
  const maxRuns = Math.max(12, ...overs.map((o) => o.runs));
  const phaseTotal = Math.max(1, activeInn.powerplayRuns + activeInn.middleRuns + activeInn.deathRuns);
  const activeTip = selectedOver && selectedOver.innings === activeInn.innings
    ? selectedOver
    : overs[overs.length - 1] ?? null;

  return (
    <section
      className="mx-auto mt-3 max-w-6xl px-3 sm:px-5"
      aria-label="Match pulse analytics"
    >
      <div
        className="overflow-hidden rounded-2xl border p-3.5 sm:p-4"
        style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}
      >
        {/* Header Row */}
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <BarChart3 className="h-4 w-4 shrink-0" style={{ color: 'var(--accent)' }} />
            <h2 className="whitespace-nowrap font-display text-sm font-bold uppercase tracking-wider" style={{ color: 'var(--ink)' }}>
              Over-by-Over Pulse
            </h2>
            <span
              className="truncate rounded-full px-2 py-0.5 font-mono-num text-[10px] font-semibold"
              style={{ background: 'var(--surface-subtle)', color: 'var(--ink-muted)' }}
            >
              INN {activeInn.innings} · {activeInn.battingTeam}
            </span>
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

        <div className="grid min-w-0 gap-4 lg:grid-cols-[minmax(0,1fr)_280px] lg:items-end">
          {/* Interactive Manhattan SVG Chart (min-w-0 prevents mobile grid blowout!) */}
          <div className="min-w-0">
            <div
              className="thin-scroll flex items-end gap-2 overflow-x-auto pb-1.5 pt-7"
              role="list"
              aria-label="Runs per over bar chart"
            >
              {overs.map((ov) => {
                const heightPct = Math.max(12, Math.round((ov.runs / maxRuns) * 100));
                const isSelected = activeTip?.over === ov.over && activeTip?.innings === ov.innings;
                const barColor =
                  ov.wickets > 0
                    ? 'var(--wicket)'
                    : ov.runs >= 12
                      ? 'var(--accent)'
                      : 'var(--border-strong)';

                return (
                  <button
                    key={`${ov.innings}-${ov.over}`}
                    type="button"
                    role="listitem"
                    onMouseEnter={() => setSelectedOver(ov)}
                    onFocus={() => setSelectedOver(ov)}
                    onClick={() => setSelectedOver(ov)}
                    aria-label={`Over ${ov.over}: ${ov.runs} runs, ${ov.wickets} wickets`}
                    className="group flex w-7 shrink-0 flex-col items-center gap-1.5 outline-none"
                  >
                    <div className="relative flex h-20 w-full items-end justify-center">
                      {ov.wickets > 0 && (
                        <span
                          className="absolute -top-6 inline-flex h-5 min-w-[20px] items-center justify-center rounded-full px-1 font-mono-num text-[9px] font-extrabold leading-none text-white shadow-sm"
                          style={{ background: 'var(--wicket)' }}
                        >
                          {ov.wickets > 1 ? `${ov.wickets}W` : 'W'}
                        </span>
                      )}
                      <div
                        className="w-5 rounded-t-md transition-all duration-200 group-hover:brightness-110"
                        style={{
                          height: `${heightPct}%`,
                          background: isSelected ? 'var(--accent)' : barColor,
                          boxShadow: isSelected ? '0 0 0 2px var(--accent-border)' : 'none',
                        }}
                      />
                    </div>
                    <span
                      className="font-mono-num text-[10px] font-bold leading-none"
                      style={{ color: isSelected ? 'var(--accent)' : 'var(--ink-faint)' }}
                    >
                      {ov.over}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Selected Over Live Tooltip Strip */}
            {activeTip && (
              <div
                className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-xl px-3 py-2 text-xs"
                style={{ background: 'var(--surface-subtle)' }}
              >
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                  <span className="font-mono-num font-extrabold" style={{ color: 'var(--ink)' }}>
                    Over {activeTip.over}
                  </span>
                  <span className="font-mono-num font-bold" style={{ color: 'var(--accent)' }}>
                    {activeTip.runs} runs
                  </span>
                  {activeTip.wickets > 0 && (
                    <span className="font-mono-num font-bold" style={{ color: 'var(--wicket)' }}>
                      · {activeTip.wickets}W
                    </span>
                  )}
                  <span className="hidden sm:inline" style={{ color: 'var(--ink-faint)' }}>
                    ({activeTip.bowler})
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-1 font-mono-num text-[10px] font-bold">
                  {activeTip.balls.map((lbl, idx) => (
                    <span
                      key={idx}
                      className="inline-flex min-w-[20px] items-center justify-center rounded px-1.5 py-0.5"
                      style={{
                        background:
                          lbl === 'W'
                            ? 'var(--wicket)'
                            : lbl === '6'
                              ? 'var(--accent)'
                              : lbl === '4'
                                ? 'var(--four)'
                                : 'var(--surface-elevated)',
                        color:
                          lbl === 'W'
                            ? '#FFFFFF'
                            : lbl === '6'
                              ? 'var(--accent-ink)'
                              : lbl === '4'
                                ? 'var(--four-ink)'
                                : 'var(--ink)',
                      }}
                    >
                      {lbl}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Right Summary Column: Interactive Live Pitch + Phases + Performers */}
          <div className="min-w-0 space-y-2.5">
            <LivePitch ball={latestBall} />
            {/* Phase Breakdown Bar */}
            <div>
              <div className="mb-1 flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider" style={{ color: 'var(--ink-faint)' }}>
                <span>PP {activeInn.powerplayRuns}</span>
                <span>Mid {activeInn.middleRuns}</span>
                <span>Death {activeInn.deathRuns}</span>
              </div>
              <div className="flex h-2 w-full overflow-hidden rounded-full" style={{ background: 'var(--surface-subtle)' }}>
                <div
                  className="h-full transition-all duration-300"
                  style={{
                    width: `${(activeInn.powerplayRuns / phaseTotal) * 100}%`,
                    background: 'var(--accent)',
                  }}
                />
                <div
                  className="h-full transition-all duration-300"
                  style={{
                    width: `${(activeInn.middleRuns / phaseTotal) * 100}%`,
                    background: 'var(--four)',
                  }}
                />
                <div
                  className="h-full transition-all duration-300"
                  style={{
                    width: `${(activeInn.deathRuns / phaseTotal) * 100}%`,
                    background: 'var(--extra)',
                  }}
                />
              </div>
            </div>

            {/* Key Performers */}
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="rounded-xl p-2.5" style={{ background: 'var(--surface-subtle)' }}>
                <div className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider" style={{ color: 'var(--ink-faint)' }}>
                  <Flame className="h-3 w-3" style={{ color: 'var(--accent)' }} /> Top Bat
                </div>
                <div className="mt-0.5 truncate font-semibold" style={{ color: 'var(--ink)' }}>
                  {snapshot.topScorer?.name ?? '—'}
                </div>
                <div className="font-mono-num text-[11px]" style={{ color: 'var(--accent)' }}>
                  {snapshot.topScorer ? `${snapshot.topScorer.runs} (${snapshot.topScorer.balls})` : 'No runs'}
                </div>
              </div>

              <div className="rounded-xl p-2.5" style={{ background: 'var(--surface-subtle)' }}>
                <div className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider" style={{ color: 'var(--ink-faint)' }}>
                  <Target className="h-3 w-3" style={{ color: 'var(--wicket)' }} /> Top Bowl
                </div>
                <div className="mt-0.5 truncate font-semibold" style={{ color: 'var(--ink)' }}>
                  {snapshot.topWicketTaker?.name ?? '—'}
                </div>
                <div className="font-mono-num text-[11px]" style={{ color: 'var(--wicket)' }}>
                  {snapshot.topWicketTaker
                    ? `${snapshot.topWicketTaker.wickets}/${snapshot.topWicketTaker.runs} (${snapshot.topWicketTaker.overs})`
                    : 'No wickets'}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
