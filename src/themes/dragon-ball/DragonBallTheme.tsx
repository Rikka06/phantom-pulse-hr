import { useEffect, useMemo, useRef, useState } from 'react';
import type { HeartRateZone, ThemeRenderProps } from '../../core/types';
import './styles.css';

interface TransformationStage {
  id: string;
  label: string;
  sublabel: string;
  scouterColor: string;
  auraPrimary: string;
  auraSecondary: string;
  auraCore: string;
  sparkColor: string;
}

const STAGES_BY_ZONE: Record<HeartRateZone, TransformationStage> = {
  rest: {
    id: 'BASE',
    label: 'BASE FORM',
    sublabel: '常态压制',
    scouterColor: '#00FF66',
    auraPrimary: '#00FF66',
    auraSecondary: '#33FF00',
    auraCore: '#CCFFDD',
    sparkColor: '#00FF66',
  },
  normal: {
    id: 'KAIOKEN',
    label: 'KAIOKEN ×3',
    sublabel: '界王拳',
    scouterColor: '#FF1A1A',
    auraPrimary: '#FF2A2A',
    auraSecondary: '#FF7700',
    auraCore: '#FFD6C9',
    sparkColor: '#FF4D4D',
  },
  elevated: {
    id: 'SSJ',
    label: 'SUPER SAIYAN',
    sublabel: '超级赛亚人',
    scouterColor: '#FFE800',
    auraPrimary: '#FFE800',
    auraSecondary: '#FF9900',
    auraCore: '#FFFFA8',
    sparkColor: '#00E1FF',
  },
  high: {
    id: 'SSJ_BLUE',
    label: 'SSJ BLUE',
    sublabel: '超赛神蓝',
    scouterColor: '#00E1FF',
    auraPrimary: '#00E1FF',
    auraSecondary: '#2563EB',
    auraCore: '#E0F7FF',
    sparkColor: '#FFFFA8',
  },
  critical: {
    id: 'UI',
    label: 'ULTRA INSTINCT',
    sublabel: '自在极意功',
    scouterColor: '#E2E8F0',
    auraPrimary: '#E2E8F0',
    auraSecondary: '#94A3B8',
    auraCore: '#FFFFFF',
    sparkColor: '#A5F3FC',
  },
};

const LENS_COLOR_MAP: Record<string, string> = {
  green: '#00FF66',
  red: '#FF1A1A',
  magenta: '#CC00FF',
};

function computePowerLevel(bpm: number, pulse: number, overloadFactor: number): number {
  const norm = Math.max(0, (bpm - 40) / 170);
  const base = 320 * Math.exp(3.85 * Math.pow(norm, 0.92));
  const pulseBoost = 1 + pulse * 0.045;
  const overloadBoost = overloadFactor > 0 ? 1 + overloadFactor * 9.5 : 1;
  return Math.round(base * pulseBoost * overloadBoost);
}

interface KiParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
}

export function DragonBallTheme({
  telemetry,
  options,
  interaction,
  isMobile,
  isHudHidden,
  chromaKey,
  triggerFunAction,
}: ThemeRenderProps) {
  const lensOption = String(options.scouterLens ?? 'auto');
  const auraDensity = typeof options.auraDensity === 'number' ? options.auraDensity : 1.0;
  const showAlienGlyphs = options.showAlienGlyphs !== false;

  const [burstEndMs, setBurstEndMs] = useState<number>(0);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const lastInteractionIdRef = useRef<number>(0);

  useEffect(() => {
    if (!interaction || interaction.id === lastInteractionIdRef.current) return;
    lastInteractionIdRef.current = interaction.id;
    const now = Date.now();
    setNowMs(now);
    setBurstEndMs(now + 4400);
  }, [interaction]);

  const isOverloadActive = burstEndMs > nowMs;

  useEffect(() => {
    if (!isOverloadActive) return;
    let raf = 0;
    const tick = () => {
      const n = Date.now();
      setNowMs(n);
      if (n < burstEndMs) {
        raf = window.requestAnimationFrame(tick);
      }
    };
    raf = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(raf);
  }, [isOverloadActive, burstEndMs]);

  const stageMeta = isOverloadActive
    ? STAGES_BY_ZONE.elevated
    : STAGES_BY_ZONE[telemetry.zone];

  const scouterTintColor =
    lensOption === 'auto'
      ? stageMeta.scouterColor
      : LENS_COLOR_MAP[lensOption] ?? '#00FF66';

  const overloadProgress = isOverloadActive
    ? Math.max(0, Math.min(1, (burstEndMs - nowMs) / 4400))
    : 0;

  const powerLevel = useMemo(
    () => computePowerLevel(telemetry.smoothBpm, telemetry.pulse, overloadProgress),
    [telemetry.smoothBpm, telemetry.pulse, overloadProgress]
  );

  const isOver9000 = powerLevel >= 9000 || isOverloadActive;

  // Canvas Rising Ki Flames & Bio-Electric Lightning Sparks
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const telemetryRef = useRef(telemetry);
  telemetryRef.current = telemetry;
  const auraConfigRef = useRef({
    stageMeta,
    auraDensity,
    isOverloadActive,
  });
  auraConfigRef.current = { stageMeta, auraDensity, isOverloadActive };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const particles: KiParticle[] = [];
    let raf = 0;
    let lastTs = performance.now();

    const spawnParticle = (w: number, h: number, intensity: number): KiParticle => {
      const spreadX = w * (0.28 + intensity * 0.25);
      return {
        x: w * 0.5 + (Math.random() - 0.5) * spreadX,
        y: h * (0.62 + Math.random() * 0.36),
        vx: (Math.random() - 0.5) * 42,
        vy: -(110 + Math.random() * 210 + intensity * 160),
        size: 10 + Math.random() * 26,
        life: 0,
        maxLife: 0.45 + Math.random() * 0.65,
      };
    };

    const drawLightningBolt = (
      x1: number,
      y1: number,
      x2: number,
      y2: number,
      displacement: number,
      color: string,
      dpr: number
    ) => {
      const segments = 6;
      ctx.save();
      ctx.strokeStyle = color;
      ctx.shadowColor = color;
      ctx.shadowBlur = 10 * dpr;
      ctx.lineWidth = 1.8 * dpr;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      for (let i = 1; i < segments; i++) {
        const u = i / segments;
        const px = x1 + (x2 - x1) * u + (Math.random() - 0.5) * displacement;
        const py = y1 + (y2 - y1) * u + (Math.random() - 0.5) * displacement;
        ctx.lineTo(px, py);
      }
      ctx.lineTo(x2, y2);
      ctx.stroke();
      ctx.restore();
    };

    const renderFrame = (now: number) => {
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;

      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(200, Math.floor(rect.width * dpr));
      const h = Math.max(200, Math.floor(rect.height * dpr));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }

      const t = telemetryRef.current;
      const cfg = auraConfigRef.current;
      const effectiveIntensity = cfg.isOverloadActive
        ? 1.0
        : Math.max(0.18, t.intensity);

      ctx.clearRect(0, 0, w, h);

      // Central aura glow behind target lock
      const glowRadius = Math.min(w, h) * (0.3 + effectiveIntensity * 0.25 + t.pulse * 0.08);
      const grad = ctx.createRadialGradient(w * 0.5, h * 0.54, 4, w * 0.5, h * 0.54, glowRadius);
      grad.addColorStop(0, `${cfg.stageMeta.auraCore}55`);
      grad.addColorStop(0.45, `${cfg.stageMeta.auraPrimary}33`);
      grad.addColorStop(1, `${cfg.stageMeta.auraPrimary}00`);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      // Spawn rising Ki flame tongues
      const targetCount = Math.round(
        (16 + effectiveIntensity * 48 + t.pulse * 22) * cfg.auraDensity
      );
      while (particles.length < targetCount) {
        particles.push(spawnParticle(w, h, effectiveIntensity));
      }

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.life += dt;
        if (p.life >= p.maxLife) {
          particles.splice(i, 1);
          continue;
        }
        p.x += p.vx * dt;
        p.y += p.vy * dt * (1 + t.pulse * 0.45);
        const progress = p.life / p.maxLife;
        const alpha = (1 - progress) * (0.28 + effectiveIntensity * 0.35);
        const radiusX = p.size * dpr * (1 - progress * 0.5);
        const radiusY = radiusX * (2.2 + effectiveIntensity * 1.4);

        ctx.fillStyle =
          progress < 0.25
            ? cfg.stageMeta.auraCore
            : progress < 0.65
              ? cfg.stageMeta.auraPrimary
              : cfg.stageMeta.auraSecondary;
        ctx.globalAlpha = Math.max(0, Math.min(0.65, alpha));
        ctx.beginPath();
        ctx.ellipse(p.x, p.y, radiusX, radiusY, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // Bio-electric lightning sparks in SSJ / SSJ Blue / UI / Pulse peaks / Overload
      const shouldSpark =
        cfg.isOverloadActive ||
        t.zoneIndex >= 2 ||
        t.pulse > 0.58;
      if (shouldSpark) {
        const boltChance = cfg.isOverloadActive
          ? 0.88
          : 0.14 + effectiveIntensity * 0.35 + t.pulse * 0.35;
        if (Math.random() < boltChance) {
          const cx = w * 0.5;
          const cy = h * 0.5;
          const angle = Math.random() * Math.PI * 2;
          const rStart = Math.min(w, h) * 0.12;
          const rEnd = Math.min(w, h) * (0.28 + effectiveIntensity * 0.22);
          drawLightningBolt(
            cx + Math.cos(angle) * rStart,
            cy + Math.sin(angle) * rStart,
            cx + Math.cos(angle + (Math.random() - 0.5) * 0.45) * rEnd,
            cy + Math.sin(angle + (Math.random() - 0.5) * 0.45) * rEnd,
            26 * dpr,
            cfg.stageMeta.sparkColor,
            dpr
          );
        }
      }

      raf = window.requestAnimationFrame(renderFrame);
    };

    raf = window.requestAnimationFrame(renderFrame);
    return () => window.cancelAnimationFrame(raf);
  }, []);

  const bracketInset = Math.round(14 - telemetry.pulse * 8);
  const glyphPhaseShift = Math.floor(telemetry.beatCount % 4);

  const stageClass = [
    'db-stage',
    chromaKey !== 'none' ? 'is-chroma' : '',
    isMobile ? 'is-mobile' : '',
    isHudHidden ? 'is-hud-hidden' : '',
    isOverloadActive ? 'is-shattered' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div className={stageClass} style={{ color: scouterTintColor }}>
      {/* Translucent Scouter Visor Lens Tint */}
      <div
        className="db-visor-tint"
        style={{
          background:
            chromaKey === 'none'
              ? `radial-gradient(circle at 50% 50%, ${scouterTintColor}14 0%, ${scouterTintColor}28 72%, ${scouterTintColor}3D 100%)`
              : `radial-gradient(circle at 50% 50%, transparent 45%, ${scouterTintColor}1C 100%)`,
        }}
        aria-hidden="true"
      />

      {/* Rising Ki Flames & Electric Sparks Canvas */}
      <canvas ref={canvasRef} className="db-aura-canvas" aria-hidden="true" />
      <div className="db-scan-grid" aria-hidden="true" />

      {/* Left Curved Scouter Calibration Arc */}
      <svg
        className="db-arc-left"
        viewBox="0 0 110 500"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <path
          d="M 96 18 Q 14 250 96 482"
          fill="none"
          stroke={scouterTintColor}
          strokeWidth="2.4"
          strokeOpacity="0.85"
        />
        <path
          d="M 76 42 Q 24 250 76 458"
          fill="none"
          stroke={scouterTintColor}
          strokeWidth="1.2"
          strokeDasharray="6 6"
          strokeOpacity="0.55"
        />
        {Array.from({ length: 13 }, (_, idx) => {
          const y = 44 + idx * 34;
          const xCurve = 46 + Math.pow((idx - 6) / 6, 2) * 32;
          const activeTick = Math.round(telemetry.intensity * 12) >= 12 - idx;
          return (
            <g key={idx}>
              <line
                x1={xCurve}
                y1={y}
                x2={xCurve - (idx % 3 === 0 ? 18 : 10)}
                y2={y}
                stroke={scouterTintColor}
                strokeWidth={activeTick ? '2.4' : '1.1'}
                strokeOpacity={activeTick ? '0.95' : '0.35'}
              />
            </g>
          );
        })}
      </svg>

      {/* Right Curved Scouter Calibration Arc */}
      <svg
        className="db-arc-right"
        viewBox="0 0 110 500"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <path
          d="M 14 18 Q 96 250 14 482"
          fill="none"
          stroke={scouterTintColor}
          strokeWidth="2.4"
          strokeOpacity="0.85"
        />
        <path
          d="M 34 42 Q 86 250 34 458"
          fill="none"
          stroke={scouterTintColor}
          strokeWidth="1.2"
          strokeDasharray="6 6"
          strokeOpacity="0.55"
        />
        {Array.from({ length: 13 }, (_, idx) => {
          const y = 44 + idx * 34;
          const xCurve = 64 - Math.pow((idx - 6) / 6, 2) * 32;
          const activeTick = Math.round(telemetry.pulse * 12) >= Math.abs(idx - 6);
          return (
            <line
              key={idx}
              x1={xCurve}
              y1={y}
              x2={xCurve + (idx % 3 === 0 ? 18 : 10)}
              y2={y}
              stroke={scouterTintColor}
              strokeWidth={activeTick ? '2.5' : '1.1'}
              strokeOpacity={activeTick ? '0.95' : '0.38'}
            />
          );
        })}
      </svg>

      {/* Main Content */}
      <div className="db-content">
        <div className="db-top-strip">
          <div className="db-scouter-id">
            <span className="db-lock-dot" />
            <span>SCOUTER · TARGET LOCKED</span>
          </div>
          <span
            className="db-form-pill"
            style={{
              color: stageMeta.auraPrimary,
              borderColor: stageMeta.auraPrimary,
            }}
          >
            {stageMeta.label}
          </span>
        </div>

        {/* Center Target-Lock Crosshair & Power Level */}
        <div className="db-center-stage">
          <svg
            className="db-target-svg"
            viewBox="0 0 500 260"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            {/* Central locking circle */}
            <circle
              cx="250"
              cy="130"
              r={88 + telemetry.pulse * 12}
              fill="none"
              stroke={scouterTintColor}
              strokeWidth="1.4"
              strokeOpacity="0.4"
              strokeDasharray="10 6"
            />
            {/* Crosshair lines */}
            <line x1="8" y1="130" x2="72" y2="130" stroke={scouterTintColor} strokeWidth="1.5" strokeOpacity="0.7" />
            <line x1="428" y1="130" x2="492" y2="130" stroke={scouterTintColor} strokeWidth="1.5" strokeOpacity="0.7" />

            {/* Triangular Target-Lock Brackets (4 corners) */}
            <polygon
              points={`${bracketInset},${bracketInset} ${bracketInset + 26},${bracketInset} ${bracketInset},${bracketInset + 26}`}
              fill={scouterTintColor}
              fillOpacity="0.85"
            />
            <polygon
              points={`${500 - bracketInset},${bracketInset} ${500 - bracketInset - 26},${bracketInset} ${500 - bracketInset},${bracketInset + 26}`}
              fill={scouterTintColor}
              fillOpacity="0.85"
            />
            <polygon
              points={`${bracketInset},${260 - bracketInset} ${bracketInset + 26},${260 - bracketInset} ${bracketInset},${260 - bracketInset - 26}`}
              fill={scouterTintColor}
              fillOpacity="0.85"
            />
            <polygon
              points={`${500 - bracketInset},${260 - bracketInset} ${500 - bracketInset - 26},${260 - bracketInset} ${500 - bracketInset},${260 - bracketInset - 26}`}
              fill={scouterTintColor}
              fillOpacity="0.85"
            />
          </svg>

          <div className={`db-over-banner ${isOver9000 ? 'is-9000' : ''}`}>
            {isOverloadActive
              ? 'OVERLOAD!! > 9000!'
              : isOver9000
                ? "IT'S OVER 9000!"
                : 'SCANNING BIO-KI'}
          </div>

          <div className="db-power-label">POWER LEVEL / 戦闘力</div>

          <div
            className="db-power-value"
            style={{
              color: isOverloadActive ? '#FFE800' : stageMeta.auraPrimary,
              transform: `scale(${(1 + telemetry.pulse * 0.05).toFixed(3)})`,
            }}
          >
            {powerLevel.toLocaleString('en-US')}
          </div>

          <div className="db-bpm-row">
            <div className="db-bpm-chip">
              <strong>{telemetry.bpm}</strong>
              <span>BPM</span>
            </div>
            <div
              className="db-form-title"
              style={{
                color: stageMeta.auraPrimary,
                borderColor: stageMeta.auraPrimary,
              }}
            >
              {stageMeta.sublabel} · {stageMeta.id}
            </div>
          </div>
        </div>

        {/* Bottom Alien Glyphs & Action Trigger */}
        <div className="db-bottom-strip">
          <div className="db-glyph-stream">
            {showAlienGlyphs && (
              <svg
                className="db-glyph-svg"
                viewBox="0 0 120 20"
                aria-hidden="true"
              >
                {Array.from({ length: 6 }, (_, i) => {
                  const idx = (i + glyphPhaseShift) % 4;
                  const x = i * 20 + 2;
                  return (
                    <g key={i} transform={`translate(${x}, 2)`} stroke={scouterTintColor} strokeWidth="1.8" fill="none">
                      {idx === 0 && <path d="M0 14 L7 2 L14 14 M3 10 L11 10" />}
                      {idx === 1 && <path d="M2 2 L12 2 L12 14 L2 14 M7 2 L7 14" />}
                      {idx === 2 && <path d="M2 14 L2 2 L13 8 L2 14" />}
                      {idx === 3 && <path d="M2 3 L13 3 M7 3 L7 14 M2 14 L13 10" />}
                    </g>
                  );
                })}
              </svg>
            )}
            <span className="db-stats-text">
              DELTA {telemetry.deltaBpm >= 0 ? `+${telemetry.deltaBpm}` : telemetry.deltaBpm} · AVG {telemetry.avgBpm} · MAX {telemetry.maxBpm} BPM
            </span>
          </div>

          <button
            type="button"
            className="db-action-btn"
            onClick={(e) => {
              e.stopPropagation();
              triggerFunAction();
            }}
          >
            {isOverloadActive ? '过载爆气中!!' : '爆气 / 捏碎探测器'}
          </button>
        </div>
      </div>

      {/* SVG Scouter Glass-Crack Shatter Overlay on Fun Action */}
      {isOverloadActive && (
        <div className="db-shatter-overlay" aria-live="polite">
          <svg
            viewBox="0 0 1000 600"
            preserveAspectRatio="none"
            width="100%"
            height="100%"
            aria-hidden="true"
          >
            {/* Radial glass fracture spiderweb from upper-right lens impact */}
            <g stroke="#FFFFFF" strokeOpacity="0.92" fill="none">
              <path d="M680 220 L520 140 L340 90 L120 35" strokeWidth="2.8" />
              <path d="M680 220 L580 250 L410 310 L190 420 L30 510" strokeWidth="3.2" />
              <path d="M680 220 L740 110 L830 20" strokeWidth="2.5" />
              <path d="M680 220 L860 190 L985 160" strokeWidth="2.8" />
              <path d="M680 220 L820 350 L950 520" strokeWidth="3" />
              <path d="M680 220 L650 380 L610 560" strokeWidth="2.4" />
              <path d="M680 220 L480 205 L270 195 L80 215" strokeWidth="2" />
              <path d="M580 250 L540 340 L480 460" strokeWidth="1.7" />
              <path d="M520 140 L470 50" strokeWidth="1.6" />
              <path d="M740 110 L690 25" strokeWidth="1.6" />
              <path d="M820 350 L940 330" strokeWidth="1.7" />
            </g>
            {/* Concentric fracture rings */}
            <g stroke={scouterTintColor} strokeWidth="1.8" strokeOpacity="0.85" fill="none">
              <polygon points="680,170 735,205 715,270 645,270 625,205" />
              <polygon points="680,120 790,175 765,320 595,315 565,180" strokeOpacity="0.6" />
            </g>
            {/* Shattered translucent shard facets */}
            <polygon points="680,220 740,110 860,190" fill="#FFFFFF" fillOpacity="0.12" />
            <polygon points="680,220 580,250 650,380" fill="#FFE800" fillOpacity="0.14" />
          </svg>
          <div className="db-shatter-banner">
            POWER OVERLOAD · SCOUTER SHATTERED!
          </div>
        </div>
      )}
    </div>
  );
}
