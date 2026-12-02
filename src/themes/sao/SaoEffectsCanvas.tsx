import React, { useEffect, useRef } from 'react';

export type SaoFxMode = 'starburst' | 'shatter' | 'slash';

export interface SaoFxTrigger {
  id: number;
  mode: SaoFxMode;
  x?: number;
  y?: number;
}

interface SlashSegment {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  color: string;
  startMs: number;
  lifeMs: number;
  width: number;
}

interface SparkParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  life: number;
  maxLife: number;
  size: number;
}

interface PolygonShard {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vRot: number;
  tilt: number;
  vTilt: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
}

interface SaoEffectsCanvasProps {
  trigger: SaoFxTrigger | null;
}

/**
 * Pure HTML5 Canvas overlay rendering SAO 16-hit Starburst Stream dual-blade trails
 * and Aincrad 3D translucent polygon-shard shatter effects at 60fps.
 */
export const SaoEffectsCanvas: React.FC<SaoEffectsCanvasProps> = ({ trigger }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const dimsRef = useRef({ width: 800, height: 600, dpr: 1 });
  const stateRef = useRef<{
    slashes: SlashSegment[];
    sparks: SparkParticle[];
    shards: PolygonShard[];
    rafId: number | null;
    lastTime: number;
  }>({
    slashes: [],
    sparks: [],
    shards: [],
    rafId: null,
    lastTime: 0,
  });

  useEffect(() => {
    if (!trigger) return;
    const canvas = canvasRef.current;
    if (!canvas) return;

    const width = canvas.clientWidth || window.innerWidth;
    const height = canvas.clientHeight || window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    dimsRef.current = { width, height, dpr };
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);

    const cx = (trigger.x ?? 0.5) * width;
    const cy = (trigger.y ?? 0.5) * height;
    const now = performance.now();

    const st = stateRef.current;

    if (trigger.mode === 'starburst' || trigger.mode === 'slash') {
      const hitCount = trigger.mode === 'starburst' ? 16 : 2;
      const strideMs = trigger.mode === 'starburst' ? 88 : 65;

      for (let i = 0; i < hitCount; i += 1) {
        const angle =
          i === hitCount - 1 && hitCount === 16
            ? -Math.PI / 6
            : ((i * 2.39996 + Math.random() * 0.4) % (Math.PI * 2));
        const len =
          trigger.mode === 'starburst'
            ? Math.min(width, height) * (0.46 + Math.random() * 0.34)
            : Math.min(width, height) * 0.3;
        const jx = (Math.random() - 0.5) * (trigger.mode === 'starburst' ? width * 0.28 : 40);
        const jy = (Math.random() - 0.5) * (trigger.mode === 'starburst' ? height * 0.26 : 40);
        const ox = cx + jx;
        const oy = cy + jy;
        const dx = Math.cos(angle) * len * 0.5;
        const dy = Math.sin(angle) * len * 0.5;

        const color =
          i % 3 === 0 ? '#00F0FF' : i % 3 === 1 ? '#E74C3C' : '#A4F3FF';

        st.slashes.push({
          x1: ox - dx,
          y1: oy - dy,
          x2: ox + dx,
          y2: oy + dy,
          color,
          startMs: now + i * strideMs,
          lifeMs: 420,
          width: i === 15 ? 8 : 4.5,
        });

        for (let s = 0; s < 5; s += 1) {
          const sa = Math.random() * Math.PI * 2;
          const spd = 120 + Math.random() * 280;
          st.sparks.push({
            x: ox,
            y: oy,
            vx: Math.cos(sa) * spd,
            vy: Math.sin(sa) * spd,
            color,
            life: 0.45 + Math.random() * 0.35,
            maxLife: 0.8,
            size: 2 + Math.random() * 2.5,
          });
        }
      }
    } else if (trigger.mode === 'shatter') {
      const count = 42;
      for (let i = 0; i < count; i += 1) {
        const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.25;
        const dist = 16 + Math.random() * 90;
        const speed = 130 + Math.random() * 320;
        const palette = ['#00F0FF', '#A4F3FF', '#E74C3C', '#FFFFFF'];
        st.shards.push({
          x: cx + Math.cos(angle) * dist,
          y: cy + Math.sin(angle) * dist,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 60,
          rot: Math.random() * Math.PI * 2,
          vRot: (Math.random() - 0.5) * 6,
          tilt: Math.random() * Math.PI,
          vTilt: 3 + Math.random() * 5,
          size: 14 + Math.random() * 22,
          color: palette[i % palette.length],
          life: 1.9 + Math.random() * 0.6,
          maxLife: 2.5,
        });
      }
    }

    const step = (ts: number) => {
      const dt = st.lastTime ? Math.min(0.05, (ts - st.lastTime) / 1000) : 0.016;
      st.lastTime = ts;

      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const { width: w, height: h, dpr: activeDpr } = dimsRef.current;
      ctx.save();
      ctx.scale(activeDpr, activeDpr);
      ctx.clearRect(0, 0, w, h);

      // Draw Slashes
      st.slashes = st.slashes.filter((seg) => ts <= seg.startMs + seg.lifeMs);
      for (const seg of st.slashes) {
        if (ts < seg.startMs) continue;
        const progress = (ts - seg.startMs) / seg.lifeMs;
        const alpha = Math.max(0, 1 - progress);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.strokeStyle = seg.color;
        ctx.shadowColor = seg.color;
        ctx.shadowBlur = 18;
        ctx.lineWidth = seg.width * (1 - progress * 0.5);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(seg.x1, seg.y1);
        ctx.lineTo(seg.x2, seg.y2);
        ctx.stroke();

        // White hot core
        ctx.strokeStyle = '#FFFFFF';
        ctx.shadowBlur = 0;
        ctx.lineWidth = Math.max(1, seg.width * 0.38 * (1 - progress * 0.5));
        ctx.beginPath();
        ctx.moveTo(seg.x1, seg.y1);
        ctx.lineTo(seg.x2, seg.y2);
        ctx.stroke();
        ctx.restore();
      }

      // Draw Sparks
      st.sparks = st.sparks.filter((sp) => sp.life > 0);
      for (const sp of st.sparks) {
        sp.life -= dt;
        sp.x += sp.vx * dt;
        sp.y += sp.vy * dt;
        sp.vx *= 0.96;
        sp.vy *= 0.96;
        const alpha = Math.max(0, sp.life / sp.maxLife);
        ctx.fillStyle = sp.color;
        ctx.globalAlpha = alpha;
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, sp.size, 0, Math.PI * 2);
        ctx.fill();
      }

      // Draw 3D Polygon Shatter Shards
      st.shards = st.shards.filter((sh) => sh.life > 0);
      for (const sh of st.shards) {
        sh.life -= dt;
        sh.x += sh.vx * dt;
        sh.y += sh.vy * dt;
        sh.vy += 120 * dt;
        sh.rot += sh.vRot * dt;
        sh.tilt += sh.vTilt * dt;

        const alpha = Math.max(0, Math.min(0.85, sh.life / sh.maxLife));
        const scaleX = Math.cos(sh.tilt);
        ctx.save();
        ctx.translate(sh.x, sh.y);
        ctx.rotate(sh.rot);
        ctx.scale(scaleX, 1);
        ctx.globalAlpha = alpha * 0.55;
        ctx.fillStyle = sh.color;
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.moveTo(0, -sh.size);
        ctx.lineTo(sh.size * 0.85, sh.size * 0.65);
        ctx.lineTo(-sh.size * 0.78, sh.size * 0.45);
        ctx.closePath();
        ctx.fill();
        ctx.globalAlpha = alpha * 0.9;
        ctx.stroke();
        ctx.restore();
      }

      ctx.restore();

      if (st.slashes.length > 0 || st.sparks.length > 0 || st.shards.length > 0) {
        st.rafId = window.requestAnimationFrame(step);
      } else {
        st.rafId = null;
        st.lastTime = 0;
        ctx.clearRect(0, 0, canvas.width, canvas.height);
      }
    };

    if (st.rafId === null) {
      st.rafId = window.requestAnimationFrame(step);
    }
  }, [trigger]);

  useEffect(() => {
    const st = stateRef.current;
    return () => {
      if (st.rafId !== null) {
        window.cancelAnimationFrame(st.rafId);
      }
    };
  }, []);

  return <canvas ref={canvasRef} className="sao-fx-canvas" aria-hidden="true" />;
};
