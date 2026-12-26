import { useState } from 'react';
import { Mic, MicOff, Send, ShieldCheck, Sparkles } from 'lucide-react';
import { useVoiceAsk } from '../hooks/useVoiceAsk';
import { api } from '../lib/api';
import { BatBallIllustration } from './CricketArt';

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

const SUGGESTIONS = [
  'Who is the top scorer?',
  'Who has the most wickets?',
  'What is the current run rate?',
  'How many sixes so far?',
  'What is the chase target?',
];

export function AskPanel({ matchId }: AskPanelProps) {
  const [question, setQuestion] = useState('');
  const [loading, setLoading] = useState(false);
  const [history, setHistory] = useState<QaItem[]>([]);
  const [error, setError] = useState<string | null>(null);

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

  const voice = useVoiceAsk((transcript) => {
    setQuestion(transcript);
    void ask(transcript);
  });

  return (
    <section
      className="flex min-h-[420px] flex-col rounded-2xl border p-4"
      style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}
      aria-label="Ask the match"
    >
      <div className="mb-3 flex items-start justify-between gap-2">
        <div>
          <h2 className="flex items-center gap-1.5 font-display text-sm font-bold" style={{ color: 'var(--ink)' }}>
            <Sparkles className="h-4 w-4" style={{ color: 'var(--accent)' }} />
            Ask the Match
          </h2>
          <p className="mt-0.5 text-[11px]" style={{ color: 'var(--ink-muted)' }}>
            Verified strictly against stored balls — never invents a number.
          </p>
        </div>
      </div>

      {/* Suggestion chips */}
      <div className="mb-3 flex flex-wrap gap-1.5">
        {SUGGESTIONS.map((s) => (
          <button
            key={s}
            type="button"
            disabled={loading}
            onClick={() => void ask(s)}
            className="rounded-full border px-2.5 py-1 text-[11px] font-medium transition hover:opacity-90 disabled:opacity-50"
            style={{
              background: 'var(--surface-subtle)',
              borderColor: 'var(--border)',
              color: 'var(--ink)',
            }}
          >
            {s}
          </button>
        ))}
      </div>

      {/* Input + Voice mic */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void ask(question);
        }}
        className="flex items-center gap-2"
      >
        <input
          type="text"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder={voice.listening ? 'Listening… speak your question' : 'Ask about scores, wickets, run rate…'}
          className="min-w-0 flex-1 rounded-xl border px-3 py-2 text-sm outline-none"
          style={{
            background: 'var(--surface-elevated)',
            borderColor: voice.listening ? 'var(--accent)' : 'var(--border)',
            color: 'var(--ink)',
          }}
          aria-label="Ask the match question"
        />

        {/* Bonus: Voice "Ask the match" */}
        <button
          type="button"
          onClick={voice.listening ? voice.stop : voice.start}
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border transition"
          style={{
            background: voice.listening ? 'var(--wicket)' : 'var(--surface-elevated)',
            borderColor: voice.listening ? 'var(--wicket)' : 'var(--border)',
            color: voice.listening ? '#FFFFFF' : 'var(--ink)',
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
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition hover:brightness-105 disabled:opacity-45"
          style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
          aria-label="Submit question"
        >
          <Send className="h-4 w-4" />
        </button>
      </form>

      {(voice.error || error) && (
        <p role="alert" className="mt-2 text-xs font-medium" style={{ color: 'var(--wicket)' }}>
          {voice.error || error}
        </p>
      )}

      {/* Results */}
      <div className="mt-4 flex-1 space-y-2.5 overflow-y-auto thin-scroll">
        {loading && (
          <div className="rounded-xl border p-3" style={{ borderColor: 'var(--border)' }}>
            <div className="skeleton mb-2 h-3 w-32" />
            <div className="skeleton h-4 w-full" />
          </div>
        )}

        {history.length === 0 && !loading && (
          <div
            className="flex flex-col items-center gap-2 rounded-xl border border-dashed p-5 text-center text-xs"
            style={{ borderColor: 'var(--border-strong)', color: 'var(--ink-muted)' }}
          >
            <BatBallIllustration className="h-12 w-12" />
            <span>
              Tap a quick chip, type a question, or press the mic to ask by voice. Out-of-scope trivia (like weather or past World Cups) is honestly refused.
            </span>
          </div>
        )}

        {history.map((item) => (
          <article
            key={item.id}
            className="rounded-xl border p-3"
            style={{
              background: item.refused ? 'var(--surface-subtle)' : 'var(--accent-soft)',
              borderColor: item.refused ? 'var(--border)' : 'var(--accent-border)',
            }}
          >
            <div className="text-[11px] font-semibold" style={{ color: 'var(--ink-muted)' }}>
              “{item.question}”
            </div>
            <p className="mt-1.5 text-[13px] leading-relaxed" style={{ color: 'var(--ink)' }}>
              {item.answer}
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[10px]" style={{ color: 'var(--ink-faint)' }}>
              <span className="inline-flex items-center gap-1 font-semibold" style={{ color: item.refused ? 'var(--ink-muted)' : 'var(--accent)' }}>
                <ShieldCheck className="h-3 w-3" />
                {item.refused ? 'Honest refusal' : 'Grounded in stored balls'}
              </span>
              {item.sources.map((src) => (
                <span key={src} className="rounded px-1.5 py-0.5 font-mono-num" style={{ background: 'var(--surface-subtle)' }}>
                  {src}
                </span>
              ))}
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
