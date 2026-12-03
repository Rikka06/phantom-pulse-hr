import React, { useEffect, useRef } from 'react';
import type { HeartRateTelemetry, HeartRateZone } from '../../core/types';

export interface P5EcgCanvasProps {
  telemetry: HeartRateTelemetry;
  accentColor?: string;
  showGrid?: boolean;
  sweepSeconds?: number; // default 3.8s across canvas width (constant 25mm/s-style sweep)
  className?: string;
}

export interface EvaluateEcgSampleParams {
  /** Time position within the current RR interval in milliseconds [0, rrMs) or continuous ms. */
  tMs: number;
  /** Duration of the current RR interval in milliseconds (= 60000 / Math.max(35, bpm)). */
  rrMs?: number;
  /** Heart rate in BPM (35..220). */
  bpm: number;
  /** Normalized physiological intensity in [0, 1]. Derived from bpm if omitted. */
  intensity?: number;
  /** Continuous elapsed time in seconds (for subtle respiratory drift & high-zone EMG noise). */
  timeSec?: number;
  /** Beat counter index for subtle deterministic beat-to-beat variation. */
  beatIndex?: number;
  /** Optional BLE sensor skin contact state; false returns a lead-off flatline. */
  sensorContact?: boolean | null;
}

interface EcgTimingProfile {
  rrMs: number;
  rrSec: number;
  prMs: number;
  qtMs: number;
  tP: number;
  sigmaP: number;
  tQ: number;
  tR: number;
  tS: number;
  tT: number;
  sigmaTLeft: number;
  sigmaTRight: number;
}

const DEFAULT_SWEEP_SECONDS = 3.8;
const BUFFER_LEN = 800;
const ERASE_GAP = 22;
const R_ANCHOR_PHASE = 0.09; // Matches HeartRateEngine SYSTOLIC_TRIGGER_PHASE (0.07) & lub peak (0.095)

const ZONE_NEON_COLORS: Record<HeartRateZone, string> = {
  rest: '#21C1F9',
  normal: '#21F98F',
  elevated: '#F4F11C',
  high: '#FF5A00',
  critical: '#FF1E38',
};

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function wrap01(phase: number): number {
  const p = phase % 1;
  return p < 0 ? p + 1 : p;
}

function wrapSigned(delta: number): number {
  let d = wrap01(delta);
  if (d >= 0.5) d -= 1;
  return d;
}

function cyclicDelta(t: number, center: number, period: number): number {
  let d = t - center;
  const half = period * 0.5;
  if (d > half) d -= period;
  else if (d < -half) d += period;
  return d;
}

function computeEcgTiming(bpm: number, explicitRrMs?: number): EcgTimingProfile {
  const safeBpm = clamp(bpm, 35, 220);
  const rrMs = clamp(explicitRrMs ?? 60000 / safeBpm, 250, 1800);
  const rrSec = rrMs / 1000;

  // PR interval (~135ms at 60 BPM, slightly shorter during tachycardia)
  const prMs = clamp(135 * (0.68 + 0.32 * Math.min(1.2, rrSec)), 88, 148);

  // Bazett-like QT compression (~0.39 * sqrt(rrSec)), bounded cleanly so T finishes before next P at 210 BPM
  const bazettQtMs = 390 * Math.sqrt(rrSec);
  const maxFitQtMs = Math.max(155, rrMs - prMs * 0.86);
  const qtMs = clamp(bazettQtMs, 165, maxFitQtMs);

  // P-wave sits near start of cycle; Q onset sits at prMs
  const tP = clamp(prMs * 0.34, 28, 46);
  const sigmaP = clamp(prMs * 0.125, 11.5, 18);

  // QRS remains crisp (~85-95ms in real time) independent of BPM
  const tQ = prMs + 14;
  const tR = prMs + 42;
  const tS = prMs + 70;

  // Asymmetric T-wave finishing around prMs + qtMs
  const tT = prMs + qtMs * 0.7;
  const sigmaTLeft = qtMs * 0.155;
  const sigmaTRight = qtMs * 0.11;

  return {
    rrMs,
    rrSec,
    prMs,
    qtMs,
    tP,
    sigmaP,
    tQ,
    tR,
    tS,
    tT,
    sigmaTLeft,
    sigmaTRight,
  };
}

/**
 * Pure physiological time-domain P-Q-R-S-T ECG waveform evaluator.
 * - QRS complex stays crisp (~85-100ms) across all heart rates.
 * - PR (~135ms scaled slightly at tachycardia) and Bazett-like QT (~0.39 * sqrt(rrSec))
 *   dynamically adapt ST/T-wave and TP diastole baseline from 45 to 210 BPM.
 * - Sympathetic high/critical zones (intensity > 0.65) boost R & T amplitude,
 *   add subtle ST segment shift, and introduce realistic EMG/baseline micro-noise.
 */
export function evaluateEcgSample(params: EvaluateEcgSampleParams): number {
  if (params.sensorContact === false) {
    return 0;
  }

  const safeBpm = clamp(params.bpm, 35, 220);
  const timing = computeEcgTiming(safeBpm, params.rrMs);
  const { rrMs, prMs, qtMs, tP, sigmaP, tQ, tR, tS, tT, sigmaTLeft, sigmaTRight } = timing;

  const localT = ((params.tMs % rrMs) + rrMs) % rrMs;
  const intensity =
    params.intensity !== undefined
      ? clamp(params.intensity, 0, 1)
      : clamp((safeBpm - 55) / 145, 0, 1);

  const symp = intensity > 0.65 ? (intensity - 0.65) / 0.35 : 0;
  const derivedBeat = params.beatIndex ?? Math.floor(params.tMs / rrMs);
  const beatJitter = Math.sin(derivedBeat * 2.13) * 0.025;

  // P-wave (atrial depolarization)
  const dP = cyclicDelta(localT, tP, rrMs);
  const pAmp = 0.125 + intensity * 0.025;
  const pWave = pAmp * Math.exp(-Math.pow(dP / sigmaP, 2));

  // Q-dip (septal depolarization, crisp ~16ms)
  const dQ = cyclicDelta(localT, tQ, rrMs);
  const qAmp = -0.125 - intensity * 0.03;
  const qWave = qAmp * Math.exp(-Math.pow(dQ / 6.8, 2));

  // R-spike (ventricular depolarization, razor-sharp ~22ms FWHM, sympathetic boost above 0.65)
  const dR = cyclicDelta(localT, tR, rrMs);
  const rAmp = 0.89 + intensity * 0.08 + symp * 0.16 + beatJitter;
  const rWave = rAmp * Math.exp(-Math.pow(dR / 9.2, 2));

  // S-trough (late ventricular depolarization)
  const dS = cyclicDelta(localT, tS, rrMs);
  const sAmp = -0.24 - intensity * 0.055;
  const sWave = sAmp * Math.exp(-Math.pow(dS / 8.4, 2));

  // Subtle sympathetic ST segment shift between J-point and T upslope
  const tStCenter = (tS + 18 + (tT - sigmaTLeft * 0.7)) * 0.5;
  const stSpan = Math.max(18, tT - tS - 20);
  const dSt = cyclicDelta(localT, tStCenter, rrMs);
  const stShift = symp > 0 ? -0.052 * symp * Math.exp(-Math.pow(dSt / (stSpan * 0.48), 2)) : 0;

  // Asymmetric T-wave (ventricular repolarization, Bazett-compressed)
  const dT = cyclicDelta(localT, tT, rrMs);
  const sigmaT = dT < 0 ? sigmaTLeft : sigmaTRight;
  const tAmp = 0.25 + intensity * 0.04 + symp * 0.13;
  const tWave = tAmp * Math.exp(-Math.pow(dT / sigmaT, 2));

  // Subtle respiratory drift & sympathetic muscle/EMG micro-noise
  const tSec = params.timeSec ?? params.tMs * 0.001;
  const respWander = params.timeSec !== undefined ? Math.sin(tSec * 1.45) * 0.01 : 0;
  const emgNoise =
    symp > 0
      ? symp *
        (Math.sin(tSec * 73.1 + localT * 0.19) * 0.015 +
          Math.sin(tSec * 131.7 + localT * 0.31) * 0.011 +
          Math.cos(tSec * 211.3 + prMs * 0.07 + qtMs * 0.03) * 0.006)
      : 0;

  return clamp(pWave + qWave + rWave + sWave + stShift + tWave + respWander + emgNoise, -0.52, 1.25);
}

function evaluateEcgFromPhase(
  phase: number,
  bpm: number,
  intensity: number,
  timeSec: number,
  unwrappedPhase: number,
  sensorContact: boolean | null
): number {
  const timing = computeEcgTiming(bpm);
  const tMs =
    (((phase - R_ANCHOR_PHASE) * timing.rrMs + timing.tR) % timing.rrMs + timing.rrMs) %
    timing.rrMs;
  const beatIndex = Math.floor(unwrappedPhase + timing.tR / timing.rrMs - R_ANCHOR_PHASE);
  return evaluateEcgSample({
    tMs,
    rrMs: timing.rrMs,
    bpm,
    intensity,
    timeSec,
    beatIndex,
    sensorContact,
  });
}

function drawTraceBands(
  ctx: CanvasRenderingContext2D,
  samples: Float32Array,
  initialized: Uint8Array,
  headCol: number,
  w: number,
  baselineY: number,
  ampY: number,
  dpr: number,
  strokeStyle: string,
  minFreshness: number,
  baseLineWidth: number,
  alphaFn: (freshness: number) => number
): void {
  const BANDS = 16;
  const maxAge = BUFFER_LEN - 2 - ERASE_GAP; // Leaves ERASE_GAP columns blank ahead of headCol
  if (maxAge <= 1) return;

  ctx.strokeStyle = strokeStyle;
  ctx.lineWidth = baseLineWidth * dpr;

  for (let band = 0; band < BANDS; band++) {
    const startAge = Math.floor(maxAge - (band * maxAge) / BANDS);
    const endAge = Math.floor(maxAge - ((band + 1) * maxAge) / BANDS);
    const midAge = (startAge + endAge) * 0.5;
    const freshness = 1 - midAge / BUFFER_LEN;

    if (freshness <= minFreshness) continue;
    const alpha = alphaFn(freshness);
    if (alpha <= 0.01) continue;

    ctx.globalAlpha = alpha;
    ctx.beginPath();
    let penDown = false;
    let hasSegments = false;

    for (let age = startAge; age >= endAge && age >= 0; age--) {
      if (age === startAge && band > 0) continue; // Avoid duplicating boundary segment across bands
      const idx = (headCol - age + BUFFER_LEN) % BUFFER_LEN;
      const prevIdx = (idx - 1 + BUFFER_LEN) % BUFFER_LEN;
      if (!initialized[idx] || !initialized[prevIdx] || idx === 0) {
        penDown = false;
        continue;
      }

      const x1 = (prevIdx / (BUFFER_LEN - 1)) * w;
      const y1 = baselineY - samples[prevIdx] * ampY;
      const x2 = (idx / (BUFFER_LEN - 1)) * w;
      const y2 = baselineY - samples[idx] * ampY;

      if (!penDown) {
        ctx.moveTo(x1, y1);
        penDown = true;
      }
      ctx.lineTo(x2, y2);
      hasSegments = true;
    }

    if (hasSegments) {
      ctx.stroke();
    }
  }
}

export const P5EcgCanvas: React.FC<P5EcgCanvasProps> = ({
  telemetry,
  accentColor,
  showGrid = true,
  sweepSeconds = DEFAULT_SWEEP_SECONDS,
  className,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stateRef = useRef({
    telemetry,
    accentColor,
    showGrid,
    sweepSeconds,
  });
  stateRef.current = {
    telemetry,
    accentColor,
    showGrid,
    sweepSeconds,
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const samples = new Float32Array(BUFFER_LEN);
    const initialized = new Uint8Array(BUFFER_LEN);

    const initTel = stateRef.current.telemetry;
    const initBpm = clamp(initTel.smoothBpm || initTel.bpm || 72, 35, 220);
    const initSweep = clamp(stateRef.current.sweepSeconds ?? DEFAULT_SWEEP_SECONDS, 1.0, 12.0);
    const initHead = Math.floor(BUFFER_LEN * 0.56);
    const initNowSec = performance.now() * 0.001;
    const initLeadOff = initTel.connected && initTel.sensorContact === false;

    let localPhase = wrap01(initTel.beatPhase);
    let unwrappedPhase = localPhase;
    let prevTelBeatPhase = initTel.beatPhase;
    let staleTelFrames = 0;
    let headFloat = initHead;
    let lastFrameMs = performance.now();
    let rPeakFlash = 0;
    let rafId = 0;

    // Pre-seed left half so first paint immediately shows active physiological PQRST beats
    for (let col = 0; col <= initHead; col++) {
      const ageSec = ((initHead - col) / BUFFER_LEN) * initSweep;
      const colUnwrapped = unwrappedPhase - (initBpm / 60) * ageSec;
      const colPhase = wrap01(colUnwrapped);
      samples[col] = initLeadOff
        ? 0
        : evaluateEcgFromPhase(
            colPhase,
            initBpm,
            initTel.intensity,
            initNowSec - ageSec,
            colUnwrapped,
            initTel.sensorContact
          );
      initialized[col] = 1;
    }

    const render = (now: number) => {
      const rawDt = (now - lastFrameMs) / 1000;
      lastFrameMs = now;
      const dt = clamp(rawDt, 0.0005, 0.05);

      const {
        telemetry: tel,
        accentColor: customAccent,
        showGrid: gridEnabled,
        sweepSeconds: sweepSecProp,
      } = stateRef.current;

      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const targetW = Math.max(160, Math.round(rect.width * dpr));
      const targetH = Math.max(64, Math.round(rect.height * dpr));

      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      const w = canvas.width;
      const h = canvas.height;
      const baselineY = h * 0.7;
      const ampY = h * 0.44;

      const safeSweep = clamp(sweepSecProp ?? DEFAULT_SWEEP_SECONDS, 1.0, 12.0);
      const effectiveBpm = clamp(tel.smoothBpm || tel.bpm || 72, 35, 220);
      const modelRrMs = 60000 / effectiveBpm;
      const isLeadOff = tel.connected && tel.sensorContact === false;
      const traceColor =
        customAccent && customAccent.trim().length > 0
          ? customAccent
          : ZONE_NEON_COLORS[tel.zone];

      if (!tel.isPaused) {
        // Detect whether external telemetry.beatPhase is advancing
        if (Math.abs(tel.beatPhase - prevTelBeatPhase) > 1e-6) {
          prevTelBeatPhase = tel.beatPhase;
          staleTelFrames = 0;
        } else {
          staleTelFrames += 1;
        }

        // Forward-only frequency-nudged PLL keeps spikes locked to HeartRateEngine without jumps
        const baseFreqHz = effectiveBpm / 60;
        let rateMultiplier = 1;
        if (staleTelFrames < 5) {
          const err = wrapSigned(tel.beatPhase - localPhase);
          rateMultiplier = clamp(1 + err * 3.4, 0.45, 1.65);
        }

        const prevLocalPhase = localPhase;
        const prevUnwrapped = unwrappedPhase;
        const dPhase = baseFreqHz * rateMultiplier * dt;
        const prevTimeSec = now * 0.001 - dt;

        // Trigger R-peak visual flash right as sweep crosses systolic R-spike
        const distToR = wrap01(R_ANCHOR_PHASE - prevLocalPhase);
        if (!isLeadOff && distToR > 0 && distToR <= dPhase) {
          rPeakFlash = 1.0;
        }
        rPeakFlash *= Math.exp(-dt * 7.5);

        const prevHeadFloat = headFloat;
        const prevCol = Math.floor(prevHeadFloat);
        const nextHeadFloat = prevHeadFloat + dt * (BUFFER_LEN / safeSweep);
        const nextCol = Math.floor(nextHeadFloat);
        const colsCrossed = Math.min(BUFFER_LEN, nextCol - prevCol);

        for (let s = 1; s <= colsCrossed; s++) {
          const targetCol = (prevCol + s) % BUFFER_LEN;
          const frac =
            (prevCol + s - prevHeadFloat) / Math.max(1e-6, nextHeadFloat - prevHeadFloat);
          const colPhase = wrap01(prevLocalPhase + dPhase * frac);
          const colUnwrapped = prevUnwrapped + dPhase * frac;
          const colTimeSec = prevTimeSec + dt * frac;

          samples[targetCol] = isLeadOff
            ? 0
            : evaluateEcgFromPhase(
                colPhase,
                effectiveBpm,
                tel.intensity,
                colTimeSec,
                colUnwrapped,
                tel.sensorContact
              );
          initialized[targetCol] = 1;
        }

        localPhase = wrap01(prevLocalPhase + dPhase);
        unwrappedPhase = prevUnwrapped + dPhase;
        headFloat = nextHeadFloat % BUFFER_LEN;
      }

      ctx.clearRect(0, 0, w, h);

      // Subtle Persona 5 angled technical grid (major 200ms = 5mm box at 25mm/s)
      if (gridEnabled !== false) {
        const slantOffset = h * 0.22;
        const majorCols = Math.max(4, safeSweep / 0.2);
        const majorStepX = w / majorCols;
        const minorStepX = majorStepX * 0.5;

        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = Math.max(1, dpr * 0.75);
        ctx.globalAlpha = 0.055;
        ctx.beginPath();
        for (let x = -slantOffset; x <= w + slantOffset; x += minorStepX) {
          ctx.moveTo(x + slantOffset * 0.5, 0);
          ctx.lineTo(x - slantOffset * 0.5, h);
        }
        for (const mv of [1.0, 0.5, -0.25]) {
          const y = baselineY - mv * ampY;
          if (y > 2 && y < h - 2) {
            ctx.moveTo(0, y);
            ctx.lineTo(w, y);
          }
        }
        ctx.stroke();

        ctx.strokeStyle = traceColor;
        ctx.globalAlpha = 0.13;
        ctx.beginPath();
        for (let x = -slantOffset; x <= w + slantOffset; x += majorStepX) {
          ctx.moveTo(x + slantOffset * 0.5, 0);
          ctx.lineTo(x - slantOffset * 0.5, h);
        }
        ctx.stroke();
      }

      // Crisp 0mV isoelectric reference line
      ctx.strokeStyle = '#FFFFFF';
      ctx.globalAlpha = 0.22;
      ctx.lineWidth = Math.max(1, dpr * 0.9);
      ctx.beginPath();
      ctx.moveTo(0, baselineY);
      ctx.lineTo(w, baselineY);
      ctx.stroke();

      if (h >= 68 * dpr) {
        ctx.fillStyle = '#FFFFFF';
        ctx.globalAlpha = 0.42;
        ctx.font = `700 ${Math.round(8.5 * dpr)}px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace`;
        ctx.textBaseline = 'bottom';
        ctx.textAlign = 'left';
        ctx.fillText('0mV', 6 * dpr, baselineY - 3 * dpr);
      }

      const headCol = Math.floor(headFloat) % BUFFER_LEN;
      const hx = (headCol / (BUFFER_LEN - 1)) * w;
      const hy = initialized[headCol] ? baselineY - samples[headCol] * ampY : baselineY;

      // Subtle canvas-wide R-peak flash accent
      if (rPeakFlash > 0.02) {
        const flashGrad = ctx.createRadialGradient(hx, hy, 2, hx, hy, Math.max(w, h) * 0.55);
        flashGrad.addColorStop(0, traceColor);
        flashGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.globalAlpha = rPeakFlash * 0.16;
        ctx.fillStyle = flashGrad;
        ctx.fillRect(0, 0, w, h);
      }

      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      // Pass 1: Heavy Persona 5 black comic ink under-stroke
      drawTraceBands(
        ctx,
        samples,
        initialized,
        headCol,
        w,
        baselineY,
        ampY,
        dpr,
        '#050505',
        0,
        5.2,
        (freshness) => Math.max(0.24, Math.pow(freshness, 0.9)) * 0.92
      );

      // Pass 2: Soft phosphor bloom
      drawTraceBands(
        ctx,
        samples,
        initialized,
        headCol,
        w,
        baselineY,
        ampY,
        dpr,
        traceColor,
        0.35,
        6.8 + rPeakFlash * 2.2,
        (freshness) => Math.pow((freshness - 0.35) / 0.65, 1.2) * (0.28 + rPeakFlash * 0.18)
      );

      // Pass 3: Vivid neon PQRST stroke
      drawTraceBands(
        ctx,
        samples,
        initialized,
        headCol,
        w,
        baselineY,
        ampY,
        dpr,
        traceColor,
        0,
        2.35,
        (freshness) => Math.max(0.14, Math.pow(freshness, 1.3))
      );

      // Pass 4: Crisp hot white inner highlight on freshest trace
      drawTraceBands(
        ctx,
        samples,
        initialized,
        headCol,
        w,
        baselineY,
        ampY,
        dpr,
        '#FFFFFF',
        0.6,
        1.0,
        (freshness) => ((freshness - 0.6) / 0.4) * (0.62 + rPeakFlash * 0.2)
      );

      // Leading vertical sweep cursor + glowing phosphor tip
      if (initialized[headCol]) {
        const beamGrad = ctx.createLinearGradient(0, 0, 0, h);
        beamGrad.addColorStop(0, 'rgba(255, 255, 255, 0)');
        beamGrad.addColorStop(0.5, traceColor);
        beamGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');

        ctx.globalAlpha = 0.24 + rPeakFlash * 0.26;
        ctx.strokeStyle = beamGrad;
        ctx.lineWidth = Math.max(1.2, 1.4 * dpr);
        ctx.beginPath();
        ctx.moveTo(hx, 0);
        ctx.lineTo(hx, h);
        ctx.stroke();

        const haloRadius = (10 + rPeakFlash * 7) * dpr;
        const halo = ctx.createRadialGradient(hx, hy, 1, hx, hy, haloRadius);
        halo.addColorStop(0, '#FFFFFF');
        halo.addColorStop(0.35, traceColor);
        halo.addColorStop(1, 'rgba(0, 0, 0, 0)');

        ctx.globalAlpha = 1;
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(hx, hy, haloRadius, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(hx, hy, (2.5 + rPeakFlash * 1.1) * dpr, 0, Math.PI * 2);
        ctx.fill();
      }

      // Clean compact corner telemetry readout (25mm/s · RR xxxms · x.xx Hz)
      const mmPerSec = Math.round(25 * (DEFAULT_SWEEP_SECONDS / safeSweep));
      const latestRr =
        tel.rrIntervalsMs.length > 0 ? tel.rrIntervalsMs[tel.rrIntervalsMs.length - 1] : null;
      const rrConsistent =
        latestRr !== null &&
        latestRr >= 240 &&
        latestRr <= 2000 &&
        Math.abs(latestRr - modelRrMs) <= modelRrMs * 0.22;
      const displayRr =
        tel.connected && latestRr !== null && latestRr >= 240 && latestRr <= 2000
          ? latestRr
          : rrConsistent
            ? latestRr
            : Math.round(modelRrMs);
      const hzText = (effectiveBpm / 60).toFixed(2);
      const readoutText = `${mmPerSec}mm/s · RR ${displayRr}ms · ${hzText} Hz`;

      const fontSizePx =
        clamp(Math.min((h / dpr) * 0.088, (w / dpr) * 0.036), 8, 11.5) * dpr;
      ctx.font = `800 ${Math.round(fontSizePx)}px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace`;
      const metrics = ctx.measureText(readoutText);
      const padX = 7 * dpr;
      const padY = 3.5 * dpr;
      const boxW = metrics.width + padX * 2;
      const boxH = fontSizePx + padY * 2;
      const boxX = w - boxW - 6 * dpr;
      const boxY = 5 * dpr;

      ctx.globalAlpha = 1;
      ctx.fillStyle = 'rgba(10, 10, 12, 0.8)';
      ctx.fillRect(boxX, boxY, boxW, boxH);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.24)';
      ctx.lineWidth = Math.max(1, dpr * 0.85);
      ctx.strokeRect(boxX, boxY, boxW, boxH);

      ctx.fillStyle = '#FFFFFF';
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'right';
      ctx.fillText(readoutText, w - 6 * dpr - padX, boxY + boxH * 0.52);

      // Subtle LEAD OFF / PAUSED status pill in top-left corner
      if (isLeadOff || tel.isPaused) {
        const badgeLabel = isLeadOff ? 'LEAD OFF' : 'PAUSED';
        const badgeFont = clamp((h / dpr) * 0.09, 9.5, 12) * dpr;
        ctx.font = `900 ${Math.round(badgeFont)}px 'Arial Black', ui-sans-serif, system-ui, sans-serif`;
        const bMetrics = ctx.measureText(badgeLabel);
        const bPadX = 7 * dpr;
        const bPadY = 3.5 * dpr;
        const bW = bMetrics.width + bPadX * 2;
        const bH = badgeFont + bPadY * 2;
        const bX = 6 * dpr;
        const bY = 5 * dpr;

        ctx.fillStyle = isLeadOff ? 'rgba(20, 8, 10, 0.9)' : 'rgba(13, 13, 15, 0.84)';
        ctx.fillRect(bX, bY, bW, bH);
        ctx.strokeStyle = isLeadOff ? '#F4F11C' : '#FFFFFF';
        ctx.lineWidth = Math.max(1, dpr * 1.1);
        ctx.strokeRect(bX, bY, bW, bH);

        ctx.fillStyle = isLeadOff ? '#F4F11C' : '#FFFFFF';
        ctx.textBaseline = 'middle';
        ctx.textAlign = 'left';
        ctx.fillText(badgeLabel, bX + bPadX, bY + bH * 0.52);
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
      className={className}
      style={{ width: '100%', height: '100%', display: 'block' }}
      aria-label="Persona 5 real-time physiological PQRST ECG oscilloscope"
    />
  );
};
