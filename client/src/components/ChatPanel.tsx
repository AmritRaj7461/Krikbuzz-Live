import { MessageSquare, Send, ShieldAlert, ShieldCheck } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { ApiError, api } from '../lib/api';
import { formatTimeShort } from '../lib/ballBadge';
import type { ChatMessage, User } from '../types';
import { ChatCricketWallpaper, ChatStandIllustration } from './CricketArt';

interface ChatPanelProps {
  matchId: string;
  messages: ChatMessage[];
  user: User | null;
  onOpenAuth: () => void;
  onSent: (msg: ChatMessage) => void;
}

const QUICK_CHANTS = ['What a shot! 🔥', 'Huge wicket! 😱', 'Come on! 💪', 'Six incoming!'];
const AVATAR_COLORS = ['#FFC928', '#34D399', '#38BDF8', '#FB923C', '#A78BFA', '#F472B6'];

function avatarColor(name: string): string {
  let h = 0;
  for (let i = 0; i < name.length; i += 1) h = (h * 31 + name.charCodeAt(i)) % 997;
  return AVATAR_COLORS[h % AVATAR_COLORS.length];
}

function initialsOf(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('') || 'F';
}

export function ChatPanel({ matchId, messages, user, onOpenAuth, onSent }: ChatPanelProps) {
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<{ kind: 'mod' | 'rate' | 'other'; text: string } | null>(null);
  const [remaining, setRemaining] = useState<number>(5);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages.length]);

  const sendMessage = async (raw: string) => {
    setError(null);
    if (!user) {
      onOpenAuth();
      return;
    }
    const cleaned = raw.trim();
    if (!cleaned || sending) return;

    setSending(true);
    try {
      const res = await api.sendChat(matchId, cleaned);
      onSent(res.message);
      setRemaining(res.remainingInWindow);
      setText('');
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.status === 422) {
          setError({
            kind: 'mod',
            text: err.message.replace(/^Message blocked by moderation:\s*/i, ''),
          });
        } else if (err.status === 429) {
          setRemaining(0);
          setError({ kind: 'rate', text: err.message });
        } else {
          setError({ kind: 'other', text: err.message });
        }
      } else {
        setError({ kind: 'other', text: 'Could not send message. Check your connection.' });
      }
    } finally {
      setSending(false);
      inputRef.current?.focus();
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void sendMessage(text);
  };

  return (
    <section
      className="flex h-[390px] min-h-[330px] flex-col overflow-hidden rounded-2xl sm:h-[440px] lg:h-[520px]"
      style={{ background: 'var(--surface)', boxShadow: 'var(--card-shadow)' }}
      aria-label="Live fan chat"
    >
      {/* Header */}
      <div
        className="flex items-center justify-between gap-2 border-b px-4 py-3"
        style={{ background: 'var(--surface-elevated)', borderColor: 'var(--border)' }}
      >
        <div className="flex items-center gap-2.5">
          <span
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg"
            style={{ background: 'var(--accent-soft)', color: 'var(--accent)' }}
          >
            <MessageSquare className="h-4 w-4" />
          </span>
          <div>
            <div className="flex items-center gap-1.5">
              <h2 className="font-display text-base font-extrabold uppercase tracking-wide" style={{ color: 'var(--ink)' }}>
                Fan Stand
              </h2>
              <span className="live-pulse h-1.5 w-1.5 rounded-full" style={{ background: 'var(--four)' }} />
            </div>
            <p className="inline-flex items-center gap-1 text-[10px] font-medium" style={{ color: 'var(--ink-faint)' }}>
              <ShieldCheck className="h-3 w-3" style={{ color: 'var(--accent)' }} />
              AI Moderated · {messages.length} msgs
            </p>
          </div>
        </div>

        {/* Visual 5-slot rate-limit meter */}
        <div className="flex flex-col items-end gap-1" title="Rate limit: 5 messages per 10 seconds">
          <span className="font-mono-num text-[9px] font-bold uppercase tracking-wider" style={{ color: 'var(--ink-faint)' }}>
            {remaining}/5 left
          </span>
          <div className="flex gap-1" aria-hidden="true">
            {[1, 2, 3, 4, 5].map((slot) => (
              <span
                key={slot}
                className="h-1.5 w-3 rounded-full transition-colors"
                style={{
                  background: slot <= remaining ? 'var(--accent)' : 'var(--dot)',
                }}
              />
            ))}
          </div>
        </div>
      </div>

      {/* Message stream over subtle cricket doodle wallpaper */}
      <div
        className="relative flex-1 overflow-hidden"
        style={{ background: 'var(--surface-subtle)' }}
      >
        <ChatCricketWallpaper />
        <div
          className="thin-scroll relative z-[1] h-full space-y-2.5 overflow-y-auto px-3 py-3"
          role="log"
          aria-live="polite"
        >
        {messages.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center gap-2 px-4 text-center text-xs" style={{ color: 'var(--ink-muted)' }}>
            <ChatStandIllustration className="h-16 w-16" />
            <span className="font-semibold" style={{ color: 'var(--ink)' }}>Stand is quiet right now</span>
            <span>Drop the first reaction or tap a chant below!</span>
          </div>
        ) : (
          messages.map((m) => {
            const isMe = user?.id === m.userId;
            const avBg = avatarColor(m.userName);
            return (
              <div
                key={m.id}
                className={`flex items-start gap-2 ${isMe ? 'flex-row-reverse' : ''}`}
              >
                <div
                  className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full font-display text-[11px] font-extrabold text-[#111317] shadow-xs"
                  style={{ background: isMe ? 'var(--accent)' : avBg }}
                  aria-hidden="true"
                >
                  {initialsOf(m.userName)}
                </div>
                <div
                  className="max-w-[82%] rounded-2xl px-3 py-2 text-xs backdrop-blur-[2px]"
                  style={{
                    background: isMe ? 'var(--accent-soft)' : 'var(--surface)',
                    boxShadow: isMe
                      ? 'inset 0 0 0 1px var(--accent-border)'
                      : '0 2px 8px rgba(0,0,0,0.08), inset 0 1px 0 rgba(255,255,255,0.06)',
                    borderTopRightRadius: isMe ? '4px' : '16px',
                    borderTopLeftRadius: isMe ? '16px' : '4px',
                  }}
                >
                  <div className="flex items-baseline justify-between gap-3">
                    <span
                      className="font-bold"
                      style={{ color: isMe ? 'var(--accent)' : 'var(--ink)' }}
                    >
                      {isMe ? 'You' : m.userName}
                    </span>
                    <span className="font-mono-num text-[9.5px]" style={{ color: 'var(--ink-faint)' }}>
                      {formatTimeShort(m.ts)}
                    </span>
                  </div>
                  <p className="mt-0.5 break-words text-[13px] leading-snug" style={{ color: 'var(--ink)' }}>
                    {m.text}
                  </p>
                </div>
              </div>
            );
          })
        )}
        <div ref={bottomRef} />
        </div>
      </div>

      {/* Inline Moderation / Rate-Limit Alert */}
      {error && (
        <div
          role="alert"
          className="mx-3 mb-2 flex items-start gap-2 rounded-xl border px-3 py-2 text-xs font-medium"
          style={{
            background: error.kind === 'rate' ? 'rgba(245,158,11,0.14)' : 'var(--wicket-soft)',
            borderColor: error.kind === 'rate' ? 'rgba(245,158,11,0.4)' : 'rgba(255,77,90,0.4)',
            color: error.kind === 'rate' ? 'var(--extra)' : 'var(--wicket)',
          }}
        >
          <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <div>
            <span className="font-bold">
              {error.kind === 'mod' ? 'Blocked by AI moderation: ' : error.kind === 'rate' ? 'Rate limit hit: ' : ''}
            </span>
            <span>{error.text}</span>
          </div>
        </div>
      )}

      {/* Quick Chant Chips */}
      <div className="flex flex-wrap items-center gap-1.5 border-t px-2.5 pt-2" style={{ borderColor: 'var(--border)' }}>
        {QUICK_CHANTS.map((chant) => (
          <button
            key={chant}
            type="button"
            disabled={sending}
            onClick={() => void sendMessage(chant)}
            className="shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold transition hover:brightness-95 disabled:opacity-50"
            style={{
              background: 'var(--surface-elevated)',
              color: 'var(--ink)',
            }}
          >
            {chant}
          </button>
        ))}
      </div>

      {/* Composer */}
      <form
        onSubmit={handleSubmit}
        className="flex items-center gap-2 p-2.5"
      >
        <input
          ref={inputRef}
          type="text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          maxLength={500}
          placeholder={user ? 'React to the match…' : 'Sign in to join fan stand…'}
          className="min-w-0 flex-1 rounded-xl px-3 py-2 text-sm outline-none"
          style={{
            background: 'var(--surface-elevated)',
            color: 'var(--ink)',
            boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.05)',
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
