import { memo, useMemo } from 'react';
import {
  Flame,
  Hand,
  Monitor,
  Pause,
  Play,
  RotateCcw,
  Snowflake,
  TrendingUp,
} from 'lucide-react';
import {
  getZoneThresholds,
  MAX_BPM,
  MIN_BPM,
  SIMULATOR_PRESETS,
} from '../../core/heartRateEngine';
import type {
  ChromaKeyMode,
  HeartRateSource,
  HeartRateZone,
  SimulatorPresetId,
} from '../../core/types';

interface SimulatorTabProps {
  bpm: number;
  zone: HeartRateZone;
  deltaBpm: number;
  minBpm: number;
  maxBpm: number;
  avgBpm: number;
  sessionSeconds: number;
  source: HeartRateSource;
  connected: boolean;
  isPaused: boolean;
  activePreset: SimulatorPresetId | null;
  hrvEnabled: boolean;
  maxHr: number;
  chromaKey: ChromaKeyMode;
  tapCount: number;
  onSetBpm: (bpm: number) => void;
  onAdjustBpm: (delta: number) => void;
  onApplyPreset: (preset: SimulatorPresetId) => void;
  onSpike: () => void;
  onDrop: () => void;
  onTapBeat: () => void;
  onToggleHrv: (enabled: boolean) => void;
  onSetMaxHr: (maxHr: number) => void;
  onSetChromaKey: (mode: ChromaKeyMode) => void;
  onTogglePause: () => void;
  onResetStats: () => void;
}

const ZONE_SHORT_NAMES: Record<HeartRateZone, string> = {
  rest: '静息',
  normal: '平稳',
  elevated: '有氧',
  high: '高强',
  critical: '极限',
};

function formatDuration(totalSec: number): string {
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const SimulatorTab = memo(function SimulatorTab({
  bpm,
  zone,
  deltaBpm,
  minBpm,
  maxBpm,
  avgBpm,
  sessionSeconds,
  source,
  connected,
  isPaused,
  activePreset,
  hrvEnabled,
  maxHr,
  chromaKey,
  tapCount,
  onSetBpm,
  onAdjustBpm,
  onApplyPreset,
  onSpike,
  onDrop,
  onTapBeat,
  onToggleHrv,
  onSetMaxHr,
  onSetChromaKey,
  onTogglePause,
  onResetStats,
}: SimulatorTabProps) {
  const thresholds = useMemo(() => getZoneThresholds(maxHr), [maxHr]);

  return (
    <div className="drawer-section-stack">
      {connected && (
        <div className="drawer-alert drawer-alert-info">
          <p>
            当前已连接真实蓝牙设备（BLE）。断开蓝牙后即可自由使用下方模拟器控制心率。
          </p>
        </div>
      )}

      <div className="drawer-card">
        <div className="sim-bpm-header">
          <div>
            <span className="sim-caption">
              目标 / 当前心率 ·{' '}
              {source === 'bluetooth'
                ? '蓝牙实时'
                : source === 'tap'
                  ? '手动测拍'
                  : '模拟器'}
            </span>
            <div className="sim-bpm-display">
              <strong>{bpm}</strong>
              <span>BPM</span>
              {deltaBpm !== 0 && (
                <em className={deltaBpm > 0 ? 'is-up' : 'is-down'}>
                  {deltaBpm > 0 ? `+${deltaBpm}` : deltaBpm}
                </em>
              )}
            </div>
          </div>

          <div className="sim-head-actions">
            <button
              type="button"
              className="shell-icon-btn"
              onClick={onTogglePause}
              title={isPaused ? '恢复心跳引擎' : '暂停心跳引擎'}
              aria-label={isPaused ? '恢复心跳引擎' : '暂停心跳引擎'}
            >
              {isPaused ? <Play size={15} /> : <Pause size={15} />}
            </button>
            <button
              type="button"
              className="shell-icon-btn"
              onClick={onResetStats}
              title="重置本局统计"
              aria-label="重置本局统计"
            >
              <RotateCcw size={15} />
            </button>
          </div>
        </div>

        <input
          type="range"
          className="shell-range"
          min={MIN_BPM}
          max={MAX_BPM}
          value={bpm}
          disabled={connected}
          aria-label="模拟心率滑块"
          onChange={(e) => onSetBpm(Number(e.target.value))}
        />

        <div className="sim-step-row">
          {[-5, -1, 1, 5].map((step) => (
            <button
              key={step}
              type="button"
              className="shell-btn shell-btn-subtle"
              disabled={connected}
              onClick={() => onAdjustBpm(step)}
            >
              {step > 0 ? `+${step}` : step}
            </button>
          ))}
        </div>

        <div className="sim-stats-strip">
          <div>
            <span>最低</span>
            <strong>{minBpm}</strong>
          </div>
          <div>
            <span>均值</span>
            <strong>{avgBpm}</strong>
          </div>
          <div>
            <span>最高</span>
            <strong>{maxBpm}</strong>
          </div>
          <div>
            <span>时长</span>
            <strong>{formatDuration(sessionSeconds)}</strong>
          </div>
        </div>
      </div>

      <div className="drawer-card">
        <div className="drawer-card-title">
          <TrendingUp size={15} />
          <span>场景预设与突发事件</span>
        </div>

        <div className="preset-grid">
          {SIMULATOR_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              disabled={connected}
              className={`preset-chip ${activePreset === preset.id ? 'is-active' : ''}`}
              onClick={() => onApplyPreset(preset.id)}
            >
              <span>{preset.label}</span>
              <small>{preset.description}</small>
            </button>
          ))}
        </div>

        <div className="spike-drop-row">
          <button
            type="button"
            disabled={connected}
            className="shell-btn shell-btn-spike"
            onClick={onSpike}
          >
            <Flame size={15} />
            <span>+35 飙升 (Spike)</span>
          </button>
          <button
            type="button"
            disabled={connected}
            className="shell-btn shell-btn-drop"
            onClick={onDrop}
          >
            <Snowflake size={15} />
            <span>-25 回落 (Drop)</span>
          </button>
        </div>
      </div>

      <div className="drawer-card">
        <div className="drawer-card-title">
          <Hand size={15} />
          <span>手动节拍测速 (Tap-to-Beat)</span>
        </div>
        <button
          type="button"
          disabled={connected}
          className="tap-beat-pad"
          onClick={onTapBeat}
        >
          <Hand size={18} />
          <div>
            <strong>跟随心跳或鼓点连续点击</strong>
            <small>
              {tapCount > 0
                ? `已采样 ${tapCount} 次节拍 · 当前 ${bpm} BPM`
                : '连续轻触至少 2 次即可自动计算 BPM'}
            </small>
          </div>
        </button>

        <label className="shell-toggle-row">
          <div>
            <span>HRV 自然呼吸波动</span>
            <small>在模拟模式下叠加真实呼吸窦性心律微幅起伏</small>
          </div>
          <input
            type="checkbox"
            checked={hrvEnabled}
            disabled={connected}
            onChange={(e) => onToggleHrv(e.target.checked)}
          />
        </label>
      </div>

      <div className="drawer-card">
        <div className="drawer-card-header">
          <span className="drawer-card-title">MaxHR 区间校准</span>
          <strong className="calibration-val">{maxHr} BPM</strong>
        </div>
        <input
          type="range"
          className="shell-range"
          min={140}
          max={220}
          value={maxHr}
          aria-label="最大心率校准"
          onChange={(e) => onSetMaxHr(Number(e.target.value))}
        />
        <div className="zone-thresholds-grid">
          {thresholds.map((t) => (
            <div
              key={t.zone}
              className={`zone-threshold-pill ${zone === t.zone ? 'is-current' : ''}`}
            >
              <span>{ZONE_SHORT_NAMES[t.zone]}</span>
              <small>
                {t.minBpm}-{t.maxBpm}
              </small>
            </div>
          ))}
        </div>
      </div>

      <div className="drawer-card">
        <div className="drawer-card-title">
          <Monitor size={15} />
          <span>主播推流色键背景 (Chroma Key)</span>
        </div>
        <div className="segmented-control">
          {(
            [
              { id: 'none', label: '主题原背景' },
              { id: 'green', label: 'OBS 绿幕' },
              { id: 'blue', label: 'OBS 蓝幕' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              className={chromaKey === item.id ? 'is-active' : ''}
              onClick={() => onSetChromaKey(item.id)}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
});
