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

export function ChatStandIllustration({ className = 'h-14 w-14' }: { className?: string }) {
  return (
    <svg viewBox="0 0 72 64" className={className} aria-hidden="true">
      <circle cx="36" cy="32" r="26" fill="var(--accent-soft)" />
      {/* Back speech bubble */}
      <rect x="26" y="16" width="32" height="20" rx="8" fill="var(--surface-elevated)" stroke="var(--border-strong)" strokeWidth="1.5" />
      <path d="M 48 36 L 52 42 L 42 36" fill="var(--surface-elevated)" stroke="var(--border-strong)" strokeWidth="1.5" strokeLinejoin="round" />
      {/* Front speech bubble */}
      <rect x="13" y="25" width="34" height="22" rx="9" fill="var(--accent)" />
      <path d="M 22 47 L 18 53 L 28 47" fill="var(--accent)" />
      <circle cx="24" cy="36" r="2.2" fill="var(--accent-ink)" />
      <circle cx="30" cy="36" r="2.2" fill="var(--accent-ink)" />
      <circle cx="36" cy="36" r="2.2" fill="var(--accent-ink)" />
    </svg>
  );
}

/**
 * Golden trophy + laurel burst illustration for the #1 Leaderboard Champion card.
 */
export function ChampionTrophyArt({ className = 'h-11 w-11' }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 56" className={className} aria-hidden="true">
      {/* Subtle sparkles */}
      <circle cx="10" cy="13" r="2.2" fill="#FFE066" />
      <circle cx="54" cy="11" r="2.4" fill="#FFE066" />
      <circle cx="57" cy="27" r="1.5" fill="#FFC928" />
      {/* Handles */}
      <path d="M 19 14 C 9 14, 9 28, 20 28" fill="none" stroke="#FFC928" strokeWidth="3.8" strokeLinecap="round" />
      <path d="M 45 14 C 55 14, 55 28, 44 28" fill="none" stroke="#FFC928" strokeWidth="3.8" strokeLinecap="round" />
      {/* Cup body */}
      <path d="M 17 9 H 47 V 23 C 47 32.5, 40 38, 32 38 C 24 38, 17 32.5, 17 23 Z" fill="#FFC928" stroke="#FFE066" strokeWidth="1.2" />
      {/* Left shine */}
      <path d="M 22 13 V 22 C 22 27.5, 24.5 31, 27 33" fill="none" stroke="#FFF3BF" strokeWidth="2.4" strokeLinecap="round" opacity="0.85" />
      {/* Star emblem on cup */}
      <polygon points="32,16 33.8,20.2 38.4,20.6 34.9,23.6 36,28 32,25.6 28,28 29.1,23.6 25.6,20.6 30.2,20.2" fill="#FFF3BF" />
      {/* Stem & base */}
      <rect x="28.5" y="37" width="7" height="7" rx="1.5" fill="#E09F00" />
      <rect x="21" y="43.5" width="22" height="5" rx="2.5" fill="#FFC928" />
      <rect x="18" y="48.5" width="28" height="4" rx="2" fill="#B57A00" />
    </svg>
  );
}

/**
 * Silver (#2) and Bronze (#3) medal emblem SVGs for the interactive podium.
 */
export function MedalBadgeArt({ rank }: { rank: 2 | 3 }) {
  const isSilver = rank === 2;
  const fill = isSilver ? '#CBD5E1' : '#F4B179';
  const ring = isSilver ? '#F1F5F9' : '#FBD3A7';
  const ribbon = isSilver ? '#64748B' : '#9A4D16';
  return (
    <svg viewBox="0 0 36 36" className="h-8 w-8" aria-hidden="true">
      <path d="M12 4 L18 14 L24 4" fill="none" stroke={ribbon} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="18" cy="21" r="10.5" fill={fill} stroke={ring} strokeWidth="1.2" />
      <circle cx="18" cy="21" r="7.5" fill="none" stroke="rgba(255,255,255,0.55)" strokeWidth="1.1" />
      <text x="18" y="25" textAnchor="middle" fontSize="11" fontWeight="800" fontFamily="JetBrains Mono, monospace" fill="#0F172A">
        {rank}
      </text>
    </svg>
  );
}

/**
 * Repeating WhatsApp-style cricket doodle wallpaper for the Fan Stand chat background.
 * Uses CSS theme tokens so it looks sharp and tasteful on Graphite, India Day, and Teal Lime.
 */
export function ChatCricketWallpaper() {
  return (
    <svg
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 h-full w-full opacity-[0.14]"
    >
      <defs>
        <pattern
          id="cricket-chat-pattern"
          x="0"
          y="0"
          width="140"
          height="140"
          patternUnits="userSpaceOnUse"
        >
          {/* Cricket ball with stitched seam */}
          <g transform="translate(22 24)">
            <circle cx="0" cy="0" r="10" fill="none" stroke="var(--ink-faint)" strokeWidth="1.5" />
            <path d="M-5 -7 C-1 -2, -1 2, -5 7" fill="none" stroke="var(--wicket)" strokeWidth="1.3" strokeDasharray="2 1.8" />
            <path d="M5 -7 C1 -2, 1 2, 5 7" fill="none" stroke="var(--wicket)" strokeWidth="1.3" strokeDasharray="2 1.8" />
          </g>

          {/* Mini stumps & bails */}
          <g transform="translate(88 18)">
            <line x1="0" y1="6" x2="0" y2="28" stroke="var(--ink-faint)" strokeWidth="1.7" strokeLinecap="round" />
            <line x1="6" y1="5" x2="6" y2="28" stroke="var(--ink-faint)" strokeWidth="1.7" strokeLinecap="round" />
            <line x1="12" y1="6" x2="12" y2="28" stroke="var(--ink-faint)" strokeWidth="1.7" strokeLinecap="round" />
            <line x1="-1" y1="3.5" x2="5" y2="3.5" stroke="var(--accent)" strokeWidth="2" strokeLinecap="round" />
            <line x1="7" y1="3.5" x2="13" y2="3.5" stroke="var(--accent)" strokeWidth="2" strokeLinecap="round" />
          </g>

          {/* Angled cricket bat */}
          <g transform="translate(64 76) rotate(-32)">
            <rect x="-2" y="-16" width="4" height="9" rx="1.2" fill="var(--ink-faint)" />
            <rect x="-5.5" y="-7" width="11" height="21" rx="2.5" fill="none" stroke="var(--ink-faint)" strokeWidth="1.6" />
            <line x1="0" y1="-5" x2="0" y2="12" stroke="var(--accent)" strokeWidth="1.2" />
          </g>

          {/* Boundary flag */}
          <g transform="translate(114 78)">
            <line x1="0" y1="0" x2="0" y2="24" stroke="var(--ink-faint)" strokeWidth="1.6" strokeLinecap="round" />
            <polygon points="0,1 14,5.5 0,10" fill="none" stroke="var(--accent)" strokeWidth="1.5" strokeLinejoin="round" />
          </g>

          {/* Soaring SIX arc */}
          <g transform="translate(14 96)">
            <path d="M 0 18 Q 14 -2 30 6" fill="none" stroke="var(--accent)" strokeWidth="1.6" strokeDasharray="3 2.5" strokeLinecap="round" />
            <circle cx="31" cy="6.5" r="3.2" fill="var(--accent)" />
          </g>

          {/* Tiny cheer sparkles & score ticks */}
          <path d="M56 36 L58 31 L60 36 L65 38 L60 40 L58 45 L56 40 L51 38 Z" fill="var(--accent)" opacity="0.7" />
          <circle cx="122" cy="48" r="2.2" fill="var(--ink-faint)" />
          <circle cx="44" cy="66" r="1.8" fill="var(--wicket)" opacity="0.75" />
          <circle cx="86" cy="122" r="2" fill="var(--accent)" opacity="0.8" />
          <text x="16" y="64" fontSize="9" fontWeight="800" fontFamily="JetBrains Mono, monospace" fill="var(--ink-faint)">
            6
          </text>
          <text x="108" y="126" fontSize="9" fontWeight="800" fontFamily="JetBrains Mono, monospace" fill="var(--ink-faint)">
            4
          </text>
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill="url(#cricket-chat-pattern)" />
    </svg>
  );
}

/**
 * Repeating cricket-analytics & AI doodle wallpaper for the Ask the Match panel.
 * Subtle, theme-reactive across Graphite, India Day, and Teal Lime.
 */
export function AskAnalyticsWallpaper() {
  return (
    <svg
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 h-full w-full opacity-[0.13]"
    >
      <defs>
        <pattern
          id="cricket-ask-pattern"
          x="0"
          y="0"
          width="150"
          height="150"
          patternUnits="userSpaceOnUse"
        >
          {/* Mini Manhattan bar chart */}
          <g transform="translate(18 20)">
            <rect x="0" y="16" width="5" height="12" rx="1.5" fill="var(--ink-faint)" />
            <rect x="8" y="8" width="5" height="20" rx="1.5" fill="var(--accent)" />
            <rect x="16" y="13" width="5" height="15" rx="1.5" fill="var(--ink-faint)" />
            <rect x="24" y="4" width="5" height="24" rx="1.5" fill="var(--wicket)" opacity="0.85" />
          </g>

          {/* AI Sparkle Star */}
          <g transform="translate(102 22)">
            <path d="M12 0 L15 9 L24 12 L15 15 L12 24 L9 15 L0 12 L9 9 Z" fill="none" stroke="var(--accent)" strokeWidth="1.5" strokeLinejoin="round" />
            <circle cx="28" cy="4" r="1.8" fill="var(--accent)" />
          </g>

          {/* Target / wagon wheel reticle */}
          <g transform="translate(68 74)">
            <circle cx="14" cy="14" r="12" fill="none" stroke="var(--ink-faint)" strokeWidth="1.3" strokeDasharray="3 3" />
            <circle cx="14" cy="14" r="4" fill="none" stroke="var(--accent)" strokeWidth="1.4" />
            <line x1="14" y1="0" x2="14" y2="28" stroke="var(--ink-faint)" strokeWidth="1" opacity="0.6" />
            <line x1="0" y1="14" x2="28" y2="14" stroke="var(--ink-faint)" strokeWidth="1" opacity="0.6" />
          </g>

          {/* Trend worm curve */}
          <g transform="translate(16 98)">
            <path d="M0 24 L10 18 L20 20 L30 9 L42 3" fill="none" stroke="var(--accent)" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
            <circle cx="30" cy="9" r="2.3" fill="var(--wicket)" />
            <circle cx="42" cy="3" r="2.3" fill="var(--accent)" />
          </g>

          {/* Soundwave / voice mic bars */}
          <g transform="translate(114 96)">
            <rect x="0" y="9" width="2.8" height="10" rx="1.4" fill="var(--ink-faint)" />
            <rect x="6" y="4" width="2.8" height="20" rx="1.4" fill="var(--accent)" />
            <rect x="12" y="7" width="2.8" height="14" rx="1.4" fill="var(--ink-faint)" />
            <rect x="18" y="10" width="2.8" height="8" rx="1.4" fill="var(--ink-faint)" />
          </g>

          {/* Subtle cricket stat glyphs */}
          <text x="64" y="34" fontSize="11" fontWeight="800" fontFamily="JetBrains Mono, monospace" fill="var(--ink-faint)">
            ?
          </text>
          <text x="122" y="66" fontSize="8.5" fontWeight="800" fontFamily="JetBrains Mono, monospace" fill="var(--ink-faint)">
            RR
          </text>
          <text x="20" y="76" fontSize="8.5" fontWeight="800" fontFamily="JetBrains Mono, monospace" fill="var(--ink-faint)">
            SR
          </text>
          <circle cx="88" cy="130" r="2" fill="var(--accent)" opacity="0.7" />
          <circle cx="46" cy="54" r="1.6" fill="var(--wicket)" opacity="0.75" />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill="url(#cricket-ask-pattern)" />
    </svg>
  );
}

/**
 * Compact editorial spot illustrations for Ball-by-Ball Commentary cards.
 * Gives every key delivery visual punch & instant scannability without clutter.
 */
export function BallEventSpotArt({
  kind,
}: {
  kind: 'wicket' | 'six' | 'four' | 'extra' | 'run' | 'dot';
}) {
  if (kind === 'wicket') {
    return (
      <svg viewBox="0 0 56 44" className="h-10 w-12 shrink-0" aria-hidden="true">
        <ellipse cx="28" cy="39" rx="18" ry="3.5" fill="var(--wicket-soft)" />
        {/* Leaning shattered stumps */}
        <rect x="17" y="14" width="4" height="25" rx="1.5" fill="#E6CFAF" transform="rotate(-12 19 39)" />
        <rect x="26" y="13" width="4" height="26" rx="1.5" fill="#F2DEC1" />
        <rect x="35" y="14" width="4" height="25" rx="1.5" fill="#D8BC95" transform="rotate(14 37 39)" />
        {/* Flying bails */}
        <rect x="12" y="6" width="10" height="3" rx="1.4" fill="var(--wicket)" transform="rotate(-28 17 7.5)" />
        <rect x="34" y="5" width="10" height="3" rx="1.4" fill="var(--wicket)" transform="rotate(32 39 6.5)" />
        {/* Impact red ball */}
        <circle cx="44" cy="24" r="6" fill="var(--wicket)" />
        <path d="M40 20 C43 23, 43 25, 40 28" fill="none" stroke="#FFFFFF" strokeWidth="1" strokeDasharray="1.8 1.5" />
      </svg>
    );
  }

  if (kind === 'six') {
    return (
      <svg viewBox="0 0 56 44" className="h-10 w-12 shrink-0" aria-hidden="true">
        {/* Boundary fence arc */}
        <path d="M 4 38 Q 28 30 52 38" fill="none" stroke="var(--accent)" strokeWidth="2" opacity="0.55" strokeDasharray="3 3" />
        {/* High soaring trajectory */}
        <path d="M 8 34 Q 24 2 45 14" fill="none" stroke="var(--accent)" strokeWidth="2.4" strokeLinecap="round" />
        {/* Stars/sparkles */}
        <circle cx="28" cy="8" r="1.6" fill="var(--accent)" />
        <circle cx="38" cy="6" r="1.2" fill="var(--accent)" opacity="0.7" />
        {/* Ball clearing rope */}
        <circle cx="46" cy="15" r="6" fill="var(--accent)" />
        <circle cx="46" cy="15" r="9.5" fill="none" stroke="var(--accent)" strokeWidth="1.2" opacity="0.4" />
      </svg>
    );
  }

  if (kind === 'four') {
    return (
      <svg viewBox="0 0 56 44" className="h-10 w-12 shrink-0" aria-hidden="true">
        {/* Boundary rope & flag */}
        <line x1="42" y1="8" x2="42" y2="39" stroke="var(--four)" strokeWidth="2" strokeLinecap="round" />
        <polygon points="42,9 53,13 42,17" fill="var(--four)" />
        {/* Speed lines */}
        <line x1="6" y1="24" x2="28" y2="24" stroke="var(--four)" strokeWidth="2" strokeLinecap="round" opacity="0.55" />
        <line x1="12" y1="30" x2="31" y2="30" stroke="var(--four)" strokeWidth="1.6" strokeLinecap="round" opacity="0.4" />
        <circle cx="35" cy="27" r="5.5" fill="var(--four)" />
      </svg>
    );
  }

  if (kind === 'extra') {
    return (
      <svg viewBox="0 0 56 44" className="h-10 w-12 shrink-0" aria-hidden="true">
        {/* Wide line crease */}
        <line x1="10" y1="35" x2="46" y2="35" stroke="var(--extra)" strokeWidth="1.8" strokeDasharray="3 2.5" opacity="0.7" />
        {/* Arms stretched / wide arc */}
        <path d="M 10 22 L 46 22" stroke="var(--extra)" strokeWidth="2.4" strokeLinecap="round" />
        <circle cx="28" cy="14" r="4" fill="var(--extra)" />
        <circle cx="10" cy="22" r="2.8" fill="var(--extra)" />
        <circle cx="46" cy="22" r="2.8" fill="var(--extra)" />
      </svg>
    );
  }

  if (kind === 'run') {
    return (
      <svg viewBox="0 0 48 36" className="h-8 w-10 shrink-0 opacity-80" aria-hidden="true">
        <path d="M 6 26 Q 22 10 38 18" fill="none" stroke="var(--ink-faint)" strokeWidth="1.8" strokeDasharray="3 2.5" strokeLinecap="round" />
        <circle cx="39" cy="18" r="4" fill="var(--ink-muted)" />
        <circle cx="8" cy="26" r="2" fill="var(--accent)" />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 44 36" className="h-7 w-9 shrink-0 opacity-60" aria-hidden="true">
      <ellipse cx="22" cy="26" rx="14" ry="3" fill="var(--border)" />
      <circle cx="22" cy="18" r="4.5" fill="var(--ink-faint)" />
    </svg>
  );
}
