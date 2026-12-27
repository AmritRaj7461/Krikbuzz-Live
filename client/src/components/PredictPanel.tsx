import { useEffect, useState } from 'react';
import { ApiError, api } from '../lib/api';
import type { LeaderboardEntry, PredictionBucket, PredictionRecord, Scoreboard, User } from '../types';
import { LeaderboardPodium } from './predict/LeaderboardPodium';
import { PredictionCard } from './predict/PredictionCard';
import { YourPicksList } from './predict/YourPicksList';

interface PredictPanelProps {
  matchId: string;
  scoreboard: Scoreboard | null;
  leaderboard: LeaderboardEntry[];
  user: User | null;
  onOpenAuth: () => void;
  onRefreshLeaderboard: () => void;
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

  return (
    <div className="space-y-4" onKeyDown={onKeyDown}>
      <PredictionCard
        innings={innings}
        targetOver={targetOver}
        overOpen={overOpen}
        scoreboard={scoreboard}
        alreadyPicked={alreadyPicked}
        busyBucket={busyBucket}
        feedback={feedback}
        user={user}
        onSubmit={(bucket) => void submit(bucket)}
        onOpenAuth={onOpenAuth}
      />

      <LeaderboardPodium
        leaderboard={leaderboard}
        targetOver={targetOver}
        user={user}
      />

      <YourPicksList picks={mine} />
    </div>
  );
}
