import { motion } from 'framer-motion';
import { ArrowUp, ChevronDown, ChevronRight, RefreshCw, Sparkles, Trophy } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { formatTimeShort, getBallBadgeStyle } from '../lib/ballBadge';
import type { BallEvent, InningsSummary } from '../types';
import { BallEventSpotArt } from './CricketArt';

type FeedFilter = 'all' | 'boundaries' | 'wickets' | 'extras';
const REACTION_EMOJIS = ['🔥', '👏', '😱'] as const;

interface BallFeedProps {
  balls: BallEvent[];
  summaries: InningsSummary[];
  loading: boolean;
  hasMore: boolean;
  loadingMore: boolean;
  loadOlderError: string | null;
  onLoadMore: () => void;
}

function BallSkeletonCard() {
  return (
    <div
      className="rounded-xl border p-3.5"
      style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}
      aria-hidden="true"
    >
      <div className="flex items-start gap-3">
        <div className="skeleton h-8 w-8 shrink-0 rounded-full" />
        <div className="flex-1 space-y-2">
          <div className="flex justify-between gap-2">
            <div className="skeleton h-3.5 w-36" />
            <div className="skeleton h-3 w-16" />
          </div>
          <div className="skeleton h-3.5 w-full" />
        </div>
      </div>
    </div>
  );
}

export function BallFeed({
  balls,
  summaries,
  loading,
  hasMore,
  loadingMore,
  loadOlderError,
  onLoadMore,
}: BallFeedProps) {
  const ordered = useMemo(() => [...balls].reverse(), [balls]);
  const [filter, setFilter] = useState<FeedFilter>('all');
  const [expandedSeq, setExpandedSeq] = useState<number | null>(null);
  const [reactions, setReactions] = useState<Record<string, number>>({});

  const sentinelRef = useRef<HTMLDivElement | null>(null);
  const topAnchorRef = useRef<HTMLDivElement | null>(null);
  const [scrolledDown, setScrolledDown] = useState(false);
  const [unseenCount, setUnseenCount] = useState(0);
  const lastTopSeqRef = useRef<number>(ordered[0]?.seq ?? 0);

  const counts = useMemo(() => {
    let boundaries = 0;
    let wickets = 0;
    let extras = 0;
    for (const b of ordered) {
      if (b.runs === 4 || b.runs === 6) boundaries += 1;
      if (b.wicket) wickets += 1;
      if (!b.isLegal || b.extras > 0) extras += 1;
    }
    return { all: ordered.length, boundaries, wickets, extras };
  }, [ordered]);

  const visibleBalls = useMemo(() => {
    if (filter === 'boundaries') return ordered.filter((b) => b.runs === 4 || b.runs === 6);
    if (filter === 'wickets') return ordered.filter((b) => b.wicket);
    if (filter === 'extras') return ordered.filter((b) => !b.isLegal || b.extras > 0);
    return ordered;
  }, [filter, ordered]);

  useEffect(() => {
    const onScroll = () => {
      const away = window.scrollY > 420;
      setScrolledDown(away);
      if (!away) setUnseenCount(0);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    const newestSeq = ordered[0]?.seq ?? 0;
    if (newestSeq > lastTopSeqRef.current) {
      if (scrolledDown && lastTopSeqRef.current > 0) {
        setUnseenCount((c) => c + 1);
      }
      lastTopSeqRef.current = newestSeq;
    }
  }, [ordered, scrolledDown]);

  // Lazy-load older balls automatically as user scrolls near bottom (on "All" filter)
  useEffect(() => {
    const el = sentinelRef.current;
    if (!el || !hasMore || loadingMore || filter !== 'all') return;
    if (el.offsetParent === null) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          onLoadMore();
        }
      },
      { rootMargin: '240px 0px' },
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [filter, hasMore, loadingMore, onLoadMore, ordered.length]);

  const jumpToLatest = () => {
    setUnseenCount(0);
    topAnchorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const bumpReaction = (seq: number, emoji: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const key = `${seq}:${emoji}`;
    setReactions((prev) => ({ ...prev, [key]: (prev[key] ?? 0) + 1 }));
  };

  const chips: Array<{ key: FeedFilter; label: string; count: number }> = [
    { key: 'all', label: 'All', count: counts.all },
    { key: 'boundaries', label: '4s & 6s', count: counts.boundaries },
    { key: 'wickets', label: 'Wickets', count: counts.wickets },
    { key: 'extras', label: 'Extras', count: counts.extras },
  ];

  return (
    <div ref={topAnchorRef} className="space-y-3">
      {/* Jump to latest pill */}
      {scrolledDown && unseenCount > 0 && (
        <div className="fixed left-1/2 top-16 z-40 -translate-x-1/2">
          <button
            type="button"
            onClick={jumpToLatest}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-4 py-2 text-xs font-bold shadow-xl transition hover:brightness-105"
            style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
          >
            <ArrowUp className="h-3.5 w-3.5" />
            {unseenCount} new ball{unseenCount === 1 ? '' : 's'} · Jump to latest
          </button>
        </div>
      )}

      {/* G2: AI Innings Summary Cards */}
      {summaries.map((sum) => (
        <article
          key={`${sum.cycle}-${sum.innings}`}
          className="rounded-2xl border p-4"
          style={{
            background: 'var(--accent-soft)',
            borderColor: 'var(--accent-border)',
          }}
        >
          <div className="mb-1.5 flex items-center gap-2 text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--accent)' }}>
            <Trophy className="h-3.5 w-3.5" />
            Innings {sum.innings} AI Summary
          </div>
          <p className="text-sm font-semibold" style={{ color: 'var(--ink)' }}>
            {sum.summary}
          </p>
          <ul className="mt-2.5 space-y-1.5 text-xs" style={{ color: 'var(--ink-muted)' }}>
            {sum.highlights.map((h, i) => (
              <li key={i} className="flex items-start gap-2">
                <span
                  className="mt-0.5 inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full font-mono-num text-[10px] font-bold"
                  style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
                >
                  {i + 1}
                </span>
                <span>{h}</span>
              </li>
            ))}
          </ul>
        </article>
      ))}

      {/* Header + Interactive Filter Chips */}
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2 px-0.5">
          <h2 className="whitespace-nowrap font-display text-xs font-bold uppercase tracking-wider sm:text-sm" style={{ color: 'var(--ink-muted)' }}>
            Ball-by-Ball
            <span className="hidden sm:inline"> Commentary</span>
          </h2>
          <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap text-[11px]" style={{ color: 'var(--ink-faint)' }}>
            <Sparkles className="h-3 w-3" style={{ color: 'var(--accent)' }} />
            Tap any ball for details
          </span>
        </div>

        <div className="thin-scroll flex items-center gap-1.5 overflow-x-auto pb-0.5" role="group" aria-label="Filter deliveries">
          {chips.map((c) => {
            const active = filter === c.key;
            return (
              <button
                key={c.key}
                type="button"
                aria-pressed={active}
                onClick={() => setFilter(c.key)}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition hover:opacity-90"
                style={{
                  background: active ? 'var(--accent)' : 'var(--surface)',
                  color: active ? 'var(--accent-ink)' : 'var(--ink-muted)',
                  borderColor: active ? 'var(--accent)' : 'var(--border)',
                }}
              >
                {c.label}
                <span
                  className="rounded-full px-1.5 py-0.5 font-mono-num text-[10px] font-bold leading-none"
                  style={{
                    background: active ? 'rgba(0,0,0,0.16)' : 'var(--surface-subtle)',
                    color: active ? 'var(--accent-ink)' : 'var(--ink-faint)',
                  }}
                >
                  {c.count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {loading && ordered.length === 0 ? (
        <div className="space-y-2" aria-label="Loading ball-by-ball commentary">
          {[1, 2, 3, 4].map((i) => (
            <BallSkeletonCard key={i} />
          ))}
        </div>
      ) : visibleBalls.length === 0 ? (
        <div
          className="rounded-xl border border-dashed p-6 text-center text-sm"
          style={{ borderColor: 'var(--border-strong)', color: 'var(--ink-muted)' }}
        >
          {filter === 'all'
            ? 'No deliveries yet — the match simulator bowls every few seconds.'
            : `No ${filter} in the loaded overs yet. Load older balls or switch back to All.`}
        </div>
      ) : (
        <>
          <ol className="space-y-2" aria-label="Ball by ball feed">
            {visibleBalls.map((b, idx) => {
              const st = getBallBadgeStyle(b.label);
              const overStamp = `${b.over - 1}.${b.ballInOver}`;
              const isExpanded = expandedSeq === b.seq;
              const phase = b.over <= 6 ? 'Powerplay' : b.over <= 15 ? 'Middle' : 'Death';
              const accentRail = b.wicket
                ? 'var(--wicket)'
                : b.runs === 6
                  ? 'var(--accent)'
                  : b.runs === 4
                    ? 'var(--four)'
                    : !b.isLegal || b.extras > 0
                      ? 'var(--extra)'
                      : 'transparent';
              const eventTag = b.wicket
                ? { text: 'WICKET', bg: 'var(--wicket)', fg: '#FFFFFF' }
                : b.runs === 6
                  ? { text: 'SIX', bg: 'var(--accent)', fg: 'var(--accent-ink)' }
                  : b.runs === 4
                    ? { text: 'FOUR', bg: 'var(--four)', fg: 'var(--four-ink)' }
                    : b.extraType === 'noball'
                      ? { text: 'NO BALL · FREE HIT', bg: 'var(--extra)', fg: 'var(--extra-ink)' }
                      : b.extraType === 'wide'
                        ? { text: 'WIDE', bg: 'var(--extra)', fg: 'var(--extra-ink)' }
                        : null;

              return (
                <motion.li
                  key={b.seq}
                  initial={idx === 0 && filter === 'all' ? { y: -8, opacity: 0 } : false}
                  animate={{ y: 0, opacity: 1 }}
                  transition={{ duration: 0.18 }}
                  onClick={() => setExpandedSeq((prev) => (prev === b.seq ? null : b.seq))}
                  className="cursor-pointer rounded-xl border border-l-4 p-3.5 transition-all hover:brightness-[1.03]"
                  style={{
                    background: b.wicket
                      ? 'var(--wicket-soft)'
                      : b.runs === 6
                        ? 'var(--accent-soft)'
                        : b.runs === 4
                          ? 'rgba(34, 197, 94, 0.1)'
                          : 'var(--surface)',
                    borderColor: isExpanded
                      ? 'var(--accent-border)'
                      : b.wicket
                        ? 'rgba(230, 57, 70, 0.4)'
                        : b.runs === 6
                          ? 'var(--accent-border)'
                          : b.runs === 4
                            ? 'rgba(34, 197, 94, 0.35)'
                            : 'var(--border)',
                    borderLeftColor: accentRail === 'transparent' ? 'var(--border-strong)' : accentRail,
                  }}
                >
                  <div className="flex items-start gap-3">
                    <div className="flex shrink-0 flex-col items-center gap-1 pt-0.5">
                      <span
                        className={`inline-flex h-9 min-w-9 items-center justify-center font-mono-num text-xs font-extrabold shadow-xs ${st.shape}`}
                        style={{
                          background: st.bg,
                          color: st.fg,
                          boxShadow: `0 0 0 1.5px ${st.ring}`,
                        }}
                        aria-label={st.ariaLabel}
                      >
                        {b.label}
                      </span>
                      <span
                        className="rounded px-1 py-0.5 font-mono-num text-[10px] font-bold leading-none"
                        style={{ background: 'var(--surface-subtle)', color: 'var(--ink-faint)' }}
                      >
                        {overStamp}
                      </span>
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center justify-between gap-1.5 text-xs">
                        <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                          {eventTag && (
                            <span
                              className="rounded px-1.5 py-0.5 font-display text-[10px] font-extrabold uppercase tracking-wider leading-none"
                              style={{ background: eventTag.bg, color: eventTag.fg }}
                            >
                              {eventTag.text}
                            </span>
                          )}
                          <span className="inline-flex items-center gap-1 font-semibold" style={{ color: 'var(--ink)' }}>
                            {b.bowler} to {b.batter}
                            <ChevronRight
                              className={`h-3 w-3 transition-transform ${isExpanded ? 'rotate-90' : ''}`}
                              style={{ color: 'var(--ink-faint)' }}
                            />
                          </span>
                        </div>
                        <span className="font-mono-num text-[10px]" style={{ color: 'var(--ink-faint)' }}>
                          #{b.seq} · {formatTimeShort(b.ts)}
                        </span>
                      </div>

                      {b.commentary ? (
                        <div className="mt-1 flex items-center justify-between gap-2.5">
                          <p className="min-w-0 flex-1 text-[13px] leading-relaxed" style={{ color: 'var(--ink-muted)' }}>
                            {b.commentary}
                          </p>
                          <BallEventSpotArt
                            kind={
                              b.wicket
                                ? 'wicket'
                                : b.runs === 6
                                  ? 'six'
                                  : b.runs === 4
                                    ? 'four'
                                    : !b.isLegal || b.extras > 0
                                      ? 'extra'
                                      : b.runs > 0
                                        ? 'run'
                                        : 'dot'
                            }
                          />
                        </div>
                      ) : (
                        <div className="mt-2 space-y-1.5" aria-label="Generating commentary">
                          <div className="skeleton h-3 w-4/5" />
                        </div>
                      )}

                      {/* Quick interactive fan reactions */}
                      <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-1">
                          {REACTION_EMOJIS.map((emoji) => {
                            const count = reactions[`${b.seq}:${emoji}`] ?? 0;
                            return (
                              <motion.button
                                key={emoji}
                                type="button"
                                whileTap={{ scale: 0.85 }}
                                onClick={(e) => bumpReaction(b.seq, emoji, e)}
                                aria-label={`React with ${emoji} to ball ${overStamp}`}
                                className="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] transition hover:brightness-110"
                                style={{
                                  background: count > 0 ? 'var(--accent-soft)' : 'var(--surface-subtle)',
                                  borderColor: count > 0 ? 'var(--accent-border)' : 'var(--border)',
                                  color: count > 0 ? 'var(--accent)' : 'var(--ink-muted)',
                                }}
                              >
                                <span>{emoji}</span>
                                {count > 0 && <span className="font-mono-num text-[10px] font-bold">{count}</span>}
                              </motion.button>
                            );
                          })}
                        </div>
                        <span className="font-mono-num text-[10px]" style={{ color: 'var(--ink-faint)' }}>
                          {b.scoreboard.runs}/{b.scoreboard.wickets} ({b.scoreboard.overs})
                        </span>
                      </div>

                      {/* Expandable Ball Detail Strip */}
                      {isExpanded && (
                        <motion.div
                          initial={{ opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: 'auto' }}
                          transition={{ duration: 0.16 }}
                          className="mt-2.5 grid grid-cols-2 gap-2 border-t pt-2.5 text-[11px] sm:grid-cols-4"
                          style={{ borderColor: 'var(--border)', color: 'var(--ink-muted)' }}
                        >
                          <div>
                            <div className="text-[9px] uppercase tracking-wider" style={{ color: 'var(--ink-faint)' }}>Phase</div>
                            <div className="font-semibold" style={{ color: 'var(--ink)' }}>{phase}</div>
                          </div>
                          <div>
                            <div className="text-[9px] uppercase tracking-wider" style={{ color: 'var(--ink-faint)' }}>Runs (bat + ext)</div>
                            <div className="font-mono-num font-semibold" style={{ color: 'var(--ink)' }}>
                              {b.runs} + {b.extras} = {b.totalRuns}
                            </div>
                          </div>
                          <div>
                            <div className="text-[9px] uppercase tracking-wider" style={{ color: 'var(--ink-faint)' }}>Run Rate</div>
                            <div className="font-mono-num font-semibold" style={{ color: 'var(--accent)' }}>
                              {b.scoreboard.runRate.toFixed(2)}
                            </div>
                          </div>
                          <div>
                            <div className="text-[9px] uppercase tracking-wider" style={{ color: 'var(--ink-faint)' }}>Type</div>
                            <div className="font-semibold" style={{ color: 'var(--ink)' }}>
                              {b.wicket ? (b.wicketType ?? 'Wicket') : b.extraType ? b.extraType : b.isLegal ? 'Legal ball' : 'Extra'}
                            </div>
                          </div>
                        </motion.div>
                      )}
                    </div>
                  </div>
                </motion.li>
              );
            })}
          </ol>

          {/* Lazy-load skeletons while fetching older balls */}
          {loadingMore && (
            <div className="space-y-2 pt-1" role="status" aria-label="Loading older balls">
              <BallSkeletonCard />
              <BallSkeletonCard />
            </div>
          )}

          {/* Error state for pagination */}
          {loadOlderError && (
            <div
              role="alert"
              className="flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs"
              style={{ background: 'var(--wicket-soft)', borderColor: 'rgba(229,72,77,0.35)', color: 'var(--ink)' }}
            >
              <span>{loadOlderError}</span>
              <button
                type="button"
                onClick={onLoadMore}
                className="inline-flex items-center gap-1 font-bold underline"
                style={{ color: 'var(--wicket)' }}
              >
                <RefreshCw className="h-3 w-3" /> Retry
              </button>
            </div>
          )}

          {/* IntersectionObserver sentinel + accessible manual fallback */}
          <div ref={sentinelRef} className="py-2 text-center">
            {hasMore ? (
              !loadingMore && (
                <button
                  type="button"
                  onClick={onLoadMore}
                  className="inline-flex items-center gap-1.5 rounded-full border px-4 py-1.5 text-xs font-semibold transition hover:opacity-90"
                  style={{
                    background: 'var(--surface)',
                    borderColor: 'var(--border)',
                    color: 'var(--ink-muted)',
                  }}
                >
                  <ChevronDown className="h-3.5 w-3.5" />
                  Load older balls
                </button>
              )
            ) : (
              <p className="text-[11px]" style={{ color: 'var(--ink-faint)' }}>
                Showing {visibleBalls.length} ball{visibleBalls.length === 1 ? '' : 's'} · Start of match reached
              </p>
            )}
          </div>
        </>
      )}
    </div>
  );
}
