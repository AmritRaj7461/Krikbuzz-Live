/**
 * Crisp multi-layer editorial cricket vector illustrations for Krikbuzz Live.
 * Theme-reactive across Turf (floodlit night green), India Day (light), and Heritage (gold).
 * Zero external image requests — razor-sharp at any DPI on mobile & desktop.
 */

export function StadiumLightsBackdrop() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 720 190"
      preserveAspectRatio="xMidYMax slice"
      className="pointer-events-none absolute inset-0 h-full w-full opacity-[0.22]"
    >
      <defs>
        <linearGradient id="beamL" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="var(--hero-accent)" stopOpacity="0.65" />
          <stop offset="100%" stopColor="var(--hero-accent)" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="beamR" x1="1" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#F7F6F0" stopOpacity="0.55" />
          <stop offset="100%" stopColor="#F7F6F0" stopOpacity="0" />
        </linearGradient>
      </defs>

      {/* Far stadium bowl roof curve */}
      <path
        d="M -20 148 Q 360 92 740 148 L 740 195 L -20 195 Z"
        fill="rgba(255,255,255,0.06)"
      />
      <path
        d="M -20 154 Q 360 104 740 154"
        fill="none"
        stroke="rgba(255,255,255,0.16)"
        strokeWidth="1.5"
      />

      {/* Left floodlight tower & cone */}
      <polygon points="72,22 330,190 140,190" fill="url(#beamL)" />
      <rect x="52" y="10" width="38" height="14" rx="2.5" fill="#F7F6F0" opacity="0.9" />
      <line x1="71" y1="24" x2="71" y2="190" stroke="#F7F6F0" strokeWidth="2.5" opacity="0.4" />

      {/* Right floodlight tower & cone */}
      <polygon points="648,22 570,190 380,190" fill="url(#beamR)" />
      <rect x="630" y="10" width="38" height="14" rx="2.5" fill="#F7F6F0" opacity="0.9" />
      <line x1="649" y1="24" x2="649" y2="190" stroke="#F7F6F0" strokeWidth="2.5" opacity="0.4" />

      {/* Subtle stylized leather ball streaking across top right */}
      <path
        d="M 468 78 Q 545 34 612 58"
        fill="none"
        stroke="var(--hero-accent)"
        strokeWidth="2.2"
        strokeDasharray="6 5"
        opacity="0.7"
      />
      <circle cx="614" cy="59" r="9" fill="#E63946" opacity="0.92" />
      <path d="M 608 53 C 612 58, 612 61, 608 66" fill="none" stroke="#FFFFFF" strokeWidth="1.3" strokeDasharray="2 1.8" />
    </svg>
  );
}

export function HeroCricketMark({ className = 'h-20 w-20' }: { className?: string }) {
  return (
    <svg viewBox="0 0 140 140" className={className} aria-hidden="true">
      <defs>
        <radialGradient id="ballGlow" cx="35%" cy="30%" r="65%">
          <stop offset="0%" stopColor="#FF6B73" />
          <stop offset="60%" stopColor="#E63946" />
          <stop offset="100%" stopColor="#9B1B26" />
        </radialGradient>
      </defs>
      {/* Turf mound */}
      <ellipse cx="70" cy="116" rx="46" ry="9" fill="rgba(200,241,53,0.18)" />
      {/* Stumps */}
      <rect x="52" y="54" width="6.5" height="62" rx="3" fill="#F2DEC1" />
      <rect x="66.5" y="52" width="6.5" height="64" rx="3" fill="#F7E8D0" />
      <rect x="81" y="54" width="6.5" height="62" rx="3" fill="#E6CFAF" />
      {/* Bails */}
      <rect x="50" y="49" width="18" height="4.5" rx="2" fill="#C8F135" />
      <rect x="71" y="49" width="18" height="4.5" rx="2" fill="#C8F135" />
      {/* Hovering leather ball with motion trail */}
      <path d="M 18 68 Q 48 22 92 34" fill="none" stroke="#C8F135" strokeWidth="3" strokeDasharray="6 5" strokeLinecap="round" opacity="0.7" />
      <circle cx="96" cy="34" r="19" fill="url(#ballGlow)" />
      <path d="M 84 20 C 94 30, 94 38, 84 48" fill="none" stroke="#F7F6F0" strokeWidth="2.4" strokeDasharray="3.5 3" strokeLinecap="round" />
      <path d="M 108 20 C 98 30, 98 38, 108 48" fill="none" stroke="#F7F6F0" strokeWidth="2.4" strokeDasharray="3.5 3" strokeLinecap="round" />
    </svg>
  );
}

export function BatBallIllustration({ className = 'h-14 w-14' }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <circle cx="32" cy="32" r="26" fill="var(--accent-soft)" />
      {/* Crossed Willow Bat */}
      <g transform="rotate(-38 32 32)">
        <rect x="29" y="8" width="6" height="16" rx="2" fill="var(--ink)" opacity="0.92" />
        <rect x="24" y="23" width="16" height="29" rx="4" fill="#E3BE8D" stroke="#A67C52" strokeWidth="1.5" />
        <line x1="32" y1="25" x2="32" y2="50" stroke="#A67C52" strokeWidth="1.4" />
      </g>
      {/* Cherry Ball */}
      <circle cx="44" cy="42" r="10.5" fill="var(--wicket)" />
      <path d="M38 35 C42 40, 42 44, 38 49" fill="none" stroke="#FFFFFF" strokeWidth="1.5" strokeDasharray="2.5 2" />
      <circle cx="44" cy="42" r="10.5" fill="none" stroke="rgba(255,255,255,0.28)" strokeWidth="1" />
    </svg>
  );
}

export function StumpsIllustration({ className = 'h-12 w-12' }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <ellipse cx="32" cy="54" rx="22" ry="4" fill="var(--accent-soft)" />
      {[22, 32, 42].map((x) => (
        <rect key={x} x={x - 2.4} y="16" width="4.8" height="38" rx="2" fill="#E6CFAF" />
      ))}
      <rect x="20" y="12.5" width="11" height="3.5" rx="1.6" fill="var(--accent)" />
      <rect x="33" y="12.5" width="11" height="3.5" rx="1.6" fill="var(--accent)" />
    </svg>
  );
}
