import { ArrowUp, ChevronDown, RefreshCw, Sparkles } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { BallEvent, InningsSummary } from '../types';
import { BallCard } from './feed/BallCard';
import { BallSkeletonCard } from './feed/BallSkeletonCard';
import { InningsSummaryCard } from './feed/InningsSummaryCard';

type FeedFilter = 'all' | 'boundaries' | 'wickets' | 'extras';

interface BallFeedProps {
  balls: BallEvent[];
  summaries: InningsSummary[];
  loading: boolean;
  hasMore: boolean;
  loadingMore: boolean;
  loadOlderError: string | null;
  onLoadMore: () => void;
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

      {summaries.map((sum) => (
        <InningsSummaryCard key={`${sum.cycle}-${sum.innings}`} summary={sum} />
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

        <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-0.5" role="group" aria-label="Filter deliveries">
          {chips.map((c) => {
            const active = filter === c.key;
            return (
              <button
                key={c.key}
                type="button"
                aria-pressed={active}
                onClick={() => setFilter(c.key)}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition hover:brightness-110"
                style={{
                  background: active ? 'var(--accent)' : 'var(--surface)',
                  color: active ? 'var(--accent-ink)' : 'var(--ink-muted)',
                  boxShadow: active ? '0 4px 14px rgba(0,0,0,0.22)' : 'var(--card-shadow)',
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
            {visibleBalls.map((b, idx) => (
              <BallCard
                key={b.seq}
                ball={b}
                isFirstLive={idx === 0 && filter === 'all'}
                isExpanded={expandedSeq === b.seq}
                reactions={reactions}
                onToggleExpand={() => setExpandedSeq((prev) => (prev === b.seq ? null : b.seq))}
                onReact={bumpReaction}
              />
            ))}
          </ol>

          {loadingMore && (
            <div className="space-y-2 pt-1" role="status" aria-label="Loading older balls">
              <BallSkeletonCard />
              <BallSkeletonCard />
            </div>
          )}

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
