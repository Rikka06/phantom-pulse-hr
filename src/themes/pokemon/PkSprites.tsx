import React from 'react';
import type { HeartRateZone } from '../../core/types';

export type BallKind = 'pokeball' | 'greatball' | 'ultraball' | 'masterball';

interface PokeBallSvgProps {
  kind: BallKind;
  size?: number;
  className?: string;
}

export const PokeBallSvg: React.FC<PokeBallSvgProps> = ({
  kind,
  size = 64,
  className,
}) => {
  const topFill =
    kind === 'greatball'
      ? '#2C7CE6'
      : kind === 'ultraball'
        ? '#2F343D'
        : kind === 'masterball'
          ? '#7B34B8'
          : '#E83030';

  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 80 80"
      aria-hidden="true"
    >
      {/* Shadow */}
      <ellipse cx="40" cy="72" rx="22" ry="5" fill="rgba(0,0,0,0.22)" />
      {/* Outer Shell */}
      <circle cx="40" cy="38" r="30" fill="#FFFFFF" stroke="#283038" strokeWidth="4" />
      {/* Top Hemisphere */}
      <path d="M10 38 A30 30 0 0 1 70 38 Z" fill={topFill} stroke="#283038" strokeWidth="4" />

      {/* Great Ball red stripes */}
      {kind === 'greatball' && (
        <>
          <path d="M19 20 L29 29 L24 33 L15 24 Z" fill="#E83030" />
          <path d="M61 20 L51 29 L56 33 L65 24 Z" fill="#E83030" />
        </>
      )}

      {/* Ultra Ball gold H-band */}
      {kind === 'ultraball' && (
        <path
          d="M23 13 L23 30 L32 30 L32 18 M57 13 L57 30 L48 30 L48 18"
          fill="none"
          stroke="#F8D030"
          strokeWidth="5"
          strokeLinecap="square"
        />
      )}

      {/* Master Ball pink bumps & M */}
      {kind === 'masterball' && (
        <>
          <circle cx="22" cy="21" r="6" fill="#EE4899" stroke="#283038" strokeWidth="2" />
          <circle cx="58" cy="21" r="6" fill="#EE4899" stroke="#283038" strokeWidth="2" />
          <path
            d="M32 27 L35 17 L40 23 L45 17 L48 27"
            fill="none"
            stroke="#FFFFFF"
            strokeWidth="2.8"
            strokeLinejoin="round"
          />
        </>
      )}

      {/* Highlight crescent */}
      <ellipse
        cx="27"
        cy="23"
        rx="6"
        ry="3.2"
        transform="rotate(-28 27 23)"
        fill="rgba(255,255,255,0.45)"
      />

      {/* Equator band */}
      <rect x="9" y="34" width="62" height="8" fill="#283038" />
      {/* Center button */}
      <circle cx="40" cy="38" r="10" fill="#FFFFFF" stroke="#283038" strokeWidth="3.8" />
      <circle cx="40" cy="38" r="5" fill="#E8EEF2" stroke="#283038" strokeWidth="1.8" />
    </svg>
  );
};

interface PixelHeartMonProps {
  zone: HeartRateZone;
  pulse: number;
  size?: number;
}

/**
 * Pure-SVG 14x12 pixel-grid Pulse-Mon companion sprite reacting to BPM zone and cardiac pulse.
 */
export const PixelHeartMonSvg: React.FC<PixelHeartMonProps> = ({
  zone,
  pulse,
  size = 92,
}) => {
  const bodyColor =
    zone === 'rest'
      ? '#64B5F6'
      : zone === 'normal'
        ? '#48E068'
        : zone === 'elevated'
          ? '#F8D030'
          : zone === 'high'
            ? '#F08030'
            : '#F83800';

  const shadeColor =
    zone === 'rest'
      ? '#3979B8'
      : zone === 'normal'
        ? '#2A9D48'
        : zone === 'elevated'
          ? '#C89818'
          : zone === 'high'
            ? '#B84C14'
            : '#A01800';

  const scaleY = 1 + pulse * 0.1;
  const scaleX = 1 - pulse * 0.04;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      shapeRendering="crispEdges"
      style={{
        transform: `scale(${scaleX.toFixed(3)}, ${scaleY.toFixed(3)})`,
        transformOrigin: '50% 90%',
      }}
      aria-hidden="true"
    >
      {/* Ears / Crest */}
      <rect x="3" y="2" width="2" height="2" fill="#283038" />
      <rect x="11" y="2" width="2" height="2" fill="#283038" />
      <rect x="3" y="3" width="2" height="1" fill="#F8D030" />
      <rect x="11" y="3" width="2" height="1" fill="#F8D030" />

      {/* Outline */}
      <rect x="4" y="4" width="3" height="1" fill="#283038" />
      <rect x="9" y="4" width="3" height="1" fill="#283038" />
      <rect x="2" y="5" width="12" height="6" fill="#283038" />
      <rect x="3" y="11" width="10" height="2" fill="#283038" />
      <rect x="5" y="13" width="6" height="1" fill="#283038" />

      {/* Main Body */}
      <rect x="4" y="5" width="3" height="1" fill={bodyColor} />
      <rect x="9" y="5" width="3" height="1" fill={bodyColor} />
      <rect x="3" y="6" width="10" height="5" fill={bodyColor} />
      <rect x="4" y="11" width="8" height="1" fill={shadeColor} />
      <rect x="5" y="12" width="6" height="1" fill={shadeColor} />

      {/* Pixel Glint */}
      <rect x="4" y="6" width="2" height="1" fill="#FFFFFF" />

      {/* Eyes */}
      {zone === 'rest' ? (
        <>
          <rect x="5" y="8" width="2" height="1" fill="#283038" />
          <rect x="9" y="8" width="2" height="1" fill="#283038" />
        </>
      ) : (
        <>
          <rect x="5" y="7" width="1" height="2" fill="#283038" />
          <rect x="10" y="7" width="1" height="2" fill="#283038" />
          <rect x="5" y="7" width="1" height="1" fill="#FFFFFF" />
          <rect x="10" y="7" width="1" height="1" fill="#FFFFFF" />
        </>
      )}

      {/* Electric Cheeks */}
      <rect x="3" y="9" width="2" height="1" fill="#FF5555" />
      <rect x="11" y="9" width="2" height="1" fill="#FF5555" />

      {/* Mouth / Pulse core */}
      <rect x="7" y="9" width="2" height="1" fill="#FFFFFF" />

      {/* Feet */}
      <rect x="4" y="14" width="2" height="1" fill="#283038" />
      <rect x="10" y="14" width="2" height="1" fill="#283038" />
    </svg>
  );
};

export const CaptureStarSvg: React.FC<{ delayMs?: number }> = ({ delayMs = 0 }) => (
  <svg
    width="18"
    height="18"
    viewBox="0 0 24 24"
    style={{ animationDelay: `${delayMs}ms` }}
    aria-hidden="true"
  >
    <path
      d="M12 2 L14.8 8.6 L22 9.2 L16.5 13.8 L18.2 21 L12 17 L5.8 21 L7.5 13.8 L2 9.2 L9.2 8.6 Z"
      fill="#FFEF03"
      stroke="#283038"
      strokeWidth="2"
    />
  </svg>
);
