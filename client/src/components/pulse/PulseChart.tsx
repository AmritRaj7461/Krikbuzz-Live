import type { OverSummary } from '../../types';

interface PulseChartProps {
  overs: OverSummary[];
  innings: number;
  avgRR: number;
  chartMode: 'bars' | 'worm';
  selectedOver: OverSummary | null;
  onSelectOver: (ov: OverSummary) => void;
}

export function PulseChart({
  overs,
  innings,
  avgRR,
  chartMode,
  selectedOver,
  onSelectOver,
}: PulseChartProps) {
  const maxRuns = Math.max(18, Math.ceil(Math.max(12, ...overs.map((o) => o.runs)) / 6) * 6);
  const gridTicks = [0, Math.round(maxRuns / 3), Math.round((maxRuns * 2) / 3), maxRuns];
  const activeTip =
    selectedOver && selectedOver.innings === innings
      ? selectedOver
      : overs[overs.length - 1] ?? null;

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
                    onClick={() => onSelectOver(ov)}
                    onMouseEnter={() => onSelectOver(ov)}
                    className="cursor-pointer"
                  >
                    <rect x={cx - barSlot / 2} y={0} width={barSlot} height={chartH} fill="transparent" />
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
                    <rect x={cx - bw / 2} y={barTop} width={bw} height={barH} rx="4.5" fill={fill} />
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
                    {ov.wickets > 0 && (
                      <g>
                        <circle cx={cx} cy={Math.max(11, barTop - 11)} r="9" fill="var(--wicket)" />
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
                    onClick={() => onSelectOver(p.ov)}
                    onMouseEnter={() => onSelectOver(p.ov)}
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
  );
}
