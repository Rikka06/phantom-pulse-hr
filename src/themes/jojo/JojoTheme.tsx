import { useEffect, useMemo, useRef, useState } from 'react';
import type { HeartRateTelemetry, HeartRateZone, ThemeRenderProps } from '../../core/types';
import './styles.css';

interface JojoPalette {
  bg: string;
  primary: string;
  secondary: string;
  radarFill: string;
  radarStroke: string;
  badgeText: string;
  glyphColor: string;
}

const PALETTES: Record<'pink-purple' | 'morioh' | 'gold-crimson', JojoPalette> = {
  'pink-purple': {
    bg: '#2D2854',
    primary: '#EB008B',
    secondary: '#F797D0',
    radarFill: '#30DEB0',
    radarStroke: '#30DECF',
    badgeText: '#FDFBF7',
    glyphColor: '#EB008B',
  },
  morioh: {
    bg: '#49485E',
    primary: '#30DEB0',
    secondary: '#FDE047',
    radarFill: '#EB008B',
    radarStroke: '#F797D0',
    badgeText: '#141224',
    glyphColor: '#FDE047',
  },
  'gold-crimson': {
    bg: '#1D1838',
    primary: '#D71820',
    secondary: '#B7A972',
    radarFill: '#B7A972',
    radarStroke: '#FDFBF7',
    badgeText: '#FDFBF7',
    glyphColor: '#D71820',
  },
};

function resolveAutoPalette(zone: HeartRateZone): JojoPalette {
  if (zone === 'high' || zone === 'critical') return PALETTES['gold-crimson'];
  if (zone === 'elevated') return PALETTES.morioh;
  return PALETTES['pink-purple'];
}

const STAND_META: Record<string, { name: string; cry: string }> = {
  star: { name: 'STAR PLATINUM', cry: 'オラオラオラ!' },
  world: { name: 'THE WORLD', cry: '無駄無駄無駄!' },
  experience: { name: 'GOLD EXPERIENCE', cry: '無駄無駄無駄!' },
};

const RADAR_AXES = [
  { key: 'power', label: '破壊力', sub: 'POWER', angleDeg: -90 },
  { key: 'speed', label: 'スピード', sub: 'SPEED', angleDeg: -30 },
  { key: 'range', label: '射程距離', sub: 'RANGE', angleDeg: 30 },
  { key: 'stamina', label: '持続力', sub: 'STAMINA', angleDeg: 90 },
  { key: 'precision', label: '精密動作性', sub: 'PRECISION', angleDeg: 150 },
  { key: 'potential', label: '成長性', sub: 'POTENTIAL', angleDeg: 210 },
] as const;

function scoreToRank(score: number): 'A' | 'B' | 'C' | 'D' | 'E' {
  if (score >= 4.25) return 'A';
  if (score >= 3.35) return 'B';
  if (score >= 2.45) return 'C';
  if (score >= 1.65) return 'D';
  return 'E';
}

function computeHrvStability(rrIntervalsMs: number[]): number {
  if (rrIntervalsMs.length < 2) return 0.72;
  const mean = rrIntervalsMs.reduce((acc, v) => acc + v, 0) / rrIntervalsMs.length;
  const variance =
    rrIntervalsMs.reduce((acc, v) => acc + (v - mean) * (v - mean), 0) / rrIntervalsMs.length;
  const sd = Math.sqrt(variance);
  // Lower beat-to-beat SD indicates steadier pacing; moderate HRV yields balanced score
  return Math.max(0.2, Math.min(1, 1 - sd / 140));
}

type JojoSpecialMode = 'none' | 'za-warudo' | 'tbc';

interface GlyphSpec {
  id: number;
  char: string;
  leftPct: number;
  topPct: number;
  sizePx: number;
  rotDeg: number;
  phaseOffset: number;
}

const GLYPHS: readonly GlyphSpec[] = [
  { id: 1, char: 'ゴ', leftPct: 6, topPct: 16, sizePx: 42, rotDeg: -14, phaseOffset: 0.1 },
  { id: 2, char: 'ゴ', leftPct: 14, topPct: 28, sizePx: 32, rotDeg: 8, phaseOffset: 0.35 },
  { id: 3, char: 'ド', leftPct: 86, topPct: 18, sizePx: 44, rotDeg: 12, phaseOffset: 0.55 },
  { id: 4, char: 'ゴ', leftPct: 89, topPct: 48, sizePx: 36, rotDeg: -10, phaseOffset: 0.75 },
  { id: 5, char: 'ド', leftPct: 79, topPct: 72, sizePx: 38, rotDeg: 16, phaseOffset: 0.2 },
  { id: 6, char: 'ゴ', leftPct: 7, topPct: 68, sizePx: 30, rotDeg: -18, phaseOffset: 0.85 },
];

export function JojoTheme({
  telemetry,
  options,
  interaction,
  isMobile,
  isHudHidden,
  chromaKey,
  triggerFunAction,
}: ThemeRenderProps) {
  const paletteOpt = String(options.paletteMode ?? 'auto');
  const standStyleKey = String(options.standStyle ?? 'star');
  const menacingDensity = typeof options.menacingDensity === 'number' ? options.menacingDensity : 2;

  const [specialMode, setSpecialMode] = useState<JojoSpecialMode>('none');
  const [specialKey, setSpecialKey] = useState<number>(0);
  const [frozenTelemetry, setFrozenTelemetry] = useState<HeartRateTelemetry | null>(null);
  const nextEventRef = useRef<'za-warudo' | 'tbc'>('za-warudo');
  const lastInteractionIdRef = useRef<number>(0);
  const telemetryRef = useRef<HeartRateTelemetry>(telemetry);
  telemetryRef.current = telemetry;

  useEffect(() => {
    if (!interaction || interaction.id === lastInteractionIdRef.current) return;
    lastInteractionIdRef.current = interaction.id;

    const chosen = nextEventRef.current;
    nextEventRef.current = chosen === 'za-warudo' ? 'tbc' : 'za-warudo';
    setSpecialMode(chosen);
    setSpecialKey((k) => k + 1);
    setFrozenTelemetry(telemetryRef.current);
  }, [interaction]);

  useEffect(() => {
    if (specialMode === 'none') return;
    const duration = specialMode === 'za-warudo' ? 3600 : 4000;
    const timer = window.setTimeout(() => {
      setSpecialMode('none');
      setFrozenTelemetry(null);
    }, duration);
    return () => window.clearTimeout(timer);
  }, [specialMode, specialKey]);

  const activeTelemetry = specialMode !== 'none' && frozenTelemetry ? frozenTelemetry : telemetry;

  const palette = useMemo(() => {
    if (paletteOpt === 'pink-purple' || paletteOpt === 'morioh' || paletteOpt === 'gold-crimson') {
      return PALETTES[paletteOpt];
    }
    return resolveAutoPalette(activeTelemetry.zone);
  }, [paletteOpt, activeTelemetry.zone]);

  const standInfo = STAND_META[standStyleKey] ?? STAND_META.star;

  // Dynamic 6-axis Stand Stat values (1.0 .. 5.0)
  const standScores = useMemo(() => {
    const t = activeTelemetry;
    const hrvStab = computeHrvStability(t.rrIntervalsMs);
    const pulseBoost = t.pulse * 0.45;

    const power = Math.min(5, Math.max(1.2, 1.8 + t.intensity * 2.9 + pulseBoost));
    const speed = Math.min(5, Math.max(1.3, 1.7 + t.intensity * 3.1 + pulseBoost * 1.1));
    const range = Math.min(
      5,
      Math.max(1.4, 2.4 + Math.min(1.5, Math.abs(t.deltaBpm) / 14) + t.intensity * 0.9)
    );
    const stamina = Math.min(5, Math.max(1.5, 2.2 + hrvStab * 1.9 + (1 - t.intensity * 0.35)));
    const precision = Math.min(5, Math.max(1.4, 2.0 + hrvStab * 2.4 + t.pulse * 0.25));
    const potential = Math.min(
      5,
      Math.max(1.6, 2.3 + Math.max(0, t.deltaBpm) / 12 + t.intensity * 1.4)
    );

    return [power, speed, range, stamina, precision, potential];
  }, [activeTelemetry]);

  const radarCenter = 175;
  const maxRadius = 104;

  const radarPolygonPoints = useMemo(() => {
    return RADAR_AXES.map((axis, idx) => {
      const rad = (axis.angleDeg * Math.PI) / 180;
      const r = (standScores[idx] / 5) * maxRadius;
      const x = radarCenter + Math.cos(rad) * r;
      const y = radarCenter + Math.sin(rad) * r;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    }).join(' ');
  }, [standScores]);

  const visibleGlyphs = useMemo(() => {
    const count = menacingDensity === 1 ? 3 : menacingDensity === 3 ? 6 : 4;
    return GLYPHS.slice(0, count);
  }, [menacingDensity]);

  const isTimeStopped = specialMode === 'za-warudo';
  const isSepiaFreeze = specialMode === 'tbc';

  const stageClass = [
    'jojo-stage',
    chromaKey !== 'none' ? 'is-chroma' : '',
    isMobile ? 'is-mobile' : '',
    isHudHidden ? 'is-hud-hidden' : '',
  ]
    .filter(Boolean)
    .join(' ');

  const innerClass = [
    'jojo-stage-inner',
    isSepiaFreeze ? 'is-sepia' : '',
    isTimeStopped && chromaKey !== 'none' ? 'is-inverted-hud' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div
      className={stageClass}
      style={{
        backgroundColor: chromaKey === 'none' ? palette.bg : 'transparent',
        color: palette.secondary,
      }}
    >
      <div className={innerClass}>
        {/* Pure CSS Pop-Art Halftone & Diagonal Accent */}
        {chromaKey === 'none' && (
          <>
            <div className="jojo-halftone-bg" style={{ color: palette.secondary }} aria-hidden="true" />
            <div
              className="jojo-diagonal-slash"
              style={{
                background: `linear-gradient(90deg, transparent 0%, ${palette.primary}55 48%, transparent 100%)`,
              }}
              aria-hidden="true"
            />
          </>
        )}

        {/* Floating Jittering Katakana Menacing Glyphs */}
        <div className="jojo-menacing-layer" aria-hidden="true">
          {visibleGlyphs.map((g) => {
            const jitterAmp = isTimeStopped || isSepiaFreeze ? 0 : 2 + activeTelemetry.intensity * 6;
            const wave = Math.sin((activeTelemetry.beatPhase + g.phaseOffset) * Math.PI * 2);
            const dx = wave * jitterAmp;
            const dy = Math.cos((activeTelemetry.beatPhase + g.phaseOffset) * Math.PI * 4) * jitterAmp * 0.7;
            const scale = 1 + activeTelemetry.pulse * (isTimeStopped ? 0 : 0.2);

            return (
              <span
                key={g.id}
                className="jojo-menacing-glyph"
                style={{
                  left: `${g.leftPct}%`,
                  top: `${g.topPct}%`,
                  fontSize: `${isMobile ? Math.round(g.sizePx * 0.75) : g.sizePx}px`,
                  color: palette.glyphColor,
                  transform: `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px) rotate(${g.rotDeg}deg) scale(${scale.toFixed(3)})`,
                }}
              >
                {g.char}
              </span>
            );
          })}
        </div>

        <div className="jojo-spread">
          {/* Top Stand Badge Row */}
          <div className="jojo-top-bar">
            <div
              className="jojo-comic-plate"
              style={{
                backgroundColor: palette.primary,
                color: palette.badgeText,
              }}
            >
              <span>STAND // {standInfo.name}</span>
            </div>
            <div
              className="jojo-comic-plate"
              style={{
                backgroundColor: palette.secondary,
                color: '#000000',
              }}
            >
              <span>{standInfo.cry}</span>
            </div>
          </div>

          {/* Asymmetrical Center Spread: Stand Hexagon Radar + Giant Pop BPM */}
          <div className="jojo-center-grid">
            <div className="jojo-radar-card">
              <svg
                className="jojo-radar-svg"
                viewBox="-16 -12 382 374"
                role="img"
                aria-label="Stand Parameter Hexagonal Radar Chart"
              >
                {/* Outer Circular JoJo Stat Disc */}
                <circle
                  cx={radarCenter}
                  cy={radarCenter}
                  r="128"
                  fill="#120F24"
                  fillOpacity="0.88"
                  stroke="#000000"
                  strokeWidth="4"
                />
                <circle
                  cx={radarCenter}
                  cy={radarCenter}
                  r="116"
                  fill="none"
                  stroke={palette.secondary}
                  strokeWidth="1.5"
                  strokeDasharray="4 5"
                />

                {/* Concentric A-E Hexagonal Rings */}
                {[0.2, 0.4, 0.6, 0.8, 1.0].map((factor, idx) => {
                  const pts = RADAR_AXES.map((axis) => {
                    const rad = (axis.angleDeg * Math.PI) / 180;
                    const r = factor * maxRadius;
                    return `${(radarCenter + Math.cos(rad) * r).toFixed(1)},${(radarCenter + Math.sin(rad) * r).toFixed(1)}`;
                  }).join(' ');
                  return (
                    <polygon
                      key={idx}
                      points={pts}
                      fill="none"
                      stroke="#FDFBF7"
                      strokeOpacity={idx === 4 ? 0.65 : 0.24}
                      strokeWidth={idx === 4 ? 1.8 : 1}
                    />
                  );
                })}

                {/* Axis Spokes */}
                {RADAR_AXES.map((axis) => {
                  const rad = (axis.angleDeg * Math.PI) / 180;
                  const x2 = radarCenter + Math.cos(rad) * maxRadius;
                  const y2 = radarCenter + Math.sin(rad) * maxRadius;
                  return (
                    <line
                      key={axis.key}
                      x1={radarCenter}
                      y1={radarCenter}
                      x2={x2}
                      y2={y2}
                      stroke="#FDFBF7"
                      strokeOpacity="0.32"
                      strokeWidth="1.2"
                    />
                  );
                })}

                {/* Ring Rank Markers (E..A along top spoke) */}
                {(['E', 'D', 'C', 'B', 'A'] as const).map((rank, i) => (
                  <text
                    key={rank}
                    x={radarCenter + 5}
                    y={radarCenter - (i + 1) * (maxRadius / 5) + 4}
                    fill="#FDFBF7"
                    fillOpacity="0.78"
                    fontSize="9"
                    fontWeight="900"
                  >
                    {rank}
                  </text>
                ))}

                {/* Dynamic Morphing Stand Parameter Polygon */}
                <polygon
                  points={radarPolygonPoints}
                  fill={palette.radarFill}
                  fillOpacity="0.58"
                  stroke={palette.radarStroke}
                  strokeWidth="3"
                  strokeLinejoin="round"
                />

                {/* Vertex Dots & Labels with A-E Rank */}
                {RADAR_AXES.map((axis, idx) => {
                  const rad = (axis.angleDeg * Math.PI) / 180;
                  const score = standScores[idx];
                  const r = (score / 5) * maxRadius;
                  const vx = radarCenter + Math.cos(rad) * r;
                  const vy = radarCenter + Math.sin(rad) * r;
                  const labelR = 148;
                  const lx = radarCenter + Math.cos(rad) * labelR;
                  const ly = radarCenter + Math.sin(rad) * labelR;
                  const rank = scoreToRank(score);

                  return (
                    <g key={axis.key}>
                      <circle cx={vx} cy={vy} r="4.5" fill="#FDFBF7" stroke="#000000" strokeWidth="1.6" />
                      <text
                        x={lx}
                        y={ly - 4}
                        textAnchor="middle"
                        fill="#FDFBF7"
                        fontSize="11"
                        fontWeight="900"
                      >
                        {axis.label}
                      </text>
                      <text
                        x={lx}
                        y={ly + 11}
                        textAnchor="middle"
                        fill={palette.radarStroke}
                        fontSize="13"
                        fontWeight="900"
                      >
                        {rank}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>

            <div className="jojo-bpm-panel">
              <div
                className="jojo-bpm-box"
                style={{
                  backgroundColor: palette.primary,
                }}
              >
                <span className="jojo-bpm-kicker" style={{ color: '#000000' }}>
                  CARDIAC STAND TELEMETRY
                </span>
                <div className="jojo-bpm-main">
                  <span
                    className="jojo-bpm-num"
                    style={{
                      transform: `scale(${(1 + activeTelemetry.pulse * 0.055).toFixed(3)})`,
                      display: 'inline-block',
                    }}
                  >
                    {activeTelemetry.bpm}
                  </span>
                  <span className="jojo-bpm-unit">BPM</span>
                </div>
              </div>

              <div className="jojo-stand-meta-row">
                <span
                  className="jojo-stat-pill"
                  style={{ backgroundColor: '#FDFBF7', color: '#000000' }}
                >
                  RANK {scoreToRank((standScores[0] + standScores[1]) / 2)}
                </span>
                <span
                  className="jojo-stat-pill"
                  style={{ backgroundColor: palette.radarFill, color: '#000000' }}
                >
                  DELTA {activeTelemetry.deltaBpm >= 0 ? `+${activeTelemetry.deltaBpm}` : activeTelemetry.deltaBpm}
                </span>
                <span
                  className="jojo-stat-pill"
                  style={{ backgroundColor: palette.secondary, color: '#000000' }}
                >
                  MAX {activeTelemetry.maxBpm}
                </span>
              </div>
            </div>
          </div>

          {/* Bottom Row: Iconic Split-Tone TO BE CONTINUED Arrow + Fun Action Trigger */}
          <div className="jojo-bottom-row">
            <button
              type="button"
              className={`jojo-tbc-btn ${isSepiaFreeze ? 'is-highlighted' : ''}`}
              onClick={(e) => {
                e.stopPropagation();
                nextEventRef.current = 'tbc';
                triggerFunAction();
              }}
              title="触发 To Be Continued 定格"
              aria-label="To Be Continued"
            >
              <svg className="jojo-tbc-svg" viewBox="0 0 280 56" aria-hidden="true">
                {/* Split-tone Left-Pointing Arrow */}
                <polygon
                  points="4,28 36,6 36,16 274,16 262,28"
                  fill="#FDFBF7"
                />
                <polygon
                  points="4,28 262,28 274,40 36,40 36,50"
                  fill="#D9C3A5"
                />
                <polygon
                  points="4,28 36,6 36,16 274,16 262,28 274,40 36,40 36,50"
                  fill="none"
                  stroke="#221B15"
                  strokeWidth="3.5"
                  strokeLinejoin="miter"
                />
                <text
                  x="148"
                  y="33"
                  textAnchor="middle"
                  fill="#221B15"
                  fontSize="18"
                  fontWeight="900"
                  fontStyle="italic"
                  letterSpacing="0.8"
                  fontFamily="Georgia, 'Times New Roman', serif"
                >
                  To Be Continued
                </text>
              </svg>
            </button>

            <button
              type="button"
              className="jojo-action-btn"
              style={{
                backgroundColor: palette.secondary,
                color: '#000000',
              }}
              onClick={(e) => {
                e.stopPropagation();
                triggerFunAction();
              }}
            >
              {isTimeStopped
                ? '時よ止まれ!!'
                : isSepiaFreeze
                  ? '未完待续...'
                  : 'THE WORLD / 未完待续'}
            </button>
          </div>
        </div>
      </div>

      {/* Sepia Freeze Overlay */}
      {isSepiaFreeze && <div className="jojo-sepia-tint" aria-hidden="true" />}

      {/* ZA WARUDO Time-Stop Shockwave & Stamp */}
      {isTimeStopped && (
        <>
          <div key={specialKey} className="jojo-zawarudo-wave" aria-hidden="true" />
          <div className="jojo-timestop-banner" aria-live="polite">
            ZA WARUDO! · 時よ止まれ！
          </div>
        </>
      )}
    </div>
  );
}
