import { useEffect, useRef, useState } from 'react';
import {
  HEART_RATE_ZONES,
  type HeartRateSource,
  type HeartRateTelemetry,
  type HeartRateZone,
  type SimulatorPresetId,
  type ZoneThresholdRange,
} from './types';

export const MIN_BPM = 35;
export const MAX_BPM = 220;
export const DEFAULT_MAX_HR = 200;

export const SIMULATOR_PRESETS: ReadonlyArray<{
  id: SimulatorPresetId;
  label: string;
  bpm: number;
  description: string;
}> = [
  { id: 'rest', label: '静息恢复', bpm: 62, description: '~62 BPM' },
  { id: 'walk', label: '日常漫步', bpm: 88, description: '~88 BPM' },
  { id: 'cardio', label: '燃脂有氧', bpm: 132, description: '~132 BPM' },
  { id: 'boss', label: 'Boss 激战', bpm: 164, description: '~164 BPM' },
  { id: 'critical', label: '极限红区', bpm: 192, description: '~192 BPM' },
  { id: 'wave', label: '波浪演示', bpm: 118, description: '自动起伏' },
] as const;

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

/**
 * Generates a realistic arterial lub-dub cardiac envelope in [0, 1]
 * from continuous beatPhase in [0, 1).
 */
export function computeCardiacPulse(beatPhase: number): number {
  const p = ((beatPhase % 1) + 1) % 1;
  const onset = p < 0.035 ? smoothstep(0, 0.035, p) : 1;
  const lub = Math.exp(-Math.pow((p - 0.095) / 0.042, 2));
  const dub = 0.44 * Math.exp(-Math.pow((p - 0.275) / 0.052, 2));
  const tail = p > 0.55 ? 1 - smoothstep(0.55, 0.85, p) : 1;
  return clamp(onset * tail * (lub + dub), 0, 1);
}

/**
 * Returns the 5 dynamic BPM zone thresholds calibrated by maxHr.
 * At default maxHr=200: rest <75, normal 75-109, elevated 110-144, high 145-174, critical >=175.
 */
export function getZoneThresholds(maxHr = DEFAULT_MAX_HR): ZoneThresholdRange[] {
  const scale = clamp(maxHr, 140, 220) / DEFAULT_MAX_HR;
  const t1 = Math.round(75 * scale);
  const t2 = Math.round(110 * scale);
  const t3 = Math.round(145 * scale);
  const t4 = Math.round(175 * scale);

  return [
    { zone: 'rest', index: 0, minBpm: MIN_BPM, maxBpm: t1 - 1 },
    { zone: 'normal', index: 1, minBpm: t1, maxBpm: t2 - 1 },
    { zone: 'elevated', index: 2, minBpm: t2, maxBpm: t3 - 1 },
    { zone: 'high', index: 3, minBpm: t3, maxBpm: t4 - 1 },
    { zone: 'critical', index: 4, minBpm: t4, maxBpm: MAX_BPM },
  ];
}

export function resolveHeartRateZone(
  bpm: number,
  maxHr = DEFAULT_MAX_HR
): { zone: HeartRateZone; zoneIndex: number } {
  const thresholds = getZoneThresholds(maxHr);
  for (const item of thresholds) {
    if (bpm <= item.maxBpm) {
      return { zone: item.zone, zoneIndex: item.index };
    }
  }
  return { zone: HEART_RATE_ZONES[4], zoneIndex: 4 };
}

export interface EngineBeatEvent {
  bpm: number;
  zone: HeartRateZone;
  intensity: number;
  beatCount: number;
}

export interface HeartRateEngineOptions {
  initialBpm?: number;
  initialMaxHr?: number;
  initialHrvEnabled?: boolean;
  onBeat?: (event: EngineBeatEvent) => void;
}

const SYSTOLIC_TRIGGER_PHASE = 0.07;
const HISTORY_LIMIT = 60;
const HISTORY_SAMPLE_MS = 500;
const TAP_TIMEOUT_MS = 2800;

/**
 * 60fps requestAnimationFrame heart rate telemetry engine.
 * Integrates phase continuously so beatPhase never jumps when BPM changes.
 */
export class HeartRateEngine {
  private rafId: number | null = null;
  private stageEl: HTMLElement | null = null;
  private listeners = new Set<(telemetry: HeartRateTelemetry) => void>();
  private onBeat?: (event: EngineBeatEvent) => void;

  private lastFrameMs = 0;
  private elapsedActiveSec = 0;
  private simTimeSec = 0;
  private lastHistorySampleMs = 0;

  private source: HeartRateSource = 'simulator';
  private preset: SimulatorPresetId | null = 'rest';
  private manualTargetBpm = 72;
  private tapBpm = 78;
  private bleBpm = 72;

  private maxHr = DEFAULT_MAX_HR;
  private hrvEnabled = true;
  private isPaused = false;

  private connected = false;
  private deviceName: string | null = null;
  private batteryLevel: number | null = null;
  private sensorContact: boolean | null = null;
  private rrIntervalsMs: number[] = [833, 829, 838, 831];

  private beatPhase = 0;
  private beatCount = 0;
  private beatTriggeredThisCycle = false;

  private currentBpm = 72;
  private smoothBpm = 72;
  private history: number[] = [];
  private minBpm = 72;
  private maxRecordedBpm = 72;
  private bpmSampleSum = 72;
  private bpmSampleCount = 1;

  private tapTimestamps: number[] = [];
  private tapCount = 0;

  private telemetry: HeartRateTelemetry;

  constructor(options: HeartRateEngineOptions = {}) {
    const startBpm = clamp(options.initialBpm ?? 72, MIN_BPM, MAX_BPM);
    this.manualTargetBpm = startBpm;
    this.currentBpm = startBpm;
    this.smoothBpm = startBpm;
    this.minBpm = startBpm;
    this.maxRecordedBpm = startBpm;
    this.bpmSampleSum = startBpm;
    this.maxHr = clamp(options.initialMaxHr ?? DEFAULT_MAX_HR, 140, 220);
    this.hrvEnabled = options.initialHrvEnabled ?? true;
    this.onBeat = options.onBeat;

    // Seed initial history so sparkline and trend visualizations start populated.
    this.history = Array.from({ length: 24 }, (_, idx) =>
      Math.round(startBpm + Math.sin(idx * 0.4) * 1.5)
    );

    this.telemetry = this.buildTelemetry();
  }

  public setOnBeat(cb: ((event: EngineBeatEvent) => void) | undefined): void {
    this.onBeat = cb;
  }

  public setStageElement(el: HTMLElement | null): void {
    this.stageEl = el;
    if (el) {
      this.syncCssProperties(el, this.telemetry);
    }
  }

  public start(): void {
    if (this.rafId !== null || typeof window === 'undefined') return;
    this.lastFrameMs = performance.now();
    this.lastHistorySampleMs = this.lastFrameMs;
    const tick = (now: number) => {
      this.step(now);
      this.rafId = window.requestAnimationFrame(tick);
    };
    this.rafId = window.requestAnimationFrame(tick);
  }

  public stop(): void {
    if (this.rafId !== null && typeof window !== 'undefined') {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  public subscribe(listener: (telemetry: HeartRateTelemetry) => void): () => void {
    this.listeners.add(listener);
    listener(this.telemetry);
    return () => {
      this.listeners.delete(listener);
    };
  }

  public getSnapshot(): HeartRateTelemetry {
    return this.telemetry;
  }

  public getPreset(): SimulatorPresetId | null {
    return this.preset;
  }

  public getMaxHr(): number {
    return this.maxHr;
  }

  public isHrvEnabled(): boolean {
    return this.hrvEnabled;
  }

  public getTapInfo(): { tapCount: number; active: boolean } {
    const now = performance.now();
    const active =
      this.tapTimestamps.length > 0 &&
      now - this.tapTimestamps[this.tapTimestamps.length - 1] <= TAP_TIMEOUT_MS;
    return { tapCount: this.tapCount, active };
  }

  public setTargetBpm(bpm: number): void {
    this.manualTargetBpm = clamp(Math.round(bpm), MIN_BPM, MAX_BPM);
    this.preset = null;
    if (this.source !== 'bluetooth') {
      this.source = 'simulator';
    }
    this.isPaused = false;
  }

  public adjustBpm(delta: number): void {
    const base =
      this.source === 'tap'
        ? this.tapBpm
        : this.preset === 'wave'
          ? this.currentBpm
          : this.manualTargetBpm;
    this.setTargetBpm(base + delta);
    if (this.source === 'bluetooth') {
      // Allow manual override if user explicitly tweaks controls while disconnected or testing.
      this.manualTargetBpm = clamp(Math.round(base + delta), MIN_BPM, MAX_BPM);
    }
  }

  public applyPreset(presetId: SimulatorPresetId): void {
    const found = SIMULATOR_PRESETS.find((p) => p.id === presetId);
    if (!found) return;
    this.preset = presetId;
    if (presetId !== 'wave') {
      this.manualTargetBpm = found.bpm;
    }
    if (!this.connected) {
      this.source = 'simulator';
    }
    this.isPaused = false;
  }

  public triggerSpike(delta = 35): void {
    const current = this.currentBpm;
    this.preset = null;
    this.manualTargetBpm = clamp(Math.round(current + delta), MIN_BPM, MAX_BPM);
    if (!this.connected) {
      this.source = 'simulator';
    }
    this.isPaused = false;
  }

  public triggerDrop(delta = 25): void {
    const current = this.currentBpm;
    this.preset = null;
    this.manualTargetBpm = clamp(Math.round(current - delta), MIN_BPM, MAX_BPM);
    if (!this.connected) {
      this.source = 'simulator';
    }
    this.isPaused = false;
  }

  public setHrvEnabled(enabled: boolean): void {
    this.hrvEnabled = enabled;
  }

  public setMaxHr(maxHr: number): void {
    this.maxHr = clamp(Math.round(maxHr), 140, 220);
  }

  public setPaused(paused: boolean): void {
    this.isPaused = paused;
    this.telemetry = this.buildTelemetry();
    this.emit();
  }

  public togglePaused(): void {
    this.setPaused(!this.isPaused);
  }

  public resetSessionStats(): void {
    const current = Math.round(this.smoothBpm);
    this.minBpm = current;
    this.maxRecordedBpm = current;
    this.bpmSampleSum = current;
    this.bpmSampleCount = 1;
    this.elapsedActiveSec = 0;
    this.history = [current];
    this.telemetry = this.buildTelemetry();
    this.emit();
  }

  /**
   * Tap-to-Measure mode: calculates BPM from rhythmic user taps/clicks.
   */
  public tapBeat(): number {
    const now = performance.now();
    const prev = this.tapTimestamps[this.tapTimestamps.length - 1];
    if (prev !== undefined && now - prev > TAP_TIMEOUT_MS) {
      this.tapTimestamps = [];
      this.tapCount = 0;
    }

    this.tapTimestamps.push(now);
    if (this.tapTimestamps.length > 9) {
      this.tapTimestamps.shift();
    }
    this.tapCount += 1;

    if (!this.connected) {
      this.source = 'tap';
      this.preset = null;
    }
    this.isPaused = false;

    if (this.tapTimestamps.length >= 2) {
      const intervals: number[] = [];
      for (let i = 1; i < this.tapTimestamps.length; i++) {
        intervals.push(this.tapTimestamps[i] - this.tapTimestamps[i - 1]);
      }
      const avgInterval =
        intervals.reduce((sum, val) => sum + val, 0) / intervals.length;
      const computed = clamp(Math.round(60000 / avgInterval), MIN_BPM, MAX_BPM);
      this.tapBpm = computed;
      this.manualTargetBpm = computed;
      this.currentBpm = computed;
      this.rrIntervalsMs = [
        ...this.rrIntervalsMs.slice(-9),
        Math.round(avgInterval),
      ];
    }

    // Align beat visuals cleanly when tapping without hard backward discontinuity:
    // fire beat counter & audio feedback right on tap.
    this.beatCount += 1;
    const { zone } = resolveHeartRateZone(this.smoothBpm, this.maxHr);
    const intensity = this.computeIntensity(this.smoothBpm);
    this.onBeat?.({
      bpm: this.currentBpm,
      zone,
      intensity,
      beatCount: this.beatCount,
    });

    return this.tapBpm;
  }

  public setBluetoothConnected(connected: boolean, deviceName: string | null): void {
    this.connected = connected;
    this.deviceName = deviceName;
    if (connected) {
      this.bleBpm = clamp(Math.round(this.smoothBpm), MIN_BPM, MAX_BPM);
      this.source = 'bluetooth';
      this.isPaused = false;
    } else {
      this.source = 'simulator';
      this.batteryLevel = null;
      this.sensorContact = null;
      this.manualTargetBpm = clamp(Math.round(this.smoothBpm), MIN_BPM, MAX_BPM);
    }
    this.telemetry = this.buildTelemetry();
    this.emit();
  }

  public pushBluetoothMeasurement(data: {
    bpm: number;
    sensorContact: boolean | null;
    rrIntervalsMs: number[];
  }): void {
    const validBpm = clamp(Math.round(data.bpm), MIN_BPM, MAX_BPM);
    this.bleBpm = validBpm;
    this.currentBpm = validBpm;
    this.sensorContact = data.sensorContact;
    if (data.rrIntervalsMs.length > 0) {
      this.rrIntervalsMs = [
        ...this.rrIntervalsMs,
        ...data.rrIntervalsMs,
      ].slice(-12);
    }
    if (this.connected) {
      this.source = 'bluetooth';
    }
  }

  public setBatteryLevel(level: number | null): void {
    this.batteryLevel = level;
  }

  private computeTargetBpm(simTime: number): number {
    if (this.connected && this.source === 'bluetooth') {
      return this.bleBpm;
    }
    if (this.source === 'tap') {
      return this.tapBpm;
    }

    let base = this.manualTargetBpm;
    if (this.preset === 'wave') {
      // Smooth wave sweeping between ~64 and ~182 BPM over ~22s cycle.
      const waveA = Math.sin(simTime * 0.28);
      const waveB = Math.sin(simTime * 0.61 + 0.7) * 0.28;
      const norm = clamp((waveA + waveB + 1.28) / 2.56, 0, 1);
      base = 64 + norm * 118;
    }

    if (this.hrvEnabled) {
      const rsa = Math.sin(simTime * 1.45) * 2.2;
      const slowDrift = Math.sin(simTime * 0.43 + 1.3) * 1.3;
      base += rsa + slowDrift;
    }

    return clamp(base, MIN_BPM, MAX_BPM);
  }

  private computeIntensity(bpm: number): number {
    const restFloor = 55;
    const span = Math.max(40, this.maxHr - restFloor);
    return clamp((bpm - restFloor) / span, 0, 1);
  }

  private step(now: number): void {
    const rawDt = (now - this.lastFrameMs) / 1000;
    this.lastFrameMs = now;
    const dt = clamp(rawDt, 0.001, 0.08);

    if (!this.isPaused) {
      this.elapsedActiveSec += dt;
      this.simTimeSec += dt;

      const target = this.computeTargetBpm(this.simTimeSec);
      // Fast responsive transition for spikes/sliders while keeping smooth motion.
      const alpha = 1 - Math.exp(-dt * 4.8);
      this.smoothBpm = clamp(
        this.smoothBpm + (target - this.smoothBpm) * alpha,
        MIN_BPM,
        MAX_BPM
      );
      this.currentBpm = Math.round(target);

      // Integrate beatPhase continuously so phase never jumps when BPM changes.
      const prevPhase = this.beatPhase;
      const nextPhase = prevPhase + (this.smoothBpm / 60) * dt;

      if (nextPhase >= 1) {
        const wraps = Math.floor(nextPhase);
        this.beatPhase = nextPhase - wraps;
        this.beatTriggeredThisCycle = false;
      } else {
        this.beatPhase = nextPhase;
      }

      if (!this.beatTriggeredThisCycle && this.beatPhase >= SYSTOLIC_TRIGGER_PHASE) {
        this.beatTriggeredThisCycle = true;
        this.beatCount += 1;

        if (this.source !== 'bluetooth') {
          const jitter = this.hrvEnabled ? Math.sin(this.simTimeSec * 2.1) * 16 : 0;
          const syntheticRr = Math.round(60000 / this.smoothBpm + jitter);
          this.rrIntervalsMs = [...this.rrIntervalsMs.slice(-11), syntheticRr];
        }

        const { zone } = resolveHeartRateZone(this.smoothBpm, this.maxHr);
        const intensity = this.computeIntensity(this.smoothBpm);
        this.onBeat?.({
          bpm: Math.round(this.smoothBpm),
          zone,
          intensity,
          beatCount: this.beatCount,
        });
      }

      if (now - this.lastHistorySampleMs >= HISTORY_SAMPLE_MS) {
        this.lastHistorySampleMs = now;
        const sample = Math.round(this.smoothBpm);
        this.history = [...this.history.slice(-(HISTORY_LIMIT - 1)), sample];
        this.minBpm = Math.min(this.minBpm, sample);
        this.maxRecordedBpm = Math.max(this.maxRecordedBpm, sample);
        this.bpmSampleSum += sample;
        this.bpmSampleCount += 1;
      }
    }

    this.telemetry = this.buildTelemetry();
    if (this.stageEl) {
      this.syncCssProperties(this.stageEl, this.telemetry);
    }
    this.emit();
  }

  private buildTelemetry(): HeartRateTelemetry {
    const displayBpm = this.connected
      ? this.currentBpm
      : Math.round(this.smoothBpm);
    const { zone, zoneIndex } = resolveHeartRateZone(this.smoothBpm, this.maxHr);
    const intensity = this.computeIntensity(this.smoothBpm);
    const pulse = computeCardiacPulse(this.beatPhase);
    const isBeatPeak = pulse >= 0.62;

    const baselineIndex = Math.max(0, this.history.length - 6);
    const baselineBpm = this.history[baselineIndex] ?? this.smoothBpm;
    const deltaBpm = Math.round(this.smoothBpm - baselineBpm);

    return {
      bpm: displayBpm,
      smoothBpm: Math.round(this.smoothBpm * 10) / 10,
      zone,
      zoneIndex,
      intensity,
      beatPhase: this.beatPhase,
      pulse,
      beatCount: this.beatCount,
      isBeatPeak,
      deltaBpm,
      history: this.history,
      minBpm: this.minBpm,
      maxBpm: this.maxRecordedBpm,
      avgBpm: Math.round(this.bpmSampleSum / Math.max(1, this.bpmSampleCount)),
      sessionSeconds: Math.floor(this.elapsedActiveSec),
      source: this.source,
      connected: this.connected,
      deviceName: this.deviceName,
      batteryLevel: this.batteryLevel,
      sensorContact: this.sensorContact,
      rrIntervalsMs: this.rrIntervalsMs,
      isPaused: this.isPaused,
    };
  }

  private syncCssProperties(el: HTMLElement, t: HeartRateTelemetry): void {
    const beatMs = Math.round(60000 / Math.max(MIN_BPM, t.smoothBpm));
    el.style.setProperty('--hr-bpm', String(t.bpm));
    el.style.setProperty('--hr-beat-ms', `${beatMs}ms`);
    el.style.setProperty('--hr-pulse', t.pulse.toFixed(3));
    el.style.setProperty('--hr-intensity', t.intensity.toFixed(3));
  }

  private emit(): void {
    for (const listener of this.listeners) {
      listener(this.telemetry);
    }
  }
}

/**
 * React hook subscribing to a HeartRateEngine instance at 60fps.
 */
export function useHeartRateEngine(
  engine: HeartRateEngine,
  stageRef?: React.RefObject<HTMLElement | null>
): HeartRateTelemetry {
  const [telemetry, setTelemetry] = useState<HeartRateTelemetry>(() =>
    engine.getSnapshot()
  );
  const engineRef = useRef(engine);
  engineRef.current = engine;

  useEffect(() => {
    if (stageRef?.current) {
      engineRef.current.setStageElement(stageRef.current);
    }
    const unsub = engineRef.current.subscribe(setTelemetry);
    engineRef.current.start();
    return () => {
      unsub();
      engineRef.current.stop();
    };
  }, [engine, stageRef]);

  return telemetry;
}
