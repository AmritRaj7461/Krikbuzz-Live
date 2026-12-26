import { motion } from 'framer-motion';
import { ArrowUp, ChevronDown, RefreshCw, Sparkles, Trophy } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { formatTimeShort, getBallBadgeStyle } from '../lib/ballBadge';
import type { BallEvent, InningsSummary } from '../types';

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
  const ordered = [...balls].reverse();
  const sentinelRef = useRef<HTMLDivElement | null>(null);
  const topAnchorRef = useRef<HTMLDivElement | null>(null);
  const [scrolledDown, setScrolledDown] = useState(false);
  const [unseenCount, setUnseenCount] = useState(0);
  const lastTopSeqRef = useRef<number>(ordered[0]?.seq ?? 0);

  // Track whether user scrolled away from the top so we can surface "Jump to latest"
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

  // Lazy-load older balls automatically as user scrolls near the bottom
  useEffect(() => {
    const el = sentinelRef.current;
    if (!el || !hasMore || loadingMore) return;
    // Skip inactive hidden responsive branch (desktop vs mobile)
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
  }, [hasMore, loadingMore, onLoadMore, ordered.length]);

  const jumpToLatest = () => {
    setUnseenCount(0);
    topAnchorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div ref={topAnchorRef} className="space-y-3">
      {/* Jump to latest pill when new live balls arrive while reading history */}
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

      <div className="flex items-center justify-between gap-2 px-0.5">
        <h2 className="whitespace-nowrap font-display text-xs font-bold uppercase tracking-wider sm:text-sm" style={{ color: 'var(--ink-muted)' }}>
          Ball-by-Ball
          <span className="hidden sm:inline"> Commentary</span>
        </h2>
        <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap text-[11px]" style={{ color: 'var(--ink-faint)' }}>
          <Sparkles className="h-3 w-3" style={{ color: 'var(--accent)' }} />
          Grounded AI
          <span className="hidden sm:inline"> · never blocks feed</span>
        </span>
      </div>

      {loading && ordered.length === 0 ? (
        <div className="space-y-2" aria-label="Loading ball-by-ball commentary">
          {[1, 2, 3, 4].map((i) => (
            <BallSkeletonCard key={i} />
          ))}
        </div>
      ) : ordered.length === 0 ? (
        <div
          className="rounded-xl border border-dashed p-6 text-center text-sm"
          style={{ borderColor: 'var(--border-strong)', color: 'var(--ink-muted)' }}
        >
          No deliveries yet — the match simulator bowls every few seconds.
        </div>
      ) : (
        <>
          <ol className="space-y-2" aria-label="Ball by ball feed">
            {ordered.map((b, idx) => {
              const st = getBallBadgeStyle(b.label);
              const overStamp = `${b.over - 1}.${b.ballInOver}`;
              return (
                <motion.li
                  key={b.seq}
                  initial={idx === 0 ? { y: -8, opacity: 0 } : false}
                  animate={{ y: 0, opacity: 1 }}
                  transition={{ duration: 0.18 }}
                  className="rounded-xl border p-3 transition-colors"
                  style={{
                    background: b.wicket
                      ? 'var(--wicket-soft)'
                      : b.runs === 6
                        ? 'var(--accent-soft)'
                        : 'var(--surface)',
                    borderColor: b.wicket
                      ? 'rgba(229, 72, 77, 0.45)'
                      : b.runs === 6
                        ? 'var(--accent-border)'
                        : 'var(--border)',
                  }}
                >
                  <div className="flex items-start gap-3">
                    <div className="flex shrink-0 flex-col items-center gap-1 pt-0.5">
                      <span
                        className={`inline-flex h-8 min-w-8 items-center justify-center font-mono-num text-xs font-extrabold ${st.shape}`}
                        style={{
                          background: st.bg,
                          color: st.fg,
                          boxShadow: `0 0 0 1px ${st.ring}`,
                        }}
                        aria-label={st.ariaLabel}
                      >
                        {b.label}
                      </span>
                      <span className="font-mono-num text-[10px]" style={{ color: 'var(--ink-faint)' }}>
                        {overStamp}
                      </span>
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center justify-between gap-1 text-xs">
                        <span className="font-semibold" style={{ color: 'var(--ink)' }}>
                          {b.bowler} to {b.batter}
                        </span>
                        <span className="font-mono-num text-[10px]" style={{ color: 'var(--ink-faint)' }}>
                          #{b.seq} · {formatTimeShort(b.ts)}
                        </span>
                      </div>

                      {b.commentary ? (
                        <p className="mt-1 text-[13px] leading-relaxed" style={{ color: 'var(--ink-muted)' }}>
                          {b.commentary}
                        </p>
                      ) : (
                        <div className="mt-2 space-y-1.5" aria-label="Generating commentary">
                          <div className="skeleton h-3 w-4/5" />
                        </div>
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
                Showing {ordered.length} ball{ordered.length === 1 ? '' : 's'} · Start of match reached
              </p>
            )}
          </div>
        </>
      )}
    </div>
  );
}
