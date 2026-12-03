import {
  Activity,
  Bluetooth,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Palette,
  Sliders,
  Sparkles,
} from 'lucide-react';
import type { BluetoothConnectOptions } from '../core/bluetooth';
import type { BroadcastMode } from '../core/broadcastSync';
import type {
  BluetoothDebugInfo,
  ChromaKeyMode,
  HeartRateTelemetry,
  HeartRateThemePlugin,
  SimulatorPresetId,
  ThemeOptionsMap,
  ThemeOptionValue,
} from '../core/types';
import { ConnectionTab } from './drawer/ConnectionTab';
import { SimulatorTab } from './drawer/SimulatorTab';
import { ThemeOptionsTab } from './drawer/ThemeOptionsTab';
import { ThemeSwitcherTab } from './drawer/ThemeSwitcherTab';

export type DrawerTabId = 'connection' | 'simulator' | 'themes' | 'options';

interface ControlsDrawerProps {
  isMobile: boolean;
  isOpen: boolean;
  isHudHidden: boolean;
  activeTab: DrawerTabId;
  telemetry: HeartRateTelemetry;
  debugInfo: BluetoothDebugInfo;
  isConnectingBle: boolean;
  broadcastMode: BroadcastMode;
  broadcastSupported: boolean;
  broadcastPacketCount: number;
  broadcastLastSenderName: string | null;
  broadcastLastUpdatedAt: number | null;
  activePreset: SimulatorPresetId | null;
  hrvEnabled: boolean;
  maxHr: number;
  chromaKey: ChromaKeyMode;
  tapCount: number;
  themes: readonly HeartRateThemePlugin[];
  activeTheme: HeartRateThemePlugin | undefined;
  themeOptions: ThemeOptionsMap;
  onSetOpen: (open: boolean) => void;
  onSelectTab: (tab: DrawerTabId) => void;
  onConnectBle: (options?: BluetoothConnectOptions) => void;
  onDisconnectBle: () => void;
  onSetBroadcastMode: (mode: BroadcastMode) => void;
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
  onSelectTheme: (id: string) => void;
  onSetThemeOption: (key: string, value: ThemeOptionValue) => void;
  onResetThemeOptions: () => void;
  onTriggerFunAction: () => void;
}

const TABS: ReadonlyArray<{
  id: DrawerTabId;
  label: string;
  Icon: typeof Bluetooth;
}> = [
  { id: 'themes', label: '主题', Icon: Palette },
  { id: 'simulator', label: '模拟', Icon: Activity },
  { id: 'connection', label: '连接', Icon: Bluetooth },
  { id: 'options', label: '设置', Icon: Sliders },
];

export function ControlsDrawer({
  isMobile,
  isOpen,
  isHudHidden,
  activeTab,
  telemetry,
  debugInfo,
  isConnectingBle,
  broadcastMode,
  broadcastSupported,
  broadcastPacketCount,
  broadcastLastSenderName,
  broadcastLastUpdatedAt,
  activePreset,
  hrvEnabled,
  maxHr,
  chromaKey,
  tapCount,
  themes,
  activeTheme,
  themeOptions,
  onSetOpen,
  onSelectTab,
  onConnectBle,
  onDisconnectBle,
  onSetBroadcastMode,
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
  onSelectTheme,
  onSetThemeOption,
  onResetThemeOptions,
  onTriggerFunAction,
}: ControlsDrawerProps) {
  if (isHudHidden) {
    return null;
  }

  const renderTabContent = () => {
    switch (activeTab) {
      case 'connection':
        return (
          <ConnectionTab
            debugInfo={debugInfo}
            isConnecting={isConnectingBle}
            activeThemeId={activeTheme?.id ?? 'persona5'}
            broadcastMode={broadcastMode}
            broadcastSupported={broadcastSupported}
            broadcastPacketCount={broadcastPacketCount}
            broadcastLastSenderName={broadcastLastSenderName}
            broadcastLastUpdatedAt={broadcastLastUpdatedAt}
            onConnect={onConnectBle}
            onDisconnect={onDisconnectBle}
            onSetBroadcastMode={onSetBroadcastMode}
          />
        );
      case 'simulator':
        return (
          <SimulatorTab
            bpm={telemetry.bpm}
            zone={telemetry.zone}
            deltaBpm={telemetry.deltaBpm}
            minBpm={telemetry.minBpm}
            maxBpm={telemetry.maxBpm}
            avgBpm={telemetry.avgBpm}
            sessionSeconds={telemetry.sessionSeconds}
            source={telemetry.source}
            connected={telemetry.connected}
            isPaused={telemetry.isPaused}
            activePreset={activePreset}
            hrvEnabled={hrvEnabled}
            maxHr={maxHr}
            chromaKey={chromaKey}
            tapCount={tapCount}
            onSetBpm={onSetBpm}
            onAdjustBpm={onAdjustBpm}
            onApplyPreset={onApplyPreset}
            onSpike={onSpike}
            onDrop={onDrop}
            onTapBeat={onTapBeat}
            onToggleHrv={onToggleHrv}
            onSetMaxHr={onSetMaxHr}
            onSetChromaKey={onSetChromaKey}
            onTogglePause={onTogglePause}
            onResetStats={onResetStats}
          />
        );
      case 'themes':
        return (
          <ThemeSwitcherTab
            themes={themes}
            activeThemeId={activeTheme?.id ?? null}
            onSelectTheme={onSelectTheme}
          />
        );
      case 'options':
        return (
          <ThemeOptionsTab
            activeTheme={activeTheme}
            values={themeOptions}
            onSetOption={onSetThemeOption}
            onResetOptions={onResetThemeOptions}
          />
        );
    }
  };

  if (isMobile) {
    return (
      <div
        className="mobile-controls-anchor"
        onClick={(e) => e.stopPropagation()}
      >
        {isOpen && (
          <section
            className="mobile-bottom-sheet"
            aria-label="移动控制面板"
          >
            <div className="mobile-sheet-handle-row">
              <button
                type="button"
                className="mobile-sheet-close"
                onClick={() => onSetOpen(false)}
                aria-label="收起控制面板"
              >
                <span className="mobile-sheet-grabber" />
                <ChevronDown size={16} />
              </button>
            </div>

            <nav className="drawer-tabs" aria-label="控制面板标签">
              {TABS.map(({ id, label, Icon }) => (
                <button
                  key={id}
                  type="button"
                  className={activeTab === id ? 'is-active' : ''}
                  onClick={() => onSelectTab(id)}
                >
                  <Icon size={14} />
                  <span>{label}</span>
                  {id === 'options' && activeTheme?.options?.length ? (
                    <em className="tab-count">{activeTheme.options.length}</em>
                  ) : null}
                </button>
              ))}
            </nav>

            <div className="drawer-scroll-body">{renderTabContent()}</div>
          </section>
        )}

        <div className="mobile-bottom-bar">
          <button
            type="button"
            className="mobile-bar-chip"
            onClick={() => {
              onSelectTab('simulator');
              onSetOpen(!isOpen || activeTab !== 'simulator');
            }}
            aria-label="打开心率模拟器"
          >
            <Activity size={14} />
            <strong>{telemetry.bpm}</strong>
            <span className="mobile-bar-chip-unit">BPM</span>
          </button>

          <button
            type="button"
            className="mobile-bar-fun"
            style={{
              borderColor: activeTheme?.accentColor
                ? `${activeTheme.accentColor}77`
                : undefined,
            }}
            onClick={onTriggerFunAction}
            aria-label={activeTheme?.funActionLabel ?? '互动特效'}
          >
            <Sparkles size={14} />
            <span className="mobile-bar-fun-label">
              {activeTheme?.funActionLabel ?? '互动特效'}
            </span>
          </button>

          <button
            type="button"
            className={`mobile-bar-toggle ${isOpen ? 'is-open' : ''}`}
            onClick={() => onSetOpen(!isOpen)}
            aria-label={isOpen ? '收起控制台' : '展开控制台'}
          >
            <Palette size={14} />
            <span>{isOpen ? '收起' : '控制台'}</span>
            {isOpen ? <ChevronDown size={14} /> : <ChevronUp size={14} />}
          </button>
        </div>
      </div>
    );
  }

  return (
    <aside
      className={`desktop-drawer-shell ${isOpen ? 'is-open' : 'is-collapsed'}`}
      onClick={(e) => e.stopPropagation()}
      aria-label="桌面控制面板"
    >
      {!isOpen ? (
        <button
          type="button"
          className="desktop-drawer-collapsed-btn"
          onClick={() => onSetOpen(true)}
          title="展开控制台（主题 / 模拟 / 连接 / 设置）"
        >
          <Sliders size={15} />
          <span>控制台</span>
          <span className="collapsed-theme-pill">
            {activeTheme?.name ?? '无主题'}
          </span>
          <ChevronRight size={15} />
        </button>
      ) : (
        <div className="desktop-drawer-panel">
          <div className="desktop-drawer-header">
            <div className="drawer-brand">
              <span className="drawer-brand-dot" />
              <div>
                <strong>PulseHUD Studio</strong>
                <small>{activeTheme?.name ?? '核心心率监测台'}</small>
              </div>
            </div>
            <button
              type="button"
              className="shell-icon-btn"
              onClick={() => onSetOpen(false)}
              title="收起控制台"
              aria-label="收起控制台"
            >
              <ChevronLeft size={16} />
            </button>
          </div>

          <nav className="drawer-tabs" aria-label="控制面板标签">
            {TABS.map(({ id, label, Icon }) => (
              <button
                key={id}
                type="button"
                className={activeTab === id ? 'is-active' : ''}
                onClick={() => onSelectTab(id)}
              >
                <Icon size={14} />
                <span>{label}</span>
                {id === 'options' && activeTheme?.options?.length ? (
                  <em className="tab-count">{activeTheme.options.length}</em>
                ) : null}
              </button>
            ))}
          </nav>

          <div className="drawer-scroll-body">{renderTabContent()}</div>
        </div>
      )}
    </aside>
  );
}
