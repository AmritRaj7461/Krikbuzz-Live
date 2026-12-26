import { motion } from 'framer-motion';
import { CheckCircle2 } from 'lucide-react';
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
      <section className="mx-auto w-full max-w-6xl shrink-0 px-3 pt-3 sm:px-5">
        <div className="scoreboard-hero rounded-2xl p-4 sm:p-5" style={{ boxShadow: 'var(--shadow)' }}>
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
      className="mx-auto w-full max-w-6xl shrink-0 px-3 pt-2 sm:px-5 sm:pt-3"
      aria-label="Live scoreboard"
    >
      <div
        data-tour="scoreboard"
        className={`scoreboard-hero relative overflow-hidden rounded-2xl p-3 transition-shadow duration-300 sm:px-5 sm:py-3.5 ${flashClass}`}
        style={{ boxShadow: 'var(--shadow), inset 0 1px 0 rgba(255,255,255,0.08)' }}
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
            background: 'var(--hero-scrim)',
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
        <div className="flex items-center justify-between gap-2 text-[11px] text-[#DCE0DC]">
          <div className="flex min-w-0 items-center gap-1.5 font-medium">
            <span className="shrink-0 rounded bg-white/12 px-1.5 py-0.5 font-mono-num text-[9.5px] font-bold uppercase tracking-wider text-[#F7F6F0]">
              T20 · INN {sb?.innings ?? 1}
            </span>
            {/* Crisp short codes on mobile (zero truncation!), full team names on sm+ */}
            <span className="whitespace-nowrap font-semibold text-[#F7F6F0] sm:hidden">
              {match?.teamA.code ?? 'MMI'} vs {match?.teamB.code ?? 'BLV'}
            </span>
            <span className="hidden truncate sm:inline">
              {match?.title ?? 'Mumbai Tide vs Bengaluru Volt'}
            </span>
          </div>
          <div className="flex shrink-0 items-center gap-1.5 font-mono-num text-[10px]">
            <span
              className="inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-semibold text-[#E5ECF2]"
              title={`Gap-free stream cursor: synced up to ball sequence #${lastSeq}`}
              aria-label={`Sequence number ${lastSeq}, synced`}
            >
              <CheckCircle2 className="h-2.5 w-2.5 shrink-0 text-[#34D399]" />
              <span>Seq #{lastSeq}</span>
            </span>
          </div>
        </div>

        {/* Primary Score Row — zero overlap mathematically even at 320px with big 3-digit values */}
        <div className="mt-1.5 flex flex-col gap-1.5 sm:flex-row sm:items-end sm:justify-between sm:gap-3">
          <div className="min-w-0">
            <p className="truncate text-[11px] font-semibold uppercase tracking-wider text-[#DCE0DC]">
              {sb?.battingTeam ?? match?.teamA.name ?? 'Batting'}
              {sb?.firstInningsScore && (
                <span className="ml-1.5 hidden font-normal normal-case text-[#B8C4CE] sm:inline">
                  vs {sb.firstInningsScore.team} {sb.firstInningsScore.runs}/{sb.firstInningsScore.wickets}
                </span>
              )}
            </p>
            <div className="mt-0.5 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
              <motion.span
                key={`${sb?.runs ?? 0}-${sb?.wickets ?? 0}`}
                initial={{ y: 5, opacity: 0.4 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ duration: 0.16 }}
                className="shrink-0 whitespace-nowrap font-display font-mono-num text-[32px] font-extrabold leading-none text-[#F7F6F0] sm:text-[42px]"
              >
                {sb?.runs ?? 0}/{sb?.wickets ?? 0}
              </motion.span>
              <span className="shrink-0 whitespace-nowrap font-mono-num text-sm font-semibold text-[#D4DCE3] sm:text-base">
                ({sb?.overs ?? '0.0'})
              </span>
            </div>
          </div>

          {/* Rates & Chase Strip — own clean line on mobile, right-aligned on sm+ */}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 sm:shrink-0 sm:justify-end sm:text-right">
            <div className="flex items-baseline gap-1 sm:block">
              <span className="text-[9.5px] font-bold uppercase tracking-wider text-[#B8C4CE]">CRR</span>
              <span className="font-mono-num text-xs font-bold text-[#F7F6F0] sm:block sm:text-base">
                {sb ? sb.runRate.toFixed(2) : '0.00'}
              </span>
            </div>
            {sb?.target !== null && sb?.target !== undefined && (
              <>
                <div className="flex items-baseline gap-1 sm:block">
                  <span className="text-[9.5px] font-bold uppercase tracking-wider text-[#B8C4CE]">TGT</span>
                  <span className="font-mono-num text-xs font-bold text-[#F7F6F0] sm:block sm:text-base">
                    {sb.target}
                  </span>
                </div>
                <div className="flex items-baseline gap-1 sm:block">
                  <span className="text-[9.5px] font-bold uppercase tracking-wider text-[#B8C4CE]">RRR</span>
                  <span
                    className="font-mono-num text-xs font-bold sm:block sm:text-base"
                    style={{ color: 'var(--hero-accent)' }}
                  >
                    {sb.requiredRate !== null ? sb.requiredRate.toFixed(2) : '—'}
                  </span>
                </div>
              </>
            )}
          </div>
        </div>

        {/* Result or Chase Banner */}
        {sb?.resultText && (
          <div
            className="mt-1.5 rounded-lg px-2.5 py-1 text-[11px] font-bold"
            style={{ background: 'rgba(255, 201, 40, 0.2)', color: '#F7F6F0' }}
          >
            {sb.resultText} — next demo cycle starts shortly
          </div>
        )}
        {!sb?.resultText && sb?.requiredRuns !== null && sb?.requiredRuns !== undefined && (
          <div className="mt-1 text-[11px] font-medium text-[#E5ECF2]">
            Need <strong className="font-mono-num text-[#F7F6F0]">{sb.requiredRuns}</strong> runs from{' '}
            <strong className="font-mono-num text-[#F7F6F0]">{sb.ballsRemaining}</strong> balls
          </div>
        )}

        {/* Active Batters, Bowler & This Over (compact grid) */}
        <div className="mt-2 grid gap-1.5 border-t border-white/10 pt-2 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_auto] lg:items-center lg:gap-4">
          {/* Batters */}
          <div className="space-y-0.5 text-[11.5px]">
            {[sb?.striker, sb?.nonStriker].filter(Boolean).map((bat) => (
              <div key={bat!.name} className="flex items-center justify-between gap-2">
                <span className="truncate font-medium text-[#F7F6F0]">
                  {bat!.name}
                  {bat!.onStrike && (
                    <span className="ml-1 font-bold" style={{ color: 'var(--hero-accent)' }} aria-label="on strike">*</span>
                  )}
                </span>
                <span className="shrink-0 font-mono-num text-[#E5ECF2]">
                  <strong>{bat!.runs}</strong>
                  <span className="text-[#B8C4CE]">({bat!.balls})</span>
                </span>
              </div>
            ))}
          </div>

          {/* Current Bowler (compact single line on mobile!) */}
          <div className="flex items-center text-[11.5px]">
            {sb?.currentBowler && (
              <div className="flex w-full items-center justify-between gap-2 lg:justify-start lg:gap-3">
                <span className="truncate text-[#D4DCE3]">
                  <span className="mr-1.5 text-[9.5px] font-bold uppercase tracking-wider text-[#B8C4CE]">Bowl</span>
                  <span className="font-medium text-[#F7F6F0]">{sb.currentBowler.name}</span>
                </span>
                <span className="shrink-0 font-mono-num text-[#E5ECF2]">
                  <strong>{sb.currentBowler.wickets}/{sb.currentBowler.runs}</strong>
                  <span className="ml-1 text-[#B8C4CE]">({sb.currentBowler.overs})</span>
                </span>
              </div>
            )}
          </div>

          {/* This Over Strip (compact inline + FREE HIT badge right where fans look!) */}
          <div className="flex flex-wrap items-center gap-2 sm:col-span-2 lg:col-span-1">
            <span className="shrink-0 text-[9.5px] font-bold uppercase tracking-wider text-[#B8C4CE]">
              Ov {sb?.currentOverNumber ?? 1}
            </span>
            {sb?.freeHit && (
              <span className="shrink-0 whitespace-nowrap rounded bg-[#F5A623] px-1.5 py-0.5 font-mono-num text-[9.5px] font-extrabold text-[#241600]">
                FREE HIT
              </span>
            )}
            <div className="flex flex-wrap items-center gap-1" role="list" aria-label="Deliveries in current over">
              {(sb?.thisOver ?? []).length === 0 ? (
                <span className="text-[11px] text-[#B8C4CE]">Awaiting ball…</span>
              ) : (
                sb!.thisOver.map((lbl, idx) => {
                  const st = getBallBadgeStyle(lbl);
                  const isQuiet = lbl === '0';
                  const isNeutral = !isQuiet && !['W', '6', '4'].includes(lbl) && !lbl.startsWith('Wd') && !lbl.startsWith('Nb');
                  const bg = isQuiet
                    ? 'rgba(242, 240, 233, 0.16)'
                    : isNeutral
                      ? 'rgba(242, 240, 233, 0.24)'
                      : lbl === '6'
                        ? 'var(--hero-accent)'
                        : st.bg;
                  const fg = isQuiet
                    ? '#E5ECF2'
                    : isNeutral
                      ? '#FFFFFF'
                      : lbl === '6'
                        ? '#14161A'
                        : st.fg;
                  return (
                    <motion.span
                      key={`${sb!.currentOverNumber}-${idx}-${lbl}`}
                      initial={{ scale: 0.7, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      transition={{ duration: 0.16 }}
                      role="listitem"
                      aria-label={st.ariaLabel}
                      className={`inline-flex h-6 min-w-6 items-center justify-center font-mono-num text-[10px] font-bold ${st.shape}`}
                      style={{
                        background: bg,
                        color: fg,
                        boxShadow: `0 0 0 1px ${isQuiet ? 'rgba(242,240,233,0.2)' : st.ring}`,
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
