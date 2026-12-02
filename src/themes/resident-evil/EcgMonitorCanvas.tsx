import { useEffect, useRef } from 'react';
import type { HeartRateTelemetry } from '../../core/types';

export type BioCondition = 'FINE' | 'CAUTION_Y' | 'CAUTION_O' | 'DANGER' | 'POISON';

interface EcgMonitorCanvasProps {
  telemetry: HeartRateTelemetry;
  condition: BioCondition;
  traceColor: string;
  gridIntensity: number;
}

/**
 * Evaluates a realistic P-Q-R-S-T cardiac potential from continuous beatPhase in [0, 1).
 * Aligned with HeartRateEngine's systolic lub (~0.095) and dub (~0.275) phases.
 */
function samplePqrst(
  phase: number,
  intensity: number,
  condition: BioCondition,
  timeSec: number,
  beatIndex: number
): number {
  const p = ((phase % 1) + 1) % 1;

  // P-wave (atrial depolarization)
  const pWave = 0.17 * Math.exp(-Math.pow((p - 0.036) / 0.017, 2));
  // Q-dip
  const qWave = -0.18 * Math.exp(-Math.pow((p - 0.078) / 0.006, 2));
  // R-spike (tall systolic ventricular peak aligned with audio/pulse lub)
  const rAmp = 0.84 + intensity * 0.16;
  const rWave = rAmp * Math.exp(-Math.pow((p - 0.096) / 0.009, 2));
  // S-trough
  const sWave = -0.34 * Math.exp(-Math.pow((p - 0.12) / 0.01, 2));
  // T-wave (ventricular repolarization aligned with dub)
  const tWave = 0.29 * Math.exp(-Math.pow((p - 0.275) / 0.036, 2));

  let value = pWave + qWave + rWave + sWave + tWave;

  if (condition === 'POISON') {
    // T-Virus erratic ectopic PVC beat & toxic tremor
    const pvcGate = Math.sin(beatIndex * 2.17) > -0.15 ? 1 : 0;
    const pvc =
      pvcGate *
      (0.56 * Math.exp(-Math.pow((p - 0.52) / 0.014, 2)) -
        0.38 * Math.exp(-Math.pow((p - 0.56) / 0.016, 2)));
    const tremor = Math.sin(timeSec * 47 + p * 36) * 0.055;
    value += pvc + tremor;
  } else if (condition === 'DANGER') {
    // High-stress baseline muscle noise
    value += Math.sin(timeSec * 58 + p * 44) * 0.035;
  }

  return Math.max(-0.55, Math.min(1.12, value));
}

export function EcgMonitorCanvas({
  telemetry,
  condition,
  traceColor,
  gridIntensity,
}: EcgMonitorCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stateRef = useRef({
    telemetry,
    condition,
    traceColor,
    gridIntensity,
  });
  stateRef.current = {
    telemetry,
    condition,
    traceColor,
    gridIntensity,
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const BUFFER_LEN = 320;
    const samples = new Float32Array(BUFFER_LEN);
    const initialized = new Uint8Array(BUFFER_LEN);

    let headFloat = 0;
    let prevPhase = stateRef.current.telemetry.beatPhase;
    let lastFrameMs = performance.now();
    let rafId = 0;

    const render = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastFrameMs) / 1000));
      lastFrameMs = now;

      const {
        telemetry: tel,
        condition: cond,
        traceColor: color,
        gridIntensity: gridPct,
      } = stateRef.current;

      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const targetW = Math.max(240, Math.round(rect.width * dpr));
      const targetH = Math.max(100, Math.round(rect.height * dpr));

      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      const w = canvas.width;
      const h = canvas.height;
      const baselineY = h * 0.64;
      const ampY = h * 0.48;

      if (!tel.isPaused) {
        // Sweep across CRT horizontally (~3.2s at rest, faster at high BPM)
        const sweepColsPerSec = BUFFER_LEN / Math.max(2.1, 3.6 - tel.intensity * 1.4);
        const prevIdx = Math.floor(headFloat);
        headFloat = (headFloat + dt * sweepColsPerSec) % BUFFER_LEN;
        const nextIdx = Math.floor(headFloat);

        const currPhase = tel.beatPhase;
        let phaseDelta = currPhase - prevPhase;
        if (phaseDelta < -0.5) phaseDelta += 1;
        if (phaseDelta < 0) phaseDelta = 0;

        const steps = (nextIdx - prevIdx + BUFFER_LEN) % BUFFER_LEN;
        const count = Math.max(1, steps);
        const timeSec = now * 0.001;

        for (let s = 1; s <= count; s++) {
          const idx = (prevIdx + s) % BUFFER_LEN;
          const interpPhase = (prevPhase + (phaseDelta * s) / count) % 1;
          samples[idx] = samplePqrst(
            interpPhase,
            tel.intensity,
            cond,
            timeSec,
            tel.beatCount
          );
          initialized[idx] = 1;
        }
        prevPhase = currPhase;
      }

      ctx.clearRect(0, 0, w, h);

      // Oscilloscope gridlines
      const gridAlpha = Math.max(0, Math.min(1, gridPct / 100));
      if (gridAlpha > 0.01) {
        const minorStep = Math.max(12, Math.round(w / 28));
        const majorStep = minorStep * 4;

        ctx.strokeStyle = color;
        ctx.globalAlpha = 0.08 * gridAlpha;
        ctx.lineWidth = 1;
        ctx.beginPath();
        for (let x = 0; x <= w; x += minorStep) {
          ctx.moveTo(x, 0);
          ctx.lineTo(x, h);
        }
        for (let y = 0; y <= h; y += minorStep) {
          ctx.moveTo(0, y);
          ctx.lineTo(w, y);
        }
        ctx.stroke();

        ctx.globalAlpha = 0.18 * gridAlpha;
        ctx.beginPath();
        for (let x = 0; x <= w; x += majorStep) {
          ctx.moveTo(x, 0);
          ctx.lineTo(x, h);
        }
        for (let y = 0; y <= h; y += majorStep) {
          ctx.moveTo(0, y);
          ctx.lineTo(w, y);
        }
        ctx.stroke();
        ctx.globalAlpha = 1;
      }

      // Faint baseline reference
      ctx.strokeStyle = color;
      ctx.globalAlpha = 0.16;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, baselineY);
      ctx.lineTo(w, baselineY);
      ctx.stroke();
      ctx.globalAlpha = 1;

      const headCol = Math.floor(headFloat);
      const ERASE_GAP = 14;

      // Draw phosphor trail oldest -> newest
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      for (let age = BUFFER_LEN - 1; age > ERASE_GAP; age--) {
        const idx = (headCol - age + BUFFER_LEN) % BUFFER_LEN;
        const prevIdx = (idx - 1 + BUFFER_LEN) % BUFFER_LEN;
        if (!initialized[idx] || !initialized[prevIdx] || idx === 0) continue;

        const freshness = 1 - age / BUFFER_LEN;
        const x1 = (prevIdx / (BUFFER_LEN - 1)) * w;
        const y1 = baselineY - samples[prevIdx] * ampY;
        const x2 = (idx / (BUFFER_LEN - 1)) * w;
        const y2 = baselineY - samples[idx] * ampY;

        // Soft phosphor bloom on recent trace
        if (freshness > 0.55) {
          ctx.strokeStyle = color;
          ctx.globalAlpha = (freshness - 0.55) * 0.55;
          ctx.lineWidth = (5.5 + tel.pulse * 2.5) * dpr;
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(x2, y2);
          ctx.stroke();
        }

        ctx.strokeStyle = color;
        ctx.globalAlpha = Math.max(0.08, Math.pow(freshness, 1.35));
        ctx.lineWidth = Math.max(1.6, 2.5 * dpr);
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
      }

      // Draw bright sweeping phosphor beam head
      if (initialized[headCol]) {
        const hx = (headCol / (BUFFER_LEN - 1)) * w;
        const hy = baselineY - samples[headCol] * ampY;

        const halo = ctx.createRadialGradient(hx, hy, 1, hx, hy, (12 + tel.pulse * 6) * dpr);
        halo.addColorStop(0, '#FFFFFF');
        halo.addColorStop(0.35, color);
        halo.addColorStop(1, 'rgba(0, 0, 0, 0)');

        ctx.globalAlpha = 1;
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(hx, hy, (12 + tel.pulse * 6) * dpr, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(hx, hy, 2.5 * dpr, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.globalAlpha = 1;
      rafId = window.requestAnimationFrame(render);
    };

    rafId = window.requestAnimationFrame(render);
    return () => window.cancelAnimationFrame(rafId);
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="re-ecg-canvas"
      aria-label="Umbrella bio-monitor PQRST ECG waveform"
    />
  );
}
