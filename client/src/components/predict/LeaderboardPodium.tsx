import { motion } from 'framer-motion';
import { Trophy } from 'lucide-react';
import { useState } from 'react';
import { initialsOf } from '../../lib/format';
import type { LeaderboardEntry, User } from '../../types';
import { ChampionTrophyArt, MedalBadgeArt, StumpsIllustration } from '../CricketArt';

interface LeaderboardPodiumProps {
  leaderboard: LeaderboardEntry[];
  targetOver: number;
  user: User | null;
}

export function LeaderboardPodium({ leaderboard, targetOver, user }: LeaderboardPodiumProps) {
  const [inspectedUserId, setInspectedUserId] = useState<string | null>(null);

  const topThree = leaderboard.slice(0, 3);
  const maxPoints = Math.max(10, ...leaderboard.map((e) => e.points));
  const inspectedEntry = topThree.find((e) => e.userId === inspectedUserId) ?? null;

  return (
    <section
      className="overflow-hidden rounded-2xl p-4"
      style={{ background: 'var(--surface)', boxShadow: 'var(--card-shadow)' }}
      aria-label="Prediction leaderboard"
    >
      <div className="mb-3 flex items-center justify-between">
        <h3 className="flex items-center gap-2 font-display text-lg font-extrabold uppercase tracking-wide" style={{ color: 'var(--ink)' }}>
          <Trophy className="h-4 w-4" style={{ color: 'var(--accent)' }} />
          Leaderboard
        </h3>
        <span
          className="rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider"
          style={{ background: 'var(--accent-soft)', color: 'var(--accent)' }}
        >
          Live · {leaderboard.length}
        </span>
      </div>

      {leaderboard.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-2xl p-5 text-center text-xs" style={{ background: 'var(--surface-subtle)', color: 'var(--ink-muted)' }}>
          <StumpsIllustration className="h-12 w-12" />
          <span>No predictions scored yet — be the first to lock in Over {targetOver}!</span>
        </div>
      ) : (
        <div className="space-y-3.5">
          {topThree.length >= 2 && (
            <div>
              <div className="grid grid-cols-3 items-end gap-2 pt-1">
                {[
                  { entry: topThree[1], rank: 2 as const },
                  { entry: topThree[0], rank: 1 as const },
                  { entry: topThree[2], rank: 3 as const },
                ].map(({ entry, rank }) => {
                  if (!entry) return <div key={rank} />;
                  const isFirst = rank === 1;
                  const isSecond = rank === 2;
                  const isSelected = inspectedEntry?.userId === entry.userId;

                  const bg = isFirst
                    ? 'linear-gradient(160deg, rgba(255, 201, 40, 0.22) 0%, var(--surface-elevated) 100%)'
                    : isSecond
                      ? 'linear-gradient(160deg, rgba(226, 232, 240, 0.16) 0%, var(--surface-elevated) 100%)'
                      : 'linear-gradient(160deg, rgba(244, 177, 121, 0.16) 0%, var(--surface-elevated) 100%)';

                  const ptsColor = isFirst
                    ? 'var(--accent)'
                    : isSecond
                      ? '#CBD5E1'
                      : '#F4B179';

                  return (
                    <motion.button
                      key={entry.userId}
                      type="button"
                      whileHover={{ y: -3 }}
                      whileTap={{ scale: 0.96 }}
                      onClick={() =>
                        setInspectedUserId((cur) => (cur === entry.userId ? null : entry.userId))
                      }
                      aria-pressed={isSelected}
                      className={`relative flex flex-col items-center rounded-2xl px-1.5 text-center transition ${
                        isFirst ? 'pb-3 pt-2.5' : 'pb-2.5 pt-2'
                      }`}
                      style={{
                        background: bg,
                        boxShadow: isSelected
                          ? `0 0 0 2px ${isFirst ? 'var(--accent)' : ptsColor}`
                          : isFirst
                            ? '0 8px 24px rgba(0,0,0,0.28), inset 0 1px 0 rgba(255,228,132,0.35)'
                            : 'inset 0 1px 0 rgba(255,255,255,0.08)',
                      }}
                    >
                      {isFirst ? (
                        <ChampionTrophyArt className="-mt-1 h-11 w-11 drop-shadow-md" />
                      ) : (
                        <div className="mb-1">
                          <MedalBadgeArt rank={rank} />
                        </div>
                      )}
                      <div
                        className="mt-1 flex h-7 w-7 items-center justify-center rounded-full font-display text-xs font-extrabold"
                        style={{
                          background: isFirst
                            ? 'var(--accent)'
                            : isSecond
                              ? '#E2E8F0'
                              : '#F4B179',
                          color: '#111827',
                        }}
                      >
                        {initialsOf(entry.name, 'F')}
                      </div>
                      <span className="mt-1 w-full truncate text-[11px] font-bold" style={{ color: 'var(--ink)' }}>
                        {entry.name.split(' ')[0]}
                      </span>
                      <span className="font-mono-num text-xs font-extrabold" style={{ color: ptsColor }}>
                        {entry.points} pts
                      </span>
                      <span className="mt-0.5 text-[9px] font-bold uppercase tracking-wider" style={{ color: 'var(--ink-faint)' }}>
                        #{rank}
                      </span>
                    </motion.button>
                  );
                })}
              </div>

              {inspectedEntry && (
                <motion.div
                  initial={{ opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-xl px-3 py-2 text-[11px]"
                  style={{ background: 'var(--surface-subtle)' }}
                >
                  <span className="font-bold" style={{ color: 'var(--ink)' }}>
                    {inspectedEntry.name}
                  </span>
                  <div className="flex items-center gap-2.5 font-mono-num">
                    <span style={{ color: 'var(--accent)' }}>
                      <strong>{inspectedEntry.exactHits}</strong> exact
                    </span>
                    <span style={{ color: 'var(--extra)' }}>
                      <strong>{inspectedEntry.adjacentHits}</strong> close
                    </span>
                    <span style={{ color: 'var(--ink-muted)' }}>
                      {inspectedEntry.totalPredictions} picks
                    </span>
                  </div>
                </motion.div>
              )}
            </div>
          )}

          <ol className="space-y-1.5">
            {leaderboard.slice(0, 10).map((entry) => {
              const isMe = user?.id === entry.userId;
              const pct = Math.max(8, Math.round((entry.points / maxPoints) * 100));
              return (
                <li
                  key={entry.userId}
                  className="rounded-xl px-3 py-2 text-xs transition hover:brightness-105"
                  style={{
                    background: isMe ? 'var(--accent-soft)' : 'var(--surface-subtle)',
                  }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span
                        className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full font-mono-num text-[10px] font-extrabold"
                        style={{
                          background:
                            entry.rank === 1
                              ? 'var(--accent)'
                              : entry.rank === 2
                                ? '#CBD5E1'
                                : entry.rank === 3
                                  ? '#F4B179'
                                  : 'var(--surface-elevated)',
                          color: entry.rank <= 3 ? '#111827' : 'var(--ink-muted)',
                        }}
                      >
                        {entry.rank}
                      </span>
                      <span className="truncate font-bold" style={{ color: isMe ? 'var(--accent)' : 'var(--ink)' }}>
                        {entry.name} {isMe && '(you)'}
                      </span>
                    </div>
                    <div className="flex shrink-0 items-center gap-2 font-mono-num">
                      <span className="text-[10px]" style={{ color: 'var(--ink-faint)' }}>
                        {entry.exactHits}✓ {entry.adjacentHits}~
                      </span>
                      <strong className="text-sm" style={{ color: isMe ? 'var(--accent)' : 'var(--ink)' }}>
                        {entry.points}
                      </strong>
                    </div>
                  </div>
                  <div className="mt-1.5 h-1 w-full overflow-hidden rounded-full" style={{ background: 'var(--dot)' }}>
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{
                        width: `${pct}%`,
                        background: entry.rank === 1 || isMe ? 'var(--accent)' : 'var(--ink-faint)',
                      }}
                    />
                  </div>
                </li>
              );
            })}
          </ol>
        </div>
      )}
    </section>
  );
}
