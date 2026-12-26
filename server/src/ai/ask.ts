import type { MatchSnapshotStats } from '../types.js';
import { callLlm } from './provider.js';

export interface AskResult {
  answer: string;
  grounded: boolean;
  refused: boolean;
  sources: string[];
  mode: 'ai-verified' | 'deterministic' | 'refusal';
}

const OUT_OF_SCOPE_PATTERNS: RegExp[] = [
  /\b(weather|temperature|rain tomorrow|forecast|humidity)\b/i,
  /\b(salary|net worth|contract|auction price|age|birthday|wife|height|born)\b/i,
  /\b(19\d\d|200\d|201\d|202[0-5]|world cup|ipl 20|last year|last season|head to head|career|all[- ]time)\b/i,
  /\b(who will win|predict|win probability|odds|bet|betting|guarantee|next match|toss tomorrow)\b/i,
  /\b(pitch report|stadium capacity|ticket price|owner|coach|umpire name)\b/i,
  /\b(prime minister|president|stock price|bitcoin|crypto|recipe|poem|joke|code)\b/i,
];

export function isOutOfScopeQuestion(question: string): boolean {
  const q = question.trim();
  if (!q) return true;
  return OUT_OF_SCOPE_PATTERNS.some((re) => re.test(q));
}

/**
 * Collect every numeric token present in the computed match snapshot so we can
 * mathematically verify that an LLM reply never fabricates a statistic.
 */
export function collectAllowedNumbers(snapshot: MatchSnapshotStats): Set<string> {
  const set = new Set<string>(['0', '1', '2', '3', '4', '5', '6', '10', '20']);

  const add = (val: unknown): void => {
    if (typeof val === 'number' && Number.isFinite(val)) {
      set.add(String(val));
      set.add(String(Math.floor(val)));
      set.add(val.toFixed(1));
      set.add(val.toFixed(2));
    } else if (typeof val === 'string') {
      const nums = val.match(/\d+(?:\.\d+)?/g);
      if (nums) {
        for (const n of nums) set.add(n);
      }
    }
  };

  add(snapshot.totalOvers);
  add(snapshot.latestSeq);
  add(snapshot.totalBoundaries.fours);
  add(snapshot.totalBoundaries.sixes);
  add(snapshot.totalBoundaries.fours + snapshot.totalBoundaries.sixes);

  const sb = snapshot.scoreboard;
  add(sb.innings);
  add(sb.runs);
  add(sb.wickets);
  add(sb.legalBalls);
  add(sb.overs);
  add(sb.runRate);
  add(sb.target);
  add(sb.requiredRuns);
  add(sb.requiredRate);
  add(sb.ballsRemaining);
  add(sb.currentOverNumber);
  if (sb.firstInningsScore) {
    add(sb.firstInningsScore.runs);
    add(sb.firstInningsScore.wickets);
    add(sb.firstInningsScore.overs);
  }

  for (const inn of snapshot.inningsBreakdown) {
    add(inn.innings);
    add(inn.runs);
    add(inn.wickets);
    add(inn.overs);
    add(inn.legalBalls);
    add(inn.runRate);
    add(inn.extras);
    add(inn.fours);
    add(inn.sixes);
    add(inn.dots);
    add(inn.powerplayRuns);
    add(inn.middleRuns);
    add(inn.deathRuns);
    for (const bat of inn.battingCard) {
      add(bat.runs);
      add(bat.balls);
      add(bat.fours);
      add(bat.sixes);
      add(bat.strikeRate);
    }
    for (const bowl of inn.bowlingCard) {
      add(bowl.overs);
      add(bowl.legalBalls);
      add(bowl.runs);
      add(bowl.wickets);
      add(bowl.wides);
      add(bowl.noBalls);
      add(bowl.economy);
    }
    for (const fow of inn.fallOfWickets) {
      add(fow.wicketNumber);
      add(fow.score);
      add(fow.overs);
    }
    for (const ov of inn.overSummaries) {
      add(ov.over);
      add(ov.runs);
      add(ov.wickets);
      add(ov.legalBalls);
    }
  }

  return set;
}

export function verifyAnswerNumbers(answer: string, snapshot: MatchSnapshotStats): boolean {
  const allowed = collectAllowedNumbers(snapshot);
  const found = answer.match(/\d+(?:\.\d+)?/g) ?? [];
  for (const token of found) {
    if (!allowed.has(token)) {
      return false;
    }
  }
  return true;
}

export function answerDeterministically(question: string, snapshot: MatchSnapshotStats): AskResult {
  const q = question.toLowerCase();
  const sb = snapshot.scoreboard;
  const activeInn = snapshot.inningsBreakdown.find((i) => i.innings === sb.innings);

  if (snapshot.latestSeq === 0) {
    return {
      answer: 'The match has not bowled a ball yet, so there are no stored stats to report yet.',
      grounded: true,
      refused: true,
      sources: ['scoreboard'],
      mode: 'refusal',
    };
  }

  // Player-specific lookup
  const allBatters = snapshot.inningsBreakdown.flatMap((i) =>
    i.battingCard.map((b) => ({ ...b, innings: i.innings, team: i.battingTeam })),
  );
  const allBowlers = snapshot.inningsBreakdown.flatMap((i) =>
    i.bowlingCard.map((b) => ({ ...b, innings: i.innings, team: i.bowlingTeam })),
  );

  for (const bat of allBatters) {
    const parts = bat.name.toLowerCase().split(' ');
    if (parts.some((p) => p.length > 3 && q.includes(p)) && !q.includes('top scorer')) {
      const bowl = allBowlers.find((b) => b.name === bat.name);
      if (bowl && (q.includes('bowl') || q.includes('wicket') || q.includes('econ'))) {
        return {
          answer: `${bowl.name} (${bowl.team}, innings ${bowl.innings}) has ${bowl.wickets} wicket${bowl.wickets === 1 ? '' : 's'} for ${bowl.runs} runs in ${bowl.overs} overs (economy ${bowl.economy}).`,
          grounded: true,
          refused: false,
          sources: ['bowlingCard'],
          mode: 'deterministic',
        };
      }
      return {
        answer: `${bat.name} (${bat.team}, innings ${bat.innings}) has scored ${bat.runs} runs off ${bat.balls} balls (${bat.fours} fours, ${bat.sixes} sixes, strike rate ${bat.strikeRate})${bat.isOut ? `, out ${bat.dismissal}` : ', not out'}.`,
        grounded: true,
        refused: false,
        sources: ['battingCard'],
        mode: 'deterministic',
      };
    }
  }

  // Top scorer / highest run scorer
  if (/(top|highest|leading|most).*(scorer|run|bat)|who.*scoring.*most/.test(q)) {
    if (!snapshot.topScorer) {
      return {
        answer: 'No batting figures are recorded yet in the stored match data.',
        grounded: true,
        refused: true,
        sources: ['battingCard'],
        mode: 'refusal',
      };
    }
    const t = snapshot.topScorer;
    return {
      answer: `${t.name} (${t.team}) is the top scorer so far with ${t.runs} runs off ${t.balls} balls in innings ${t.innings}.`,
      grounded: true,
      refused: false,
      sources: ['battingCard', 'topScorer'],
      mode: 'deterministic',
    };
  }

  // Top wicket-taker / best bowler
  if (/(top|best|leading|most).*(bowler|wicket)|who.*took.*most|who.*wicket/.test(q)) {
    if (!snapshot.topWicketTaker) {
      return {
        answer: 'No bowler has taken a wicket yet in the stored match data.',
        grounded: true,
        refused: true,
        sources: ['bowlingCard'],
        mode: 'refusal',
      };
    }
    const b = snapshot.topWicketTaker;
    return {
      answer: `${b.name} (${b.team}) leads the bowling with ${b.wickets} wicket${b.wickets === 1 ? '' : 's'} for ${b.runs} runs in ${b.overs} overs (innings ${b.innings}).`,
      grounded: true,
      refused: false,
      sources: ['bowlingCard', 'topWicketTaker'],
      mode: 'deterministic',
    };
  }

  // Sixes / fours / boundaries
  if (/(six|four|boundar)/.test(q)) {
    const total = snapshot.totalBoundaries.fours + snapshot.totalBoundaries.sixes;
    return {
      answer: `So far in this match there have been ${snapshot.totalBoundaries.fours} fours and ${snapshot.totalBoundaries.sixes} sixes (${total} total boundaries).`,
      grounded: true,
      refused: false,
      sources: ['inningsBreakdown'],
      mode: 'deterministic',
    };
  }

  // Target / required rate / chase
  if (/(target|need|require|rrr|chase)/.test(q)) {
    if (sb.target === null) {
      return {
        answer: `We are still in innings ${sb.innings}: ${sb.battingTeam} are ${sb.runs}/${sb.wickets} in ${sb.overs} overs, so no chase target has been set yet.`,
        grounded: true,
        refused: false,
        sources: ['scoreboard'],
        mode: 'deterministic',
      };
    }
    return {
      answer: `${sb.battingTeam} are chasing a target of ${sb.target}. They need ${sb.requiredRuns} runs from ${sb.ballsRemaining} balls at a required run rate of ${sb.requiredRate}.`,
      grounded: true,
      refused: false,
      sources: ['scoreboard'],
      mode: 'deterministic',
    };
  }

  // Powerplay / phases
  if (/(powerplay|death|middle over)/.test(q) && activeInn) {
    return {
      answer: `In innings ${activeInn.innings} (${activeInn.battingTeam}), phase totals are: Powerplay (1-6) ${activeInn.powerplayRuns} runs, Middle (7-15) ${activeInn.middleRuns} runs, Death (16-20) ${activeInn.deathRuns} runs.`,
      grounded: true,
      refused: false,
      sources: ['inningsBreakdown'],
      mode: 'deterministic',
    };
  }

  // Run rate
  if (/(run rate|crr|scoring rate)/.test(q)) {
    return {
      answer: `${sb.battingTeam} are scoring at ${sb.runRate} runs per over (${sb.runs}/${sb.wickets} in ${sb.overs} overs).`,
      grounded: true,
      refused: false,
      sources: ['scoreboard'],
      mode: 'deterministic',
    };
  }

  // Recent / last over / last balls
  if (/(last|recent|this over)/.test(q)) {
    const seqText = snapshot.lastFiveBalls.map((b) => `${b.label}`).join(', ');
    return {
      answer: `The last ${snapshot.lastFiveBalls.length} deliveries were: ${seqText}. Current score is ${sb.runs}/${sb.wickets} after ${sb.overs} overs.`,
      grounded: true,
      refused: false,
      sources: ['lastFiveBalls', 'scoreboard'],
      mode: 'deterministic',
    };
  }

  // Extras
  if (/extra|wide|no[- ]?ball/.test(q) && activeInn) {
    return {
      answer: `There have been ${activeInn.extras} extras in innings ${activeInn.innings} (${activeInn.battingTeam} ${activeInn.runs}/${activeInn.wickets}).`,
      grounded: true,
      refused: false,
      sources: ['inningsBreakdown'],
      mode: 'deterministic',
    };
  }

  // Teams playing / who is batting or bowling right now
  if (/(team|teams|playing|versus|\bvs\b|batting|bowling|on strike|who.*bat|who.*bowl)/.test(q)) {
    const chaseText =
      sb.innings === 2 && sb.target !== null && sb.requiredRuns !== null
        ? ` Chasing ${sb.target}, they need ${sb.requiredRuns} runs from ${sb.ballsRemaining} balls.`
        : '';
    return {
      answer: `${snapshot.title} is live (innings ${sb.innings}). ${sb.battingTeam} are currently batting at ${sb.runs}/${sb.wickets} (${sb.overs} ov) against ${sb.bowlingTeam}.${chaseText}`,
      grounded: true,
      refused: false,
      sources: ['scoreboard'],
      mode: 'deterministic',
    };
  }

  // Current score / summary
  if (/(score|status|summary|how is|what happened|match|batter|crease|bowler)/.test(q)) {
    const battersText =
      sb.striker && sb.nonStriker
        ? ` At the crease: ${sb.striker.name}* (${sb.striker.runs} off ${sb.striker.balls}) and ${sb.nonStriker.name} (${sb.nonStriker.runs} off ${sb.nonStriker.balls}).`
        : '';
    const bowlerText = sb.currentBowler
      ? ` Current bowler: ${sb.currentBowler.name} (${sb.currentBowler.wickets}/${sb.currentBowler.runs} in ${sb.currentBowler.overs}).`
      : '';
    return {
      answer: `${sb.battingTeam} are ${sb.runs}/${sb.wickets} in ${sb.overs} overs (run rate ${sb.runRate}).${battersText}${bowlerText}`,
      grounded: true,
      refused: false,
      sources: ['scoreboard'],
      mode: 'deterministic',
    };
  }

  return {
    answer:
      "I can't answer that from the stored match data. Try asking about the live score, top scorer, top wicket-taker, run rate, boundaries, powerplay runs, chase target, or a player's figures.",
    grounded: true,
    refused: true,
    sources: [],
    mode: 'refusal',
  };
}

export async function askTheMatch(
  question: string,
  snapshot: MatchSnapshotStats,
): Promise<AskResult> {
  const cleanedQ = question.trim();
  if (!cleanedQ) {
    return {
      answer: 'Please ask a question about the live match stats.',
      grounded: true,
      refused: true,
      sources: [],
      mode: 'refusal',
    };
  }

  // Layer 1: Hard out-of-scope guardrail
  if (isOutOfScopeQuestion(cleanedQ)) {
    return {
      answer:
        "I can only answer questions backed by this match's stored ball-by-ball data. I don't have information on outside history, player biographies, weather, or future predictions.",
      grounded: true,
      refused: true,
      sources: [],
      mode: 'refusal',
    };
  }

  // Layer 2: Closed-world LLM query with strict numeric verifier
  const compactSnapshot = {
    title: snapshot.title,
    status: snapshot.status,
    scoreboard: snapshot.scoreboard,
    topScorer: snapshot.topScorer,
    topWicketTaker: snapshot.topWicketTaker,
    totalBoundaries: snapshot.totalBoundaries,
    lastFiveBalls: snapshot.lastFiveBalls,
    inningsBreakdown: snapshot.inningsBreakdown.map((inn) => ({
      innings: inn.innings,
      battingTeam: inn.battingTeam,
      bowlingTeam: inn.bowlingTeam,
      runs: inn.runs,
      wickets: inn.wickets,
      overs: inn.overs,
      runRate: inn.runRate,
      extras: inn.extras,
      fours: inn.fours,
      sixes: inn.sixes,
      powerplayRuns: inn.powerplayRuns,
      middleRuns: inn.middleRuns,
      deathRuns: inn.deathRuns,
      battingCard: inn.battingCard,
      bowlingCard: inn.bowlingCard,
      fallOfWickets: inn.fallOfWickets,
    })),
  };

  const llmReply = await callLlm({
    system: [
      'You are Krikbuzz Live Match Analyst. Answer the user question using ONLY the JSON match data provided.',
      'Strict rules:',
      '1. NEVER invent, estimate, or recall any number, player bio, venue fact, weather, or historical stat not inside the JSON.',
      '2. If the JSON does not contain enough information to answer, reply: "I cannot answer that from the stored match data."',
      '3. Keep the answer concise (1-3 crisp sentences). Plain text only.',
    ].join('\n'),
    user: `MATCH_DATA:\n${JSON.stringify(compactSnapshot)}\n\nQUESTION: ${cleanedQ}`,
    maxTokens: 160,
    temperature: 0.1,
    timeoutMs: 6500,
  });

  if (llmReply) {
    const looksRefusal = /cannot answer|can't answer|not available|no stored|not in the/i.test(
      llmReply,
    );
    if (verifyAnswerNumbers(llmReply, snapshot)) {
      return {
        answer: llmReply,
        grounded: true,
        refused: looksRefusal,
        sources: ['matchSnapshot'],
        mode: looksRefusal ? 'refusal' : 'ai-verified',
      };
    }
    // Numeric hallucination caught! Fall back to deterministic verified stats.
    console.warn('[ask] Blocked ungrounded numeric output from LLM:', llmReply);
  }

  // Layer 3: Deterministic stats engine fallback (100% mathematically grounded)
  return answerDeterministically(cleanedQ, snapshot);
}
