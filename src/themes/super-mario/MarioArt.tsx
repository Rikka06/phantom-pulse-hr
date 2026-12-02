import type { HeartRateZone } from '../../core/types';

export type RewardKind = 'coin' | '1up' | 'starman';

const WEDGE_COLORS = [
  '#E52521', // 1 - Red
  '#E52521', // 2 - Red
  '#FBD000', // 3 - Yellow
  '#FBD000', // 4 - Yellow
  '#43B047', // 5 - Green
  '#43B047', // 6 - Green
  '#049CD8', // 7 - Blue
  '#049CD8', // 8 - Blue
] as const;

const RAINBOW_PALETTE = [
  '#FFEF03',
  '#E52521',
  '#FF7A00',
  '#43B047',
  '#049CD8',
  '#A855F7',
  '#FF4D9D',
  '#00F0FF',
] as const;

function polarPoint(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function wedgePath(
  cx: number,
  cy: number,
  innerR: number,
  outerR: number,
  startDeg: number,
  endDeg: number
): string {
  const p1 = polarPoint(cx, cy, outerR, startDeg);
  const p2 = polarPoint(cx, cy, outerR, endDeg);
  const p3 = polarPoint(cx, cy, innerR, endDeg);
  const p4 = polarPoint(cx, cy, innerR, startDeg);
  return [
    `M ${p1.x.toFixed(2)} ${p1.y.toFixed(2)}`,
    `A ${outerR} ${outerR} 0 0 1 ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`,
    `L ${p3.x.toFixed(2)} ${p3.y.toFixed(2)}`,
    `A ${innerR} ${innerR} 0 0 0 ${p4.x.toFixed(2)} ${p4.y.toFixed(2)}`,
    'Z',
  ].join(' ');
}

/**
 * Mario 64 style 8-wedge circular Power Meter.
 * Wedges 1-2 Red, 3-4 Yellow, 5-6 Green, 7-8 Blue; pulses cleanly with beatPhase.
 */
export function Mario64PowerMeter({
  activeWedges,
  beatPhase,
  pulse,
  zone,
  starman,
  animateWedges,
}: {
  activeWedges: number;
  beatPhase: number;
  pulse: number;
  zone: HeartRateZone;
  starman: boolean;
  animateWedges: boolean;
}) {
  const cx = 110;
  const cy = 110;
  const innerR = 52;
  const outerR = 96;
  const phaseStep = Math.floor(beatPhase * 8);

  const coreTint = starman
    ? RAINBOW_PALETTE[phaseStep % RAINBOW_PALETTE.length]
    : zone === 'critical'
      ? '#E52521'
      : zone === 'high'
        ? '#FF7A00'
        : zone === 'elevated'
          ? '#FBD000'
          : zone === 'normal'
            ? '#43B047'
            : '#049CD8';

  return (
    <svg viewBox="0 0 220 220" width="100%" height="100%" aria-hidden="true">
      {/* Outer classic black & gold bezel */}
      <circle cx={cx} cy={cy} r={104} fill="#000000" />
      <circle cx={cx} cy={cy} r={100} fill="#1E293B" stroke="#FFFFFF" strokeWidth="2.5" />

      {Array.from({ length: 8 }).map((_, idx) => {
        const startDeg = idx * 45 + 2.5;
        const endDeg = (idx + 1) * 45 - 2.5;
        const isLit = starman || idx < activeWedges;
        const color = starman
          ? RAINBOW_PALETTE[(idx + phaseStep) % RAINBOW_PALETTE.length]
          : WEDGE_COLORS[idx];

        const waveOffset = animateWedges
          ? Math.max(0, Math.cos((beatPhase * 8 - idx) * 0.85)) * 0.5 + pulse * 0.5
          : pulse * 0.4;
        const wedgeOuter = isLit ? outerR + (animateWedges ? waveOffset * 4.5 : 0) : outerR - 2;

        return (
          <path
            key={idx}
            d={wedgePath(cx, cy, innerR, wedgeOuter, startDeg, endDeg)}
            fill={isLit ? color : '#2A3346'}
            stroke="#000000"
            strokeWidth="3"
            opacity={isLit ? 0.92 + waveOffset * 0.08 : 0.45}
          />
        );
      })}

      {/* Glossy top-left Mario 64 bevel arc */}
      <circle
        cx={cx}
        cy={cy}
        r={innerR}
        fill="#0E172A"
        stroke="#000000"
        strokeWidth="4"
      />
      <circle
        cx={cx}
        cy={cy}
        r={innerR - 4}
        fill="none"
        stroke={coreTint}
        strokeWidth="2.5"
        opacity={0.75 + pulse * 0.25}
      />
    </svg>
  );
}

/**
 * Super Mario Odyssey styled Heart Segment icon.
 */
export function OdysseyHeartSvg({
  filled,
  isBonus,
  pulse,
}: {
  filled: boolean;
  isBonus?: boolean;
  pulse: number;
}) {
  const fill = !filled ? '#273147' : isBonus ? '#FBD000' : '#E52521';
  const highlight = !filled ? '#475569' : isBonus ? '#FFF8B8' : '#FF8A80';

  return (
    <svg
      viewBox="0 0 28 26"
      width="24"
      height="22"
      style={{
        transform: filled ? `scale(${(1 + pulse * 0.1).toFixed(3)})` : undefined,
        transition: 'transform 0.08s linear',
      }}
      aria-hidden="true"
    >
      <path
        d="M14 24.2 C14 24.2 2.5 16.8 2.5 8.8 C2.5 4.9 5.5 2 9.1 2 C11.4 2 13.2 3.2 14 4.8 C14.8 3.2 16.6 2 18.9 2 C22.5 2 25.5 4.9 25.5 8.8 C25.5 16.8 14 24.2 14 24.2 Z"
        fill={fill}
        stroke="#000000"
        strokeWidth="2.4"
        strokeLinejoin="round"
      />
      <path
        d="M6.2 7.5 C6.7 5.7 8.1 4.8 9.6 4.8"
        fill="none"
        stroke={highlight}
        strokeWidth="2.1"
        strokeLinecap="round"
      />
    </svg>
  );
}

/**
 * Classic NES / SMB Question Mark Block (pure crisp pixel-grid SVG).
 */
export function PixelQuestionBlock({
  blinkPhase,
  empty,
}: {
  blinkPhase: number;
  empty?: boolean;
}) {
  const goldColors = ['#FBD000', '#FFA800', '#D97706', '#FFA800'] as const;
  const faceColor = empty ? '#9C6B30' : goldColors[blinkPhase % 4];
  const glyphColor = empty ? '#6B4518' : '#FFF6CC';

  return (
    <svg viewBox="0 0 16 16" width="100%" height="100%" shapeRendering="crispEdges" aria-hidden="true">
      {/* Outer black outline */}
      <rect x="0" y="0" width="16" height="16" fill="#000000" />
      {/* Inner main face */}
      <rect x="1" y="1" width="14" height="14" fill={faceColor} />
      {/* Top & left highlight */}
      <rect x="1" y="1" width="14" height="1" fill="#FFF2A6" opacity={empty ? 0.35 : 0.9} />
      <rect x="1" y="1" width="1" height="14" fill="#FFF2A6" opacity={empty ? 0.35 : 0.9} />
      {/* Bottom & right shade */}
      <rect x="1" y="14" width="14" height="1" fill="#8A3E00" />
      <rect x="14" y="1" width="1" height="14" fill="#8A3E00" />
      {/* Corner rivets */}
      <rect x="2" y="2" width="1" height="1" fill="#000000" />
      <rect x="13" y="2" width="1" height="1" fill="#000000" />
      <rect x="2" y="13" width="1" height="1" fill="#000000" />
      <rect x="13" y="13" width="1" height="1" fill="#000000" />
      {/* ? glyph with hard shadow */}
      {!empty && (
        <g>
          {/* Shadow */}
          <rect x="6" y="4" width="5" height="2" fill="#000000" />
          <rect x="5" y="5" width="2" height="2" fill="#000000" />
          <rect x="9" y="5" width="2" height="4" fill="#000000" />
          <rect x="7" y="8" width="3" height="2" fill="#000000" />
          <rect x="7" y="11" width="3" height="2" fill="#000000" />
          {/* Foreground ? */}
          <rect x="5" y="3" width="5" height="2" fill={glyphColor} />
          <rect x="4" y="4" width="2" height="2" fill={glyphColor} />
          <rect x="8" y="4" width="2" height="4" fill={glyphColor} />
          <rect x="6" y="7" width="3" height="2" fill={glyphColor} />
          <rect x="6" y="10" width="3" height="2" fill={glyphColor} />
        </g>
      )}
    </svg>
  );
}

/**
 * Pure pixel SVG Mario sprite (16x16 grid) supporting running stride and jumping pose.
 */
export function PixelMarioSprite({
  pose,
  starman,
}: {
  pose: 'runA' | 'runB' | 'jump';
  starman: boolean;
}) {
  const capRed = starman ? '#FFEF03' : '#E52521';
  const overallsBlue = starman ? '#00F0FF' : '#049CD8';
  const skin = '#FFCC99';
  const brown = '#6B3600';
  const glove = '#FFFFFF';
  const button = '#FBD000';

  return (
    <svg
      viewBox="0 0 16 16"
      width="76"
      height="76"
      shapeRendering="crispEdges"
      aria-hidden="true"
    >
      {/* Cap */}
      <rect x="5" y="1" width="6" height="1" fill={capRed} />
      <rect x="4" y="2" width="9" height="2" fill={capRed} />
      {/* Cap badge white dot */}
      <rect x="7" y="2" width="2" height="1" fill="#FFFFFF" />

      {/* Hair + Face */}
      <rect x="4" y="4" width="3" height="1" fill={brown} />
      <rect x="7" y="4" width="3" height="1" fill={skin} />
      <rect x="10" y="4" width="1" height="1" fill="#000000" />
      <rect x="11" y="4" width="1" height="1" fill={skin} />

      <rect x="3" y="5" width="2" height="2" fill={brown} />
      <rect x="5" y="5" width="1" height="2" fill={skin} />
      <rect x="6" y="5" width="1" height="1" fill={brown} />
      <rect x="7" y="5" width="3" height="2" fill={skin} />
      <rect x="10" y="5" width="1" height="1" fill="#000000" />
      <rect x="11" y="5" width="2" height="1" fill={skin} />

      <rect x="5" y="6" width="5" height="1" fill={skin} />
      <rect x="10" y="6" width="4" height="1" fill={skin} />

      {/* Moustache & Jaw */}
      <rect x="4" y="7" width="1" height="1" fill={brown} />
      <rect x="5" y="7" width="4" height="1" fill={skin} />
      <rect x="9" y="7" width="4" height="1" fill={brown} />
      <rect x="5" y="8" width="6" height="1" fill={skin} />

      {/* Torso / Shirt / Overalls */}
      {pose === 'jump' ? (
        <g>
          {/* Raised right fist hitting block */}
          <rect x="12" y="4" width="2" height="2" fill={glove} />
          <rect x="11" y="6" width="2" height="3" fill={capRed} />
          {/* Left arm out */}
          <rect x="2" y="9" width="2" height="2" fill={glove} />
          <rect x="3" y="9" width="2" height="2" fill={capRed} />
          {/* Shirt & Overalls */}
          <rect x="5" y="9" width="6" height="2" fill={capRed} />
          <rect x="6" y="9" width="1" height="3" fill={overallsBlue} />
          <rect x="9" y="9" width="1" height="3" fill={overallsBlue} />
          <rect x="5" y="11" width="6" height="2" fill={overallsBlue} />
          <rect x="6" y="11" width="1" height="1" fill={button} />
          <rect x="9" y="11" width="1" height="1" fill={button} />
          {/* Tucked jumping legs */}
          <rect x="4" y="13" width="3" height="2" fill={overallsBlue} />
          <rect x="9" y="12" width="3" height="2" fill={overallsBlue} />
          <rect x="3" y="14" width="2" height="2" fill={brown} />
          <rect x="11" y="13" width="3" height="2" fill={brown} />
        </g>
      ) : pose === 'runA' ? (
        <g>
          <rect x="3" y="9" width="3" height="2" fill={capRed} />
          <rect x="10" y="9" width="3" height="2" fill={capRed} />
          <rect x="2" y="11" width="2" height="2" fill={glove} />
          <rect x="12" y="10" width="2" height="2" fill={glove} />
          <rect x="5" y="9" width="6" height="2" fill={capRed} />
          <rect x="6" y="9" width="1" height="3" fill={overallsBlue} />
          <rect x="9" y="9" width="1" height="3" fill={overallsBlue} />
          <rect x="5" y="11" width="6" height="2" fill={overallsBlue} />
          <rect x="6" y="11" width="1" height="1" fill={button} />
          <rect x="9" y="11" width="1" height="1" fill={button} />
          {/* Stride apart */}
          <rect x="4" y="13" width="3" height="2" fill={overallsBlue} />
          <rect x="9" y="13" width="3" height="2" fill={overallsBlue} />
          <rect x="3" y="15" width="3" height="1" fill={brown} />
          <rect x="10" y="15" width="4" height="1" fill={brown} />
        </g>
      ) : (
        <g>
          <rect x="4" y="9" width="8" height="2" fill={capRed} />
          <rect x="4" y="11" width="2" height="2" fill={glove} />
          <rect x="11" y="11" width="2" height="2" fill={glove} />
          <rect x="6" y="9" width="1" height="3" fill={overallsBlue} />
          <rect x="9" y="9" width="1" height="3" fill={overallsBlue} />
          <rect x="5" y="11" width="6" height="2" fill={overallsBlue} />
          <rect x="6" y="11" width="1" height="1" fill={button} />
          <rect x="9" y="11" width="1" height="1" fill={button} />
          {/* Compact stride */}
          <rect x="5" y="13" width="3" height="2" fill={overallsBlue} />
          <rect x="8" y="13" width="3" height="2" fill={overallsBlue} />
          <rect x="5" y="15" width="3" height="1" fill={brown} />
          <rect x="9" y="15" width="3" height="1" fill={brown} />
        </g>
      )}
    </svg>
  );
}

export function PixelCoinIcon({ size = 18 }: { size?: number }) {
  return (
    <svg
      viewBox="0 0 12 16"
      width={Math.round(size * 0.75)}
      height={size}
      shapeRendering="crispEdges"
      className="sm-coin-spin"
      aria-hidden="true"
    >
      <rect x="3" y="0" width="6" height="1" fill="#000000" />
      <rect x="2" y="1" width="1" height="2" fill="#000000" />
      <rect x="9" y="1" width="1" height="2" fill="#000000" />
      <rect x="1" y="3" width="1" height="10" fill="#000000" />
      <rect x="10" y="3" width="1" height="10" fill="#000000" />
      <rect x="2" y="13" width="1" height="2" fill="#000000" />
      <rect x="9" y="13" width="1" height="2" fill="#000000" />
      <rect x="3" y="15" width="6" height="1" fill="#000000" />
      <rect x="3" y="1" width="6" height="14" fill="#FBD000" />
      <rect x="2" y="3" width="8" height="10" fill="#FBD000" />
      <rect x="5" y="3" width="2" height="10" fill="#FFF7A8" />
      <rect x="7" y="3" width="1" height="10" fill="#D97706" />
    </svg>
  );
}

export function PixelStarmanIcon({ size = 28 }: { size?: number }) {
  return (
    <svg viewBox="0 0 16 16" width={size} height={size} shapeRendering="crispEdges" aria-hidden="true">
      <polygon
        points="8,1 10,6 15,6 11,9.5 12.5,15 8,11.5 3.5,15 5,9.5 1,6 6,6"
        fill="#FFEF03"
        stroke="#000000"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
      <rect x="6" y="6" width="1.2" height="3" fill="#000000" />
      <rect x="8.8" y="6" width="1.2" height="3" fill="#000000" />
    </svg>
  );
}

export function PixelMushroomIcon({ size = 28 }: { size?: number }) {
  return (
    <svg viewBox="0 0 16 16" width={size} height={size} shapeRendering="crispEdges" aria-hidden="true">
      <rect x="4" y="1" width="8" height="2" fill="#000000" />
      <rect x="2" y="3" width="12" height="6" fill="#43B047" stroke="#000000" strokeWidth="1" />
      <rect x="5" y="3" width="2" height="2" fill="#FFFFFF" />
      <rect x="9" y="4" width="2" height="2" fill="#FFFFFF" />
      <rect x="3" y="5" width="1" height="2" fill="#FFFFFF" />
      <rect x="4" y="9" width="8" height="5" fill="#FFF3D6" stroke="#000000" strokeWidth="1" />
      <rect x="6" y="10" width="1" height="2" fill="#000000" />
      <rect x="9" y="10" width="1" height="2" fill="#000000" />
    </svg>
  );
}

export function PixelCloudSvg({ width = 104 }: { width?: number }) {
  return (
    <svg viewBox="0 0 24 12" width={width} height={width * 0.5} shapeRendering="crispEdges" aria-hidden="true">
      <rect x="6" y="2" width="12" height="8" fill="#FFFFFF" />
      <rect x="3" y="4" width="18" height="6" fill="#FFFFFF" />
      <rect x="1" y="6" width="22" height="4" fill="#FFFFFF" />
      <rect x="3" y="9" width="18" height="1" fill="#BAE6FD" />
      <rect x="7" y="4" width="1" height="2" fill="#000000" opacity="0.25" />
      <rect x="16" y="4" width="1" height="2" fill="#000000" opacity="0.25" />
    </svg>
  );
}

export function PixelPipeSvg() {
  return (
    <svg viewBox="0 0 24 32" width="100%" height="100%" shapeRendering="crispEdges" aria-hidden="true">
      <rect x="0" y="0" width="24" height="9" fill="#000000" />
      <rect x="1" y="1" width="22" height="7" fill="#43B047" />
      <rect x="2" y="1" width="4" height="7" fill="#8AE66E" />
      <rect x="18" y="1" width="4" height="7" fill="#1F6F24" />
      <rect x="2" y="9" width="20" height="23" fill="#000000" />
      <rect x="3" y="9" width="18" height="23" fill="#43B047" />
      <rect x="4" y="9" width="3" height="23" fill="#8AE66E" />
      <rect x="17" y="9" width="3" height="23" fill="#1F6F24" />
    </svg>
  );
}

export function KartItemIcon({ reward }: { reward: RewardKind }) {
  if (reward === 'starman') {
    return <PixelStarmanIcon size={26} />;
  }
  if (reward === '1up') {
    return <PixelMushroomIcon size={26} />;
  }
  return <PixelCoinIcon size={24} />;
}
