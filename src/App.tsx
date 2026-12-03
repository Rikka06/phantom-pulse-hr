import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ControlsDrawer, type DrawerTabId } from './components/ControlsDrawer';
import { FallbackStage } from './components/FallbackStage';
import { ThemeErrorBoundary } from './components/ThemeErrorBoundary';
import { TopQuickBar } from './components/TopQuickBar';
import { AudioPulseSynthesizer } from './core/audioPulse';
import {
  type BluetoothConnectOptions,
  HeartRateBluetoothClient,
  isWebBluetoothSupported,
} from './core/bluetooth';
import {
  BROADCAST_RECEIVER_DEVICE_NAME,
  type BroadcastMode,
  HeartRateBroadcastSync,
  isBroadcastChannelSupported,
} from './core/broadcastSync';
import {
  DEFAULT_MAX_HR,
  HeartRateEngine,
  useHeartRateEngine,
} from './core/heartRateEngine';
import {
  getAllThemes,
  getThemeById,
  resolveThemeOptions,
} from './core/themeRegistry';
import type {
  BluetoothDebugInfo,
  ChromaKeyMode,
  SimulatorPresetId,
  ThemeInteractionEvent,
  ThemeOptionsMap,
  ThemeOptionValue,
} from './core/types';

const STORAGE_KEYS = {
  themeId: 'pulsehud.v2.activeThemeId',
  maxHr: 'pulsehud.maxHr',
  hrvEnabled: 'pulsehud.hrvEnabled',
  chromaKey: 'pulsehud.chromaKey',
  themeOptionsPrefix: 'pulsehud.themeOptions.',
} as const;

const MOBILE_VIEWPORT_QUERY =
  '(max-width: 767px), (max-height: 540px) and (orientation: landscape)';

function detectMobileViewport(): boolean {
  if (typeof window === 'undefined') return false;
  if (typeof window.matchMedia === 'function') {
    return window.matchMedia(MOBILE_VIEWPORT_QUERY).matches;
  }
  return (
    window.innerWidth < 768 ||
    (window.innerHeight <= 540 && window.innerWidth > window.innerHeight)
  );
}

function readInitialQueryParams(): {
  themeParam: string | null;
  cleanParam: boolean;
  broadcastParam: BroadcastMode;
} {
  if (typeof window === 'undefined') {
    return { themeParam: null, cleanParam: false, broadcastParam: 'off' };
  }
  const params = new URLSearchParams(window.location.search);
  const rawBroadcast = params.get('broadcast');
  const broadcastParam: BroadcastMode =
    rawBroadcast === 'receive'
      ? 'receive'
      : rawBroadcast === 'send'
        ? 'send'
        : 'off';
  return {
    themeParam: params.get('theme'),
    cleanParam: params.get('clean') === '1' || params.get('hud') === '0',
    broadcastParam,
  };
}

function loadSavedThemeOptions(themeId: string): Partial<ThemeOptionsMap> | undefined {
  try {
    const raw = window.localStorage.getItem(`${STORAGE_KEYS.themeOptionsPrefix}${themeId}`);
    if (!raw) return undefined;
    return JSON.parse(raw) as Partial<ThemeOptionsMap>;
  } catch {
    return undefined;
  }
}

function getFullscreenElement(): Element | null {
  const doc = document as Document & { webkitFullscreenElement?: Element | null };
  return doc.fullscreenElement ?? doc.webkitFullscreenElement ?? null;
}

export function App() {
  const themes = useMemo(() => getAllThemes(), []);
  const { themeParam, cleanParam, broadcastParam } = useMemo(
    () => readInitialQueryParams(),
    []
  );

  const [isMobile, setIsMobile] = useState<boolean>(() => detectMobileViewport());

  const [activeThemeId, setActiveThemeId] = useState<string | null>(() => {
    if (themes.length === 0) return null;
    if (themeParam && getThemeById(themeParam)) return themeParam;
    try {
      const saved = window.localStorage.getItem(STORAGE_KEYS.themeId);
      if (saved && getThemeById(saved)) return saved;
    } catch {
      // Ignore storage errors
    }
    return themes[0].id;
  });

  const activeTheme = useMemo(
    () => (activeThemeId ? getThemeById(activeThemeId) : undefined) ?? themes[0],
    [activeThemeId, themes]
  );

  const [themeOptionsById, setThemeOptionsById] = useState<Record<string, ThemeOptionsMap>>(
    () => {
      const initial: Record<string, ThemeOptionsMap> = {};
      for (const theme of themes) {
        initial[theme.id] = resolveThemeOptions(
          theme,
          loadSavedThemeOptions(theme.id)
        );
      }
      return initial;
    }
  );

  const activeOptions = useMemo(
    () =>
      activeTheme
        ? themeOptionsById[activeTheme.id] ?? resolveThemeOptions(activeTheme)
        : {},
    [activeTheme, themeOptionsById]
  );

  const [maxHr, setMaxHrState] = useState<number>(() => {
    try {
      const saved = Number(window.localStorage.getItem(STORAGE_KEYS.maxHr));
      if (Number.isFinite(saved) && saved >= 140 && saved <= 220) return saved;
    } catch {
      // Ignore
    }
    return DEFAULT_MAX_HR;
  });

  const [hrvEnabled, setHrvEnabledState] = useState<boolean>(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEYS.hrvEnabled);
      if (saved !== null) return saved === 'true';
    } catch {
      // Ignore
    }
    return true;
  });

  const [chromaKey, setChromaKeyState] = useState<ChromaKeyMode>(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEYS.chromaKey);
      if (saved === 'none' || saved === 'green' || saved === 'blue') return saved;
    } catch {
      // Ignore
    }
    return 'none';
  });

  // Audio synthesizer must start muted by default.
  const audioRef = useRef<AudioPulseSynthesizer | null>(null);
  if (!audioRef.current) {
    audioRef.current = new AudioPulseSynthesizer();
  }
  const [isMuted, setIsMuted] = useState<boolean>(true);

  const engineRef = useRef<HeartRateEngine | null>(null);
  if (!engineRef.current) {
    engineRef.current = new HeartRateEngine({
      initialBpm: 72,
      initialMaxHr: maxHr,
      initialHrvEnabled: hrvEnabled,
    });
  }
  const engine = engineRef.current;

  const stageRef = useRef<HTMLDivElement | null>(null);
  const telemetry = useHeartRateEngine(engine, stageRef);

  const [activePreset, setActivePreset] = useState<SimulatorPresetId | null>('rest');
  const [tapCount, setTapCount] = useState<number>(0);

  const [isHudHidden, setIsHudHidden] = useState<boolean>(cleanParam);
  const [drawerOpen, setDrawerOpen] = useState<boolean>(false);
  const [activeTab, setActiveTab] = useState<DrawerTabId>('themes');

  const [broadcastMode, setBroadcastMode] = useState<BroadcastMode>(broadcastParam);
  const broadcastSupported = useMemo(() => isBroadcastChannelSupported(), []);
  const [broadcastPacketCount, setBroadcastPacketCount] = useState<number>(0);
  const [broadcastLastSenderName, setBroadcastLastSenderName] = useState<string | null>(
    null
  );
  const [broadcastLastUpdatedAt, setBroadcastLastUpdatedAt] = useState<number | null>(
    null
  );
  const broadcastSyncRef = useRef<HeartRateBroadcastSync | null>(null);
  const lastSentAtRef = useRef<number>(0);
  const lastSentBpmRef = useRef<number | null>(null);
  const lastSentPausedRef = useRef<boolean | null>(null);
  const telemetryRef = useRef(telemetry);
  telemetryRef.current = telemetry;

  const [nativeFullscreen, setNativeFullscreen] = useState<boolean>(false);
  const [immersiveFallback, setImmersiveFallback] = useState<boolean>(false);
  const isFullscreen = nativeFullscreen || immersiveFallback;

  const [interaction, setInteraction] = useState<ThemeInteractionEvent | null>(null);
  const interactionCounterRef = useRef<number>(0);

  const [isConnectingBle, setIsConnectingBle] = useState<boolean>(false);
  const [bleDebug, setBleDebug] = useState<BluetoothDebugInfo>(() => ({
    supported: isWebBluetoothSupported(),
    secureContext: typeof window !== 'undefined' ? window.isSecureContext : false,
    adapterAvailable: null,
    state: 'idle',
    errorMessage: null,
    lastErrorDetail: null,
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
  }));

  const bleClientRef = useRef<HeartRateBluetoothClient | null>(null);
  const bleStateRef = useRef(bleDebug.state);
  bleStateRef.current = bleDebug.state;

  // Wire engine stage element & audio beat callback
  useEffect(() => {
    engine.setStageElement(stageRef.current);
    engine.setOnBeat((evt) => {
      audioRef.current?.triggerBeat(
        evt.bpm,
        evt.zone,
        evt.intensity,
        activeTheme?.audioProfile ?? 'lubdub'
      );
    });
    return () => {
      engine.setOnBeat(undefined);
    };
  }, [engine, activeTheme?.audioProfile]);

  useEffect(() => {
    audioRef.current?.setProfile(activeTheme?.audioProfile ?? 'lubdub');
  }, [activeTheme?.audioProfile]);

  useEffect(() => {
    return () => {
      audioRef.current?.dispose();
    };
  }, []);

  // Wire Web Bluetooth client
  useEffect(() => {
    const client = new HeartRateBluetoothClient({
      onMeasurement: (packet) => {
        engine.pushBluetoothMeasurement({
          bpm: packet.bpm,
          sensorContact: packet.sensorContactDetected,
          rrIntervalsMs: packet.rrIntervalsMs,
        });
      },
      onBatteryLevel: (level) => {
        engine.setBatteryLevel(level);
      },
      onDisconnected: () => {
        engine.setBluetoothConnected(false, null);
        setIsConnectingBle(false);
      },
      onDebugChange: (debug) => {
        setBleDebug(debug);
      },
    });
    bleClientRef.current = client;
    setBleDebug(client.getDebugInfo());
    void client.refreshAvailability();

    return () => {
      void client.disconnect(false);
    };
  }, [engine]);

  // Responsive viewport listener (portrait mobile + mobile landscape)
  useEffect(() => {
    const mq = window.matchMedia(MOBILE_VIEWPORT_QUERY);
    const update = () => setIsMobile(detectMobileViewport());
    update();
    mq.addEventListener('change', update);
    window.addEventListener('resize', update);
    return () => {
      mq.removeEventListener('change', update);
      window.removeEventListener('resize', update);
    };
  }, []);

  const publishCurrentSnapshot = useCallback((force = false) => {
    const sync = broadcastSyncRef.current;
    if (!sync) return;
    const now = Date.now();
    const snap = telemetryRef.current;
    const bpmChanged = lastSentBpmRef.current !== snap.bpm;
    const pauseChanged = lastSentPausedRef.current !== snap.isPaused;
    if (!force && !bpmChanged && !pauseChanged && now - lastSentAtRef.current < 180) {
      return;
    }
    const ok = sync.publish({
      bpm: snap.bpm,
      rrIntervalsMs: snap.rrIntervalsMs.slice(-4),
      batteryLevel: snap.batteryLevel,
      deviceName:
        snap.deviceName ??
        (snap.source === 'tap' ? '手动测拍' : 'PulseHUD 模拟器'),
      sensorContact: snap.sensorContact,
      isPaused: snap.isPaused,
    });
    if (ok) {
      lastSentAtRef.current = now;
      lastSentBpmRef.current = snap.bpm;
      lastSentPausedRef.current = snap.isPaused;
      setBroadcastPacketCount((c) => c + 1);
      setBroadcastLastUpdatedAt(now);
    }
  }, []);

  // BroadcastChannel same-origin telemetry transmitter / receiver
  useEffect(() => {
    if (broadcastMode === 'off') {
      setBroadcastPacketCount(0);
      setBroadcastLastSenderName(null);
      setBroadcastLastUpdatedAt(null);
      return;
    }

    const sync = new HeartRateBroadcastSync();
    broadcastSyncRef.current = sync;
    setBroadcastPacketCount(0);
    setBroadcastLastSenderName(null);
    setBroadcastLastUpdatedAt(null);

    if (broadcastMode === 'send') {
      lastSentAtRef.current = 0;
      lastSentBpmRef.current = null;
      lastSentPausedRef.current = null;
      publishCurrentSnapshot(true);

      const heartbeatId = window.setInterval(() => {
        if (Date.now() - lastSentAtRef.current >= 420) {
          publishCurrentSnapshot(true);
        }
      }, 450);

      return () => {
        window.clearInterval(heartbeatId);
        sync.publishBye();
        sync.close();
        if (broadcastSyncRef.current === sync) {
          broadcastSyncRef.current = null;
        }
      };
    }

    if (bleStateRef.current === 'connected' || bleStateRef.current === 'connecting') {
      void bleClientRef.current?.disconnect(false);
    }
    engine.setBluetoothConnected(true, BROADCAST_RECEIVER_DEVICE_NAME);
    setActivePreset(null);

    let hasReceivedPacket = false;
    let lastRrSignature = '';

    const unsub = sync.subscribe(
      (packet) => {
        const rrSig = packet.rrIntervalsMs.join(',');
        let rrToPush: number[] = [];
        if (!hasReceivedPacket) {
          rrToPush = packet.rrIntervalsMs;
          hasReceivedPacket = true;
          lastRrSignature = rrSig;
        } else if (rrSig !== lastRrSignature && packet.rrIntervalsMs.length > 0) {
          rrToPush = packet.rrIntervalsMs.slice(-1);
          lastRrSignature = rrSig;
        }

        engine.pushBluetoothMeasurement({
          bpm: packet.bpm,
          sensorContact: packet.sensorContact,
          rrIntervalsMs: rrToPush,
        });
        engine.setBatteryLevel(packet.batteryLevel);
        if (
          typeof packet.isPaused === 'boolean' &&
          engine.getSnapshot().isPaused !== packet.isPaused
        ) {
          engine.setPaused(packet.isPaused);
        }

        setBroadcastPacketCount((c) => c + 1);
        setBroadcastLastSenderName(packet.deviceName);
        setBroadcastLastUpdatedAt(Date.now());
      },
      () => {
        setBroadcastLastSenderName(null);
      }
    );

    return () => {
      unsub();
      sync.close();
      if (broadcastSyncRef.current === sync) {
        broadcastSyncRef.current = null;
      }
      if (
        bleStateRef.current !== 'connected' &&
        bleStateRef.current !== 'connecting' &&
        engine.getSnapshot().deviceName === BROADCAST_RECEIVER_DEVICE_NAME
      ) {
        engine.setBluetoothConnected(false, null);
        engine.setPaused(false);
      }
    };
  }, [broadcastMode, engine, publishCurrentSnapshot]);

  // Reactive broadcast push when BPM / beat / BLE metadata updates in send mode
  useEffect(() => {
    if (broadcastMode !== 'send') return;
    publishCurrentSnapshot(false);
  }, [
    broadcastMode,
    telemetry.bpm,
    telemetry.beatCount,
    telemetry.sensorContact,
    telemetry.batteryLevel,
    telemetry.deviceName,
    telemetry.isPaused,
    telemetry.source,
    publishCurrentSnapshot,
  ]);

  // Native Fullscreen listener (standard + webkit)
  useEffect(() => {
    const onFsChange = () => {
      const active = getFullscreenElement() !== null;
      setNativeFullscreen(active);
      if (active) {
        setImmersiveFallback(false);
      }
    };
    document.addEventListener('fullscreenchange', onFsChange);
    document.addEventListener('webkitfullscreenchange', onFsChange);
    return () => {
      document.removeEventListener('fullscreenchange', onFsChange);
      document.removeEventListener('webkitfullscreenchange', onFsChange);
    };
  }, []);

  const emitInteraction = useCallback(
    (
      type: ThemeInteractionEvent['type'],
      extra?: { x?: number; y?: number; key?: string }
    ) => {
      interactionCounterRef.current += 1;
      setInteraction({
        id: interactionCounterRef.current,
        type,
        timestamp: Date.now(),
        x: extra?.x,
        y: extra?.y,
        key: extra?.key,
      });
    },
    []
  );

  const handleTriggerFunAction = useCallback(() => {
    emitInteraction('fun-action');
  }, [emitInteraction]);

  const handleToggleMute = useCallback(() => {
    const nextMuted = !isMuted;
    setIsMuted(nextMuted);
    audioRef.current?.setMuted(nextMuted);
  }, [isMuted]);

  const handleToggleFullscreen = useCallback(async () => {
    const doc = document as Document & {
      webkitExitFullscreen?: () => Promise<void> | void;
    };
    const root = document.documentElement as HTMLElement & {
      webkitRequestFullscreen?: () => Promise<void> | void;
    };

    if (getFullscreenElement() !== null || immersiveFallback) {
      setImmersiveFallback(false);
      try {
        if (document.fullscreenElement && document.exitFullscreen) {
          await document.exitFullscreen();
        } else if (doc.webkitExitFullscreen) {
          await doc.webkitExitFullscreen();
        }
      } catch {
        // Already exited or unsupported
      }
      return;
    }

    try {
      if (root.requestFullscreen) {
        await root.requestFullscreen();
        return;
      }
      if (root.webkitRequestFullscreen) {
        await root.webkitRequestFullscreen();
        return;
      }
    } catch {
      // Fallback to CSS immersive viewport mode (e.g. iOS Safari)
    }
    setImmersiveFallback(true);
  }, [immersiveFallback]);

  const handleSelectTheme = useCallback((id: string) => {
    setActiveThemeId(id);
    try {
      window.localStorage.setItem(STORAGE_KEYS.themeId, id);
    } catch {
      // Ignore
    }
  }, []);

  const handleSetThemeOption = useCallback(
    (key: string, value: ThemeOptionValue) => {
      if (!activeTheme) return;
      setThemeOptionsById((prev) => {
        const nextForTheme = {
          ...(prev[activeTheme.id] ?? resolveThemeOptions(activeTheme)),
          [key]: value,
        };
        try {
          window.localStorage.setItem(
            `${STORAGE_KEYS.themeOptionsPrefix}${activeTheme.id}`,
            JSON.stringify(nextForTheme)
          );
        } catch {
          // Ignore
        }
        return {
          ...prev,
          [activeTheme.id]: nextForTheme,
        };
      });
    },
    [activeTheme]
  );

  const handleResetThemeOptions = useCallback(() => {
    if (!activeTheme) return;
    const defaults = resolveThemeOptions(activeTheme);
    setThemeOptionsById((prev) => ({
      ...prev,
      [activeTheme.id]: defaults,
    }));
    try {
      window.localStorage.removeItem(
        `${STORAGE_KEYS.themeOptionsPrefix}${activeTheme.id}`
      );
    } catch {
      // Ignore
    }
  }, [activeTheme]);

  // Keyboard shortcuts: Enter/E fun action, H hide UI, F fullscreen, M mute, Left/Right theme switch
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      const inTextInput =
        tag === 'INPUT' ||
        tag === 'TEXTAREA' ||
        tag === 'SELECT' ||
        Boolean(target?.isContentEditable);

      if (inTextInput) return;

      if (e.key === 'h' || e.key === 'H') {
        e.preventDefault();
        setIsHudHidden((v) => !v);
        return;
      }
      if (e.key === 'f' || e.key === 'F') {
        e.preventDefault();
        void handleToggleFullscreen();
        return;
      }
      if (e.key === 'm' || e.key === 'M') {
        e.preventDefault();
        handleToggleMute();
        return;
      }
      if (e.key === 'e' || e.key === 'E' || (e.key === 'Enter' && tag !== 'BUTTON')) {
        e.preventDefault();
        emitInteraction('keyboard', { key: e.key });
        return;
      }
      if (
        (e.key === 'ArrowRight' || e.key === 'ArrowLeft') &&
        themes.length > 1
      ) {
        e.preventDefault();
        const currentIdx = themes.findIndex((t) => t.id === activeTheme?.id);
        const startIdx = currentIdx >= 0 ? currentIdx : 0;
        const delta = e.key === 'ArrowRight' ? 1 : -1;
        const nextIdx = (startIdx + delta + themes.length) % themes.length;
        handleSelectTheme(themes[nextIdx].id);
        return;
      }
      if (e.key === 'Escape' && isMobile && drawerOpen) {
        setDrawerOpen(false);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    activeTheme?.id,
    drawerOpen,
    emitInteraction,
    handleSelectTheme,
    handleToggleFullscreen,
    handleToggleMute,
    isMobile,
    themes,
  ]);

  const handleConnectBle = useCallback(
    async (options?: BluetoothConnectOptions) => {
      if (!bleClientRef.current) return;
      if (broadcastMode === 'receive') {
        setBroadcastMode('off');
      }
      bleStateRef.current = 'connecting';
      setIsConnectingBle(true);
      try {
        await bleClientRef.current.connect(options);
        const info = bleClientRef.current.getDebugInfo();
        engine.setBluetoothConnected(true, info.deviceName ?? 'BLE Heart Rate');
        setActivePreset(null);
      } catch {
        engine.setBluetoothConnected(false, null);
      } finally {
        setIsConnectingBle(false);
      }
    },
    [broadcastMode, engine]
  );

  const handleDisconnectBle = useCallback(async () => {
    await bleClientRef.current?.disconnect(true);
    engine.setBluetoothConnected(false, null);
  }, [engine]);

  const handleSetBroadcastMode = useCallback(async (nextMode: BroadcastMode) => {
    if (nextMode === 'receive' && bleStateRef.current === 'connected') {
      await bleClientRef.current?.disconnect(true);
    }
    setBroadcastMode(nextMode);
  }, []);

  const handleSetBpm = useCallback(
    (bpm: number) => {
      engine.setTargetBpm(bpm);
      setActivePreset(null);
    },
    [engine]
  );

  const handleAdjustBpm = useCallback(
    (delta: number) => {
      engine.adjustBpm(delta);
      setActivePreset(null);
    },
    [engine]
  );

  const handleApplyPreset = useCallback(
    (preset: SimulatorPresetId) => {
      engine.applyPreset(preset);
      setActivePreset(preset);
    },
    [engine]
  );

  const handleSpike = useCallback(() => {
    engine.triggerSpike(35);
    setActivePreset(null);
  }, [engine]);

  const handleDrop = useCallback(() => {
    engine.triggerDrop(25);
    setActivePreset(null);
  }, [engine]);

  const handleTapBeat = useCallback(() => {
    engine.tapBeat();
    setTapCount(engine.getTapInfo().tapCount);
    setActivePreset(null);
  }, [engine]);

  const handleToggleHrv = useCallback(
    (enabled: boolean) => {
      engine.setHrvEnabled(enabled);
      setHrvEnabledState(enabled);
      try {
        window.localStorage.setItem(STORAGE_KEYS.hrvEnabled, String(enabled));
      } catch {
        // Ignore
      }
    },
    [engine]
  );

  const handleSetMaxHr = useCallback(
    (nextMaxHr: number) => {
      engine.setMaxHr(nextMaxHr);
      setMaxHrState(nextMaxHr);
      try {
        window.localStorage.setItem(STORAGE_KEYS.maxHr, String(nextMaxHr));
      } catch {
        // Ignore
      }
    },
    [engine]
  );

  const handleSetChromaKey = useCallback((mode: ChromaKeyMode) => {
    setChromaKeyState(mode);
    try {
      window.localStorage.setItem(STORAGE_KEYS.chromaKey, mode);
    } catch {
      // Ignore
    }
  }, []);

  const handleTogglePause = useCallback(() => {
    engine.togglePaused();
  }, [engine]);

  const handleResetStats = useCallback(() => {
    engine.resetSessionStats();
  }, [engine]);

  const handleStageClick = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      const target = e.target as HTMLElement;
      if (target.closest('button, a, input, select, textarea, [data-no-stage-tap]')) {
        return;
      }
      const rect = e.currentTarget.getBoundingClientRect();
      const x = rect.width > 0 ? (e.clientX - rect.left) / rect.width : 0.5;
      const y = rect.height > 0 ? (e.clientY - rect.top) / rect.height : 0.5;
      emitInteraction('stage-click', {
        x: Math.min(1, Math.max(0, x)),
        y: Math.min(1, Math.max(0, y)),
      });
    },
    [emitInteraction]
  );

  const ActiveThemeComponent = activeTheme?.Component;

  return (
    <div
      ref={stageRef}
      className={`app-stage-root ${immersiveFallback ? 'is-immersive' : ''} ${
        isHudHidden ? 'is-hud-hidden' : ''
      }`}
      data-theme={activeTheme?.id ?? ''}
      data-chroma={chromaKey}
      onClick={handleStageClick}
    >
      <main className="theme-stage-viewport">
        {ActiveThemeComponent && activeTheme ? (
          <ThemeErrorBoundary
            themeId={activeTheme.id}
            themeName={activeTheme.name}
          >
            <ActiveThemeComponent
              telemetry={telemetry}
              options={activeOptions}
              interaction={interaction}
              isMobile={isMobile}
              isFullscreen={isFullscreen}
              isHudHidden={isHudHidden}
              chromaKey={chromaKey}
              triggerFunAction={handleTriggerFunAction}
              setOption={handleSetThemeOption}
            />
          </ThemeErrorBoundary>
        ) : (
          <FallbackStage
            telemetry={telemetry}
            options={{}}
            interaction={interaction}
            isMobile={isMobile}
            isFullscreen={isFullscreen}
            isHudHidden={isHudHidden}
            chromaKey={chromaKey}
            triggerFunAction={handleTriggerFunAction}
            setOption={() => {}}
          />
        )}
      </main>

      <TopQuickBar
        telemetry={telemetry}
        activeTheme={activeTheme}
        isMuted={isMuted}
        isHudHidden={isHudHidden}
        isFullscreen={isFullscreen}
        broadcastMode={broadcastMode}
        onTriggerFunAction={handleTriggerFunAction}
        onToggleMute={handleToggleMute}
        onToggleHudHidden={() => setIsHudHidden((v) => !v)}
        onToggleFullscreen={() => void handleToggleFullscreen()}
      />

      <ControlsDrawer
        isMobile={isMobile}
        isOpen={drawerOpen}
        isHudHidden={isHudHidden}
        activeTab={activeTab}
        telemetry={telemetry}
        debugInfo={bleDebug}
        isConnectingBle={isConnectingBle}
        broadcastMode={broadcastMode}
        broadcastSupported={broadcastSupported}
        broadcastPacketCount={broadcastPacketCount}
        broadcastLastSenderName={broadcastLastSenderName}
        broadcastLastUpdatedAt={broadcastLastUpdatedAt}
        activePreset={activePreset}
        hrvEnabled={hrvEnabled}
        maxHr={maxHr}
        chromaKey={chromaKey}
        tapCount={tapCount}
        themes={themes}
        activeTheme={activeTheme}
        themeOptions={activeOptions}
        onSetOpen={setDrawerOpen}
        onSelectTab={setActiveTab}
        onConnectBle={(options) => void handleConnectBle(options)}
        onDisconnectBle={() => void handleDisconnectBle()}
        onSetBroadcastMode={(mode) => void handleSetBroadcastMode(mode)}
        onSetBpm={handleSetBpm}
        onAdjustBpm={handleAdjustBpm}
        onApplyPreset={handleApplyPreset}
        onSpike={handleSpike}
        onDrop={handleDrop}
        onTapBeat={handleTapBeat}
        onToggleHrv={handleToggleHrv}
        onSetMaxHr={handleSetMaxHr}
        onSetChromaKey={handleSetChromaKey}
        onTogglePause={handleTogglePause}
        onResetStats={handleResetStats}
        onSelectTheme={handleSelectTheme}
        onSetThemeOption={handleSetThemeOption}
        onResetThemeOptions={handleResetThemeOptions}
        onTriggerFunAction={handleTriggerFunAction}
      />
    </div>
  );
}

export default App;
