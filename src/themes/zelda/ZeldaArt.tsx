import { useEffect, useId, useRef } from 'react';

/**
 * BOTW / TOTK Heart container supporting quarter steps (0..4) and temporary golden hearts.
 */
export function ZeldaHeartSvg({
  quarters,
  isYellow,
  size = 22,
  pulse = 0,
}: {
  quarters: number; // 0..4
  isYellow?: boolean;
  size?: number;
  pulse?: number;
}) {
  const uid = useId().replace(/:/g, '');
  const clipId = `zl-hq-${uid}`;

  const q = Math.max(0, Math.min(4, Math.round(quarters)));
  const fillMain = isYellow ? '#FFEB3B' : '#E53935';
  const fillDeep = isYellow ? '#FFC107' : '#B71C1C';
  const glint = isYellow ? '#FFFDE7' : '#FFCDD2';
  const outline = isYellow ? '#7A5600' : '#3E0B0B';

  const d =
    'M12 21.6 C12 21.6 2 14.8 2 7.8 C2 4.4 4.7 2 7.8 2 C9.8 2 11.2 3.1 12 4.6 C12.8 3.1 14.2 2 16.2 2 C19.3 2 22 4.4 22 7.8 C22 14.8 12 21.6 12 21.6 Z';

  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      style={{
        transform: q > 0 ? `scale(${(1 + pulse * 0.08).toFixed(3)})` : undefined,
        transition: 'transform 0.08s linear',
      }}
      aria-hidden="true"
    >
      <defs>
        <clipPath id={clipId}>
          {q === 4 && <rect x="0" y="0" width="24" height="24" />}
          {q === 3 && <path d="M0,0 H24 V12 H12 V24 H0 Z" />}
          {q === 2 && <rect x="0" y="0" width="12" height="24" />}
          {q === 1 && <rect x="0" y="0" width="12" height="12" />}
        </clipPath>
      </defs>

      {/* Empty container */}
      <path d={d} fill="rgba(12, 18, 30, 0.78)" stroke={outline} strokeWidth="2.1" />

      {/* Active fill clipped to quarter resolution */}
      {q > 0 && (
        <g clipPath={`url(#${clipId})`}>
          <path d={d} fill={fillMain} />
          <path d="M12 21.6 C12 21.6 22 14.8 22 7.8 L12 7.8 Z" fill={fillDeep} opacity="0.45" />
          <path
            d="M5.4 6.6 C5.8 5.1 7.1 4.2 8.5 4.2"
            fill="none"
            stroke={glint}
            strokeWidth="1.9"
            strokeLinecap="round"
          />
        </g>
      )}

      {/* Crisp top border */}
      <path d={d} fill="none" stroke="#111827" strokeWidth="1.3" />
    </svg>
  );
}

/**
 * BOTW / TOTK Concentric Stamina Wheel (#40B56B inner + #FFD700 outer Endura ring).
 */
export function ConcentricStaminaWheel({
  staminaRatio, // 0..1
  enduraRatio, // 0..1 (yellow outer extra ring)
  warningRed,
  bloodMoon,
  beatPhase,
  pulse,
}: {
  staminaRatio: number;
  enduraRatio: number;
  warningRed: boolean;
  bloodMoon: boolean;
  beatPhase: number;
  pulse: number;
}) {
  const cx = 140;
  const cy = 140;
  const innerR = 96;
  const outerR = 116;
  const innerCirc = 2 * Math.PI * innerR;
  const outerCirc = 2 * Math.PI * outerR;

  const clampedStamina = Math.max(0.06, Math.min(1, staminaRatio));
  const clampedEndura = Math.max(0, Math.min(1, enduraRatio));

  const innerColor = bloodMoon
    ? '#FF2A2A'
    : warningRed
      ? pulse > 0.35
        ? '#FF3B30'
        : '#F97316'
      : '#40B56B';

  const innerStrokeGlow = bloodMoon
    ? 'rgba(255, 42, 42, 0.55)'
    : warningRed
      ? 'rgba(249, 115, 22, 0.5)'
      : 'rgba(64, 181, 107, 0.45)';

  const dialRotation = beatPhase * 360;

  return (
    <svg viewBox="0 0 280 280" width="100%" height="100%" aria-hidden="true">
      {/* Translucent Sheikah backdrop disc */}
      <circle
        cx={cx}
        cy={cy}
        r={innerR - 14}
        fill="rgba(11, 19, 34, 0.72)"
        stroke={bloodMoon ? 'rgba(255, 42, 42, 0.45)' : 'rgba(0, 240, 255, 0.35)'}
        strokeWidth="1.5"
      />

      {/* Rotating Sheikah tick marks */}
      <g transform={`rotate(${dialRotation.toFixed(1)} ${cx} ${cy})`} opacity={0.45 + pulse * 0.4}>
        {Array.from({ length: 12 }).map((_, i) => {
          const deg = i * 30;
          return (
            <line
              key={i}
              x1={cx}
              y1={cy - innerR + 18}
              x2={cx}
              y2={cy - innerR + 24}
              stroke={bloodMoon ? '#FF6B6B' : '#00F0FF'}
              strokeWidth="1.8"
              transform={`rotate(${deg} ${cx} ${cy})`}
            />
          );
        })}
      </g>

      {/* Outer Endura Ring Track (#FFD700) */}
      <circle
        cx={cx}
        cy={cy}
        r={outerR}
        fill="none"
        stroke="rgba(255, 215, 0, 0.14)"
        strokeWidth="10"
      />
      {clampedEndura > 0 && (
        <circle
          cx={cx}
          cy={cy}
          r={outerR}
          fill="none"
          stroke="#FFD700"
          strokeWidth={10 + pulse * 2}
          strokeDasharray={outerCirc}
          strokeDashoffset={outerCirc * (1 - clampedEndura)}
          strokeLinecap="butt"
          transform={`rotate(-90 ${cx} ${cy})`}
          style={{
            filter: 'drop-shadow(0 0 8px rgba(255, 215, 0, 0.65))',
          }}
        />
      )}

      {/* Inner Primary Stamina Ring Track (#147C32 / #40B56B) */}
      <circle
        cx={cx}
        cy={cy}
        r={innerR}
        fill="none"
        stroke="#0B1F16"
        strokeWidth="18"
      />
      <circle
        cx={cx}
        cy={cy}
        r={innerR}
        fill="none"
        stroke="#147C32"
        strokeWidth="16"
        opacity="0.35"
      />
      <circle
        cx={cx}
        cy={cy}
        r={innerR}
        fill="none"
        stroke={innerColor}
        strokeWidth={14 + pulse * 2.5}
        strokeDasharray={innerCirc}
        strokeDashoffset={innerCirc * (1 - clampedStamina)}
        transform={`rotate(-90 ${cx} ${cy})`}
        style={{
          filter: `drop-shadow(0 0 10px ${innerStrokeGlow})`,
          transition: 'stroke 0.2s ease',
        }}
      />

      {/* Classic BOTW Stamina Segment Dividers (5 wedges) */}
      {Array.from({ length: 5 }).map((_, i) => (
        <line
          key={i}
          x1={cx}
          y1={cy - outerR - 8}
          x2={cx}
          y2={cy - innerR + 12}
          stroke="#0B1322"
          strokeWidth="3"
          transform={`rotate(${i * 72} ${cx} ${cy})`}
        />
      ))}
    </svg>
  );
}

/**
 * Iconic Sheikah Eye crest SVG.
 */
export function SheikahEyeSvg({
  size = 28,
  bloodMoon = false,
  pulse = 0,
}: {
  size?: number;
  bloodMoon?: boolean;
  pulse?: number;
}) {
  const strokeColor = bloodMoon ? '#FF2A2A' : '#00F0FF';
  return (
    <svg
      viewBox="0 0 40 40"
      width={size}
      height={size}
      style={{
        filter: `drop-shadow(0 0 ${4 + pulse * 8}px ${strokeColor})`,
      }}
      aria-hidden="true"
    >
      {/* Top 3 eyelashes */}
      <line x1="20" y1="3" x2="20" y2="10" stroke={strokeColor} strokeWidth="2.4" strokeLinecap="round" />
      <line x1="9" y1="6" x2="13" y2="12" stroke={strokeColor} strokeWidth="2.4" strokeLinecap="round" />
      <line x1="31" y1="6" x2="27" y2="12" stroke={strokeColor} strokeWidth="2.4" strokeLinecap="round" />
      {/* Eye outline */}
      <path
        d="M5 20 Q20 9 35 20 Q20 31 5 20 Z"
        fill="rgba(0, 240, 255, 0.1)"
        stroke={strokeColor}
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      {/* Iris */}
      <circle cx="20" cy="20" r="4.5" fill={strokeColor} />
      <circle cx="20" cy="20" r="2" fill="#0B1322" />
      {/* Teardrop below */}
      <path
        d="M20 30 C18 33 17.5 35.2 20 37 C22.5 35.2 22 33 20 30 Z"
        fill={strokeColor}
      />
    </svg>
  );
}

export function SheikahAstrolabeSvg() {
  return (
    <svg viewBox="0 0 200 200" width="100%" height="100%" aria-hidden="true">
      <circle cx="100" cy="100" r="94" fill="none" stroke="#00F0FF" strokeWidth="1" strokeDasharray="6 4" />
      <circle cx="100" cy="100" r="76" fill="none" stroke="#FFD372" strokeWidth="1.2" />
      <circle cx="100" cy="100" r="56" fill="none" stroke="#00F0FF" strokeWidth="0.9" strokeDasharray="3 5" />
      <polygon
        points="100,14 174,142 26,142"
        fill="none"
        stroke="#FFD372"
        strokeWidth="1"
        opacity="0.7"
      />
      <polygon
        points="100,186 26,58 174,58"
        fill="none"
        stroke="#00F0FF"
        strokeWidth="0.9"
        opacity="0.6"
      />
    </svg>
  );
}

export function RuneIconSvg({ kind }: { kind: 'bomb' | 'magnesis' | 'stasis' | 'cryonis' }) {
  if (kind === 'bomb') {
    return (
      <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
        <circle cx="12" cy="14" r="6.5" fill="none" stroke="#00F0FF" strokeWidth="2" />
        <path d="M12 7.5 V4 M14 4 H10" stroke="#FFD372" strokeWidth="2" strokeLinecap="round" />
        <circle cx="12" cy="14" r="2.2" fill="#00F0FF" />
      </svg>
    );
  }
  if (kind === 'magnesis') {
    return (
      <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
        <path
          d="M7 6 V13 A5 5 0 0 0 17 13 V6"
          fill="none"
          stroke="#00F0FF"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        <line x1="7" y1="6" x2="7" y2="9" stroke="#FFD372" strokeWidth="2.6" />
        <line x1="17" y1="6" x2="17" y2="9" stroke="#FFD372" strokeWidth="2.6" />
      </svg>
    );
  }
  if (kind === 'stasis') {
    return (
      <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
        <polygon points="12,3 20,12 12,21 4,12" fill="none" stroke="#FFD372" strokeWidth="2" />
        <line x1="8" y1="12" x2="16" y2="12" stroke="#00F0FF" strokeWidth="2.2" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
      <rect x="7" y="5" width="10" height="14" fill="none" stroke="#00F0FF" strokeWidth="2" />
      <path d="M7 10 L17 10 M12 5 V19" stroke="#BAE6FD" strokeWidth="1.6" />
    </svg>
  );
}

interface AshParticle {
  x: number;
  y: number;
  r: number;
  vy: number;
  vx: number;
  alpha: number;
  phase: number;
}

/**
 * Rising Blood Moon crimson ash embers rendered on HTML5 Canvas.
 */
export function BloodMoonEmbersCanvas({ active }: { active: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !active) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      canvas.width = Math.max(1, Math.floor(canvas.clientWidth * dpr));
      canvas.height = Math.max(1, Math.floor(canvas.clientHeight * dpr));
    };
    resize();
    window.addEventListener('resize', resize);

    const particles: AshParticle[] = Array.from({ length: 48 }, () => ({
      x: Math.random(),
      y: Math.random(),
      r: 1.5 + Math.random() * 3,
      vy: 0.09 + Math.random() * 0.16,
      vx: (Math.random() - 0.5) * 0.04,
      alpha: 0.4 + Math.random() * 0.6,
      phase: Math.random() * Math.PI * 2,
    }));

    let lastT = performance.now();
    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - lastT) / 1000);
      lastT = now;

      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      for (const p of particles) {
        p.y -= p.vy * dt;
        p.x += (p.vx + Math.sin(now * 0.002 + p.phase) * 0.025) * dt;
        if (p.y < -0.05) {
          p.y = 1.05;
          p.x = Math.random();
        }
        if (p.x < -0.05) p.x = 1.05;
        if (p.x > 1.05) p.x = -0.05;

        const px = p.x * w;
        const py = p.y * h;
        const radius = p.r * dpr;

        ctx.beginPath();
        ctx.arc(px, py, radius * 2.2, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(255, 42, 42, ${(p.alpha * 0.25).toFixed(2)})`;
        ctx.fill();

        ctx.beginPath();
        ctx.arc(px, py, radius, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(255, 168, 120, ${p.alpha.toFixed(2)})`;
        ctx.fill();
      }

      rafId = window.requestAnimationFrame(frame);
    };

    rafId = window.requestAnimationFrame(frame);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [active]);

  if (!active) return null;
  return <canvas ref={canvasRef} className="zl-ash-canvas" aria-hidden="true" />;
}
