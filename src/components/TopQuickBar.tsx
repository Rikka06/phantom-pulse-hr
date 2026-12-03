import {
  Activity,
  Battery,
  Bluetooth,
  Eye,
  EyeOff,
  Hand,
  Maximize2,
  Minimize2,
  Radio,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { BroadcastMode } from '../core/broadcastSync';
import type { HeartRateTelemetry, HeartRateThemePlugin } from '../core/types';

interface TopQuickBarProps {
  telemetry: HeartRateTelemetry;
  activeTheme: HeartRateThemePlugin | undefined;
  isMuted: boolean;
  isHudHidden: boolean;
  isFullscreen: boolean;
  broadcastMode?: BroadcastMode;
  onTriggerFunAction: () => void;
  onToggleMute: () => void;
  onToggleHudHidden: () => void;
  onToggleFullscreen: () => void;
}

const DEFAULT_ZONE_COLORS = {
  rest: '#38bdf8',
  normal: '#22c55e',
  elevated: '#f59e0b',
  high: '#f97316',
  critical: '#ef4444',
} as const;

/**
 * Floating top-right bar providing instant access to live BPM pill,
 * active theme Fun Action, Web Audio toggle, OBS Clean Broadcast toggle,
 * and prominent One-Click Fullscreen.
 */
export function TopQuickBar({
  telemetry,
  activeTheme,
  isMuted,
  isHudHidden,
  isFullscreen,
  broadcastMode = 'off',
  onTriggerFunAction,
  onToggleMute,
  onToggleHudHidden,
  onToggleFullscreen,
}: TopQuickBarProps) {
  if (isHudHidden) {
    return (
      <button
        type="button"
        className="hud-restore-pill"
        onClick={(e) => {
          e.stopPropagation();
          onToggleHudHidden();
        }}
        title="恢复控制界面 (快捷键 H)"
        aria-label="恢复控制界面"
      >
        <Eye size={14} />
        <span>显示界面 (H)</span>
      </button>
    );
  }

  const zoneMeta = activeTheme?.zones[telemetry.zone];
  const zoneColor = zoneMeta?.color ?? DEFAULT_ZONE_COLORS[telemetry.zone];
  const accentColor = activeTheme?.accentColor ?? zoneColor;
  const funLabel = activeTheme?.funActionLabel ?? '脉冲特效';

  const SourceIcon =
    telemetry.source === 'bluetooth'
      ? Bluetooth
      : telemetry.source === 'tap'
        ? Hand
        : Activity;

  const sourceLabel =
    telemetry.source === 'bluetooth'
      ? 'BLE'
      : telemetry.source === 'tap'
        ? 'TAP'
        : 'SIM';

  return (
    <header
      className="top-quick-bar"
      onClick={(e) => e.stopPropagation()}
      aria-label="快捷操作栏"
    >
      <div className="quick-bpm-pill" title={`心率来源: ${sourceLabel}`}>
        <span
          className="quick-pulse-dot"
          style={{
            backgroundColor: zoneColor,
            boxShadow: `0 0 ${6 + telemetry.pulse * 12}px ${zoneColor}`,
            transform: `scale(${(0.9 + telemetry.pulse * 0.45).toFixed(3)})`,
          }}
        />
        <SourceIcon size={13} className="quick-source-icon" />
        <strong className="quick-bpm-num">{telemetry.bpm}</strong>
        <span className="quick-bpm-unit">BPM</span>
        <span className="quick-zone-tag" style={{ color: zoneColor }}>
          {zoneMeta?.label ?? telemetry.zone.toUpperCase()}
        </span>
        {telemetry.batteryLevel !== null && (
          <span className="quick-battery" title={`设备电量 ${telemetry.batteryLevel}%`}>
            <Battery size={12} />
            <span>{telemetry.batteryLevel}%</span>
          </span>
        )}
        {broadcastMode !== 'off' && (
          <span
            className={`quick-broadcast-tag is-${broadcastMode}`}
            title={
              broadcastMode === 'send'
                ? '正在发送同源心率广播'
                : '正在接收同源心率广播'
            }
          >
            <Radio size={11} />
            <span>{broadcastMode === 'send' ? 'TX' : 'RX'}</span>
          </span>
        )}
      </div>

      <button
        type="button"
        className="quick-btn quick-btn-fun"
        style={{
          borderColor: `${accentColor}66`,
          boxShadow: `0 0 18px ${accentColor}26`,
        }}
        onClick={onTriggerFunAction}
        title={`${funLabel} (快捷键 Enter / E)`}
        aria-label={funLabel}
      >
        <Sparkles size={14} style={{ color: accentColor }} />
        <span className="quick-btn-label">{funLabel}</span>
        <kbd className="quick-kbd">E</kbd>
      </button>

      <button
        type="button"
        className={`quick-btn ${!isMuted ? 'is-active' : ''}`}
        onClick={onToggleMute}
        title={
          isMuted
            ? `开启心跳音效 (${activeTheme?.audioProfile ?? 'lubdub'})`
            : '静音心跳音效 (M)'
        }
        aria-label={isMuted ? '开启心跳音效' : '静音心跳音效'}
      >
        {isMuted ? <VolumeX size={15} /> : <Volume2 size={15} />}
        <span className="quick-btn-text-desktop">{isMuted ? '静音' : '音效'}</span>
      </button>

      <button
        type="button"
        className="quick-btn"
        onClick={onToggleHudHidden}
        title="纯净播流模式：隐藏所有 UI 控件 (快捷键 H)"
        aria-label="隐藏 UI 控件"
      >
        <EyeOff size={15} />
        <span className="quick-btn-text-desktop">隐藏UI</span>
        <kbd className="quick-kbd">H</kbd>
      </button>

      <button
        type="button"
        className={`quick-btn quick-btn-fullscreen ${isFullscreen ? 'is-fullscreen' : ''}`}
        onClick={onToggleFullscreen}
        title={isFullscreen ? '退出全屏 (快捷键 F)' : '一键全屏 (快捷键 F)'}
        aria-label={isFullscreen ? '退出全屏' : '一键全屏'}
      >
        {isFullscreen ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
        <span className="quick-btn-fullscreen-label">
          {isFullscreen ? '退出全屏' : '一键全屏'}
        </span>
        <kbd className="quick-kbd">F</kbd>
      </button>
    </header>
  );
}
