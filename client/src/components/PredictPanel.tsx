import { motion } from 'framer-motion';
import { Award, CheckCircle2, Clock, Lock, Trophy } from 'lucide-react';
import { useEffect, useState } from 'react';
import { ApiError, api } from '../lib/api';
import type { LeaderboardEntry, PredictionBucket, PredictionRecord, Scoreboard, User } from '../types';
import { BatBallIllustration, ChampionTrophyArt, MedalBadgeArt, StumpsIllustration } from './CricketArt';

interface PredictPanelProps {
  matchId: string;
  scoreboard: Scoreboard | null;
  leaderboard: LeaderboardEntry[];
  user: User | null;
  onOpenAuth: () => void;
  onRefreshLeaderboard: () => void;
}

const BUCKETS: Array<{
  value: PredictionBucket;
  label: string;
  hint: string;
  keyHint: string;
  bars: number;
}> = [
  { value: '0-5', label: '0–5', hint: 'Tight', keyHint: '1', bars: 1 },
  { value: '6-10', label: '6–10', hint: 'Par', keyHint: '2', bars: 2 },
  { value: '11+', label: '11+', hint: 'Big', keyHint: '3', bars: 3 },
];

function initialsOf(name: string): string {
  return (
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() ?? '')
      .join('') || 'F'
  );
}

export function PredictPanel({
  matchId,
  scoreboard,
  leaderboard,
  user,
  onOpenAuth,
  onRefreshLeaderboard,
}: PredictPanelProps) {
  const [mine, setMine] = useState<PredictionRecord[]>([]);
  const [busyBucket, setBusyBucket] = useState<PredictionBucket | null>(null);
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [inspectedUserId, setInspectedUserId] = useState<string | null>(null);

  const innings = scoreboard?.innings ?? 1;
  const targetOver = scoreboard?.nextPredictableOver ?? 1;
  const overOpen = targetOver <= 20 && !scoreboard?.matchComplete;
  const ballsDoneInOver = scoreboard ? scoreboard.legalBalls % 6 : 0;
  const ballsLeft = 6 - ballsDoneInOver;

  const alreadyPicked = mine.find(
    (p) => p.innings === innings && p.over === targetOver && p.scoredAt === null,
  );

  useEffect(() => {
    if (!user) {
      setMine([]);
      return;
    }
    let alive = true;
    api
      .getMyPredictions(matchId)
      .then((res) => {
        if (alive) setMine(res.predictions);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [matchId, user, scoreboard?.currentOverNumber, scoreboard?.legalBalls]);

  const submit = async (bucket: PredictionBucket) => {
    setFeedback(null);
    if (!user) {
      onOpenAuth();
      return;
    }
    if (!overOpen) {
      setFeedback({ kind: 'err', text: 'Innings complete — wait for the next innings to open.' });
      return;
    }
    setBusyBucket(bucket);
    try {
      const res = await api.submitPrediction(matchId, { innings, over: targetOver, bucket });
      setMine((prev) => [res.prediction, ...prev]);
      setFeedback({
        kind: 'ok',
        text: `Locked "${bucket}" for Innings ${innings}, Over ${targetOver}.`,
      });
      onRefreshLeaderboard();
    } catch (err) {
      if (err instanceof ApiError) {
        setFeedback({ kind: 'err', text: err.message });
      } else {
        setFeedback({ kind: 'err', text: 'Could not submit prediction.' });
      }
    } finally {
      setBusyBucket(null);
    }
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (alreadyPicked || busyBucket) return;
    if (e.key === '1') void submit('0-5');
    if (e.key === '2') void submit('6-10');
    if (e.key === '3') void submit('11+');
  };

  const topThree = leaderboard.slice(0, 3);
  const maxPoints = Math.max(10, ...leaderboard.map((e) => e.points));
  const inspectedEntry =
    topThree.find((e) => e.userId === inspectedUserId) ?? null;

  return (
    <div className="space-y-4" onKeyDown={onKeyDown}>
      {/* Prediction Card — Modern borderless elevated surface */}
      <section
        data-tour="predict"
        className="overflow-hidden rounded-2xl p-4"
        style={{ background: 'var(--surface)', boxShadow: 'var(--card-shadow)' }}
        aria-label="Next over prediction"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2.5">
            <BatBallIllustration className="h-11 w-11 shrink-0" />
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="font-display text-xl font-extrabold uppercase leading-none tracking-wide" style={{ color: 'var(--ink)' }}>
                  {overOpen ? `Predict Over ${targetOver}` : 'Over Closed'}
                </h2>
                <span
                  className="inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider"
                  style={{
                    background: alreadyPicked || !overOpen ? 'var(--surface-subtle)' : 'var(--accent-soft)',
                    color: alreadyPicked || !overOpen ? 'var(--ink-muted)' : 'var(--accent)',
                  }}
                >
                  {alreadyPicked ? (
                    <>
                      <CheckCircle2 className="h-3 w-3" /> Locked
                    </>
                  ) : !overOpen ? (
                    <>
                      <Lock className="h-3 w-3" /> Closed
                    </>
                  ) : (
                    <>
                      <span className="live-pulse h-1.5 w-1.5 rounded-full" style={{ background: 'currentColor' }} />
                      Open
                    </>
                  )}
                </span>
              </div>
              <p className="mt-1 text-[11px]" style={{ color: 'var(--ink-faint)' }}>
                Innings {innings} · Exact <strong style={{ color: 'var(--accent)' }}>+10</strong> · Close <strong style={{ color: 'var(--extra)' }}>+3</strong>
              </p>
            </div>
          </div>
        </div>

        {/* Tactile borderless bucket cards */}
        <div className="mt-3.5 grid grid-cols-3 gap-2.5">
          {BUCKETS.map((b) => {
            const isPicked = alreadyPicked?.bucket === b.value;
            const disabled = Boolean(busyBucket) || Boolean(alreadyPicked) || !overOpen;
            return (
              <motion.button
                key={b.value}
                type="button"
                whileTap={disabled ? undefined : { scale: 0.94 }}
                whileHover={disabled ? undefined : { y: -2 }}
                disabled={disabled}
                onClick={() => void submit(b.value)}
                className="flex flex-col items-center justify-between rounded-2xl px-2.5 py-3 text-center transition hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-65"
                style={{
                  background: isPicked ? 'var(--accent)' : 'var(--surface-elevated)',
                  color: isPicked ? 'var(--accent-ink)' : 'var(--ink)',
                  boxShadow: isPicked
                    ? '0 8px 22px rgba(255, 201, 40, 0.24)'
                    : 'inset 0 1px 0 rgba(255,255,255,0.06)',
                }}
              >
                <div className="flex w-full items-center justify-between text-[9px] font-bold uppercase opacity-75">
                  <span>{b.hint}</span>
                  <kbd
                    className="rounded px-1 font-mono-num leading-tight"
                    style={{
                      background: isPicked ? 'rgba(0,0,0,0.14)' : 'var(--surface-subtle)',
                    }}
                  >
                    {b.keyHint}
                  </kbd>
                </div>

                <span className="my-2 font-display font-mono-num text-2xl font-extrabold leading-none">
                  {b.label}
                </span>

                <div className="flex items-end gap-1" aria-hidden="true">
                  {[1, 2, 3].map((lvl) => (
                    <span
                      key={lvl}
                      className="w-2 rounded-full transition-colors"
                      style={{
                        height: `${lvl * 4 + 2}px`,
                        background:
                          lvl <= b.bars
                            ? isPicked
                              ? 'var(--accent-ink)'
                              : 'var(--accent)'
                            : isPicked
                              ? 'rgba(0,0,0,0.18)'
                              : 'var(--dot)',
                      }}
                    />
                  ))}
                </div>
              </motion.button>
            );
          })}
        </div>

        {/* Sleek over lock countdown */}
        {scoreboard && overOpen && (
          <div className="mt-3.5 space-y-1.5 rounded-xl px-3 py-2" style={{ background: 'var(--surface-subtle)' }}>
            <div className="flex items-center justify-between text-[11px] font-medium" style={{ color: 'var(--ink-muted)' }}>
              <span className="inline-flex items-center gap-1.5">
                <Clock className="h-3 w-3" style={{ color: 'var(--accent)' }} />
                Locks when Over {targetOver} starts
              </span>
              <span className="font-mono-num font-bold" style={{ color: 'var(--ink)' }}>
                {ballsLeft} ball{ballsLeft === 1 ? '' : 's'} left
              </span>
            </div>
            <div className="flex gap-1" aria-hidden="true">
              {[1, 2, 3, 4, 5, 6].map((slot) => (
                <div
                  key={slot}
                  className="h-1.5 flex-1 rounded-full transition-colors duration-200"
                  style={{
                    background: slot <= ballsDoneInOver ? 'var(--accent)' : 'var(--dot)',
                  }}
                />
              ))}
            </div>
          </div>
        )}

        {!user && (
          <p className="mt-3 text-center text-xs" style={{ color: 'var(--ink-muted)' }}>
            <button
              type="button"
              onClick={onOpenAuth}
              className="font-bold underline"
              style={{ color: 'var(--accent)' }}
            >
              Sign in
            </button>{' '}
            to lock picks and climb the live leaderboard.
          </p>
        )}

        {feedback && (
          <p
            role="status"
            className="mt-3 rounded-xl px-3 py-2 text-xs font-semibold"
            style={{
              background: feedback.kind === 'ok' ? 'var(--accent-soft)' : 'var(--wicket-soft)',
              color: feedback.kind === 'ok' ? 'var(--accent)' : 'var(--wicket)',
            }}
          >
            {feedback.text}
          </p>
        )}
      </section>

      {/* Leaderboard Card — Modern elevated, zero boxy double borders */}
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
            {/* Interactive Podium: #1 Gold Trophy Art + #2 Silver Medal + #3 Bronze Medal */}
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
                          <ChampionTrophyArt className="h-11 w-11 -mt-1 drop-shadow-md" />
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
                          {initialsOf(entry.name)}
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

                {/* Interactive podium inspection strip */}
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

            {/* Sleek borderless ranked rows */}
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

      {/* Personal Picks History — Clean borderless tonal cards */}
      {mine.length > 0 && (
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
              {mine.length} total
            </span>
          </div>
          <div className="space-y-2">
            {mine.slice(0, 6).map((p) => {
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
      )}
    </div>
  );
}
