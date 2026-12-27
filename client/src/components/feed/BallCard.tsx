import { motion } from 'framer-motion';
import { ChevronRight } from 'lucide-react';
import { formatTimeShort, getBallBadgeStyle } from '../../lib/ballBadge';
import type { BallEvent } from '../../types';
import { BallEventSpotArt } from '../CricketArt';

export const REACTION_EMOJIS = ['🔥', '👏', '😱'] as const;

interface BallCardProps {
  ball: BallEvent;
  isFirstLive: boolean;
  isExpanded: boolean;
  reactions: Record<string, number>;
  onToggleExpand: () => void;
  onReact: (seq: number, emoji: string, e: React.MouseEvent) => void;
}

export function BallCard({
  ball: b,
  isFirstLive,
  isExpanded,
  reactions,
  onToggleExpand,
  onReact,
}: BallCardProps) {
  const st = getBallBadgeStyle(b.label);
  const overStamp = `${b.over - 1}.${b.ballInOver}`;
  const phase = b.over <= 6 ? 'Powerplay' : b.over <= 15 ? 'Middle' : 'Death';
  const accentRail = b.wicket
    ? 'var(--wicket)'
    : b.runs === 6
      ? 'var(--accent)'
      : b.runs === 4
        ? 'var(--four)'
        : !b.isLegal || b.extras > 0
          ? 'var(--extra)'
          : 'transparent';
  const eventTag = b.wicket
    ? { text: 'WICKET', bg: 'var(--wicket)', fg: '#FFFFFF' }
    : b.runs === 6
      ? { text: 'SIX', bg: 'var(--accent)', fg: 'var(--accent-ink)' }
      : b.runs === 4
        ? { text: 'FOUR', bg: 'var(--four)', fg: 'var(--four-ink)' }
        : b.extraType === 'noball'
          ? { text: 'NO BALL · FREE HIT', bg: 'var(--extra)', fg: 'var(--extra-ink)' }
          : b.extraType === 'wide'
            ? { text: 'WIDE', bg: 'var(--extra)', fg: 'var(--extra-ink)' }
            : null;

  const isKeyMoment = b.wicket || b.runs === 6 || b.runs === 4 || !b.isLegal || b.extras > 0;
  const ballReactionTotal = REACTION_EMOJIS.reduce(
    (sum, em) => sum + (reactions[`${b.seq}:${em}`] ?? 0),
    0,
  );
  const spotKind = b.wicket
    ? 'wicket'
    : b.runs === 6
      ? 'six'
      : b.runs === 4
        ? 'four'
        : !b.isLegal || b.extras > 0
          ? 'extra'
          : b.runs > 0
            ? 'run'
            : 'dot';

  return (
    <motion.li
      initial={isFirstLive ? { y: -8, opacity: 0 } : false}
      animate={{ y: 0, opacity: 1 }}
      transition={{ duration: 0.16 }}
      onClick={onToggleExpand}
      className="cursor-pointer rounded-2xl border-l-4 px-3 py-2.5 transition-all hover:brightness-[1.03]"
      style={{
        background: b.wicket
          ? 'var(--wicket-soft)'
          : b.runs === 6
            ? 'var(--accent-soft)'
            : b.runs === 4
              ? 'rgba(34, 197, 94, 0.11)'
              : 'var(--surface)',
        borderLeftColor: accentRail === 'transparent' ? 'var(--surface-elevated)' : accentRail,
        boxShadow: isExpanded
          ? '0 0 0 1.5px var(--accent-border), var(--card-shadow)'
          : 'var(--card-shadow)',
      }}
    >
      {/* Compact collapsed row */}
      <div className="flex items-center gap-2.5">
        <div className="flex shrink-0 flex-col items-center gap-0.5">
          <span
            className={`inline-flex h-8 min-w-8 items-center justify-center font-mono-num text-xs font-extrabold shadow-xs ${st.shape}`}
            style={{
              background: st.bg,
              color: st.fg,
              boxShadow: `0 0 0 1.5px ${st.ring}`,
            }}
            aria-label={st.ariaLabel}
          >
            {b.label}
          </span>
          <span className="font-mono-num text-[9.5px] font-bold leading-none" style={{ color: 'var(--ink-faint)' }}>
            {overStamp}
          </span>
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-1.5">
              {eventTag && (
                <span
                  className="shrink-0 rounded px-1.5 py-0.5 font-display text-[10px] font-extrabold uppercase leading-none tracking-wider"
                  style={{ background: eventTag.bg, color: eventTag.fg }}
                >
                  {eventTag.text}
                </span>
              )}
              <span className="truncate text-xs font-semibold" style={{ color: 'var(--ink)' }}>
                {b.bowler} to {b.batter}
              </span>
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              {ballReactionTotal > 0 && !isExpanded && (
                <span
                  className="rounded-full px-1.5 py-0.5 font-mono-num text-[9.5px] font-bold"
                  style={{ background: 'var(--accent-soft)', color: 'var(--accent)' }}
                >
                  🔥{ballReactionTotal}
                </span>
              )}
              <span className="font-mono-num text-[10.5px] font-bold" style={{ color: 'var(--ink-muted)' }}>
                {b.scoreboard.runs}/{b.scoreboard.wickets}
              </span>
              <ChevronRight
                className={`h-3.5 w-3.5 transition-transform ${isExpanded ? 'rotate-90' : ''}`}
                style={{ color: 'var(--ink-faint)' }}
              />
            </div>
          </div>

          {b.commentary ? (
            <p
              className={`mt-0.5 text-[12px] leading-snug ${isExpanded ? '' : 'line-clamp-1'}`}
              style={{ color: 'var(--ink-muted)' }}
            >
              {b.commentary}
            </p>
          ) : (
            <div className="mt-1.5" aria-label="Generating commentary">
              <div className="skeleton h-2.5 w-3/5" />
            </div>
          )}
        </div>

        {isKeyMoment && !isExpanded && (
          <div className="shrink-0 origin-right scale-[0.82] sm:scale-100">
            <BallEventSpotArt kind={spotKind as 'wicket' | 'six' | 'four' | 'extra'} />
          </div>
        )}
      </div>

      {/* Expanded Drawer */}
      {isExpanded && (
        <motion.div
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: 'auto' }}
          transition={{ duration: 0.16 }}
          className="mt-2.5 space-y-2.5 border-t pt-2.5"
          style={{ borderColor: 'var(--border)' }}
        >
          <div className="flex items-center justify-between gap-3">
            <div className="grid flex-1 grid-cols-2 gap-2 text-[11px] sm:grid-cols-4" style={{ color: 'var(--ink-muted)' }}>
              <div>
                <div className="text-[9px] font-bold uppercase tracking-wider" style={{ color: 'var(--ink-faint)' }}>Phase</div>
                <div className="font-semibold" style={{ color: 'var(--ink)' }}>{phase}</div>
              </div>
              <div>
                <div className="text-[9px] font-bold uppercase tracking-wider" style={{ color: 'var(--ink-faint)' }}>Runs (bat + ext)</div>
                <div className="font-mono-num font-semibold" style={{ color: 'var(--ink)' }}>
                  {b.runs} + {b.extras} = {b.totalRuns}
                </div>
              </div>
              <div>
                <div className="text-[9px] font-bold uppercase tracking-wider" style={{ color: 'var(--ink-faint)' }}>Run Rate</div>
                <div className="font-mono-num font-semibold" style={{ color: 'var(--accent)' }}>
                  {b.scoreboard.runRate.toFixed(2)}
                </div>
              </div>
              <div>
                <div className="text-[9px] font-bold uppercase tracking-wider" style={{ color: 'var(--ink-faint)' }}>Type</div>
                <div className="font-semibold" style={{ color: 'var(--ink)' }}>
                  {b.wicket ? (b.wicketType ?? 'Wicket') : b.extraType ? b.extraType : b.isLegal ? 'Legal ball' : 'Extra'}
                </div>
              </div>
            </div>
            <BallEventSpotArt kind={spotKind} />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              {REACTION_EMOJIS.map((emoji) => {
                const count = reactions[`${b.seq}:${emoji}`] ?? 0;
                return (
                  <motion.button
                    key={emoji}
                    type="button"
                    whileTap={{ scale: 0.85 }}
                    onClick={(e) => onReact(b.seq, emoji, e)}
                    aria-label={`React with ${emoji} to ball ${overStamp}`}
                    className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] transition hover:brightness-110"
                    style={{
                      background: count > 0 ? 'var(--accent-soft)' : 'var(--surface-subtle)',
                      color: count > 0 ? 'var(--accent)' : 'var(--ink-muted)',
                      boxShadow: count > 0 ? 'inset 0 0 0 1px var(--accent-border)' : 'none',
                    }}
                  >
                    <span>{emoji}</span>
                    {count > 0 && <span className="font-mono-num text-[10px] font-bold">{count}</span>}
                  </motion.button>
                );
              })}
            </div>
            <span className="font-mono-num text-[10px]" style={{ color: 'var(--ink-faint)' }}>
              #{b.seq} · {formatTimeShort(b.ts)} · {b.scoreboard.overs} ov
            </span>
          </div>
        </motion.div>
      )}
    </motion.li>
  );
}
