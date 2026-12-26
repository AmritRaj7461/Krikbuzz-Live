import { AnimatePresence, motion } from 'framer-motion';
import { Eye, Layers, RotateCcw } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { BallEvent } from '../types';

interface LivePitchProps {
  ball: BallEvent | null;
  recentBalls?: BallEvent[];
}

interface Trajectory {
  zone: string;
  lengthLabel: string;
  bowlPath: string;
  bounceX: number;
  bounceY: number;
  shotPath: string;
  color: string;
  glowColor: string;
  endX: number;
  endY: number;
  caption: string;
  badgeText: string;
  badgeBg: string;
  badgeFg: string;
  isShot: boolean;
  isBoundary: boolean;
}

const CX = 150;
const CY = 78;
const RX = 132;
const RY = 64;
const STRIKER_Y = 50;
const BOWLER_Y = 104;

// Subtle fielding ring positions around the 30-yard oval & outfield
const FIELDERS: ReadonlyArray<[number, number]> = [
  [105, 58], // point
  [92, 82], // cover
  [112, 108], // mid-off
  [188, 108], // mid-on
  [208, 82], // mid-wicket
  [196, 56], // square leg
  [150, 24], // wicket-keeper / slip edge
  [64, 42], // deep third
  [234, 110], // long-on
];

const ZONES_LEFT = ['THIRD MAN', 'POINT', 'COVER', 'EXTRA COVER', 'LONG-OFF'] as const;
const ZONES_RIGHT = ['FINE LEG', 'SQUARE LEG', 'MID-WICKET', 'DEEP MID', 'LONG-ON'] as const;

function polarPoint(angleDeg: number, scaleX: number, scaleY: number): [number, number] {
  const rad = (angleDeg * Math.PI) / 180;
  return [
    Math.round((CX + Math.cos(rad) * RX * scaleX) * 10) / 10,
    Math.round((CY + Math.sin(rad) * RY * scaleY) * 10) / 10,
  ];
}

function getTrajectory(ball: BallEvent | null): Trajectory {
  if (!ball) {
    return {
      zone: 'PITCH',
      lengthLabel: 'READY',
      bowlPath: `M ${CX} ${BOWLER_Y} L ${CX} 68`,
      bounceX: CX,
      bounceY: 68,
      shotPath: `M ${CX} 68 L ${CX} ${STRIKER_Y}`,
      color: '#B9F12F',
      glowColor: 'rgba(185, 241, 47, 0.35)',
      endX: CX,
      endY: STRIKER_Y,
      caption: 'Waiting for next delivery…',
      badgeText: '•',
      badgeBg: 'rgba(255,255,255,0.16)',
      badgeFg: '#F6F5F0',
      isShot: false,
      isBoundary: false,
    };
  }

  const seed = ((ball.seq * 53 + ball.runs * 17) % 100 + 100) % 100;
  const leftSide = seed % 2 === 0;
  const batterFirst = ball.batter.split(' ')[0] || 'Batter';
  const lengthBucket = seed % 3;
  const lengthLabel = lengthBucket === 0 ? 'FULL' : lengthBucket === 1 ? 'GOOD' : 'SHORT';
  const bounceY = lengthBucket === 0 ? 59 : lengthBucket === 1 ? 68 : 77;
  const bounceX = CX + ((seed % 7) - 3) * 1.1;
  const bowlPath = `M ${CX} ${BOWLER_Y} Q ${CX + (leftSide ? -3 : 3)} ${(BOWLER_Y + bounceY) / 2} ${bounceX} ${bounceY}`;

  // Pick a crisp 360-degree angle biased to realistic cricket arcs
  const zoneIdx = seed % 5;
  const zone = leftSide ? ZONES_LEFT[zoneIdx] : ZONES_RIGHT[zoneIdx];
  const leftAngles = [-142, -168, 170, 146, 118];
  const rightAngles = [-38, -12, 12, 36, 64];
  const angle = (leftSide ? leftAngles[zoneIdx] : rightAngles[zoneIdx]) + ((seed % 9) - 4);

  if (ball.wicket) {
    return {
      zone: 'STUMPS',
      lengthLabel,
      bowlPath,
      bounceX,
      bounceY,
      shotPath: `M ${bounceX} ${bounceY} Q ${CX + (leftSide ? -2 : 2)} 55 ${CX} ${STRIKER_Y - 2}`,
      color: '#FF4D5A',
      glowColor: 'rgba(255, 77, 90, 0.45)',
      endX: CX,
      endY: STRIKER_Y - 2,
      caption: `${batterFirst} ${ball.wicketType ?? 'out'}`,
      badgeText: 'W',
      badgeBg: '#FF4D5A',
      badgeFg: '#FFFFFF',
      isShot: false,
      isBoundary: false,
    };
  }

  if (ball.runs === 6) {
    const [endX, endY] = polarPoint(angle, 1.04, 1.05);
    const ctrlX = (CX + endX) / 2 + (leftSide ? -10 : 10);
    const ctrlY = Math.min(STRIKER_Y, endY) - 22;
    return {
      zone,
      lengthLabel,
      bowlPath,
      bounceX,
      bounceY,
      shotPath: `M ${CX} ${STRIKER_Y} Q ${ctrlX} ${ctrlY} ${endX} ${endY}`,
      color: '#FFC928',
      glowColor: 'rgba(255, 201, 40, 0.45)',
      endX,
      endY,
      caption: `${batterFirst} clears ${zone.toLowerCase()}`,
      badgeText: '6',
      badgeBg: '#FFC928',
      badgeFg: '#181A1E',
      isShot: true,
      isBoundary: true,
    };
  }

  if (ball.runs === 4) {
    const [endX, endY] = polarPoint(angle, 0.96, 0.96);
    const ctrlX = (CX + endX) / 2 + (leftSide ? -6 : 6);
    const ctrlY = (STRIKER_Y + endY) / 2 + 4;
    return {
      zone,
      lengthLabel,
      bowlPath,
      bounceX,
      bounceY,
      shotPath: `M ${CX} ${STRIKER_Y} Q ${ctrlX} ${ctrlY} ${endX} ${endY}`,
      color: '#22C55E',
      glowColor: 'rgba(34, 197, 94, 0.4)',
      endX,
      endY,
      caption: `${batterFirst} pierces ${zone.toLowerCase()}`,
      badgeText: '4',
      badgeBg: '#22C55E',
      badgeFg: '#042012',
      isShot: true,
      isBoundary: true,
    };
  }

  if (ball.extraType === 'wide') {
    const endX = leftSide ? CX - 24 : CX + 24;
    return {
      zone: leftSide ? 'OFF WIDE' : 'LEG WIDE',
      lengthLabel: 'WIDE',
      bowlPath: `M ${CX} ${BOWLER_Y} Q ${CX + (leftSide ? -12 : 12)} 78 ${endX} ${STRIKER_Y - 4}`,
      bounceX: CX + (leftSide ? -11 : 11),
      bounceY: 70,
      shotPath: `M ${CX + (leftSide ? -11 : 11)} 70 L ${endX} ${STRIKER_Y - 4}`,
      color: '#FB923C',
      glowColor: 'rgba(251, 146, 60, 0.35)',
      endX,
      endY: STRIKER_Y - 4,
      caption: 'Wide outside the tramline',
      badgeText: 'Wd',
      badgeBg: '#FB923C',
      badgeFg: '#241102',
      isShot: false,
      isBoundary: false,
    };
  }

  if (ball.extraType === 'noball') {
    return {
      zone: 'OVERSTEP',
      lengthLabel: 'NO BALL',
      bowlPath,
      bounceX,
      bounceY,
      shotPath: `M ${bounceX} ${bounceY} Q ${CX + 5} 58 ${CX} ${STRIKER_Y - 2}`,
      color: '#FB923C',
      glowColor: 'rgba(251, 146, 60, 0.35)',
      endX: CX,
      endY: STRIKER_Y - 2,
      caption: 'No-ball — free hit next',
      badgeText: 'Nb',
      badgeBg: '#FB923C',
      badgeFg: '#241102',
      isShot: false,
      isBoundary: false,
    };
  }

  if (ball.runs >= 1) {
    const depth = ball.runs === 3 ? 0.78 : ball.runs === 2 ? 0.64 : 0.48;
    const [endX, endY] = polarPoint(angle, depth, depth);
    return {
      zone,
      lengthLabel,
      bowlPath,
      bounceX,
      bounceY,
      shotPath: `M ${CX} ${STRIKER_Y} L ${endX} ${endY}`,
      color: '#E2EDF5',
      glowColor: 'rgba(226, 237, 245, 0.28)',
      endX,
      endY,
      caption: `${batterFirst} works ${ball.runs} to ${zone.toLowerCase()}`,
      badgeText: String(ball.runs),
      badgeBg: 'rgba(255,255,255,0.2)',
      badgeFg: '#FFFFFF',
      isShot: true,
      isBoundary: false,
    };
  }

  return {
    zone: 'DEFENDED',
    lengthLabel,
    bowlPath,
    bounceX,
    bounceY,
    shotPath: `M ${bounceX} ${bounceY} L ${CX + (leftSide ? -6 : 6)} ${STRIKER_Y + 4}`,
    color: '#94A3B8',
    glowColor: 'rgba(148, 163, 184, 0.2)',
    endX: CX + (leftSide ? -6 : 6),
    endY: STRIKER_Y + 4,
    caption: 'Tight line — dot ball',
    badgeText: '•',
    badgeBg: 'rgba(148,163,184,0.26)',
    badgeFg: '#E2E8F0',
    isShot: false,
    isBoundary: false,
  };
}

/**
 * Interactive Broadcast Wagon-Wheel & 2-Stage Delivery Simulator:
 *  - Stage 1: Ball bowls up the 22-yard pitch to its pitching length spot
 *  - Stage 2: Animated bat swing flash + ball trail rocketing into the named fielding zone
 *  - Keeps faint ghost trails for the last 6 balls in the current innings (toggleable)
 *  - Properly clipped turf stripes, 4 stadium floodlights, fielding ring & boundary flashes
 */
export function LivePitch({ ball, recentBalls = [] }: LivePitchProps) {
  const [replayTick, setReplayTick] = useState(0);
  const [showWheel, setShowWheel] = useState(true);

  const traj = getTrajectory(ball);
  const animKey = `${ball?.seq ?? 0}-${replayTick}`;

  // Up to 5 previous balls from the same innings as subtle wagon-wheel spokes
  const ghostTrajs = useMemo(() => {
    if (!ball) return [];
    return recentBalls
      .filter((b) => b.innings === ball.innings && b.seq < ball.seq)
      .slice(-5)
      .map((b) => ({ seq: b.seq, t: getTrajectory(b) }));
  }, [ball, recentBalls]);

  const handleToggleWheel = (e: React.MouseEvent) => {
    e.stopPropagation();
    setShowWheel((prev) => !prev);
  };

  return (
    <div
      data-tour="livepitch"
      className="group relative w-full max-w-full overflow-hidden rounded-2xl"
      style={{
        background: '#061B29',
        boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.08), 0 6px 20px rgba(0,0,0,0.22)',
      }}
    >
      {/* Interactive SVG Stadium Stage (tap anywhere to replay delivery) */}
      <button
        type="button"
        onClick={() => setReplayTick((t) => t + 1)}
        className="relative block w-full cursor-pointer text-left focus-visible:outline-offset-[-2px]"
        title="Tap to replay last ball trajectory"
        aria-label={`Live pitch visual: ${traj.caption}. Tap to replay animation.`}
      >
        {/* Top-left tiny live zone + length chip */}
        <div className="pointer-events-none absolute left-2.5 top-2 z-[2] flex items-center gap-1.5">
          <span
            className="rounded-full px-2 py-0.5 font-mono-num text-[9px] font-bold uppercase tracking-wider"
            style={{
              background: 'rgba(4, 18, 28, 0.78)',
              color: traj.color,
              boxShadow: `inset 0 0 0 1px ${traj.glowColor}`,
            }}
          >
            {traj.zone}
          </span>
          <span
            className="rounded-full px-1.5 py-0.5 font-mono-num text-[8.5px] font-semibold uppercase tracking-wider text-white/75"
            style={{ background: 'rgba(4, 18, 28, 0.65)' }}
          >
            {traj.lengthLabel}
          </span>
        </div>

        {/* Top-right compact replay hint */}
        <span
          className="pointer-events-none absolute right-2.5 top-2 z-[2] inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[9px] font-semibold text-white/80 opacity-85 transition group-hover:opacity-100"
          style={{ background: 'rgba(4, 18, 28, 0.72)' }}
        >
          <RotateCcw className="h-2.5 w-2.5" /> Replay
        </span>

        <svg
          viewBox="0 0 300 156"
          preserveAspectRatio="xMidYMid meet"
          className="block aspect-[300/156] w-full max-w-full"
          role="img"
          aria-hidden="true"
        >
          <defs>
            <clipPath id="pitchOvalClip">
              <ellipse cx={CX} cy={CY} rx={RX} ry={RY} />
            </clipPath>
            <radialGradient id="stadiumTurf" cx="50%" cy="50%" r="58%">
              <stop offset="0%" stopColor="#1B6A49" />
              <stop offset="56%" stopColor="#104935" />
              <stop offset="100%" stopColor="#092E22" />
            </radialGradient>
            <radialGradient id="standVignette" cx="50%" cy="50%" r="60%">
              <stop offset="68%" stopColor="#0A283A" />
              <stop offset="100%" stopColor="#04121C" />
            </radialGradient>
            <radialGradient id="floodTL" cx="0%" cy="0%" r="65%">
              <stop offset="0%" stopColor="rgba(220,242,255,0.22)" />
              <stop offset="100%" stopColor="rgba(220,242,255,0)" />
            </radialGradient>
            <radialGradient id="floodTR" cx="100%" cy="0%" r="65%">
              <stop offset="0%" stopColor="rgba(220,242,255,0.22)" />
              <stop offset="100%" stopColor="rgba(220,242,255,0)" />
            </radialGradient>
            <filter id="shotGlow" x="-40%" y="-40%" width="180%" height="180%">
              <feGaussianBlur stdDeviation="2.6" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          {/* Outer stadium bowl & floodlight wash */}
          <rect width="300" height="156" fill="url(#standVignette)" />
          <rect width="120" height="72" fill="url(#floodTL)" />
          <rect x="180" width="120" height="72" fill="url(#floodTR)" />

          {/* Tiered seating ring hint */}
          <ellipse
            cx={CX}
            cy={CY}
            rx={RX + 8}
            ry={RY + 6}
            fill="none"
            stroke="rgba(255,255,255,0.07)"
            strokeWidth="5"
          />

          {/* Lush clipped cricket outfield */}
          <ellipse cx={CX} cy={CY} rx={RX} ry={RY} fill="url(#stadiumTurf)" />
          <g clipPath="url(#pitchOvalClip)">
            {/* Clean clipped alternating mowing bands */}
            {[46, 86, 126, 166, 206, 246].map((x) => (
              <rect
                key={x}
                x={x}
                y={CY - RY}
                width="20"
                height={RY * 2}
                fill="rgba(255,255,255,0.045)"
              />
            ))}
            {/* Subtle horizontal cross-cut */}
            <rect x={CX - RX} y={CY - 12} width={RX * 2} height="24" fill="rgba(255,255,255,0.025)" />
          </g>

          {/* White boundary rope (flashes on 4 / 6!) */}
          <motion.ellipse
            key={`rope-${animKey}`}
            cx={CX}
            cy={CY}
            rx={RX}
            ry={RY}
            fill="none"
            stroke={traj.isBoundary ? traj.color : 'rgba(245,244,238,0.52)'}
            strokeWidth={traj.isBoundary ? 2.4 : 1.5}
            initial={{ opacity: 0.65 }}
            animate={
              traj.isBoundary
                ? { opacity: [0.55, 1, 0.72], strokeWidth: [1.8, 3.2, 2.2] }
                : { opacity: 0.55 }
            }
            transition={{ delay: traj.isBoundary ? 0.62 : 0, duration: 0.55 }}
          />

          {/* 30-yard fielding circle */}
          <ellipse
            cx={CX}
            cy={CY}
            rx="68"
            ry="38"
            fill="none"
            stroke="rgba(245,244,238,0.34)"
            strokeWidth="1.1"
            strokeDasharray="4 4"
          />

          {/* Subtle fielder positions */}
          {FIELDERS.map(([fx, fy], idx) => (
            <circle
              key={idx}
              cx={fx}
              cy={fy}
              r="2.1"
              fill="rgba(245,244,238,0.42)"
              stroke="rgba(4,18,28,0.55)"
              strokeWidth="0.6"
            />
          ))}

          {/* 22-yard cricket pitch strip */}
          <rect x={CX - 11} y={44} width="22" height="66" rx="2" fill="#D5B488" />
          <rect x={CX - 9} y={46} width="18" height="62" rx="1.2" fill="#C7A374" opacity="0.5" />
          {/* Popping & return creases */}
          <line x1={CX - 15} y1="53" x2={CX + 15} y2="53" stroke="#F6F5F0" strokeWidth="1.2" />
          <line x1={CX - 15} y1="101" x2={CX + 15} y2="101" stroke="#F6F5F0" strokeWidth="1.2" />
          {/* Stumps */}
          {[CX - 4, CX, CX + 4].map((x) => (
            <circle key={`t-${x}`} cx={x} cy="49" r="1.25" fill="#F8F7F2" />
          ))}
          {[CX - 4, CX, CX + 4].map((x) => (
            <circle key={`b-${x}`} cx={x} cy="105" r="1.25" fill="#F8F7F2" />
          ))}

          {/* Soft wagon-wheel ghost trails from recent balls in the same innings */}
          {showWheel &&
            ghostTrajs.map(({ seq, t }) => (
              <g key={`ghost-${seq}`} opacity="0.32">
                <path
                  d={t.shotPath}
                  fill="none"
                  stroke={t.color}
                  strokeWidth={t.isBoundary ? 1.8 : 1.15}
                  strokeDasharray={t.isBoundary ? undefined : '2.5 2.5'}
                  strokeLinecap="round"
                />
                <circle cx={t.endX} cy={t.endY} r="2" fill={t.color} />
              </g>
            ))}

          {/* Stage 1: Delivery path from bowler's crease to pitch bounce spot */}
          <motion.path
            key={`bowl-${animKey}`}
            d={traj.bowlPath}
            fill="none"
            stroke="rgba(255,255,255,0.62)"
            strokeWidth="1.6"
            strokeDasharray="3 2.5"
            strokeLinecap="round"
            initial={{ pathLength: 0, opacity: 0.2 }}
            animate={{ pathLength: 1, opacity: 0.8 }}
            transition={{ duration: 0.28, ease: 'easeOut' }}
          />

          {/* Pitch bounce spot dot */}
          <motion.circle
            key={`bounce-${animKey}`}
            cx={traj.bounceX}
            cy={traj.bounceY}
            r="2.6"
            fill={traj.color}
            initial={{ scale: 0, opacity: 0 }}
            animate={{ scale: [0, 1.35, 1], opacity: [0, 1, 0.7] }}
            transition={{ delay: 0.24, duration: 0.28 }}
          />

          {/* Brief bat swing arc flash on hitting shots */}
          {traj.isShot && (
            <motion.path
              key={`swing-${animKey}`}
              d={`M ${CX - 11} ${STRIKER_Y + 6} Q ${CX} ${STRIKER_Y - 12} ${CX + 11} ${STRIKER_Y + 6}`}
              fill="none"
              stroke={traj.color}
              strokeWidth="2.4"
              strokeLinecap="round"
              initial={{ pathLength: 0, opacity: 0 }}
              animate={{ pathLength: [0, 1, 1], opacity: [0, 0.9, 0] }}
              transition={{ delay: 0.26, duration: 0.26 }}
            />
          )}

          {/* Stage 2: Main glowing shot trajectory */}
          <motion.path
            key={`shot-${animKey}`}
            d={traj.shotPath}
            fill="none"
            stroke={traj.color}
            strokeWidth={traj.isBoundary || ball?.wicket ? 3.1 : 2.1}
            strokeLinecap="round"
            filter="url(#shotGlow)"
            initial={{ pathLength: 0, opacity: 0.35 }}
            animate={{ pathLength: 1, opacity: 1 }}
            transition={{ delay: 0.28, duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
          />

          {/* Impact shockwave ring + final glowing ball */}
          <motion.circle
            key={`ring-${animKey}`}
            cx={traj.endX}
            cy={traj.endY}
            r={traj.isBoundary || ball?.wicket ? 11 : 8}
            fill="none"
            stroke={traj.color}
            strokeWidth="1.9"
            initial={{ scale: 0.25, opacity: 0 }}
            animate={{ scale: [0.25, 1.5, 1.05], opacity: [0, 0.95, 0.35] }}
            transition={{ delay: 0.72, duration: 0.5 }}
          />
          <motion.circle
            key={`dot-${animKey}`}
            cx={traj.endX}
            cy={traj.endY}
            r={traj.isBoundary ? 4.8 : 3.8}
            fill={traj.color}
            stroke="#FFFFFF"
            strokeWidth="1"
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ delay: 0.7, duration: 0.2 }}
          />

          {/* Six! Sparkling gold burst right past the boundary rope */}
          {ball?.runs === 6 && (
            <motion.g
              key={`sixburst-${animKey}`}
              initial={{ opacity: 0, scale: 0.4 }}
              animate={{ opacity: [0, 1, 0], scale: [0.5, 1.35, 1.6] }}
              transition={{ delay: 0.72, duration: 0.65 }}
              style={{ transformOrigin: `${traj.endX}px ${traj.endY}px` }}
            >
              <line x1={traj.endX - 9} y1={traj.endY - 9} x2={traj.endX - 13} y2={traj.endY - 13} stroke="#FFE066" strokeWidth="1.8" strokeLinecap="round" />
              <line x1={traj.endX + 9} y1={traj.endY - 9} x2={traj.endX + 13} y2={traj.endY - 13} stroke="#FFE066" strokeWidth="1.8" strokeLinecap="round" />
              <line x1={traj.endX} y1={traj.endY - 10} x2={traj.endX} y2={traj.endY - 15} stroke="#FFE066" strokeWidth="1.8" strokeLinecap="round" />
            </motion.g>
          )}

          {/* Wicket! Shattered flying bails */}
          <AnimatePresence>
            {ball?.wicket && (
              <motion.g
                key={`bails-${animKey}`}
                initial={{ opacity: 0, y: 0 }}
                animate={{ opacity: [0, 1, 1, 0], y: -13 }}
                transition={{ delay: 0.68, duration: 0.85 }}
              >
                <line x1={CX - 6} y1="47" x2={CX - 17} y2="35" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" />
                <line x1={CX + 6} y1="47" x2={CX + 18} y2="34" stroke="#FF8A93" strokeWidth="2.2" strokeLinecap="round" />
              </motion.g>
            )}
          </AnimatePresence>
        </svg>
      </button>

      {/* Broadcast Bottom HUD Bar */}
      <div
        className="flex items-center justify-between gap-2 px-2.5 py-1.5 text-[11px]"
        style={{ background: 'rgba(4, 18, 28, 0.92)', color: '#F6F5F0' }}
      >
        <div className="flex min-w-0 items-center gap-2">
          <span
            className="inline-flex h-5 min-w-[20px] shrink-0 items-center justify-center rounded-md px-1 font-display text-[11px] font-extrabold"
            style={{ background: traj.badgeBg, color: traj.badgeFg }}
          >
            {traj.badgeText}
          </span>
          <span className="truncate font-semibold capitalize">{traj.caption}</span>
        </div>

        <button
          type="button"
          onClick={handleToggleWheel}
          className="inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[9.5px] font-bold uppercase tracking-wider transition hover:brightness-125"
          style={{
            background: showWheel ? 'rgba(185, 241, 47, 0.16)' : 'rgba(255, 255, 255, 0.1)',
            color: showWheel ? '#B9F12F' : '#CBD5E1',
          }}
          title={showWheel ? 'Hide recent shot trails' : 'Show wagon-wheel trails'}
          aria-pressed={showWheel}
        >
          {showWheel ? <Layers className="h-2.5 w-2.5" /> : <Eye className="h-2.5 w-2.5" />}
          {showWheel ? `Wheel${ghostTrajs.length ? ` · ${ghostTrajs.length + 1}` : ''}` : 'Single'}
        </button>
      </div>
    </div>
  );
}
