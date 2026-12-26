import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  answerDeterministically,
  isOutOfScopeQuestion,
  verifyAnswerNumbers,
} from '../../src/ai/ask.js';
import { localModerationCheck } from '../../src/ai/moderation.js';
import { checkChatRateLimit, resetMemoryRateLimits } from '../../src/chat/rateLimit.js';
import {
  calcRunRate,
  computeMatchSnapshot,
  formatOvers,
  runsToBucket,
  scorePrediction,
} from '../../src/cricket/engine.js';
import { BENGALURU_VOLT, MUMBAI_TIDE } from '../../src/cricket/squads.js';
import type { BallEvent } from '../../src/types.js';

function makeBall(seq: number, over: number, ballInOver: number, overrides: Partial<BallEvent>): BallEvent {
  return {
    type: 'ball',
    seq,
    matchId: 'demo',
    cycle: 1,
    innings: 1,
    over,
    ballInOver,
    label: String(overrides.runs ?? 0),
    isLegal: true,
    runs: 0,
    extras: 0,
    totalRuns: 0,
    extraType: null,
    wicket: false,
    wicketType: null,
    batter: MUMBAI_TIDE.players[0],
    nonStriker: MUMBAI_TIDE.players[1],
    bowler: BENGALURU_VOLT.bowlers[0],
    battingTeam: MUMBAI_TIDE.name,
    bowlingTeam: BENGALURU_VOLT.name,
    commentary: null,
    ts: new Date().toISOString(),
    scoreboard: {
      innings: 1,
      battingTeam: MUMBAI_TIDE.name,
      bowlingTeam: BENGALURU_VOLT.name,
      runs: 0,
      wickets: 0,
      legalBalls: 0,
      overs: '0.0',
      runRate: 0,
      target: null,
      requiredRuns: null,
      requiredRate: null,
      ballsRemaining: 120,
      freeHit: false,
      thisOver: [],
      currentOverNumber: over,
      nextPredictableOver: over + 1,
      currentOverStarted: true,
      inningsComplete: false,
      matchComplete: false,
      resultText: null,
      striker: null,
      nonStriker: null,
      currentBowler: null,
      firstInningsScore: null,
    },
    ...overrides,
  };
}

describe('cricket engine', () => {
  it('formats overs strictly from legal balls', () => {
    assert.equal(formatOvers(0), '0.0');
    assert.equal(formatOvers(1), '0.1');
    assert.equal(formatOvers(5), '0.5');
    assert.equal(formatOvers(6), '1.0');
    assert.equal(formatOvers(19), '3.1');
    assert.equal(calcRunRate(18, 12), 9);
    assert.equal(calcRunRate(0, 0), 0);
  });

  it('excludes wides and no-balls from legal ball count and computes batting/bowling cards accurately', () => {
    const balls: BallEvent[] = [
      makeBall(1, 1, 1, { runs: 4, totalRuns: 4, label: '4' }),
      makeBall(2, 1, 2, { runs: 0, extras: 1, totalRuns: 1, isLegal: false, extraType: 'wide', label: 'Wd' }),
      makeBall(3, 1, 2, { runs: 6, totalRuns: 6, label: '6' }),
      makeBall(4, 1, 3, { runs: 0, totalRuns: 0, wicket: true, wicketType: 'bowled', label: 'W' }),
    ];
    const snap = computeMatchSnapshot('demo', 'Test', 1, 'live', 20, MUMBAI_TIDE, BENGALURU_VOLT, balls);
    const inn = snap.inningsBreakdown[0];
    assert.equal(inn.runs, 11);
    assert.equal(inn.extras, 1);
    assert.equal(inn.legalBalls, 3);
    assert.equal(inn.overs, '0.3');
    assert.equal(inn.wickets, 1);
    assert.equal(inn.fours, 1);
    assert.equal(inn.sixes, 1);
    assert.equal(snap.topScorer?.name, MUMBAI_TIDE.players[0]);
    assert.equal(snap.topScorer?.runs, 10);
    assert.equal(snap.topWicketTaker?.name, BENGALURU_VOLT.bowlers[0]);
    assert.equal(snap.topWicketTaker?.wickets, 1);
  });
});

describe('prediction scoring', () => {
  it('maps runs to buckets and awards 10 / 3 / 0 correctly', () => {
    assert.equal(runsToBucket(0), '0-5');
    assert.equal(runsToBucket(5), '0-5');
    assert.equal(runsToBucket(6), '6-10');
    assert.equal(runsToBucket(10), '6-10');
    assert.equal(runsToBucket(11), '11+');
    assert.equal(runsToBucket(24), '11+');

    assert.equal(scorePrediction('0-5', 4).points, 10);
    assert.equal(scorePrediction('6-10', 4).points, 3);
    assert.equal(scorePrediction('11+', 4).points, 0);
    assert.equal(scorePrediction('6-10', 14).points, 3);
    assert.equal(scorePrediction('11+', 14).points, 10);
    assert.equal(scorePrediction('0-5', 14).points, 0);
  });
});

describe('AI grounding & numeric verifier', () => {
  const balls: BallEvent[] = [
    makeBall(1, 1, 1, { runs: 4, totalRuns: 4, label: '4' }),
    makeBall(2, 1, 2, { runs: 6, totalRuns: 6, label: '6' }),
  ];
  const snap = computeMatchSnapshot('demo', 'Test', 1, 'live', 20, MUMBAI_TIDE, BENGALURU_VOLT, balls);

  it('rejects hallucinated numbers not present in snapshot', () => {
    assert.equal(verifyAnswerNumbers('Top scorer has 10 runs off 2 balls.', snap), true);
    assert.equal(verifyAnswerNumbers('Top scorer has 99 runs off 42 balls.', snap), false);
    assert.equal(verifyAnswerNumbers('Strike rate is 387.4.', snap), false);
  });

  it('flags out-of-scope questions and answers in-scope deterministically', () => {
    assert.equal(isOutOfScopeQuestion('What is the weather in Mumbai tomorrow?'), true);
    assert.equal(isOutOfScopeQuestion('Who won the 2011 World Cup?'), true);
    assert.equal(isOutOfScopeQuestion('Who is the top scorer?'), false);

    const ans = answerDeterministically('Who is the top scorer?', snap);
    assert.equal(ans.refused, false);
    assert.ok(ans.answer.includes(MUMBAI_TIDE.players[0]));
    assert.ok(ans.answer.includes('10'));
  });
});

describe('chat moderation & rate limiting', () => {
  it('blocks abusive/hate/spam messages while allowing cricket banter', () => {
    assert.equal(localModerationCheck('What a massive six!! Come on Mumbai!'), null);
    assert.equal(localModerationCheck('Close call, robbed by the umpire!'), null);
    assert.ok(localModerationCheck('you are a total idiot')?.allowed === false);
    assert.ok(localModerationCheck('f*ck this bowler')?.allowed === false);
    assert.ok(localModerationCheck('free bitcoin guaranteed profit')?.allowed === false);
  });

  it('enforces 5 messages per 10 seconds sliding window', async () => {
    resetMemoryRateLimits();
    for (let i = 1; i <= 5; i++) {
      const r = await checkChatRateLimit('unit-match', 'user-1', 5, 10_000);
      assert.equal(r.allowed, true, `message ${i} should be allowed`);
    }
    const blocked = await checkChatRateLimit('unit-match', 'user-1', 5, 10_000);
    assert.equal(blocked.allowed, false, '6th message within 10s must be blocked');
    assert.ok(blocked.retryAfterSec >= 1);
  });
});
