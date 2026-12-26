import {
  Check,
  Copy,
  Flag,
  Flame,
  Gauge,
  Mic,
  MicOff,
  Send,
  ShieldCheck,
  Sparkles,
  Target,
  Trophy,
} from 'lucide-react';
import { useState } from 'react';
import { useVoiceAsk } from '../hooks/useVoiceAsk';
import { api } from '../lib/api';
import { AskAnalyticsWallpaper, BatBallIllustration } from './CricketArt';

interface AskPanelProps {
  matchId: string;
}

interface QaItem {
  id: number;
  question: string;
  answer: string;
  refused: boolean;
  sources: string[];
  mode: string;
}

const SUGGESTIONS: Array<{ label: string; query: string; icon: React.ReactNode }> = [
  { label: 'Top scorer', query: 'Who is the top scorer?', icon: <Trophy className="h-3 w-3" /> },
  { label: 'Most wickets', query: 'Who has the most wickets?', icon: <Target className="h-3 w-3" /> },
  { label: 'Run rate', query: 'What is the current run rate?', icon: <Gauge className="h-3 w-3" /> },
  { label: 'Boundaries', query: 'How many sixes so far?', icon: <Flame className="h-3 w-3" /> },
  { label: 'Chase target', query: 'What is the chase target?', icon: <Flag className="h-3 w-3" /> },
];

export function AskPanel({ matchId }: AskPanelProps) {
  const [question, setQuestion] = useState('');
  const [loading, setLoading] = useState(false);
  const [history, setHistory] = useState<QaItem[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<number | null>(null);

  const ask = async (rawQ: string) => {
    const q = rawQ.trim();
    if (!q || loading) return;
    setError(null);
    setLoading(true);
    try {
      const res = await api.askMatch(matchId, q);
      setHistory((prev) => [
        {
          id: Date.now(),
          question: q,
          answer: res.answer,
          refused: res.refused,
          sources: res.sources ?? [],
          mode: res.mode,
        },
        ...prev,
      ]);
      setQuestion('');
    } catch (err) {
      setError((err as Error).message || 'Could not answer right now.');
    } finally {
      setLoading(false);
    }
  };

  const copyAnswer = (item: QaItem) => {
    navigator.clipboard?.writeText(item.answer).catch(() => undefined);
    setCopiedId(item.id);
    window.setTimeout(() => setCopiedId((cur) => (cur === item.id ? null : cur)), 1500);
  };

  const voice = useVoiceAsk({
    onInterimTranscript: (partial) => {
      setQuestion(partial);
    },
    onFinalTranscript: (transcript) => {
      setQuestion(transcript);
      void ask(transcript);
    },
  });

  return (
    <section
      data-tour="ask"
      className="flex h-full min-h-0 flex-1 flex-col overflow-hidden rounded-2xl lg:h-auto lg:min-h-[480px] lg:flex-none"
      style={{ background: 'var(--surface)', boxShadow: 'var(--card-shadow)' }}
      aria-label="Ask the match"
    >
      {/* Header */}
      <div
        className="flex items-center justify-between gap-2 border-b px-3.5 py-3"
        style={{ background: 'var(--surface-elevated)', borderColor: 'var(--border)' }}
      >
        <div className="flex min-w-0 flex-1 items-center gap-2.5">
          <span
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg"
            style={{ background: 'var(--accent-soft)', color: 'var(--accent)' }}
          >
            <Sparkles className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <h2 className="truncate font-display text-base font-extrabold uppercase tracking-wide" style={{ color: 'var(--ink)' }}>
              Pitch Insights
            </h2>
            <p className="flex items-center gap-1 whitespace-nowrap text-[10px] font-medium" style={{ color: 'var(--ink-faint)' }}>
              <ShieldCheck className="h-3 w-3 shrink-0" style={{ color: 'var(--accent)' }} />
              <span>Live stats · Zero guesswork</span>
            </p>
          </div>
        </div>
        <span
          className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider"
          style={{ background: 'var(--accent-soft)', color: 'var(--accent)' }}
        >
          <Mic className="h-2.5 w-2.5 shrink-0" />
          Voice<span className="hidden sm:inline"> Ready</span>
        </span>
      </div>

      <div
        className="relative flex min-h-0 flex-1 flex-col overflow-hidden p-3"
        style={{ background: 'var(--surface-subtle)' }}
      >
        <AskAnalyticsWallpaper />
        <div className="relative z-[1] flex min-h-0 flex-1 flex-col">
        {/* Icon-backed suggestion grid — single compact scrollable row on mobile, wrap on desktop */}
        <div className="no-scrollbar mb-2.5 flex shrink-0 flex-nowrap gap-1.5 overflow-x-auto px-0.5 py-0.5 lg:flex-wrap lg:overflow-visible">
          {SUGGESTIONS.map((s) => (
            <button
              key={s.query}
              type="button"
              disabled={loading}
              onClick={() => void ask(s.query)}
              className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1.5 text-[11px] font-semibold transition hover:brightness-110 disabled:opacity-50"
              style={{
                background: 'var(--control-bg)',
                color: 'var(--ink)',
                boxShadow: 'var(--control-shadow)',
              }}
            >
              <span style={{ color: 'var(--accent)' }}>{s.icon}</span>
              {s.label}
            </button>
          ))}
        </div>

        {/* Input + Animated Voice Mic */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void ask(question);
          }}
          className="flex shrink-0 items-center gap-2"
        >
          <input
            type="text"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder={voice.listening ? 'Listening… speak now' : 'Ask about this match…'}
            className="min-w-0 flex-1 rounded-xl px-3.5 py-2.5 text-sm outline-none transition"
            style={{
              background: 'var(--control-bg)',
              color: 'var(--ink)',
              boxShadow: voice.listening
                ? '0 0 0 2px var(--wicket)'
                : 'var(--control-shadow)',
            }}
            aria-label="Ask the match question"
          />

          <button
            type="button"
            onClick={voice.listening ? voice.stop : voice.start}
            className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition hover:brightness-110 ${voice.listening ? 'live-pulse' : ''}`}
            style={{
              background: voice.listening ? 'var(--wicket)' : 'var(--control-bg)',
              color: voice.listening ? '#FFFFFF' : 'var(--ink)',
              boxShadow: voice.listening ? '0 0 0 2px var(--wicket)' : 'var(--control-shadow)',
            }}
            title={voice.supported ? 'Voice ask (English/India)' : 'Voice input unsupported in this browser'}
            aria-label={voice.listening ? 'Stop voice input' : 'Ask by voice'}
            aria-pressed={voice.listening}
          >
            {voice.listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
          </button>

          <button
            type="submit"
            disabled={loading || !question.trim()}
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition hover:brightness-105 disabled:opacity-45"
            style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
            aria-label="Submit question"
          >
            <Send className="h-4 w-4" />
          </button>
        </form>

        {(voice.error || error) && (
          <p role="alert" className="mt-2 rounded-lg px-3 py-1.5 text-xs font-semibold" style={{ background: 'var(--wicket-soft)', color: 'var(--wicket)' }}>
            {voice.error || error}
          </p>
        )}

        {/* Answer Stream (isolated inner scroll — never scrolls the page!) */}
        <div className="thin-scroll mt-3 min-h-0 flex-1 space-y-2.5 overflow-y-auto overscroll-contain">
          {loading && (
            <div className="rounded-2xl border-l-4 p-3.5" style={{ background: 'var(--surface-elevated)', borderLeftColor: 'var(--accent)' }}>
              <div className="skeleton mb-2 h-3 w-36" />
              <div className="skeleton h-4 w-full" />
              <div className="skeleton mt-1.5 h-4 w-2/3" />
            </div>
          )}

          {history.length === 0 && !loading && (
            <div
              className="flex flex-col items-center gap-1.5 rounded-2xl p-4 text-center text-xs backdrop-blur-[2px]"
              style={{
                background: 'color-mix(in srgb, var(--surface) 84%, transparent)',
                color: 'var(--ink-muted)',
                boxShadow: '0 2px 10px rgba(0,0,0,0.08)',
              }}
            >
              <BatBallIllustration className="h-12 w-12" />
              <span className="font-bold" style={{ color: 'var(--ink)' }}>Got a question about this match?</span>
              <span>
                Tap a stat chip, type below, or ask by voice — every answer comes straight from the live scorecard.
              </span>
            </div>
          )}

          {history.map((item) => (
            <article
              key={item.id}
              className="rounded-2xl border-l-4 p-3.5"
              style={{
                background: item.refused ? 'var(--surface-subtle)' : 'var(--accent-soft)',
                borderLeftColor: item.refused ? 'var(--ink-faint)' : 'var(--accent)',
                boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.05)',
              }}
            >
              <div className="flex items-start justify-between gap-2">
                <span className="text-[11px] font-bold" style={{ color: 'var(--ink-muted)' }}>
                  “{item.question}”
                </span>
                <button
                  type="button"
                  onClick={() => copyAnswer(item)}
                  aria-label="Copy answer"
                  className="shrink-0 rounded-md p-1 transition hover:opacity-80"
                  style={{ color: 'var(--ink-faint)' }}
                >
                  {copiedId === item.id ? <Check className="h-3.5 w-3.5" style={{ color: 'var(--accent)' }} /> : <Copy className="h-3.5 w-3.5" />}
                </button>
              </div>
              <p className="mt-1.5 text-[13px] font-medium leading-relaxed" style={{ color: 'var(--ink)' }}>
                {item.answer}
              </p>
              <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-[10px]" style={{ color: 'var(--ink-faint)' }}>
                <span
                  className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 font-bold uppercase tracking-wider"
                  style={{
                    background: item.refused ? 'var(--surface-elevated)' : 'var(--accent)',
                    color: item.refused ? 'var(--ink-muted)' : 'var(--accent-ink)',
                  }}
                >
                  <ShieldCheck className="h-3 w-3" />
                  {item.refused ? 'Honest refusal' : 'Verified'}
                </span>
                {item.sources.map((src) => (
                  <span
                    key={src}
                    className="rounded-md px-1.5 py-0.5 font-mono-num font-semibold"
                    style={{ background: 'var(--surface-elevated)', color: 'var(--ink-muted)' }}
                  >
                    {src}
                  </span>
                ))}
              </div>
            </article>
          ))}
        </div>
        </div>
      </div>
    </section>
  );
}
