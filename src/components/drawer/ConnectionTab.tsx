import { memo, useEffect, useRef, useState } from 'react';
import {
  Activity,
  AlertCircle,
  Battery,
  Bluetooth,
  BluetoothOff,
  Cast,
  Check,
  CheckCircle2,
  Copy,
  Cpu,
  Radio,
  Search,
} from 'lucide-react';
import {
  type BluetoothConnectOptions,
  detectLimitedBluetoothBrowser,
  getBluetoothSupportMessage,
} from '../../core/bluetooth';
import {
  type BroadcastMode,
  buildBroadcastStudioUrl,
  copyTextToClipboard,
} from '../../core/broadcastSync';
import type { BluetoothDebugInfo } from '../../core/types';

interface ConnectionTabProps {
  debugInfo: BluetoothDebugInfo;
  isConnecting: boolean;
  activeThemeId: string;
  broadcastMode: BroadcastMode;
  broadcastSupported: boolean;
  broadcastPacketCount: number;
  broadcastLastSenderName: string | null;
  broadcastLastUpdatedAt: number | null;
  onConnect: (options?: BluetoothConnectOptions) => void;
  onDisconnect: () => void;
  onSetBroadcastMode: (mode: BroadcastMode) => void;
}

export const ConnectionTab = memo(function ConnectionTab({
  debugInfo,
  isConnecting,
  activeThemeId,
  broadcastMode,
  broadcastSupported,
  broadcastPacketCount,
  broadcastLastSenderName,
  broadcastLastUpdatedAt,
  onConnect,
  onDisconnect,
  onSetBroadcastMode,
}: ConnectionTabProps) {
  const supportWarning = getBluetoothSupportMessage();
  const limitedBrowserWarning = !supportWarning ? detectLimitedBluetoothBrowser() : null;
  const isConnected = debugInfo.state === 'connected';
  const [copiedTarget, setCopiedTarget] = useState<'obs' | 'receive' | 'page' | null>(null);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const targetThemeId = activeThemeId || 'persona5';
  const currentPageUrl =
    typeof window !== 'undefined' ? window.location.href : '';
  const obsCleanUrl = buildBroadcastStudioUrl({
    themeId: targetThemeId,
    clean: true,
  });
  const receiverUrl = buildBroadcastStudioUrl({
    themeId: targetThemeId,
    clean: true,
    broadcastReceive: true,
  });

  const handleCopyUrl = async (target: 'obs' | 'receive' | 'page', url: string) => {
    if (!url) return;
    const ok = await copyTextToClipboard(url);
    if (!ok) return;
    setCopiedTarget(target);
    if (copyTimerRef.current !== null) {
      window.clearTimeout(copyTimerRef.current);
    }
    copyTimerRef.current = window.setTimeout(() => {
      setCopiedTarget(null);
    }, 1800);
  };

  const broadcastBadgeClass = !broadcastSupported
    ? 'is-muted'
    : broadcastMode === 'send'
      ? 'is-ok'
      : broadcastMode === 'receive'
        ? broadcastPacketCount > 0
          ? 'is-ok'
          : 'is-pending'
        : 'is-muted';

  const broadcastBadgeLabel = !broadcastSupported
    ? '浏览器不支持'
    : broadcastMode === 'send'
      ? '发送广播中'
      : broadcastMode === 'receive'
        ? broadcastPacketCount > 0
          ? '已接收同步'
          : '等待信号...'
        : '未开启';

  const contactText =
    debugInfo.sensorContactSupported === null
      ? '待上报'
      : !debugInfo.sensorContactSupported
        ? '设备未支持接触检测'
        : debugInfo.sensorContactDetected
          ? '已接触皮肤'
          : '未检测到佩戴';

  const adapterStatusText =
    debugInfo.adapterAvailable === true
      ? '可用'
      : debugInfo.adapterAvailable === false
        ? '不可用 / 未授权'
        : '未知';

  return (
    <div className="drawer-section-stack">
      {supportWarning && (
        <div className="drawer-alert drawer-alert-warn" role="status">
          <AlertCircle size={16} />
          <p>{supportWarning}</p>
        </div>
      )}

      {limitedBrowserWarning && (
        <div className="drawer-alert drawer-alert-warn" role="status">
          <AlertCircle size={16} />
          <div className="drawer-alert-body">
            <p>{limitedBrowserWarning}</p>
            {currentPageUrl && (
              <button
                type="button"
                className="shell-btn drawer-alert-btn"
                onClick={() => void handleCopyUrl('page', currentPageUrl)}
              >
                {copiedTarget === 'page' ? <Check size={13} /> : <Copy size={13} />}
                <span>
                  {copiedTarget === 'page'
                    ? '已复制网址，请粘贴到 Chrome / Edge 打开'
                    : '复制网址到 Chrome / Edge 打开'}
                </span>
              </button>
            )}
          </div>
        </div>
      )}

      {!supportWarning && debugInfo.adapterAvailable === false && (
        <div className="drawer-alert drawer-alert-warn" role="status">
          <AlertCircle size={16} />
          <p>
            浏览器报告当前蓝牙适配器不可用。请确认已开启系统蓝牙，并在系统设置中授予浏览器“附近设备 / 蓝牙”及“位置信息”权限。
          </p>
        </div>
      )}

      {debugInfo.errorMessage && (
        <div className="drawer-alert drawer-alert-error" role="alert">
          <AlertCircle size={16} />
          <div className="drawer-alert-body">
            <p>{debugInfo.errorMessage}</p>
            {currentPageUrl && !limitedBrowserWarning && (
              <button
                type="button"
                className="shell-btn drawer-alert-btn"
                onClick={() => void handleCopyUrl('page', currentPageUrl)}
              >
                {copiedTarget === 'page' ? <Check size={13} /> : <Copy size={13} />}
                <span>
                  {copiedTarget === 'page'
                    ? '已复制网址!'
                    : '复制当前网址（换 Chrome / Edge 打开）'}
                </span>
              </button>
            )}
          </div>
        </div>
      )}

      <div className="drawer-card">
        <div className="drawer-card-header">
          <div className="drawer-card-title">
            <Radio size={15} />
            <span>Web Bluetooth 心率设备 (0x180D)</span>
          </div>
          <span
            className={`status-badge ${
              isConnected
                ? 'is-ok'
                : isConnecting
                  ? 'is-pending'
                  : 'is-muted'
            }`}
          >
            {isConnected
              ? '已连接'
              : isConnecting
                ? '连接中...'
                : '未连接'}
          </span>
        </div>

        <p className="drawer-helper-text">
          支持标准蓝牙心率带、运动手表与心率广播设备（Polar / Garmin / Coospo /
          小米手环心率广播模式等）。
        </p>

        <div className="drawer-action-stack">
          {!isConnected ? (
            <>
              <button
                type="button"
                className="shell-btn shell-btn-primary shell-btn-full"
                disabled={!debugInfo.supported || !debugInfo.secureContext || isConnecting}
                onClick={() => onConnect()}
              >
                <Bluetooth size={16} />
                <span>{isConnecting ? '正在配对蓝牙设备...' : '连接蓝牙心率设备'}</span>
              </button>
              <button
                type="button"
                className="shell-btn shell-btn-full drawer-compat-btn"
                disabled={!debugInfo.supported || !debugInfo.secureContext || isConnecting}
                onClick={() => onConnect({ acceptAllDevices: true })}
                title="若手表/手环未在广播包中声明 0x180D 服务，可用此模式扫描全部附近蓝牙设备"
              >
                <Search size={14} />
                <span>兼容模式：扫描全部附近蓝牙设备</span>
              </button>
            </>
          ) : (
            <button
              type="button"
              className="shell-btn shell-btn-danger shell-btn-full"
              onClick={onDisconnect}
            >
              <BluetoothOff size={16} />
              <span>断开蓝牙连接</span>
            </button>
          )}
        </div>

        <div className="ble-meta-grid">
          <div className="ble-meta-item">
            <span className="ble-meta-label">设备名称</span>
            <strong className="ble-meta-val">
              {debugInfo.deviceName ?? '—'}
            </strong>
          </div>
          <div className="ble-meta-item">
            <span className="ble-meta-label">电池电量</span>
            <strong className="ble-meta-val">
              {debugInfo.batteryLevel !== null ? (
                <span className="inline-icon-val">
                  <Battery size={13} />
                  {debugInfo.batteryLevel}%
                </span>
              ) : (
                '—'
              )}
            </strong>
          </div>
          <div className="ble-meta-item">
            <span className="ble-meta-label">佩戴接触</span>
            <strong className="ble-meta-val">
              {debugInfo.sensorContactDetected === true ? (
                <span className="inline-icon-val text-ok">
                  <CheckCircle2 size={13} />
                  {contactText}
                </span>
              ) : (
                contactText
              )}
            </strong>
          </div>
          <div className="ble-meta-item">
            <span className="ble-meta-label">采样格式</span>
            <strong className="ble-meta-val">
              {debugInfo.hrFormat ? debugInfo.hrFormat.toUpperCase() : '—'}
            </strong>
          </div>
        </div>
      </div>

      <div className="drawer-card">
        <div className="drawer-card-header">
          <div className="drawer-card-title">
            <Cast size={15} />
            <span>心率广播 &amp; OBS 推流</span>
          </div>
          <span className={`status-badge ${broadcastBadgeClass}`}>
            {broadcastBadgeLabel}
          </span>
        </div>

        <p className="drawer-helper-text">
          在同一浏览器同源标签页间实时广播心率数据（适合主控台连接蓝牙或模拟器后，向纯净接收窗口同步画面用于直播采集）。
        </p>

        {!broadcastSupported && (
          <div className="drawer-alert drawer-alert-warn" role="status">
            <AlertCircle size={15} />
            <p>当前环境不支持 BroadcastChannel API，同源标签页广播不可用。</p>
          </div>
        )}

        <div className="broadcast-mode-row" role="group" aria-label="心率广播模式切换">
          <button
            type="button"
            disabled={!broadcastSupported}
            aria-pressed={broadcastMode === 'send'}
            className={`shell-btn broadcast-toggle-btn ${
              broadcastMode === 'send' ? 'is-active' : ''
            }`}
            onClick={() =>
              onSetBroadcastMode(broadcastMode === 'send' ? 'off' : 'send')
            }
          >
            <Radio size={14} />
            <span>发送实时心率广播</span>
          </button>

          <button
            type="button"
            disabled={!broadcastSupported}
            aria-pressed={broadcastMode === 'receive'}
            className={`shell-btn broadcast-toggle-btn ${
              broadcastMode === 'receive' ? 'is-active' : ''
            }`}
            onClick={() =>
              onSetBroadcastMode(broadcastMode === 'receive' ? 'off' : 'receive')
            }
          >
            <Activity size={14} />
            <span>接收同源广播</span>
          </button>
        </div>

        {broadcastMode !== 'off' && (
          <div className="ble-debug-rows broadcast-status-box">
            <div className="ble-debug-row">
              <span>{broadcastMode === 'send' ? '已发送帧数' : '已接收帧数'}</span>
              <code>{broadcastPacketCount} 帧</code>
            </div>
            {broadcastMode === 'receive' && (
              <div className="ble-debug-row">
                <span>远端信号源</span>
                <code>{broadcastLastSenderName ?? '等待发射端...'}</code>
              </div>
            )}
            <div className="ble-debug-row">
              <span>最近同步</span>
              <code>
                {broadcastLastUpdatedAt
                  ? new Date(broadcastLastUpdatedAt).toLocaleTimeString()
                  : '—'}
              </code>
            </div>
          </div>
        )}

        <div className="broadcast-copy-stack">
          <button
            type="button"
            className={`shell-btn shell-btn-full broadcast-copy-btn ${
              copiedTarget === 'obs' ? 'is-copied' : ''
            }`}
            onClick={() => void handleCopyUrl('obs', obsCleanUrl)}
            title={obsCleanUrl}
          >
            {copiedTarget === 'obs' ? <Check size={14} /> : <Copy size={14} />}
            <span>
              {copiedTarget === 'obs'
                ? '已复制 OBS 纯净链接!'
                : '复制 OBS 纯净链接'}
            </span>
            <code className="broadcast-query-tag">
              ?theme={targetThemeId}&amp;clean=1
            </code>
          </button>

          <button
            type="button"
            className={`shell-btn shell-btn-full broadcast-copy-btn ${
              copiedTarget === 'receive' ? 'is-copied' : ''
            }`}
            onClick={() => void handleCopyUrl('receive', receiverUrl)}
            title={receiverUrl}
          >
            {copiedTarget === 'receive' ? <Check size={14} /> : <Copy size={14} />}
            <span>
              {copiedTarget === 'receive'
                ? '已复制广播接收链接!'
                : '复制广播接收链接'}
            </span>
            <code className="broadcast-query-tag">
              ?theme={targetThemeId}&amp;clean=1&amp;broadcast=receive
            </code>
          </button>
        </div>
      </div>

      <div className="drawer-card">
        <div className="drawer-card-header">
          <div className="drawer-card-title">
            <Cpu size={15} />
            <span>BLE 调试详情 (0x2A37)</span>
          </div>
          <span className="ble-packet-count">
            <Activity size={12} /> {debugInfo.packetCount} 包
          </span>
        </div>

        <div className="ble-debug-rows">
          <div className="ble-debug-row">
            <span>蓝牙适配器</span>
            <code>{adapterStatusText}</code>
          </div>
          {debugInfo.lastErrorDetail && (
            <div className="ble-debug-row">
              <span>原始错误</span>
              <code>{debugInfo.lastErrorDetail}</code>
            </div>
          )}
          <div className="ble-debug-row">
            <span>原始 HEX 帧</span>
            <code>{debugInfo.lastPacketHex ?? '等待数据帧...'}</code>
          </div>
          <div className="ble-debug-row">
            <span>能量消耗 (kJ)</span>
            <code>
              {debugInfo.energyExpendedKj !== null
                ? `${debugInfo.energyExpendedKj} kJ`
                : '未包含'}
            </code>
          </div>
          <div className="ble-debug-row">
            <span>最近更新</span>
            <code>
              {debugInfo.lastUpdatedAt
                ? new Date(debugInfo.lastUpdatedAt).toLocaleTimeString()
                : '—'}
            </code>
          </div>
          <div className="ble-debug-row ble-debug-rr">
            <span>RR 间期 (ms)</span>
            <div className="rr-chip-list">
              {debugInfo.lastRrIntervalsMs.length > 0 ? (
                debugInfo.lastRrIntervalsMs.slice(-6).map((rr, i) => (
                  <span key={`${rr}-${i}`} className="rr-chip">
                    {rr}ms
                  </span>
                ))
              ) : (
                <code>设备未发送 RR 数据</code>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
});
