import { motion } from 'framer-motion';
import { getBallBadgeStyle } from '../lib/ballBadge';
import type { MatchInfo, Scoreboard } from '../types';
import { EventBurst } from './EventBurst';

interface ScoreboardHeroProps {
  match: MatchInfo | null;
  scoreboard: Scoreboard | null;
  loading: boolean;
  flash: 'wicket' | 'six' | 'four' | null;
  lastSeq: number;
}

export function ScoreboardHero({ match, scoreboard, loading, flash, lastSeq }: ScoreboardHeroProps) {
  if (loading && !scoreboard) {
    return (
      <section className="mx-auto max-w-6xl px-3 pt-3 sm:px-5">
        <div className="scoreboard-hero rounded-2xl border p-4 sm:p-5" style={{ borderColor: 'rgba(255,255,255,0.12)' }}>
          <div className="skeleton mb-3 h-4 w-44" />
          <div className="skeleton mb-3 h-11 w-52" />
          <div className="skeleton h-7 w-full max-w-md" />
        </div>
      </section>
    );
  }

  const sb = scoreboard;
  const flashClass =
    flash === 'wicket'
      ? 'scoreboard-flash-wicket'
      : flash === 'six'
        ? 'scoreboard-flash-six'
        : flash === 'four'
          ? 'scoreboard-flash-four'
          : '';

  return (
    <section
      className="mx-auto max-w-6xl px-3 pt-3 sm:px-5"
      aria-label="Live scoreboard"
    >
      <div
        className={`scoreboard-hero relative overflow-hidden rounded-2xl border p-4 transition-shadow duration-300 sm:p-5 ${flashClass}`}
        style={{ borderColor: 'rgba(247, 246, 240, 0.2)', boxShadow: 'var(--shadow)' }}
      >
        {/* Bespoke editorial cricket stadium illustration backdrop */}
        <img
          src="/stadium-banner.jpg"
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center opacity-45"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'linear-gradient(95deg, rgba(6, 28, 20, 0.92) 0%, rgba(7, 34, 24, 0.72) 55%, rgba(7, 30, 22, 0.42) 100%)',
          }}
        />
        <EventBurst event={flash} />
        <div className="relative z-[1]">
        {/* Screen-reader live region */}
        <div className="sr-only" aria-live={flash === 'wicket' ? 'assertive' : 'polite'}>
          {sb
            ? `${sb.battingTeam} ${sb.runs} for ${sb.wickets} in ${sb.overs} overs. Run rate ${sb.runRate}.`
            : 'Match starting'}
        </div>

        {/* Top Match Meta */}
        <div className="flex items-center justify-between gap-2 text-xs text-[#B6C7D4]">
          <div className="flex min-w-0 items-center gap-2 font-medium">
            <span className="shrink-0 rounded bg-white/10 px-1.5 py-0.5 font-mono-num text-[10px] font-semibold uppercase tracking-wider text-[#F2F0E9]">
              T20 · INN {sb?.innings ?? 1}
            </span>
            <span className="truncate">{match?.title ?? 'Mumbai Tide vs Bengaluru Volt'}</span>
          </div>
          <div className="flex shrink-0 items-center gap-2 font-mono-num text-[11px]">
            {sb?.freeHit && (
              <span className="rounded bg-[#F5A623] px-1.5 py-0.5 text-[10px] font-bold text-[#241600]">
                FREE HIT
              </span>
            )}
            <span title="Last received sequence number">#{lastSeq}</span>
          </div>
        </div>

        {/* Primary Score Row */}
        <div className="mt-3 flex flex-wrap items-end justify-between gap-4">
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#B6C7D4]">
              {sb?.battingTeam ?? match?.teamA.name ?? 'Batting'}
              {sb?.firstInningsScore && (
                <span className="ml-2 font-normal normal-case text-[#90A8BA]">
                  vs {sb.firstInningsScore.team} {sb.firstInningsScore.runs}/{sb.firstInningsScore.wickets} ({sb.firstInningsScore.overs})
                </span>
              )}
            </p>
            <div className="mt-1 flex items-baseline gap-3">
              <motion.span
                key={`${sb?.runs ?? 0}-${sb?.wickets ?? 0}`}
                initial={{ y: 6, opacity: 0.4 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ duration: 0.16 }}
                className="font-display font-mono-num text-4xl font-extrabold leading-none text-[#F2F0E9] sm:text-5xl"
              >
                {sb?.runs ?? 0}/{sb?.wickets ?? 0}
              </motion.span>
              <span className="font-mono-num text-lg font-semibold text-[#B6C7D4] sm:text-xl">
                ({sb?.overs ?? '0.0'})
              </span>
            </div>
          </div>

          {/* Rates & Chase Strip */}
          <div className="flex flex-wrap items-center gap-4 text-right">
            <div>
              <div className="text-[10px] font-semibold uppercase tracking-wider text-[#90A8BA]">CRR</div>
              <div className="font-mono-num text-base font-bold text-[#F2F0E9]">
                {sb ? sb.runRate.toFixed(2) : '0.00'}
              </div>
            </div>
            {sb?.target !== null && sb?.target !== undefined && (
              <>
                <div>
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-[#90A8BA]">Target</div>
                  <div className="font-mono-num text-base font-bold text-[#F2F0E9]">{sb.target}</div>
                </div>
                <div>
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-[#90A8BA]">RRR</div>
                  <div
                    className="font-mono-num text-base font-bold"
                    style={{ color: 'var(--hero-accent)' }}
                  >
                    {sb.requiredRate !== null ? sb.requiredRate.toFixed(2) : '—'}
                  </div>
                </div>
              </>
            )}
          </div>
        </div>

        {/* Result or Chase Banner */}
        {sb?.resultText && (
          <div
            className="mt-3 rounded-lg px-3 py-1.5 text-xs font-bold"
            style={{ background: 'rgba(185, 241, 47, 0.18)', color: '#F2F0E9' }}
          >
            {sb.resultText} — next demo cycle starts shortly
          </div>
        )}
        {!sb?.resultText && sb?.requiredRuns !== null && sb?.requiredRuns !== undefined && (
          <div className="mt-2.5 text-xs font-medium text-[#D5E2EC]">
            Need <strong className="font-mono-num text-[#F2F0E9]">{sb.requiredRuns}</strong> runs from{' '}
            <strong className="font-mono-num text-[#F2F0E9]">{sb.ballsRemaining}</strong> balls
          </div>
        )}

        {/* Active Batters, Bowler & This Over */}
        <div className="mt-4 grid gap-3 border-t border-white/10 pt-3 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_auto]">
          {/* Batters */}
          <div className="space-y-1 text-xs">
            {[sb?.striker, sb?.nonStriker].filter(Boolean).map((bat) => (
              <div key={bat!.name} className="flex items-center justify-between gap-2">
                <span className="truncate font-medium text-[#F2F0E9]">
                  {bat!.name}
                  {bat!.onStrike && (
                    <span className="ml-1 font-bold text-[#B9F12F]" aria-label="on strike">*</span>
                  )}
                </span>
                <span className="shrink-0 font-mono-num text-[#D5E2EC]">
                  <strong>{bat!.runs}</strong>
                  <span className="text-[#90A8BA]">({bat!.balls})</span>
                </span>
              </div>
            ))}
          </div>

          {/* Current Bowler */}
          <div className="flex flex-col justify-center text-xs">
            {sb?.currentBowler && (
              <div className="flex items-center justify-between gap-2 sm:justify-start sm:gap-4">
                <div>
                  <div className="text-[10px] uppercase tracking-wider text-[#90A8BA]">Bowling</div>
                  <div className="font-medium text-[#F2F0E9]">{sb.currentBowler.name}</div>
                </div>
                <div className="font-mono-num text-[#D5E2EC]">
                  <strong>{sb.currentBowler.wickets}/{sb.currentBowler.runs}</strong>
                  <span className="ml-1 text-[#90A8BA]">({sb.currentBowler.overs})</span>
                </div>
              </div>
            )}
          </div>

          {/* This Over Strip */}
          <div className="flex flex-col justify-center sm:col-span-2 lg:col-span-1">
            <div className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-[#90A8BA]">
              This Over ({sb?.currentOverNumber ?? 1})
            </div>
            <div className="flex flex-wrap items-center gap-1.5" role="list" aria-label="Deliveries in current over">
              {(sb?.thisOver ?? []).length === 0 ? (
                <span className="text-xs text-[#90A8BA]">Awaiting first ball…</span>
              ) : (
                sb!.thisOver.map((lbl, idx) => {
                  const st = getBallBadgeStyle(lbl);
                  const isQuiet = lbl === '0';
                  const isNeutral = !isQuiet && !['W', '6', '4'].includes(lbl) && !lbl.startsWith('Wd') && !lbl.startsWith('Nb');
                  const bg = isQuiet
                    ? 'rgba(242, 240, 233, 0.14)'
                    : isNeutral
                      ? 'rgba(242, 240, 233, 0.22)'
                      : lbl === '6'
                        ? '#B9F12F'
                        : st.bg;
                  const fg = isQuiet
                    ? '#D5E2EC'
                    : isNeutral
                      ? '#FFFFFF'
                      : lbl === '6'
                        ? '#0B2536'
                        : st.fg;
                  return (
                    <motion.span
                      key={`${sb!.currentOverNumber}-${idx}-${lbl}`}
                      initial={{ scale: 0.7, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      transition={{ duration: 0.16 }}
                      role="listitem"
                      aria-label={st.ariaLabel}
                      className={`inline-flex h-7 min-w-7 items-center justify-center font-mono-num text-[11px] font-bold ${st.shape}`}
                      style={{
                        background: bg,
                        color: fg,
                        boxShadow: `0 0 0 1px ${isQuiet ? 'rgba(242,240,233,0.18)' : st.ring}`,
                      }}
                    >
                      {lbl}
                    </motion.span>
                  );
                })
              )}
            </div>
          </div>
        </div>
        </div>
      </div>
    </section>
  );
}
