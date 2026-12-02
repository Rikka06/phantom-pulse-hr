import { memo } from 'react';
import {
  Activity,
  AlertCircle,
  Battery,
  Bluetooth,
  BluetoothOff,
  CheckCircle2,
  Cpu,
  Radio,
} from 'lucide-react';
import { getBluetoothSupportMessage } from '../../core/bluetooth';
import type { BluetoothDebugInfo } from '../../core/types';

interface ConnectionTabProps {
  debugInfo: BluetoothDebugInfo;
  isConnecting: boolean;
  onConnect: () => void;
  onDisconnect: () => void;
}

export const ConnectionTab = memo(function ConnectionTab({
  debugInfo,
  isConnecting,
  onConnect,
  onDisconnect,
}: ConnectionTabProps) {
  const supportWarning = getBluetoothSupportMessage();
  const isConnected = debugInfo.state === 'connected';

  const contactText =
    debugInfo.sensorContactSupported === null
      ? '待上报'
      : !debugInfo.sensorContactSupported
        ? '设备未支持接触检测'
        : debugInfo.sensorContactDetected
          ? '已接触皮肤'
          : '未检测到佩戴';

  return (
    <div className="drawer-section-stack">
      {supportWarning && (
        <div className="drawer-alert drawer-alert-warn" role="status">
          <AlertCircle size={16} />
          <p>{supportWarning}</p>
        </div>
      )}

      {debugInfo.errorMessage && (
        <div className="drawer-alert drawer-alert-error" role="alert">
          <AlertCircle size={16} />
          <p>{debugInfo.errorMessage}</p>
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

        <div className="drawer-action-row">
          {!isConnected ? (
            <button
              type="button"
              className="shell-btn shell-btn-primary shell-btn-full"
              disabled={!debugInfo.supported || !debugInfo.secureContext || isConnecting}
              onClick={onConnect}
            >
              <Bluetooth size={16} />
              <span>{isConnecting ? '正在配对蓝牙设备...' : '连接蓝牙心率设备'}</span>
            </button>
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
            <Cpu size={15} />
            <span>BLE 调试详情 (0x2A37)</span>
          </div>
          <span className="ble-packet-count">
            <Activity size={12} /> {debugInfo.packetCount} 包
          </span>
        </div>

        <div className="ble-debug-rows">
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
