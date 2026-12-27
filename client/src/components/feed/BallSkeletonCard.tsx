export function BallSkeletonCard() {
  return (
    <div
      className="rounded-2xl px-3 py-2.5"
      style={{ background: 'var(--surface)', boxShadow: 'var(--card-shadow)' }}
      aria-hidden="true"
    >
      <div className="flex items-center gap-3">
        <div className="skeleton h-8 w-8 shrink-0 rounded-full" />
        <div className="flex-1 space-y-1.5">
          <div className="flex justify-between gap-2">
            <div className="skeleton h-3 w-36" />
            <div className="skeleton h-3 w-12" />
          </div>
          <div className="skeleton h-3 w-4/5" />
        </div>
      </div>
    </div>
  );
}
