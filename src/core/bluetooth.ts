import type { BluetoothDebugInfo } from './types';

export const HEART_RATE_SERVICE_UUID = 0x180d;
export const HEART_RATE_MEASUREMENT_UUID = 0x2a37;
export const BATTERY_SERVICE_UUID = 0x180f;
export const BATTERY_LEVEL_UUID = 0x2a19;

interface WebBluetoothCharacteristicEvent extends Event {
  target: EventTarget & {
    value?: DataView;
  };
}

interface WebBluetoothRemoteGATTCharacteristic extends EventTarget {
  value?: DataView;
  startNotifications(): Promise<WebBluetoothRemoteGATTCharacteristic>;
  stopNotifications(): Promise<WebBluetoothRemoteGATTCharacteristic>;
  readValue(): Promise<DataView>;
}

interface WebBluetoothRemoteGATTService {
  getCharacteristic(
    characteristic: number | string
  ): Promise<WebBluetoothRemoteGATTCharacteristic>;
}

interface WebBluetoothRemoteGATTServer {
  connected: boolean;
  connect(): Promise<WebBluetoothRemoteGATTServer>;
  disconnect(): void;
  getPrimaryService(service: number | string): Promise<WebBluetoothRemoteGATTService>;
}

interface WebBluetoothDevice extends EventTarget {
  id: string;
  name?: string;
  gatt?: WebBluetoothRemoteGATTServer;
}

interface WebBluetoothAPI {
  requestDevice(options: {
    filters: Array<{ services: Array<number | string> }>;
    optionalServices?: Array<number | string>;
  }): Promise<WebBluetoothDevice>;
}

function getBluetoothApi(): WebBluetoothAPI | null {
  if (typeof navigator === 'undefined') {
    return null;
  }
  const nav = navigator as Navigator & { bluetooth?: WebBluetoothAPI };
  return nav.bluetooth ?? null;
}

export function isWebBluetoothSupported(): boolean {
  return getBluetoothApi() !== null;
}

export function getBluetoothSupportMessage(): string | null {
  if (typeof window === 'undefined') {
    return '当前环境不支持浏览器蓝牙 API。';
  }
  if (!window.isSecureContext) {
    return '当前页面不是 HTTPS 安全上下文，浏览器已禁用 Web Bluetooth。请改用 HTTPS 或 localhost 访问。';
  }
  if (!isWebBluetoothSupported()) {
    return '当前浏览器不支持 Web Bluetooth API（Safari/Firefox/内置网页暂不支持）。请使用桌面或 Android 版 Chrome / Edge / Opera，或在 iOS 使用 Bluefy 浏览器；也可直接使用模拟器体验全部主题。';
  }
  return null;
}

export interface ParsedHeartRatePacket {
  bpm: number;
  hrFormat: 'uint8' | 'uint16';
  sensorContactSupported: boolean;
  sensorContactDetected: boolean | null;
  energyExpendedKj: number | null;
  rrIntervalsMs: number[];
  rawHex: string;
}

function formatPacketHex(view: DataView): string {
  const bytes: string[] = [];
  for (let i = 0; i < view.byteLength; i++) {
    bytes.push(view.getUint8(i).toString(16).padStart(2, '0').toUpperCase());
  }
  return bytes.join(' ');
}

/**
 * Parses Bluetooth SIG Heart Rate Measurement characteristic (0x2A37) payload.
 */
export function parseHeartRateMeasurement(value: DataView): ParsedHeartRatePacket {
  if (value.byteLength < 2) {
    throw new Error('Invalid 0x2A37 payload: fewer than 2 bytes');
  }

  const flags = value.getUint8(0);
  const isUint16 = (flags & 0x01) !== 0;
  const contactBits = (flags >> 1) & 0x03;
  const sensorContactSupported = (contactBits & 0x02) !== 0;
  const sensorContactDetected = sensorContactSupported
    ? (contactBits & 0x01) !== 0
    : null;
  const hasEnergyExpended = (flags & 0x08) !== 0;
  const hasRrInterval = (flags & 0x10) !== 0;

  let offset = 1;
  let bpm: number;

  if (isUint16) {
    if (offset + 2 > value.byteLength) {
      throw new Error('Truncated UINT16 heart rate field');
    }
    bpm = value.getUint16(offset, true);
    offset += 2;
  } else {
    bpm = value.getUint8(offset);
    offset += 1;
  }

  let energyExpendedKj: number | null = null;
  if (hasEnergyExpended && offset + 2 <= value.byteLength) {
    energyExpendedKj = value.getUint16(offset, true);
    offset += 2;
  }

  const rrIntervalsMs: number[] = [];
  if (hasRrInterval) {
    while (offset + 2 <= value.byteLength) {
      const rawRr = value.getUint16(offset, true);
      // Bluetooth GATT spec encodes RR-Interval in units of 1/1024 seconds.
      rrIntervalsMs.push(Math.round((rawRr / 1024) * 1000));
      offset += 2;
    }
  }

  return {
    bpm,
    hrFormat: isUint16 ? 'uint16' : 'uint8',
    sensorContactSupported,
    sensorContactDetected,
    energyExpendedKj,
    rrIntervalsMs,
    rawHex: formatPacketHex(value),
  };
}

function translateBluetoothError(err: unknown): string {
  if (!(err instanceof Error)) {
    return '蓝牙连接失败，请重试。';
  }
  switch (err.name) {
    case 'NotFoundError':
      return '未选择蓝牙心率设备（已取消配对）。';
    case 'SecurityError':
    case 'NotAllowedError':
      return '蓝牙权限被拒绝，请在浏览器中允许蓝牙设备访问后重试。';
    case 'NetworkError':
      return '蓝牙连接意外中断或设备超出范围，请确保心率带/手表佩戴妥当并靠近电脑或手机。';
    case 'NotSupportedError':
      return '所选设备未广播标准心率服务 (0x180D) 或当前系统不支持该 GATT 特征。';
    case 'InvalidStateError':
      return '蓝牙适配器未就绪或设备连接状态异常，请重试。';
    default:
      return `蓝牙连接错误：${err.message}`;
  }
}

export interface BluetoothClientCallbacks {
  onMeasurement?: (packet: ParsedHeartRatePacket) => void;
  onBatteryLevel?: (level: number) => void;
  onDisconnected?: (reason?: string) => void;
  onDebugChange?: (debug: BluetoothDebugInfo) => void;
}

/**
 * Stateful Web Bluetooth GATT client for standard 0x180D Heart Rate Monitors.
 */
export class HeartRateBluetoothClient {
  private device: WebBluetoothDevice | null = null;
  private hrChar: WebBluetoothRemoteGATTCharacteristic | null = null;
  private batteryChar: WebBluetoothRemoteGATTCharacteristic | null = null;
  private callbacks: BluetoothClientCallbacks;
  private debugInfo: BluetoothDebugInfo;

  constructor(callbacks: BluetoothClientCallbacks = {}) {
    this.callbacks = callbacks;
    this.debugInfo = {
      supported: isWebBluetoothSupported(),
      secureContext: typeof window !== 'undefined' ? window.isSecureContext : false,
      state: 'idle',
      errorMessage: null,
      deviceId: null,
      deviceName: null,
      batteryLevel: null,
      sensorContactSupported: null,
      sensorContactDetected: null,
      hrFormat: null,
      energyExpendedKj: null,
      lastRrIntervalsMs: [],
      lastPacketHex: null,
      packetCount: 0,
      lastUpdatedAt: null,
    };
  }

  public getDebugInfo(): BluetoothDebugInfo {
    return { ...this.debugInfo };
  }

  private emitDebug(patch: Partial<BluetoothDebugInfo>): void {
    this.debugInfo = {
      ...this.debugInfo,
      ...patch,
    };
    this.callbacks.onDebugChange?.(this.getDebugInfo());
  }

  private handleHrNotification = (event: Event): void => {
    const btEvent = event as WebBluetoothCharacteristicEvent;
    const value = btEvent.target?.value;
    if (!value) return;

    try {
      const packet = parseHeartRateMeasurement(value);
      this.emitDebug({
        sensorContactSupported: packet.sensorContactSupported,
        sensorContactDetected: packet.sensorContactDetected,
        hrFormat: packet.hrFormat,
        energyExpendedKj: packet.energyExpendedKj,
        lastRrIntervalsMs:
          packet.rrIntervalsMs.length > 0
            ? packet.rrIntervalsMs
            : this.debugInfo.lastRrIntervalsMs,
        lastPacketHex: packet.rawHex,
        packetCount: this.debugInfo.packetCount + 1,
        lastUpdatedAt: Date.now(),
        errorMessage: null,
      });
      this.callbacks.onMeasurement?.(packet);
    } catch (err) {
      this.emitDebug({
        errorMessage: err instanceof Error ? err.message : '数据包解析异常',
      });
    }
  };

  private handleBatteryNotification = (event: Event): void => {
    const btEvent = event as WebBluetoothCharacteristicEvent;
    const value = btEvent.target?.value;
    if (!value || value.byteLength < 1) return;
    const level = Math.min(100, Math.max(0, value.getUint8(0)));
    this.emitDebug({ batteryLevel: level });
    this.callbacks.onBatteryLevel?.(level);
  };

  private handleGattDisconnected = (): void => {
    this.cleanupListeners();
    this.emitDebug({
      state: 'disconnected',
      errorMessage: '设备已断开连接（可能是超出范围或心率带进入休眠）。',
    });
    this.callbacks.onDisconnected?.('设备已断开连接');
  };

  private cleanupListeners(): void {
    if (this.hrChar) {
      this.hrChar.removeEventListener(
        'characteristicvaluechanged',
        this.handleHrNotification
      );
      this.hrChar = null;
    }
    if (this.batteryChar) {
      this.batteryChar.removeEventListener(
        'characteristicvaluechanged',
        this.handleBatteryNotification
      );
      this.batteryChar = null;
    }
    if (this.device) {
      this.device.removeEventListener(
        'gattserverdisconnected',
        this.handleGattDisconnected
      );
    }
  }

  public async connect(): Promise<void> {
    const supportMsg = getBluetoothSupportMessage();
    const api = getBluetoothApi();
    if (supportMsg || !api) {
      const msg = supportMsg ?? '当前浏览器不支持 Web Bluetooth。';
      this.emitDebug({
        supported: false,
        state: 'error',
        errorMessage: msg,
      });
      throw new Error(msg);
    }

    await this.disconnect(false);

    this.emitDebug({
      state: 'connecting',
      errorMessage: null,
      packetCount: 0,
      lastPacketHex: null,
      lastRrIntervalsMs: [],
    });

    try {
      const device = await api.requestDevice({
        filters: [{ services: [HEART_RATE_SERVICE_UUID] }],
        optionalServices: [BATTERY_SERVICE_UUID],
      });

      this.device = device;
      device.addEventListener('gattserverdisconnected', this.handleGattDisconnected);

      if (!device.gatt) {
        throw new Error('该蓝牙设备不支持 GATT 连接。');
      }

      const server = await device.gatt.connect();
      const hrService = await server.getPrimaryService(HEART_RATE_SERVICE_UUID);
      const hrChar = await hrService.getCharacteristic(HEART_RATE_MEASUREMENT_UUID);

      this.hrChar = hrChar;
      hrChar.addEventListener('characteristicvaluechanged', this.handleHrNotification);
      await hrChar.startNotifications();

      const deviceName = device.name?.trim() || 'BLE Heart Rate Monitor';
      this.emitDebug({
        state: 'connected',
        deviceId: device.id,
        deviceName,
        batteryLevel: null,
        errorMessage: null,
      });

      // Battery service (0x180F) is optional on many heart rate straps/watches.
      try {
        const batteryService = await server.getPrimaryService(BATTERY_SERVICE_UUID);
        const batteryChar = await batteryService.getCharacteristic(BATTERY_LEVEL_UUID);
        this.batteryChar = batteryChar;
        const initialBattery = await batteryChar.readValue();
        if (initialBattery.byteLength >= 1) {
          const level = Math.min(100, Math.max(0, initialBattery.getUint8(0)));
          this.emitDebug({ batteryLevel: level });
          this.callbacks.onBatteryLevel?.(level);
        }
        batteryChar.addEventListener(
          'characteristicvaluechanged',
          this.handleBatteryNotification
        );
        await batteryChar.startNotifications().catch(() => {
          // Some devices support battery read without notifications.
        });
      } catch {
        // Ignore absent battery service gracefully.
      }
    } catch (err) {
      await this.disconnect(false);
      const message = translateBluetoothError(err);
      this.emitDebug({
        state: 'error',
        errorMessage: message,
      });
      throw new Error(message);
    }
  }

  public async disconnect(notify = true): Promise<void> {
    const hrChar = this.hrChar;
    const batteryChar = this.batteryChar;
    const device = this.device;

    this.cleanupListeners();
    this.device = null;

    try {
      if (hrChar && device?.gatt?.connected) {
        await hrChar.stopNotifications().catch(() => {});
      }
      if (batteryChar && device?.gatt?.connected) {
        await batteryChar.stopNotifications().catch(() => {});
      }
      if (device?.gatt?.connected) {
        device.gatt.disconnect();
      }
    } catch {
      // Best-effort disconnect cleanup.
    }

    if (notify) {
      this.emitDebug({
        state: 'disconnected',
        deviceId: null,
        deviceName: null,
        batteryLevel: null,
        sensorContactSupported: null,
        sensorContactDetected: null,
        errorMessage: null,
      });
      this.callbacks.onDisconnected?.();
    }
  }
}
