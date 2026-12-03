export const HR_BROADCAST_CHANNEL_NAME = 'pulsehud-hr-broadcast-v1';
export const BROADCAST_RECEIVER_DEVICE_NAME = '本地广播接收';

export type BroadcastMode = 'off' | 'send' | 'receive';

export interface HeartRateBroadcastPayload {
  bpm: number;
  rrIntervalsMs: number[];
  batteryLevel: number | null;
  deviceName: string | null;
  sensorContact: boolean | null;
  isPaused?: boolean;
}

export interface HeartRateBroadcastPacket extends HeartRateBroadcastPayload {
  type: 'hr-sync';
  version: 1;
  senderId: string;
  timestamp: number;
}

interface HeartRateBroadcastByeMessage {
  type: 'hr-bye';
  version: 1;
  senderId: string;
  timestamp: number;
}

export function isBroadcastChannelSupported(): boolean {
  return typeof window !== 'undefined' && typeof BroadcastChannel === 'function';
}

function createSenderId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `tab-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function sanitizeBroadcastPacket(raw: unknown): HeartRateBroadcastPacket | null {
  if (!raw || typeof raw !== 'object') {
    return null;
  }
  const msg = raw as Partial<HeartRateBroadcastPacket>;
  if (msg.type !== 'hr-sync' || msg.version !== 1) {
    return null;
  }
  if (typeof msg.senderId !== 'string' || !msg.senderId) {
    return null;
  }
  if (typeof msg.bpm !== 'number' || !Number.isFinite(msg.bpm)) {
    return null;
  }

  const rrIntervalsMs = Array.isArray(msg.rrIntervalsMs)
    ? msg.rrIntervalsMs.filter(
        (val): val is number => typeof val === 'number' && Number.isFinite(val) && val > 0
      )
    : [];

  const batteryLevel =
    typeof msg.batteryLevel === 'number' && Number.isFinite(msg.batteryLevel)
      ? Math.min(100, Math.max(0, Math.round(msg.batteryLevel)))
      : null;

  const deviceName =
    typeof msg.deviceName === 'string' && msg.deviceName.trim().length > 0
      ? msg.deviceName.trim()
      : null;

  const sensorContact =
    typeof msg.sensorContact === 'boolean' ? msg.sensorContact : null;

  return {
    type: 'hr-sync',
    version: 1,
    senderId: msg.senderId,
    timestamp:
      typeof msg.timestamp === 'number' && Number.isFinite(msg.timestamp)
        ? msg.timestamp
        : Date.now(),
    bpm: Math.min(220, Math.max(35, Math.round(msg.bpm))),
    rrIntervalsMs,
    batteryLevel,
    deviceName,
    sensorContact,
    isPaused: typeof msg.isPaused === 'boolean' ? msg.isPaused : undefined,
  };
}

/**
 * Lightweight same-origin heart rate telemetry relay over BroadcastChannel,
 * with graceful no-op fallback in environments without BroadcastChannel.
 */
export class HeartRateBroadcastSync {
  private channel: BroadcastChannel | null = null;
  private readonly senderId: string;
  private packetListeners = new Set<(packet: HeartRateBroadcastPacket) => void>();
  private byeListeners = new Set<(senderId: string) => void>();

  constructor() {
    this.senderId = createSenderId();
  }

  public isSupported(): boolean {
    return isBroadcastChannelSupported();
  }

  public getSenderId(): string {
    return this.senderId;
  }

  private ensureChannel(): BroadcastChannel | null {
    if (this.channel) {
      return this.channel;
    }
    if (!isBroadcastChannelSupported()) {
      return null;
    }
    try {
      const ch = new BroadcastChannel(HR_BROADCAST_CHANNEL_NAME);
      ch.onmessage = (event: MessageEvent<unknown>) => {
        const data = event.data as Partial<HeartRateBroadcastByeMessage> | null;
        if (data && typeof data === 'object' && data.type === 'hr-bye') {
          if (typeof data.senderId === 'string' && data.senderId !== this.senderId) {
            for (const listener of this.byeListeners) {
              listener(data.senderId);
            }
          }
          return;
        }

        const packet = sanitizeBroadcastPacket(event.data);
        if (!packet || packet.senderId === this.senderId) {
          return;
        }
        for (const listener of this.packetListeners) {
          listener(packet);
        }
      };
      this.channel = ch;
      return ch;
    } catch {
      return null;
    }
  }

  public publish(payload: HeartRateBroadcastPayload): boolean {
    const ch = this.ensureChannel();
    if (!ch) {
      return false;
    }
    const packet: HeartRateBroadcastPacket = {
      type: 'hr-sync',
      version: 1,
      senderId: this.senderId,
      timestamp: Date.now(),
      bpm: Math.min(220, Math.max(35, Math.round(payload.bpm))),
      rrIntervalsMs: [...payload.rrIntervalsMs],
      batteryLevel: payload.batteryLevel,
      deviceName: payload.deviceName,
      sensorContact: payload.sensorContact,
      isPaused: payload.isPaused,
    };
    try {
      ch.postMessage(packet);
      return true;
    } catch {
      return false;
    }
  }

  public publishBye(): void {
    if (!this.channel) {
      return;
    }
    const bye: HeartRateBroadcastByeMessage = {
      type: 'hr-bye',
      version: 1,
      senderId: this.senderId,
      timestamp: Date.now(),
    };
    try {
      this.channel.postMessage(bye);
    } catch {
      // Ignore closed/unavailable channel errors during teardown.
    }
  }

  public subscribe(
    onPacket: (packet: HeartRateBroadcastPacket) => void,
    onBye?: (senderId: string) => void
  ): () => void {
    this.packetListeners.add(onPacket);
    if (onBye) {
      this.byeListeners.add(onBye);
    }
    this.ensureChannel();
    return () => {
      this.packetListeners.delete(onPacket);
      if (onBye) {
        this.byeListeners.delete(onBye);
      }
    };
  }

  public close(): void {
    if (this.channel) {
      try {
        this.channel.onmessage = null;
        this.channel.close();
      } catch {
        // Ignore teardown errors.
      }
      this.channel = null;
    }
    this.packetListeners.clear();
    this.byeListeners.clear();
  }
}

export function buildBroadcastStudioUrl(options: {
  themeId?: string;
  clean?: boolean;
  broadcastReceive?: boolean;
}): string {
  const themeId = options.themeId || 'persona5';
  const params = new URLSearchParams();
  params.set('theme', themeId);
  if (options.clean) {
    params.set('clean', '1');
  }
  if (options.broadcastReceive) {
    params.set('broadcast', 'receive');
  }
  const query = `?${params.toString()}`;
  if (typeof window === 'undefined') {
    return query;
  }
  const base =
    window.location.origin && window.location.origin !== 'null'
      ? `${window.location.origin}${window.location.pathname}`
      : window.location.href.split(/[?#]/)[0];
  return `${base}${query}`;
}

export async function copyTextToClipboard(text: string): Promise<boolean> {
  if (typeof window === 'undefined') {
    return false;
  }
  try {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function' && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall through to legacy textarea copy.
  }

  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.top = '-9999px';
    textarea.style.left = '-9999px';
    document.body.appendChild(textarea);
    textarea.select();
    textarea.setSelectionRange(0, text.length);
    const copied = document.execCommand('copy');
    document.body.removeChild(textarea);
    return copied;
  } catch {
    return false;
  }
}
