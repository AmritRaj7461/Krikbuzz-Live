import { Send, ShieldAlert } from 'lucide-react';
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

const QUICK_CHANTS = ['Shot! 🔥', 'Wicket! 😱', 'Come on!', 'Six! 🚀'];
const AVATAR_COLORS = ['#FFC928', '#34D399', '#38BDF8', '#FB923C', '#A78BFA', '#F472B6'];

function avatarColor(name: string): string {
  let h = 0;
  for (let i = 0; i < name.length; i += 1) h = (h * 31 + name.charCodeAt(i)) % 997;
  return AVATAR_COLORS[h % AVATAR_COLORS.length];
}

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

/**
 * Full-bleed live stream chat (no bulky header eating mobile height!).
 * - Cricket doodle wallpaper runs edge-to-edge behind floating messages
 * - Tiny floating rate-limit pill in top-right (5 dots / 10s)
 * - Only the inner message stream scrolls (`overscroll-contain`), keeping the page locked
 */
export function ChatPanel({ matchId, messages, user, onOpenAuth, onSent }: ChatPanelProps) {
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<{ kind: 'mod' | 'rate' | 'other'; text: string } | null>(null);
  const [remaining, setRemaining] = useState<number>(5);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  // Smoothly auto-scroll ONLY the chat container when new messages arrive (never scrolls the page)
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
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
    <div className="flex h-full min-h-0 flex-col gap-1.5 lg:block lg:h-auto lg:space-y-1.5">
      {/* Slim single-line text heading + live 5-dot rate-limit meter (outside the card — zero bulky header!) */}
      <div className="flex shrink-0 items-center justify-between px-0.5">
        <h2
          className="font-display text-sm font-extrabold uppercase tracking-wider"
          style={{ color: 'var(--ink)' }}
        >
          Live Chat
        </h2>
        <div
          className="inline-flex items-center gap-1.5 text-[10px] font-bold"
          style={{ color: 'var(--ink-faint)' }}
          title="Live AI-moderated chat · Max 5 messages per 10 seconds"
        >
          <span className="live-pulse h-1.5 w-1.5 rounded-full" style={{ background: 'var(--four)' }} />
          <div className="flex gap-0.5" aria-label={`${remaining} of 5 messages remaining`}>
            {[1, 2, 3, 4, 5].map((slot) => (
              <span
                key={slot}
                className="h-1.5 w-2.5 rounded-full transition-colors"
                style={{
                  background: slot <= remaining ? 'var(--accent)' : 'var(--dot)',
                }}
              />
            ))}
          </div>
          <span className="font-mono-num">{remaining}/5</span>
        </div>
      </div>

      <section
        data-tour="chat"
        className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl lg:h-[520px] lg:flex-none"
        style={{ background: 'var(--surface)', boxShadow: 'var(--card-shadow)' }}
        aria-label="Live fan chat"
      >
        {/* Edge-to-edge doodle wallpaper + isolated inner scroll container */}
        <div
          className="relative flex-1 overflow-hidden"
          style={{ background: 'var(--surface-subtle)' }}
        >
          <ChatCricketWallpaper />

          {/* Subtle top fade so older chats drift out gracefully */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 z-[2] h-6"
            style={{
              background: 'linear-gradient(180deg, var(--surface) 0%, transparent 100%)',
              opacity: 0.7,
            }}
          />

          {/* Isolated inner scrollable message stream (`overscroll-contain` prevents page scroll!) */}
          <div
            ref={scrollRef}
            className="thin-scroll relative z-[1] h-full space-y-2 overflow-y-auto overscroll-contain px-3 py-2.5"
            role="log"
            aria-live="polite"
          >
          {messages.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center gap-2 px-4 text-center text-xs" style={{ color: 'var(--ink-muted)' }}>
              <ChatStandIllustration className="h-14 w-14" />
              <span className="font-semibold" style={{ color: 'var(--ink)' }}>Chat is quiet</span>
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
                    className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full font-display text-[10px] font-extrabold text-[#111317] shadow-xs"
                    style={{ background: isMe ? 'var(--accent)' : avBg }}
                    aria-hidden="true"
                  >
                    {initialsOf(m.userName)}
                  </div>
                  <div
                    className="max-w-[82%] rounded-2xl px-3 py-1.5 text-xs backdrop-blur-[2px]"
                    style={{
                      background: isMe ? 'var(--accent-soft)' : 'var(--surface)',
                      boxShadow: isMe
                        ? 'inset 0 0 0 1px var(--accent-border)'
                        : '0 2px 8px rgba(0,0,0,0.08), inset 0 1px 0 rgba(255,255,255,0.06)',
                      borderTopRightRadius: isMe ? '4px' : '16px',
                      borderTopLeftRadius: isMe ? '16px' : '4px',
                    }}
                  >
                    <div className="flex items-baseline justify-between gap-2.5">
                      <span
                        className="text-[11px] font-bold"
                        style={{ color: isMe ? 'var(--accent)' : 'var(--ink)' }}
                      >
                        {isMe ? 'You' : m.userName}
                      </span>
                      <span className="font-mono-num text-[9px]" style={{ color: 'var(--ink-faint)' }}>
                        {formatTimeShort(m.ts)}
                      </span>
                    </div>
                    <p className="mt-0.5 break-words text-[12.5px] leading-snug" style={{ color: 'var(--ink)' }}>
                      {m.text}
                    </p>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Inline Moderation / Rate-Limit Alert */}
      {error && (
        <div
          role="alert"
          className="mx-2.5 mt-2 flex items-start gap-2 rounded-xl border px-3 py-1.5 text-xs font-medium"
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

      {/* Quick Chant Chips — strictly single compact row */}
      <div className="no-scrollbar flex flex-nowrap items-center gap-1.5 overflow-x-auto px-2.5 pb-0.5 pt-2">
        {QUICK_CHANTS.map((chant) => (
          <button
            key={chant}
            type="button"
            disabled={sending}
            onClick={() => void sendMessage(chant)}
            className="shrink-0 whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-semibold transition hover:brightness-105 disabled:opacity-50"
            style={{
              background: 'var(--control-bg)',
              color: 'var(--ink)',
              boxShadow: 'var(--control-shadow)',
            }}
          >
            {chant}
          </button>
        ))}
      </div>

      {/* Composer */}
      <form onSubmit={handleSubmit} className="flex items-center gap-2 p-2.5">
        <input
          ref={inputRef}
          type="text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          maxLength={500}
          placeholder={user ? 'Say something live…' : 'Sign in to chat live…'}
          className="min-w-0 flex-1 rounded-xl px-3 py-2 text-sm outline-none"
          style={{
            background: 'var(--control-bg)',
            color: 'var(--ink)',
            boxShadow: 'var(--control-shadow)',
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
    </div>
  );
}
