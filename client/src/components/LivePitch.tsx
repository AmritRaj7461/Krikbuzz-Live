import { motion } from 'framer-motion';
import { RotateCcw } from 'lucide-react';
import { useState } from 'react';
import type { BallEvent } from '../types';

interface LivePitchProps {
  ball: BallEvent | null;
}

function getTrajectory(ball: BallEvent | null): {
  path: string;
  color: string;
  endX: number;
  endY: number;
  caption: string;
} {
  if (!ball) {
    return {
      path: 'M 140 120 Q 140 90 140 62',
      color: '#B9F12F',
      endX: 140,
      endY: 62,
      caption: 'Waiting for delivery…',
    };
  }

  // Deterministic angle from seq so shots feel alive across the wagon wheel
  const seed = (ball.seq * 53) % 100;
  const leftSide = seed % 2 === 0;

  if (ball.wicket) {
    return {
      path: 'M 140 118 Q 142 84 140 50',
      color: '#FF5A5F',
      endX: 140,
      endY: 50,
      caption: `OUT! ${ball.batter.split(' ')[0]} ${ball.wicketType ?? 'out'}`,
    };
  }
  if (ball.runs === 6) {
    const endX = leftSide ? 24 + (seed % 34) : 222 + (seed % 34);
    const endY = 14 + (seed % 26);
    return {
      path: `M 140 56 Q ${leftSide ? 75 : 205} 8 ${endX} ${endY}`,
      color: '#B9F12F',
      endX,
      endY,
      caption: `SIX over the rope! (${ball.batter.split(' ')[0]})`,
    };
  }
  if (ball.runs === 4) {
    const endX = leftSide ? 32 + (seed % 26) : 222 + (seed % 26);
    const endY = 58 + (seed % 46);
    return {
      path: `M 140 56 Q ${leftSide ? 86 : 194} 64 ${endX} ${endY}`,
      color: '#34D399',
      endX,
      endY,
      caption: `FOUR to the fence! (${ball.batter.split(' ')[0]})`,
    };
  }
  if (ball.extraType === 'wide') {
    const endX = leftSide ? 110 : 170;
    return {
      path: `M 140 118 Q ${leftSide ? 124 : 156} 82 ${endX} 48`,
      color: '#FFB340',
      endX,
      endY: 48,
      caption: 'Wide outside the line',
    };
  }
  if (ball.extraType === 'noball') {
    return {
      path: 'M 140 124 Q 146 86 140 52',
      color: '#FFB340',
      endX: 140,
      endY: 52,
      caption: 'No-ball! Free hit next',
    };
  }
  if (ball.runs >= 1) {
    const endX = leftSide ? 80 + (seed % 30) : 170 + (seed % 30);
    const endY = 60 + (seed % 40);
    return {
      path: `M 140 56 L ${endX} ${endY}`,
      color: '#DCE6EE',
      endX,
      endY,
      caption: `${ball.runs} run${ball.runs > 1 ? 's' : ''} worked into the gap`,
    };
  }
  return {
    path: 'M 140 118 L 140 60',
    color: '#B1C5D4',
    endX: 140,
    endY: 60,
    caption: 'Dot ball — tight line',
  };
}

/**
 * Interactive SVG stadium & 22-yard pitch visual reacting live to every delivery.
 * Click/tap to replay the last shot or wicket trajectory animation!
 */
export function LivePitch({ ball }: LivePitchProps) {
  const [replayTick, setReplayTick] = useState(0);
  const traj = getTrajectory(ball);
  const animKey = `${ball?.seq ?? 0}-${replayTick}`;

  return (
    <button
      type="button"
      onClick={() => setReplayTick((t) => t + 1)}
      className="group relative block w-full max-w-full overflow-hidden rounded-2xl text-left transition hover:brightness-105"
      style={{
        background: '#061F15',
        boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.08)',
      }}
      title="Tap to replay last ball trajectory"
      aria-label={`Live pitch visual: ${traj.caption}. Click to replay animation.`}
    >
      <svg
        viewBox="0 0 280 144"
        preserveAspectRatio="xMidYMid meet"
        className="block aspect-[280/144] w-full max-w-full"
        role="img"
        aria-hidden="true"
      >
        <defs>
          <radialGradient id="turfGlow" cx="50%" cy="50%" r="55%">
            <stop offset="0%" stopColor="#14533C" />
            <stop offset="70%" stopColor="#0C3D2E" />
            <stop offset="100%" stopColor="#082820" />
          </radialGradient>
        </defs>

        {/* Stadium surround */}
        <rect width="280" height="144" fill="#061D2B" />

        {/* Cricket oval + mowed stripes */}
        <ellipse cx="140" cy="72" rx="126" ry="62" fill="url(#turfGlow)" stroke="rgba(242,240,233,0.45)" strokeWidth="1.5" />
        {[48, 84, 120, 156, 192, 228].map((x) => (
          <line key={x} x1={x} y1="14" x2={x} y2="130" stroke="rgba(255,255,255,0.035)" strokeWidth="10" />
        ))}

        {/* 30-yard inner circle */}
        <ellipse cx="140" cy="72" rx="68" ry="38" fill="none" stroke="rgba(242,240,233,0.35)" strokeWidth="1.1" strokeDasharray="4 4" />

        {/* 22-yard pitch strip */}
        <rect x="129" y="42" width="22" height="62" rx="2" fill="#C9A87C" opacity="0.92" />
        <line x1="126" y1="50" x2="154" y2="50" stroke="#F6F5F0" strokeWidth="1.2" />
        <line x1="126" y1="96" x2="154" y2="96" stroke="#F6F5F0" strokeWidth="1.2" />

        {/* Stumps (top = striker, bottom = bowler) */}
        {[136, 140, 144].map((x) => (
          <circle key={`t-${x}`} cx={x} cy="46" r="1.3" fill="#F6F5F0" />
        ))}
        {[136, 140, 144].map((x) => (
          <circle key={`b-${x}`} cx={x} cy="100" r="1.3" fill="#F6F5F0" />
        ))}

        {/* Animated trajectory line */}
        <motion.path
          key={`path-${animKey}`}
          d={traj.path}
          fill="none"
          stroke={traj.color}
          strokeWidth={ball?.runs === 6 || ball?.runs === 4 || ball?.wicket ? 3 : 2}
          strokeLinecap="round"
          initial={{ pathLength: 0, opacity: 0.4 }}
          animate={{ pathLength: 1, opacity: 1 }}
          transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
        />

        {/* Animated ball landing ring */}
        <motion.circle
          key={`ring-${animKey}`}
          cx={traj.endX}
          cy={traj.endY}
          r="9"
          fill="none"
          stroke={traj.color}
          strokeWidth="1.8"
          initial={{ scale: 0.3, opacity: 0 }}
          animate={{ scale: [0.3, 1.4, 1], opacity: [0, 0.9, 0.4] }}
          transition={{ delay: 0.45, duration: 0.5 }}
        />
        <motion.circle
          key={`dot-${animKey}`}
          cx={traj.endX}
          cy={traj.endY}
          r="4"
          fill={traj.color}
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          transition={{ delay: 0.45, duration: 0.2 }}
        />

        {/* Wicket shattered bails effect */}
        {ball?.wicket && (
          <motion.g
            key={`bails-${animKey}`}
            initial={{ opacity: 0, y: 0 }}
            animate={{ opacity: [0, 1, 0], y: -12 }}
            transition={{ delay: 0.45, duration: 0.8 }}
          >
            <line x1="132" y1="42" x2="124" y2="32" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" />
            <line x1="148" y1="42" x2="156" y2="31" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" />
          </motion.g>
        )}
      </svg>

      {/* Bottom caption bar */}
      <div
        className="flex items-center justify-between gap-2 px-2.5 py-1.5 text-[11px]"
        style={{ background: 'rgba(5, 26, 40, 0.85)', color: '#F6F5F0' }}
      >
        <span className="truncate font-semibold">{traj.caption}</span>
        <span className="inline-flex shrink-0 items-center gap-1 text-[10px] text-[#DCE6EE] opacity-80 group-hover:opacity-100">
          <RotateCcw className="h-3 w-3" /> Replay
        </span>
      </div>
    </button>
  );
}
