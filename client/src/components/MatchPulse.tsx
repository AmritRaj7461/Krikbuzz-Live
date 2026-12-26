import { BarChart3, ChevronRight, Flame, Target, TrendingUp } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { BallEvent, MatchSnapshot, OverSummary } from '../types';
import { LivePitch } from './LivePitch';

interface MatchPulseProps {
  snapshot: MatchSnapshot | null;
  latestBall: BallEvent | null;
  recentBalls?: BallEvent[];
  onOpenScorecard: () => void;
}

/**
 * Broadcast-grade Over-by-Over Analytics:
 *  - Toggle between Manhattan Gradient Bars (with Y-axis gridlines, par run-rate dashed line, wicket badges)
 *    and Cumulative Runs Worm Curve (smooth SVG area + interactive hover points!)
 *  - Interactive LivePitch animated ball-trajectory oval
 *  - Powerplay / Middle / Death breakdown + Top Bat & Top Bowl cards
 */
export function MatchPulse({ snapshot, latestBall, recentBalls = [], onOpenScorecard }: MatchPulseProps) {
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

  const overs = activeInn.overSummaries;
  const maxRuns = Math.max(18, Math.ceil(Math.max(12, ...overs.map((o) => o.runs)) / 6) * 6);
  const gridTicks = [0, Math.round(maxRuns / 3), Math.round((maxRuns * 2) / 3), maxRuns];
  const avgRR = activeInn.runRate || 0;
  const phaseTotal = Math.max(1, activeInn.powerplayRuns + activeInn.middleRuns + activeInn.deathRuns);
  const activeTip =
    selectedOver && selectedOver.innings === activeInn.innings
      ? selectedOver
      : overs[overs.length - 1] ?? null;

  // Build SVG geometry for both Manhattan Bars and Cumulative Worm
  const padL = 28;
  const padR = 48;
  const padT = 26;
  const padB = 24;
  const chartH = 152;
  const innerH = chartH - padT - padB;
  const barSlot = 32;
  const chartW = Math.max(320, padL + padR + Math.max(6, overs.length) * barSlot);
  const plotW = chartW - padL - padR;

  const yForRuns = (r: number) => padT + innerH - (Math.min(r, maxRuns) / maxRuns) * innerH;
  const rrY = yForRuns(avgRR);

  // Worm points
  let runningTotal = 0;
  const wormPoints = overs.map((ov, i) => {
    runningTotal += ov.runs;
    const x = padL + i * barSlot + barSlot / 2;
    return { ov, x, total: runningTotal };
  });
  const maxTotal = Math.max(20, runningTotal);
  const yForTotal = (t: number) => padT + innerH - (t / maxTotal) * innerH;
  const wormPath = wormPoints
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${yForTotal(p.total)}`)
    .join(' ');
  const wormArea =
    wormPoints.length > 0
      ? `${wormPath} L ${wormPoints[wormPoints.length - 1].x} ${padT + innerH} L ${wormPoints[0].x} ${padT + innerH} Z`
      : '';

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
            {/* Bars / Worm Toggle */}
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
          {/* Interactive Live Pitch + Phases + Performers — FIRST on mobile so live ball animation sits above the fold! */}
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

          {/* Interactive Broadcast SVG Chart — SECOND on mobile, left main column on desktop */}
          <div className="order-2 min-w-0 lg:order-1">
            <div
              className="thin-scroll overflow-x-auto rounded-2xl px-2 py-2"
              style={{ background: 'var(--surface-elevated)', boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.05)' }}
            >
              <svg
                width={chartW}
                height={chartH}
                viewBox={`0 0 ${chartW} ${chartH}`}
                className="block min-w-full"
                role="img"
                aria-label={chartMode === 'bars' ? 'Runs per over bar chart' : 'Cumulative runs worm chart'}
              >
                <defs>
                  <linearGradient id="barAccentGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--accent)" stopOpacity="1" />
                    <stop offset="100%" stopColor="var(--accent)" stopOpacity="0.45" />
                  </linearGradient>
                  <linearGradient id="barWicketGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--wicket)" stopOpacity="1" />
                    <stop offset="100%" stopColor="var(--wicket)" stopOpacity="0.48" />
                  </linearGradient>
                  <linearGradient id="barQuietGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--bar-quiet-top)" stopOpacity="0.95" />
                    <stop offset="100%" stopColor="var(--bar-quiet-bot)" stopOpacity="0.65" />
                  </linearGradient>
                  <linearGradient id="wormAreaGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.34" />
                    <stop offset="100%" stopColor="var(--accent)" stopOpacity="0.02" />
                  </linearGradient>
                </defs>

                {/* Horizontal Gridlines */}
                {gridTicks.map((tick) => {
                  const y =
                    chartMode === 'bars'
                      ? yForRuns(tick)
                      : yForTotal(Math.round((tick / maxRuns) * maxTotal));
                  const labelVal =
                    chartMode === 'bars' ? tick : Math.round((tick / maxRuns) * maxTotal);
                  return (
                    <g key={tick}>
                      <line
                        x1={padL}
                        x2={padL + plotW}
                        y1={y}
                        y2={y}
                        stroke="var(--border)"
                        strokeDasharray={tick === 0 ? undefined : '3 4'}
                        strokeWidth={tick === 0 ? 1.2 : 1}
                      />
                      <text
                        x={padL - 6}
                        y={y + 3.5}
                        textAnchor="end"
                        fontSize="9.5"
                        fontFamily="JetBrains Mono, monospace"
                        fill="var(--ink-faint)"
                      >
                        {labelVal}
                      </text>
                    </g>
                  );
                })}

                {chartMode === 'bars' ? (
                  <>
                    {/* Par / Current Run-Rate Reference Line */}
                    {avgRR > 0 && (
                      <g>
                        <line
                          x1={padL}
                          x2={padL + plotW}
                          y1={rrY}
                          y2={rrY}
                          stroke="var(--accent)"
                          strokeWidth="1.2"
                          strokeDasharray="5 4"
                          opacity="0.7"
                        />
                        <text
                          x={padL + plotW + 5}
                          y={rrY + 3}
                          textAnchor="start"
                          fontSize="8.5"
                          fontWeight="700"
                          fontFamily="JetBrains Mono, monospace"
                          fill="var(--accent)"
                        >
                          RR {avgRR.toFixed(1)}
                        </text>
                      </g>
                    )}

                    {/* Gradient Manhattan Bars */}
                    {overs.map((ov, i) => {
                      const cx = padL + i * barSlot + barSlot / 2;
                      const bw = 18;
                      const barTop = yForRuns(ov.runs);
                      const barH = Math.max(4, padT + innerH - barTop);
                      const isSel = activeTip?.over === ov.over && activeTip?.innings === ov.innings;
                      const fill =
                        ov.wickets > 0
                          ? 'url(#barWicketGrad)'
                          : ov.runs >= Math.max(10, avgRR)
                            ? 'url(#barAccentGrad)'
                            : 'url(#barQuietGrad)';

                      return (
                        <g
                          key={`${ov.innings}-${ov.over}`}
                          onClick={() => setSelectedOver(ov)}
                          onMouseEnter={() => setSelectedOver(ov)}
                          className="cursor-pointer"
                        >
                          {/* Invisible larger tap target */}
                          <rect x={cx - barSlot / 2} y={0} width={barSlot} height={chartH} fill="transparent" />

                          {/* Selection highlight */}
                          {isSel && (
                            <rect
                              x={cx - bw / 2 - 2.5}
                              y={barTop - 2.5}
                              width={bw + 5}
                              height={barH + 5}
                              rx="6"
                              fill="none"
                              stroke="var(--accent)"
                              strokeWidth="1.6"
                            />
                          )}

                          <rect
                            x={cx - bw / 2}
                            y={barTop}
                            width={bw}
                            height={barH}
                            rx="4.5"
                            fill={fill}
                          />

                          {/* Run value directly above quiet/big bars when no wicket badge crowds it */}
                          {ov.wickets === 0 && ov.runs > 0 && (
                            <text
                              x={cx}
                              y={barTop - 5}
                              textAnchor="middle"
                              fontSize="8.5"
                              fontWeight="600"
                              fontFamily="JetBrains Mono, monospace"
                              fill={isSel ? 'var(--accent)' : 'var(--ink-faint)'}
                            >
                              {ov.runs}
                            </text>
                          )}

                          {/* Generous centered W / 2W badge */}
                          {ov.wickets > 0 && (
                            <g>
                              <circle
                                cx={cx}
                                cy={Math.max(11, barTop - 11)}
                                r="9"
                                fill="var(--wicket)"
                              />
                              <text
                                x={cx}
                                y={Math.max(11, barTop - 11) + 3.2}
                                textAnchor="middle"
                                fontSize="8"
                                fontWeight="800"
                                fontFamily="JetBrains Mono, monospace"
                                fill="#FFFFFF"
                              >
                                {ov.wickets > 1 ? `${ov.wickets}W` : 'W'}
                              </text>
                            </g>
                          )}

                          {/* Over number X-axis */}
                          <text
                            x={cx}
                            y={chartH - 7}
                            textAnchor="middle"
                            fontSize="9.5"
                            fontWeight={isSel ? '800' : '600'}
                            fontFamily="JetBrains Mono, monospace"
                            fill={isSel ? 'var(--accent)' : 'var(--ink-faint)'}
                          >
                            {ov.over}
                          </text>
                        </g>
                      );
                    })}
                  </>
                ) : (
                  <>
                    {/* Cumulative Runs Worm Area & Line */}
                    {wormArea && <path d={wormArea} fill="url(#wormAreaGrad)" />}
                    {wormPath && (
                      <path
                        d={wormPath}
                        fill="none"
                        stroke="var(--accent)"
                        strokeWidth="2.8"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    )}
                    {wormPoints.map((p) => {
                      const isSel = activeTip?.over === p.ov.over && activeTip?.innings === p.ov.innings;
                      const cy = yForTotal(p.total);
                      return (
                        <g
                          key={`w-${p.ov.over}`}
                          onClick={() => setSelectedOver(p.ov)}
                          onMouseEnter={() => setSelectedOver(p.ov)}
                          className="cursor-pointer"
                        >
                          <rect x={p.x - barSlot / 2} y={0} width={barSlot} height={chartH} fill="transparent" />
                          <circle
                            cx={p.x}
                            cy={cy}
                            r={p.ov.wickets > 0 ? 6 : isSel ? 5.5 : 3.5}
                            fill={p.ov.wickets > 0 ? 'var(--wicket)' : 'var(--accent)'}
                            stroke="var(--surface-elevated)"
                            strokeWidth="2"
                          />
                          {p.ov.wickets > 0 && (
                            <text
                              x={p.x}
                              y={cy - 10}
                              textAnchor="middle"
                              fontSize="8.5"
                              fontWeight="800"
                              fontFamily="JetBrains Mono, monospace"
                              fill="var(--wicket)"
                            >
                              W
                            </text>
                          )}
                          <text
                            x={p.x}
                            y={chartH - 7}
                            textAnchor="middle"
                            fontSize="9.5"
                            fontWeight={isSel ? '800' : '600'}
                            fontFamily="JetBrains Mono, monospace"
                            fill={isSel ? 'var(--accent)' : 'var(--ink-faint)'}
                          >
                            {p.ov.over}
                          </text>
                        </g>
                      );
                    })}
                  </>
                )}
              </svg>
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
        </div>
      </div>
    </section>
  );
}
