import { useEffect, useRef } from 'react';
import type { HeartRateTelemetry } from '../../core/types';

interface BiomonitorCanvasProps {
  telemetry: HeartRateTelemetry;
  traceColor: string;
  glitchLevel: number;
  isRelicMalfunction: boolean;
  isSandevistan: boolean;
}

/**
 * Pure-code Canvas Trauma Team Biomonitor arterial waveform.
 * Draws a real-time scrolling trace with optional RGB chromatic channel split
 * (during Relic malfunctions) or cyan/yellow afterimage echoes (Sandevistan).
 */
export function BiomonitorCanvas({
  telemetry,
  traceColor,
  glitchLevel,
  isRelicMalfunction,
  isSandevistan,
}: BiomonitorCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stateRef = useRef({
    telemetry,
    traceColor,
    glitchLevel,
    isRelicMalfunction,
    isSandevistan,
  });

  stateRef.current = {
    telemetry,
    traceColor,
    glitchLevel,
    isRelicMalfunction,
    isSandevistan,
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const SAMPLE_COUNT = 220;
    const buffer = new Float32Array(SAMPLE_COUNT);
    let writeAcc = 0;
    let lastTime = performance.now();
    let rafId = 0;

    const drawTrace = (
      w: number,
      h: number,
      dpr: number,
      color: string,
      offsetX: number,
      offsetY: number,
      alpha: number,
      lineWidth: number
    ) => {
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = color;
      ctx.lineWidth = lineWidth * dpr;
      ctx.lineCap = 'square';
      ctx.lineJoin = 'miter';

      const midY = h * 0.68;
      const amp = h * 0.52;

      ctx.beginPath();
      for (let i = 0; i < SAMPLE_COUNT; i++) {
        const x = (i / (SAMPLE_COUNT - 1)) * w + offsetX;
        const y = midY - buffer[i] * amp + offsetY;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.restore();
    };

    const frame = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      const {
        telemetry: tel,
        traceColor: color,
        glitchLevel: glitch,
        isRelicMalfunction: relicFail,
        isSandevistan: sandy,
      } = stateRef.current;

      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const targetW = Math.max(200, Math.round(rect.width * dpr));
      const targetH = Math.max(60, Math.round(rect.height * dpr));

      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      const w = canvas.width;
      const h = canvas.height;

      if (!tel.isPaused) {
        writeAcc += dt * 75;
        const shiftCount = Math.floor(writeAcc);
        if (shiftCount > 0) {
          writeAcc -= shiftCount;
          const steps = Math.min(SAMPLE_COUNT, shiftCount);
          buffer.copyWithin(0, steps);
          for (let s = SAMPLE_COUNT - steps; s < SAMPLE_COUNT; s++) {
            const jitter =
              relicFail && Math.sin(now * 0.09 + s) > 0.45
                ? (Math.random() - 0.5) * 0.35
                : 0;
            const val = Math.max(
              -0.25,
              Math.min(1.08, tel.pulse * (0.78 + tel.intensity * 0.25) + jitter)
            );
            buffer[s] = val;
          }
        }
      }

      ctx.clearRect(0, 0, w, h);

      // Subtle tech grid
      ctx.strokeStyle = 'rgba(0, 240, 255, 0.09)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      const stepX = w / 12;
      const stepY = h / 4;
      for (let gx = stepX; gx < w; gx += stepX) {
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, h);
      }
      for (let gy = stepY; gy < h; gy += stepY) {
        ctx.moveTo(0, gy);
        ctx.lineTo(w, gy);
      }
      ctx.stroke();

      // Sandevistan multi-hue afterimage trails
      if (sandy) {
        drawTrace(w, h, dpr, '#FCEE0A', -10 * dpr, -3 * dpr, 0.42, 1.8);
        drawTrace(w, h, dpr, '#00F0FF', -5 * dpr, 2 * dpr, 0.56, 2);
      }

      // Chromatic aberration split during Relic malfunction or high glitch
      const splitPx = relicFail
        ? (2.5 + glitch * 5.5) * dpr
        : tel.intensity * glitch * 2.2 * dpr;
      if (splitPx > 0.6) {
        const wobble = Math.sin(now * 0.04) * splitPx;
        drawTrace(w, h, dpr, '#FF003C', -wobble, 0, 0.58, 1.8);
        drawTrace(w, h, dpr, '#00F0FF', wobble, 0, 0.58, 1.8);
      }

      // Main luminous trace
      drawTrace(w, h, dpr, color, 0, 0, 0.96, 2.3);

      // Leading tip node
      const tipY = h * 0.68 - buffer[SAMPLE_COUNT - 1] * (h * 0.52);
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(w - 3 * dpr, tipY, (2.4 + tel.pulse * 1.4) * dpr, 0, Math.PI * 2);
      ctx.fill();

      rafId = window.requestAnimationFrame(frame);
    };

    rafId = window.requestAnimationFrame(frame);
    return () => window.cancelAnimationFrame(rafId);
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="cp-bio-canvas"
      aria-label="Trauma Team Biomonitor waveform"
    />
  );
}
