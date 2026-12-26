import { useEffect, useState } from 'react';
import { Award, CheckCircle2, Lock, Trophy } from 'lucide-react';
import { ApiError, api } from '../lib/api';
import type { LeaderboardEntry, PredictionBucket, PredictionRecord, Scoreboard, User } from '../types';
import { StumpsIllustration } from './CricketArt';

interface PredictPanelProps {
  matchId: string;
  scoreboard: Scoreboard | null;
  leaderboard: LeaderboardEntry[];
  user: User | null;
  onOpenAuth: () => void;
  onRefreshLeaderboard: () => void;
}

const BUCKETS: Array<{ value: PredictionBucket; label: string; hint: string; keyHint: string }> = [
  { value: '0-5', label: '0–5', hint: 'Tight over', keyHint: '1' },
  { value: '6-10', label: '6–10', hint: 'Par over', keyHint: '2' },
  { value: '11+', label: '11+', hint: 'Big over', keyHint: '3' },
];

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

  const innings = scoreboard?.innings ?? 1;
  const targetOver = scoreboard?.nextPredictableOver ?? 1;
  const overOpen = targetOver <= 20 && !scoreboard?.matchComplete;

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
        text: `Locked in "${bucket}" for Innings ${innings}, Over ${targetOver}.`,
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

  // Keyboard shortcuts 1 / 2 / 3 when focused inside Predict panel
  const onKeyDown = (e: React.KeyboardEvent) => {
    if (alreadyPicked || busyBucket) return;
    if (e.key === '1') void submit('0-5');
    if (e.key === '2') void submit('6-10');
    if (e.key === '3') void submit('11+');
  };

  return (
    <div className="space-y-4" onKeyDown={onKeyDown}>
      {/* Prediction Card */}
      <section
        className="rounded-2xl border p-4"
        style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}
        aria-label="Next over prediction"
      >
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 className="font-display text-sm font-bold" style={{ color: 'var(--ink)' }}>
              {overOpen
                ? `Predict Over ${targetOver} Runs`
                : 'Next over closed'}
            </h2>
            <p className="mt-0.5 text-xs" style={{ color: 'var(--ink-muted)' }}>
              Innings {innings} · Exact = <strong>10 pts</strong>, adjacent = <strong>3 pts</strong>
            </p>
          </div>
          <span
            className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold"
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
              'Open'
            )}
          </span>
        </div>

        <div className="mt-3 grid grid-cols-3 gap-2">
          {BUCKETS.map((b) => {
            const isPicked = alreadyPicked?.bucket === b.value;
            const disabled = Boolean(busyBucket) || Boolean(alreadyPicked) || !overOpen;
            return (
              <button
                key={b.value}
                type="button"
                disabled={disabled}
                onClick={() => void submit(b.value)}
                className="flex flex-col items-center justify-center rounded-xl border px-2 py-3 text-center transition hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-65"
                style={{
                  background: isPicked ? 'var(--accent)' : 'var(--surface-elevated)',
                  color: isPicked ? 'var(--accent-ink)' : 'var(--ink)',
                  borderColor: isPicked ? 'var(--accent)' : 'var(--border)',
                }}
              >
                <span className="font-mono-num text-base font-extrabold">{b.label}</span>
                <span
                  className="mt-0.5 text-[10px]"
                  style={{ color: isPicked ? 'var(--accent-ink)' : 'var(--ink-faint)' }}
                >
                  {b.hint} · [{b.keyHint}]
                </span>
              </button>
            );
          })}
        </div>

        {/* Live countdown bar showing remaining legal balls in current over before lock */}
        {scoreboard && overOpen && (
          <div className="mt-3 space-y-1">
            <div className="flex items-center justify-between text-[10px] font-medium" style={{ color: 'var(--ink-faint)' }}>
              <span>Current over progress</span>
              <span className="font-mono-num">
                {6 - (scoreboard.legalBalls % 6)} legal ball{6 - (scoreboard.legalBalls % 6) === 1 ? '' : 's'} until Over {targetOver} starts
              </span>
            </div>
            <div className="flex gap-1" aria-hidden="true">
              {[1, 2, 3, 4, 5, 6].map((slot) => {
                const filled = slot <= (scoreboard.legalBalls % 6);
                return (
                  <div
                    key={slot}
                    className="h-1.5 flex-1 rounded-full transition-colors duration-200"
                    style={{
                      background: filled ? 'var(--accent)' : 'var(--surface-subtle)',
                    }}
                  />
                );
              })}
            </div>
          </div>
        )}

        {!user && (
          <p className="mt-2.5 text-center text-xs" style={{ color: 'var(--ink-muted)' }}>
            <button
              type="button"
              onClick={onOpenAuth}
              className="font-bold underline"
              style={{ color: 'var(--accent)' }}
            >
              Sign in
            </button>{' '}
            to lock predictions and climb the live leaderboard.
          </p>
        )}

        {feedback && (
          <p
            role="status"
            className="mt-2.5 rounded-lg px-3 py-2 text-xs font-medium"
            style={{
              background: feedback.kind === 'ok' ? 'var(--accent-soft)' : 'var(--wicket-soft)',
              color: feedback.kind === 'ok' ? 'var(--accent)' : 'var(--wicket)',
            }}
          >
            {feedback.text}
          </p>
        )}
      </section>

      {/* Leaderboard */}
      <section
        className="rounded-2xl border p-4"
        style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}
        aria-label="Prediction leaderboard"
      >
        <div className="mb-3 flex items-center justify-between">
          <h3 className="flex items-center gap-1.5 font-display text-sm font-bold" style={{ color: 'var(--ink)' }}>
            <Trophy className="h-4 w-4" style={{ color: 'var(--accent)' }} />
            Leaderboard
          </h3>
          <span className="text-[11px]" style={{ color: 'var(--ink-faint)' }}>Live updates</span>
        </div>

        {leaderboard.length === 0 ? (
          <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed p-5 text-center text-xs" style={{ borderColor: 'var(--border-strong)', color: 'var(--ink-muted)' }}>
            <StumpsIllustration className="h-11 w-11" />
            <span>No predictions scored yet — be the first to lock in Over {targetOver}!</span>
          </div>
        ) : (
          <ol className="divide-y" style={{ borderColor: 'var(--border)' }}>
            {leaderboard.slice(0, 10).map((entry) => {
              const isMe = user?.id === entry.userId;
              return (
                <li
                  key={entry.userId}
                  className="flex items-center justify-between gap-2 py-2 text-xs"
                  style={{
                    color: isMe ? 'var(--accent)' : 'var(--ink)',
                  }}
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span
                      className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full font-mono-num text-[10px] font-bold"
                      style={{
                        background: entry.rank === 1 ? 'var(--accent)' : 'var(--surface-subtle)',
                        color: entry.rank === 1 ? 'var(--accent-ink)' : 'var(--ink-muted)',
                      }}
                    >
                      {entry.rank}
                    </span>
                    <span className="truncate font-semibold">
                      {entry.name} {isMe && '(you)'}
                    </span>
                  </div>
                  <div className="flex shrink-0 items-center gap-3 font-mono-num">
                    <span className="text-[10px]" style={{ color: 'var(--ink-faint)' }}>
                      {entry.exactHits}✓ {entry.adjacentHits}~
                    </span>
                    <strong className="text-sm">{entry.points}</strong>
                  </div>
                </li>
              );
            })}
          </ol>
        )}
      </section>

      {/* Personal history */}
      {mine.length > 0 && (
        <section
          className="rounded-2xl border p-4"
          style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}
        >
          <h3 className="mb-2 flex items-center gap-1.5 font-display text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--ink-muted)' }}>
            <Award className="h-3.5 w-3.5" style={{ color: 'var(--accent)' }} />
            Your Picks
          </h3>
          <div className="space-y-1.5">
            {mine.slice(0, 6).map((p) => (
              <div
                key={p.id}
                className="flex items-center justify-between rounded-lg px-2.5 py-1.5 text-xs"
                style={{ background: 'var(--surface-subtle)' }}
              >
                <span className="font-mono-num">
                  Inn {p.innings} · Ov {p.over} · <strong>{p.bucket}</strong>
                </span>
                <span className="font-mono-num font-bold" style={{ color: p.points === 10 ? 'var(--accent)' : p.points === 3 ? 'var(--extra)' : 'var(--ink-muted)' }}>
                  {p.scoredAt === null ? 'Pending' : `${p.points} pts (${p.actualRuns}r)`}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
