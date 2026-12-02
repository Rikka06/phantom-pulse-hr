import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ControlsDrawer, type DrawerTabId } from './components/ControlsDrawer';
import { FallbackStage } from './components/FallbackStage';
import { ThemeErrorBoundary } from './components/ThemeErrorBoundary';
import { TopQuickBar } from './components/TopQuickBar';
import { AudioPulseSynthesizer } from './core/audioPulse';
import {
  HeartRateBluetoothClient,
  isWebBluetoothSupported,
} from './core/bluetooth';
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
  themeId: 'pulsehud.activeThemeId',
  maxHr: 'pulsehud.maxHr',
  hrvEnabled: 'pulsehud.hrvEnabled',
  chromaKey: 'pulsehud.chromaKey',
  themeOptionsPrefix: 'pulsehud.themeOptions.',
} as const;

function readInitialQueryParams(): {
  themeParam: string | null;
  cleanParam: boolean;
} {
  if (typeof window === 'undefined') {
    return { themeParam: null, cleanParam: false };
  }
  const params = new URLSearchParams(window.location.search);
  return {
    themeParam: params.get('theme'),
    cleanParam: params.get('clean') === '1' || params.get('hud') === '0',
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
  const { themeParam, cleanParam } = useMemo(() => readInitialQueryParams(), []);

  const [isMobile, setIsMobile] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth < 768 : false
  );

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
  const [drawerOpen, setDrawerOpen] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1024 && !cleanParam : false
  );
  const [activeTab, setActiveTab] = useState<DrawerTabId>('themes');

  const [nativeFullscreen, setNativeFullscreen] = useState<boolean>(false);
  const [immersiveFallback, setImmersiveFallback] = useState<boolean>(false);
  const isFullscreen = nativeFullscreen || immersiveFallback;

  const [interaction, setInteraction] = useState<ThemeInteractionEvent | null>(null);
  const interactionCounterRef = useRef<number>(0);

  const [isConnectingBle, setIsConnectingBle] = useState<boolean>(false);
  const [bleDebug, setBleDebug] = useState<BluetoothDebugInfo>(() => ({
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
  }));

  const bleClientRef = useRef<HeartRateBluetoothClient | null>(null);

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

    return () => {
      void client.disconnect(false);
    };
  }, [engine]);

  // Responsive viewport listener
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 767px)');
    const update = () => setIsMobile(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);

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

  const handleConnectBle = useCallback(async () => {
    if (!bleClientRef.current) return;
    setIsConnectingBle(true);
    try {
      await bleClientRef.current.connect();
      const info = bleClientRef.current.getDebugInfo();
      engine.setBluetoothConnected(true, info.deviceName ?? 'BLE Heart Rate');
      setActivePreset(null);
    } catch {
      engine.setBluetoothConnected(false, null);
    } finally {
      setIsConnectingBle(false);
    }
  }, [engine]);

  const handleDisconnectBle = useCallback(async () => {
    await bleClientRef.current?.disconnect(true);
    engine.setBluetoothConnected(false, null);
  }, [engine]);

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
        onConnectBle={() => void handleConnectBle()}
        onDisconnectBle={() => void handleDisconnectBle()}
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
