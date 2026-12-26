/**
 * Lightweight, theme-synced inline vector illustrations for Krikbuzz Live.
 * Keeps visuals razor-sharp on retina phones with zero extra image downloads.
 */

export function StadiumLightsBackdrop() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 640 160"
      preserveAspectRatio="xMidYMax slice"
      className="pointer-events-none absolute inset-0 h-full w-full opacity-[0.14]"
    >
      {/* Left floodlight beam */}
      <polygon points="48,18 290,160 150,160" fill="url(#lightLeft)" />
      {/* Right floodlight beam */}
      <polygon points="592,18 490,160 350,160" fill="url(#lightRight)" />
      {/* Left tower */}
      <rect x="36" y="10" width="24" height="10" rx="2" fill="#F6F5F0" />
      <line x1="48" y1="20" x2="48" y2="160" stroke="#F6F5F0" strokeWidth="2.5" opacity="0.5" />
      {/* Right tower */}
      <rect x="580" y="10" width="24" height="10" rx="2" fill="#F6F5F0" />
      <line x1="592" y1="20" x2="592" y2="160" stroke="#F6F5F0" strokeWidth="2.5" opacity="0.5" />
      <defs>
        <linearGradient id="lightLeft" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#B9F12F" stopOpacity="0.9" />
          <stop offset="100%" stopColor="#B9F12F" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="lightRight" x1="1" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#F6F5F0" stopOpacity="0.85" />
          <stop offset="100%" stopColor="#F6F5F0" stopOpacity="0" />
        </linearGradient>
      </defs>
    </svg>
  );
}

export function BatBallIllustration({ className = 'h-12 w-12' }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      {/* Bat */}
      <g transform="rotate(-38 32 32)">
        <rect x="29" y="8" width="6" height="16" rx="2" fill="var(--ink)" opacity="0.9" />
        <rect x="24" y="23" width="16" height="30" rx="4" fill="#D8B384" stroke="var(--border-strong)" strokeWidth="1.5" />
        <line x1="32" y1="25" x2="32" y2="51" stroke="#A67C52" strokeWidth="1.5" />
      </g>
      {/* Cricket Ball */}
      <circle cx="44" cy="42" r="10" fill="var(--wicket)" />
      <path d="M38 35 C42 40, 42 44, 38 49" fill="none" stroke="#FFFFFF" strokeWidth="1.4" strokeDasharray="2.5 2" />
      <circle cx="44" cy="42" r="10" fill="none" stroke="rgba(255,255,255,0.28)" strokeWidth="1" />
    </svg>
  );
}

export function StumpsIllustration({ className = 'h-11 w-11' }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <ellipse cx="32" cy="54" rx="22" ry="4" fill="var(--accent-soft)" />
      {[22, 32, 42].map((x) => (
        <rect key={x} x={x - 2.2} y="16" width="4.4" height="38" rx="2" fill="var(--ink-muted)" />
      ))}
      <rect x="20" y="13" width="11" height="3.2" rx="1.6" fill="var(--accent)" />
      <rect x="33" y="13" width="11" height="3.2" rx="1.6" fill="var(--accent)" />
    </svg>
  );
}
