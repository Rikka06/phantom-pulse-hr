import React from 'react';

interface RansomTextProps {
  text: string;
  size?: number;
  inverted?: boolean;
  pulseBoost?: number;
  className?: string;
}

const ROTATIONS = [-6, 4, -4, 7, -5, 3, -7, 5, -3, 6];

/**
 * Renders Persona 5 signature ransom-note cutout typography where each glyph
 * sits in an individually rotated, high-contrast black/white/red tile.
 */
export const RansomText: React.FC<RansomTextProps> = ({
  text,
  size = 18,
  inverted = false,
  pulseBoost = 0,
  className,
}) => {
  const chars = Array.from(text);

  return (
    <span
      className={className ? `p5-ransom-line ${className}` : 'p5-ransom-line'}
      aria-label={text}
    >
      {chars.map((ch, idx) => {
        if (ch === ' ') {
          return <span key={`sp-${idx}`} className="p5-ransom-space" />;
        }

        const rot = ROTATIONS[idx % ROTATIONS.length] + (idx % 2 === 0 ? -pulseBoost : pulseBoost);
        const mod = idx % 5;
        let bg = '#0D0D0D';
        let fg = '#FFFFFF';

        if (inverted) {
          if (mod === 0 || mod === 3) {
            bg = '#FFFFFF';
            fg = '#0D0D0D';
          } else if (mod === 2) {
            bg = '#F4F11C';
            fg = '#0D0D0D';
          }
        } else if (mod === 1 || mod === 4) {
          bg = '#FFFFFF';
          fg = '#0D0D0D';
        } else if (mod === 3) {
          bg = '#D92323';
          fg = '#FFFFFF';
        }

        return (
          <span
            key={`${ch}-${idx}`}
            className="p5-ransom-char"
            style={{
              backgroundColor: bg,
              color: fg,
              fontSize: `${size + (idx % 3 === 0 ? 2 : 0)}px`,
              transform: `rotate(${rot.toFixed(1)}deg) translateY(${idx % 2 === 0 ? -1 : 1}px)`,
            }}
          >
            {ch}
          </span>
        );
      })}
    </span>
  );
};

interface JaggedStarburstProps {
  accent: string;
  pulse: number;
  rotationDeg: number;
}

function buildStarburstPath(
  cx: number,
  cy: number,
  points: number,
  outerR: number,
  innerR: number,
  jitterSeed: number
): string {
  const total = points * 2;
  const coords: string[] = [];
  for (let i = 0; i < total; i += 1) {
    const angle = (Math.PI * 2 * i) / total - Math.PI / 2;
    const isOuter = i % 2 === 0;
    const variance = Math.sin(i * 2.7 + jitterSeed) * (isOuter ? 24 : 14);
    const r = (isOuter ? outerR : innerR) + variance;
    const x = cx + Math.cos(angle) * r;
    const y = cy + Math.sin(angle) * r;
    coords.push(`${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`);
  }
  return `${coords.join(' ')} Z`;
}

const OUTER_BURST_PATH = buildStarburstPath(260, 260, 18, 245, 138, 1.3);
const MID_BURST_PATH = buildStarburstPath(260, 260, 16, 206, 118, 3.1);
const CORE_BURST_PATH = buildStarburstPath(260, 260, 14, 168, 96, 5.2);

export const JaggedStarburstSvg: React.FC<JaggedStarburstProps> = ({
  accent,
  pulse,
  rotationDeg,
}) => {
  const scale = 0.94 + pulse * 0.14;
  return (
    <svg
      className="p5-bg-starburst-svg"
      viewBox="0 0 520 520"
      style={{
        transform: `rotate(${rotationDeg.toFixed(1)}deg) scale(${scale.toFixed(3)})`,
      }}
      aria-hidden="true"
    >
      <path d={OUTER_BURST_PATH} fill="#0D0D0D" stroke="#FFFFFF" strokeWidth="5" />
      <path d={MID_BURST_PATH} fill={accent} stroke="#0D0D0D" strokeWidth="4" />
      <path d={CORE_BURST_PATH} fill="#0D0D0D" stroke="#FFFFFF" strokeWidth="3.5" />
    </svg>
  );
};

/**
 * Pure-SVG Phantom Thieves top-hat & winged masquerade mask emblem.
 */
export const PhantomEmblemSvg: React.FC<{
  className?: string;
  accent?: string;
  width?: number;
  height?: number;
}> = ({ className, accent = '#D92323', width, height }) => (
  <svg
    className={className}
    width={width}
    height={height}
    viewBox="0 0 180 140"
    fill="none"
    aria-hidden="true"
  >
    {/* Flame crest */}
    <path
      d="M90 6 L112 28 L138 14 L128 46 L160 44 L132 72 L152 96 L114 96 L90 132 L66 96 L28 96 L48 72 L20 44 L52 46 L42 14 L68 28 Z"
      fill={accent}
      stroke="#0D0D0D"
      strokeWidth="6"
      strokeLinejoin="miter"
    />
    {/* Top Hat crown & tilted brim */}
    <path
      d="M58 24 L118 18 L126 60 L54 66 Z"
      fill="#0D0D0D"
      stroke="#FFFFFF"
      strokeWidth="4"
      strokeLinejoin="miter"
    />
    <path
      d="M62 49 L123 44 L125 56 L60 61 Z"
      fill={accent}
    />
    <path
      d="M34 65 L146 53 L148 63 L36 75 Z"
      fill="#0D0D0D"
      stroke="#FFFFFF"
      strokeWidth="3.5"
    />
    {/* Winged Joker Mask */}
    <path
      d="M32 78 L72 72 L90 86 L108 72 L148 78 L132 106 L104 102 L90 118 L76 102 L48 106 Z"
      fill="#FFFFFF"
      stroke="#0D0D0D"
      strokeWidth="5"
      strokeLinejoin="miter"
    />
    {/* Sharp Eyeholes */}
    <path d="M54 84 L80 88 L72 98 L49 95 Z" fill="#0D0D0D" />
    <path d="M126 84 L100 88 L108 98 L131 95 Z" fill="#0D0D0D" />
    {/* Nose ridge */}
    <path d="M87 88 L93 88 L90 105 Z" fill="#0D0D0D" />
  </svg>
);

export const PhantomMaskIcon: React.FC<{ slot: string }> = ({ slot }) => {
  if (slot === 'mona') {
    return (
      <svg viewBox="0 0 48 48" className="p5-mask-icon-svg" aria-hidden="true">
        <path
          d="M8 10 L18 18 L30 18 L40 10 L41 34 L24 42 L7 34 Z"
          fill="#0D0D0D"
          stroke="#FFFFFF"
          strokeWidth="2.5"
        />
        <ellipse cx="17" cy="27" rx="5.5" ry="4.5" fill="#21C1F9" stroke="#FFFFFF" strokeWidth="1.5" />
        <ellipse cx="31" cy="27" rx="5.5" ry="4.5" fill="#21C1F9" stroke="#FFFFFF" strokeWidth="1.5" />
        <path d="M21 34 L27 34 L24 38 Z" fill="#F4F11C" />
      </svg>
    );
  }
  if (slot === 'crow') {
    return (
      <svg viewBox="0 0 48 48" className="p5-mask-icon-svg" aria-hidden="true">
        <path
          d="M6 20 L18 14 L24 38 L30 14 L42 20 L34 32 L24 42 L14 32 Z"
          fill="#D92323"
          stroke="#FFFFFF"
          strokeWidth="2.5"
        />
        <path d="M12 22 L21 25 L16 29 Z" fill="#0D0D0D" />
        <path d="M36 22 L27 25 L32 29 Z" fill="#0D0D0D" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 48 48" className="p5-mask-icon-svg" aria-hidden="true">
      <path
        d="M5 17 L18 14 L24 23 L30 14 L43 17 L35 33 L24 39 L13 33 Z"
        fill="#FFFFFF"
        stroke="#0D0D0D"
        strokeWidth="2.5"
      />
      <path d="M12 21 L21 24 L18 29 L11 27 Z" fill="#0D0D0D" />
      <path d="M36 21 L27 24 L30 29 L37 27 Z" fill="#0D0D0D" />
    </svg>
  );
};

export const P5StarSvg: React.FC<{
  size: number;
  fill: string;
  stroke?: string;
  style?: React.CSSProperties;
}> = ({ size, fill, stroke = '#0D0D0D', style }) => (
  <svg
    className="p5-float-star"
    width={size}
    height={size}
    viewBox="0 0 40 40"
    style={style}
    aria-hidden="true"
  >
    <path
      d="M20 2 L24.5 14 L38 14.5 L27 22.5 L31 36 L20 28 L9 36 L13 22.5 L2 14.5 L15.5 14 Z"
      fill={fill}
      stroke={stroke}
      strokeWidth="2.4"
      strokeLinejoin="miter"
    />
  </svg>
);

export const P5WaveformSvg: React.FC<{
  history: number[];
  pulse: number;
  accent: string;
}> = ({ history, pulse, accent }) => {
  const sample = history.slice(-26);
  const points =
    sample.length > 1
      ? sample
          .map((val, idx) => {
            const x = (idx / (sample.length - 1)) * 280;
            const norm = Math.min(1, Math.max(0, (val - 50) / 140));
            const spike = idx === sample.length - 2 ? pulse * 11 : 0;
            const y = 30 - norm * 18 - spike + (idx % 2 === 0 ? 1.5 : -1.5);
            return `${x.toFixed(1)},${Math.max(4, Math.min(34, y)).toFixed(1)}`;
          })
          .join(' ')
      : '0,20 70,20 140,14 210,22 280,18';

  return (
    <svg viewBox="0 0 280 38" width="100%" height="32" preserveAspectRatio="none" aria-hidden="true">
      <polyline
        fill="none"
        stroke="#FFFFFF"
        strokeWidth="5"
        strokeLinejoin="miter"
        points={points}
        opacity="0.24"
      />
      <polyline
        fill="none"
        stroke={accent}
        strokeWidth="3"
        strokeLinejoin="miter"
        points={points}
      />
      <polyline
        fill="none"
        stroke="#FFFFFF"
        strokeWidth="1.4"
        strokeLinejoin="miter"
        points={points}
      />
    </svg>
  );
};
