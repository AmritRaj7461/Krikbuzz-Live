import type { BallEvent } from '../../types';

export interface Trajectory {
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

export const CX = 150;
export const CY = 78;
export const RX = 132;
export const RY = 64;
export const STRIKER_Y = 50;
export const BOWLER_Y = 104;

// Subtle fielding ring positions around the 30-yard oval & outfield
export const FIELDERS: ReadonlyArray<[number, number]> = [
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

export function getTrajectory(ball: BallEvent | null): Trajectory {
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
