import { useEffect, useRef, useState } from 'react';
import { Send, ShieldAlert } from 'lucide-react';
import { ApiError, api } from '../lib/api';
import { formatTimeShort } from '../lib/ballBadge';
import type { ChatMessage, User } from '../types';

interface ChatPanelProps {
  matchId: string;
  messages: ChatMessage[];
  user: User | null;
  onOpenAuth: () => void;
  onSent: (msg: ChatMessage) => void;
}

export function ChatPanel({ matchId, messages, user, onOpenAuth, onSent }: ChatPanelProps) {
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [remaining, setRemaining] = useState<number | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages.length]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!user) {
      onOpenAuth();
      return;
    }
    const cleaned = text.trim();
    if (!cleaned) return;

    setSending(true);
    try {
      const res = await api.sendChat(matchId, cleaned);
      onSent(res.message);
      setRemaining(res.remainingInWindow);
      setText('');
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.status === 422) {
          setError(`Blocked by AI moderation: ${err.message.replace(/^Message blocked by moderation:\s*/i, '')}`);
        } else if (err.status === 429) {
          setError(err.message);
        } else {
          setError(err.message);
        }
      } else {
        setError('Could not send message. Check your connection.');
      }
    } finally {
      setSending(false);
      inputRef.current?.focus();
    }
  };

  return (
    <section
      className="flex h-[460px] flex-col rounded-2xl border"
      style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}
      aria-label="Live fan chat"
    >
      <div className="flex items-center justify-between border-b px-4 py-3" style={{ borderColor: 'var(--border)' }}>
        <div>
          <h2 className="font-display text-sm font-bold" style={{ color: 'var(--ink)' }}>
            Fan Chat
          </h2>
          <p className="text-[11px]" style={{ color: 'var(--ink-faint)' }}>
            5 msgs / 10s · AI moderated
          </p>
        </div>
        {remaining !== null && (
          <span
            className="rounded-full px-2 py-0.5 font-mono-num text-[10px] font-semibold"
            style={{ background: 'var(--surface-subtle)', color: 'var(--ink-muted)' }}
          >
            {remaining} left / 10s
          </span>
        )}
      </div>

      {/* Message stream */}
      <div className="thin-scroll flex-1 space-y-2 overflow-y-auto px-3 py-3" role="log" aria-live="polite">
        {messages.length === 0 ? (
          <div className="flex h-full items-center justify-center px-4 text-center text-xs" style={{ color: 'var(--ink-muted)' }}>
            Stand is quiet right now — drop the first reaction!
          </div>
        ) : (
          messages.map((m) => {
            const isMe = user?.id === m.userId;
            return (
              <div
                key={m.id}
                className="rounded-xl px-3 py-2 text-xs"
                style={{
                  background: isMe ? 'var(--accent-soft)' : 'var(--surface-subtle)',
                  border: isMe ? '1px solid var(--accent-border)' : '1px solid transparent',
                }}
              >
                <div className="flex items-baseline justify-between gap-2">
                  <span
                    className="font-bold"
                    style={{ color: isMe ? 'var(--accent)' : 'var(--ink)' }}
                  >
                    {m.userName}
                  </span>
                  <span className="font-mono-num text-[10px]" style={{ color: 'var(--ink-faint)' }}>
                    {formatTimeShort(m.ts)}
                  </span>
                </div>
                <p className="mt-0.5 break-words text-[13px] leading-snug" style={{ color: 'var(--ink)' }}>
                  {m.text}
                </p>
              </div>
            );
          })
        )}
        <div ref={bottomRef} />
      </div>

      {/* Inline error (422 moderation / 429 rate limit) */}
      {error && (
        <div
          role="alert"
          className="mx-3 mb-2 flex items-start gap-2 rounded-lg px-3 py-2 text-xs font-medium"
          style={{ background: 'var(--wicket-soft)', color: 'var(--wicket)' }}
        >
          <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Composer */}
      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="flex items-center gap-2 border-t p-2.5"
        style={{ borderColor: 'var(--border)' }}
      >
        <input
          ref={inputRef}
          type="text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          maxLength={500}
          placeholder={user ? 'React to the match…' : 'Sign in to join fan chat…'}
          className="min-w-0 flex-1 rounded-xl border px-3 py-2 text-sm outline-none"
          style={{
            background: 'var(--surface-elevated)',
            borderColor: 'var(--border)',
            color: 'var(--ink)',
          }}
          aria-label="Chat message"
        />
        <button
          type="submit"
          disabled={sending || (user !== null && !text.trim())}
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition hover:brightness-105 disabled:opacity-45"
          style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
          aria-label="Send chat message"
        >
          <Send className="h-4 w-4" />
        </button>
      </form>
    </section>
  );
}
