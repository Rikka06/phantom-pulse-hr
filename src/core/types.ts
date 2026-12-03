import type { ComponentType } from 'react';

/**
 * Five semantic heart rate zones mapped across resting to peak stress.
 */
export type HeartRateZone = 'rest' | 'normal' | 'elevated' | 'high' | 'critical';

/**
 * Ordered list of heart rate zones corresponding to zoneIndex 0..4.
 */
export const HEART_RATE_ZONES: readonly HeartRateZone[] = [
  'rest',
  'normal',
  'elevated',
  'high',
  'critical',
] as const;

/**
 * Active telemetry input source.
 */
export type HeartRateSource = 'simulator' | 'bluetooth' | 'tap';

/**
 * Procedural Web Audio synthesizer sound profile for heartbeat feedback.
 */
export type AudioProfile = 'lubdub' | 'chiptune' | 'cyber' | 'alarm' | 'comic' | 'rpg';

/**
 * Theme catalog category shown in the theme switcher.
 */
export type ThemeCategory = 'game' | 'anime';

/**
 * Optional streamer backdrop key mode for OBS / chroma keying.
 */
export type ChromaKeyMode = 'none' | 'green' | 'blue';

/**
 * Supported built-in simulator presets.
 */
export type SimulatorPresetId = 'rest' | 'walk' | 'cardio' | 'boss' | 'critical' | 'wave';

/**
 * Complete real-time telemetry snapshot passed to active theme plugins at 60fps.
 */
export interface HeartRateTelemetry {
  /** Current discrete / target BPM (35..220). */
  bpm: number;
  /** Exponentially smoothed BPM for fluid gauge and needle movement. */
  smoothBpm: number;
  /** Semantic zone derived from smoothBpm and calibrated maxHR. */
  zone: HeartRateZone;
  /** Numeric zone index 0..4 matching HEART_RATE_ZONES. */
  zoneIndex: number;
  /** Normalized intensity in [0, 1] from resting floor to maxHR. */
  intensity: number;
  /** Discontinuity-free cardiac cycle phase in [0, 1). Never jumps on BPM changes. */
  beatPhase: number;
  /** Realistic lub-dub systolic/diastolic pulse envelope in [0, 1]. */
  pulse: number;
  /** Monotonic heartbeat counter incremented once per beat wrap. */
  beatCount: number;
  /** True during the primary systolic lub peak window. */
  isBeatPeak: boolean;
  /** Recent BPM change (positive = rising spike, negative = recovery drop). */
  deltaBpm: number;
  /** Rolling history of sampled BPM values (oldest -> newest). */
  history: number[];
  /** Lowest BPM recorded in the current session. */
  minBpm: number;
  /** Highest BPM recorded in the current session. */
  maxBpm: number;
  /** Running average BPM for the current session. */
  avgBpm: number;
  /** Elapsed active monitoring seconds in the current session. */
  sessionSeconds: number;
  /** Active telemetry source. */
  source: HeartRateSource;
  /** True when a Web Bluetooth heart rate strap/watch is connected. */
  connected: boolean;
  /** Connected BLE device name, or null when disconnected. */
  deviceName: string | null;
  /** Device battery percentage (0..100) if exposed via GATT 0x180F, else null. */
  batteryLevel: number | null;
  /** Sensor skin contact state from BLE flags if supported, else null. */
  sensorContact: boolean | null;
  /** Recent R-R intervals in milliseconds (from BLE 0x2A37 or simulated beats). */
  rrIntervalsMs: number[];
  /** True when telemetry progression is paused. */
  isPaused: boolean;
}

/**
 * Interactive event emitted when the user clicks the Fun Action button,
 * clicks/taps the stage, or presses Enter / E.
 */
export interface ThemeInteractionEvent {
  /** Monotonic counter incremented on every interaction trigger. */
  id: number;
  /** Input channel that triggered this interaction. */
  type: 'fun-action' | 'stage-click' | 'keyboard';
  /** Epoch timestamp (Date.now()) when triggered. */
  timestamp: number;
  /** Normalized horizontal pointer position [0, 1] for stage clicks. */
  x?: number;
  /** Normalized vertical pointer position [0, 1] for stage clicks. */
  y?: number;
  /** Key pressed if triggered via keyboard shortcut. */
  key?: string;
}

export type ThemeOptionValue = boolean | string | number;
export type ThemeOptionsMap = Record<string, ThemeOptionValue>;

export interface ThemeToggleOption {
  key: string;
  label: string;
  type: 'toggle';
  defaultValue: boolean;
  description?: string;
}

export interface ThemeSelectOption {
  key: string;
  label: string;
  type: 'select';
  defaultValue: string;
  options: Array<{ label: string; value: string }>;
  description?: string;
}

export interface ThemeRangeOption {
  key: string;
  label: string;
  type: 'range';
  defaultValue: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  description?: string;
}

/**
 * Declarative per-theme setting rendered automatically in the Controls Drawer.
 */
export type ThemeOptionDef = ThemeToggleOption | ThemeSelectOption | ThemeRangeOption;

/**
 * Per-zone display label and color tokens supplied by each theme plugin.
 */
export interface ThemeZoneMeta {
  label: string;
  color: string;
  sublabel?: string;
}

/**
 * Props injected into every theme plugin's main full-viewport Component.
 */
export interface ThemeRenderProps {
  telemetry: HeartRateTelemetry;
  options: ThemeOptionsMap;
  interaction: ThemeInteractionEvent | null;
  isMobile: boolean;
  isFullscreen: boolean;
  isHudHidden: boolean;
  chromaKey: ChromaKeyMode;
  triggerFunAction: () => void;
  setOption: (key: string, value: ThemeOptionValue) => void;
}

/**
 * Optional props received by a theme's pure-code card Preview component.
 */
export interface ThemePreviewProps {
  accentColor: string;
  bgColor: string;
  isActive?: boolean;
}

/**
 * Contract implemented by every folder under `src/themes/<id>/index.{ts,tsx}`.
 */
export interface HeartRateThemePlugin {
  id: string;
  name: string;
  subtitle: string;
  category: ThemeCategory;
  description: string;
  accentColor: string;
  bgColor: string;
  funActionLabel: string;
  zones: Record<HeartRateZone, ThemeZoneMeta>;
  audioProfile: AudioProfile;
  options?: ThemeOptionDef[];
  Preview?: ComponentType<ThemePreviewProps>;
  Component: ComponentType<ThemeRenderProps>;
}

/**
 * Diagnostic metadata emitted by the Web Bluetooth GATT client.
 */
export interface BluetoothDebugInfo {
  supported: boolean;
  secureContext: boolean;
  adapterAvailable: boolean | null;
  state: 'idle' | 'connecting' | 'connected' | 'disconnected' | 'error';
  errorMessage: string | null;
  lastErrorDetail: string | null;
  deviceId: string | null;
  deviceName: string | null;
  batteryLevel: number | null;
  sensorContactSupported: boolean | null;
  sensorContactDetected: boolean | null;
  hrFormat: 'uint8' | 'uint16' | null;
  energyExpendedKj: number | null;
  lastRrIntervalsMs: number[];
  lastPacketHex: string | null;
  packetCount: number;
  lastUpdatedAt: number | null;
}

export interface ZoneThresholdRange {
  zone: HeartRateZone;
  index: number;
  minBpm: number;
  maxBpm: number;
}
