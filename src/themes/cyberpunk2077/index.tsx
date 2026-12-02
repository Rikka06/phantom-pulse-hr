import { useEffect, useMemo, useRef, useState } from 'react';
import type {
  HeartRateThemePlugin,
  ThemePreviewProps,
  ThemeRenderProps,
} from '../../core/types';
import { BiomonitorCanvas } from './BiomonitorCanvas';
import './cyberpunk2077.css';

type HudModeId = 'kiroshi' | 'netrunner' | 'sandevistan';
type FunBurstMode = 'none' | 'relic' | 'sandevistan';

function CyberpunkPreview({ bgColor, isActive }: ThemePreviewProps) {
  return (
    <svg
      viewBox="0 0 160 90"
      width="100%"
      height="100%"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
    >
      <rect width="160" height="90" fill={bgColor} />
      {/* Diagonal cyber accent stripes */}
      <polygon points="0,0 160,0 160,18 0,4" fill="rgba(0, 240, 255, 0.08)" />
      {/* Top-left chamfered health & RAM preview */}
      <polygon
        points="8,10 68,10 74,16 74,30 14,30 8,24"
        fill="rgba(13, 17, 23, 0.9)"
        stroke="#00F0FF"
        strokeWidth="1.2"
      />
      <rect x="14" y="15" width="44" height="4" fill="#FF003C" />
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <rect
          key={i}
          x={14 + i * 8}
          y="22"
          width="6"
          height="4"
          fill={i < 4 ? '#00F0FF' : '#FCEE0A'}
        />
      ))}
      {/* Top-right Kiroshi circular optic */}
      <g transform="translate(132, 24)">
        <circle r="14" fill="none" stroke="#00F0FF" strokeWidth="1.5" strokeDasharray="16 6" />
        <circle r="8" fill="none" stroke="#FCEE0A" strokeWidth="1.2" />
        <circle r="2.2" fill="#FF003C" />
      </g>
      {/* Center Biomonitor waveform */}
      <polyline
        fill="none"
        stroke="#00F0FF"
        strokeWidth="2"
        points="14,62 42,62 50,50 57,72 64,40 72,66 80,62 146,62"
      />
      <text
        x="16"
        y="80"
        fill={isActive ? '#FCEE0A' : '#00F0FF'}
        fontFamily="monospace"
        fontSize="11"
        fontWeight="900"
        letterSpacing="1.5"
      >
        KIROSHI // 2077
      </text>
    </svg>
  );
}

function KiroshiScannerSvg({
  beatPhase,
  pulse,
  accent,
  isAlert,
}: {
  beatPhase: number;
  pulse: number;
  accent: string;
  isAlert: boolean;
}) {
  const sweepDeg = Math.round(beatPhase * 360);
  const ringColor = isAlert ? '#FF003C' : accent;

  return (
    <svg viewBox="0 0 100 100" className="cp-kiroshi-ring" aria-hidden="true">
      <circle
        cx="50"
        cy="50"
        r="45"
        fill="rgba(7, 12, 20, 0.85)"
        stroke={ringColor}
        strokeWidth="1.5"
        strokeOpacity="0.65"
      />
      {/* Rotating optical tick ring */}
      <g transform={`rotate(${sweepDeg} 50 50)`}>
        <circle
          cx="50"
          cy="50"
          r="38"
          fill="none"
          stroke="#FCEE0A"
          strokeWidth="2"
          strokeDasharray="12 10 4 10"
          strokeOpacity="0.7"
        />
        <path
          d="M 50 50 L 50 8 A 42 42 0 0 1 86 29 Z"
          fill={ringColor}
          fillOpacity="0.22"
        />
      </g>
      {/* Inner rings */}
      <circle
        cx="50"
        cy="50"
        r="24"
        fill="none"
        stroke="#54C1E6"
        strokeWidth="1"
        strokeOpacity="0.45"
      />
      <line x1="50" y1="6" x2="50" y2="94" stroke={ringColor} strokeWidth="0.7" strokeOpacity="0.35" />
      <line x1="6" y1="50" x2="94" y2="50" stroke={ringColor} strokeWidth="0.7" strokeOpacity="0.35" />
      {/* Target enemy/bio blips */}
      <circle cx="68" cy="31" r={2.2 + pulse * 1.4} fill="#FF003C" />
      <circle cx="32" cy="64" r="2" fill="#FCEE0A" />
      {/* Center Kiroshi eye node */}
      <circle cx="50" cy="50" r={3.2 + pulse * 1.5} fill="#FFFFFF" />
    </svg>
  );
}

function CrosshairReticle({
  pulse,
  color,
  isSandevistan,
}: {
  pulse: number;
  color: string;
  isSandevistan: boolean;
}) {
  const rot = Math.round(pulse * 12);
  return (
    <svg viewBox="0 0 100 100" width="100%" height="100%" aria-hidden="true">
      <g transform={`rotate(${rot} 50 50)`}>
        <path
          d="M 22 14 L 10 14 L 10 26 M 78 14 L 90 14 L 90 26 M 22 86 L 10 86 L 10 74 M 78 86 L 90 86 L 90 74"
          fill="none"
          stroke={isSandevistan ? '#FCEE0A' : color}
          strokeWidth="2.5"
        />
      </g>
      <circle
        cx="50"
        cy="50"
        r={24 + pulse * 6}
        fill="none"
        stroke={color}
        strokeWidth="1.5"
        strokeDasharray="18 8"
      />
      <circle
        cx="50"
        cy="50"
        r="11"
        fill="none"
        stroke="#FCEE0A"
        strokeWidth="1.4"
        strokeOpacity="0.8"
      />
      <circle cx="50" cy="50" r="2.6" fill="#FF003C" />
    </svg>
  );
}

function CyberpunkStage({
  telemetry,
  options,
  interaction,
  isMobile,
  isHudHidden,
  chromaKey,
  triggerFunAction,
}: ThemeRenderProps) {
  const hudMode = (options.hudMode as HudModeId | undefined) ?? 'kiroshi';
  const glitchOption =
    typeof options.glitchIntensity === 'number' ? options.glitchIntensity : 75;
  const showCrosshair = options.showCrosshair !== false;

  const [burstMode, setBurstMode] = useState<FunBurstMode>('none');
  const [burstUntil, setBurstUntil] = useState<number>(0);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const nextToggleRef = useRef<'relic' | 'sandevistan'>('relic');
  const lastInteractionIdRef = useRef<number>(interaction?.id ?? 0);

  useEffect(() => {
    const remaining = burstUntil - Date.now();
    if (remaining <= 0) return;
    const timer = window.setTimeout(() => {
      setNowMs(Date.now());
    }, remaining + 20);
    return () => window.clearTimeout(timer);
  }, [burstUntil]);

  const activeBurst: FunBurstMode =
    burstMode !== 'none' && nowMs < burstUntil ? burstMode : 'none';

  useEffect(() => {
    if (!interaction || interaction.id === lastInteractionIdRef.current) return;
    lastInteractionIdRef.current = interaction.id;

    let chosen: 'relic' | 'sandevistan';
    if (hudMode === 'sandevistan') {
      chosen = nextToggleRef.current === 'sandevistan' ? 'relic' : 'sandevistan';
    } else {
      chosen = nextToggleRef.current;
    }
    nextToggleRef.current = chosen === 'relic' ? 'sandevistan' : 'relic';

    setBurstMode(chosen);
    setBurstUntil(Date.now() + 4200);
  }, [interaction, hudMode]);

  const isRelicWarning =
    telemetry.bpm >= 155 || telemetry.zone === 'critical' || activeBurst === 'relic';
  const isSandevistan = activeBurst === 'sandevistan';

  const glitchLevel = (glitchOption / 100) * (isRelicWarning ? 1 : telemetry.intensity);

  const zoneColor = useMemo(() => {
    if (isRelicWarning) return '#FF003C';
    if (isSandevistan || hudMode === 'sandevistan') return '#FCEE0A';
    if (telemetry.zone === 'elevated') return '#FCEE0A';
    if (telemetry.zone === 'high') return '#FF5E00';
    return '#00F0FF';
  }, [isRelicWarning, isSandevistan, hudMode, telemetry.zone]);

  // Health & Cyberdeck RAM computation
  const hpPct = Math.round(Math.max(18, Math.min(100, 100 - telemetry.intensity * 68)));
  const armorPct = Math.round(Math.max(25, 100 - telemetry.intensity * 45));
  const totalRam = 16;
  const activeRamCount = Math.max(
    2,
    Math.min(
      totalRam,
      Math.round(3 + telemetry.intensity * 12 + (isRelicWarning ? 2 : 0))
    )
  );
  const beatSlotIdx = Math.floor(telemetry.beatPhase * activeRamCount);

  const rgbShiftPx = Number((0.8 + glitchLevel * 3.8).toFixed(2));
  const bpmShadow =
    glitchLevel > 0.15
      ? `${-rgbShiftPx}px 0 #FF003C, ${rgbShiftPx}px 0 #00F0FF, 0 0 18px ${zoneColor}66`
      : `0 0 18px ${zoneColor}66`;

  const districtText =
    isRelicWarning
      ? 'ARASAKA TOWER // BIO-BREACH'
      : hudMode === 'netrunner'
        ? 'PACIFICA // NETWATCH NODE'
        : 'WATSON // KABUKI MARKET';

  return (
    <div
      className={`cp-stage ${isMobile ? 'is-mobile' : ''} ${
        isHudHidden ? 'is-hud-hidden' : ''
      }`}
      style={{
        background: chromaKey === 'none' ? undefined : 'transparent',
      }}
    >
      {chromaKey === 'none' && (
        <div className="cp-backdrop" aria-hidden="true">
          <div className="cp-grid-overlay" />
        </div>
      )}

      <div className="cp-visor-scanlines" aria-hidden="true" />

      {isSandevistan && <div className="cp-sandevistan-veil" aria-hidden="true" />}

      {(isRelicWarning || glitchLevel > 0.62) && (
        <div className="cp-glitch-layers" aria-hidden="true">
          <div className="cp-glitch-slice s1" />
          <div className="cp-glitch-slice s2" />
          <div className="cp-glitch-slice s3" />
        </div>
      )}

      <div className="cp-hud-layer">
        {/* Top-Left: Trauma Team Health + Cyberdeck RAM Slots */}
        <section
          className={`cp-top-left cp-chamfer ${isHudHidden ? 'is-hud-hidden' : ''}`}
          aria-label="Trauma Team Biomonitor status"
        >
          <div className="cp-panel-head">
            <span>KIROSHI OPTICS v3.4</span>
            <span className="cp-tt-badge">TRAUMA TEAM</span>
          </div>

          <div className="cp-hp-row">
            <span className="cp-hp-num">{hpPct}</span>
            <div className="cp-hp-bars">
              <div className="cp-hp-track">
                <div className="cp-hp-fill" style={{ width: `${hpPct}%` }} />
              </div>
              <div className="cp-armor-track">
                <div className="cp-armor-fill" style={{ width: `${armorPct}%` }} />
              </div>
            </div>
          </div>

          <div className="cp-ram-section">
            <div className="cp-ram-meta">
              <span>CYBERDECK RAM</span>
              <span>
                {activeRamCount} / {totalRam}
              </span>
            </div>
            <div className="cp-ram-grid">
              {Array.from({ length: totalRam }, (_, idx) => {
                const filled = idx < activeRamCount;
                const isBeat = filled && idx === beatSlotIdx;
                const slotClass = !filled
                  ? ''
                  : isRelicWarning && idx >= 10
                    ? 'is-crit'
                    : idx >= 11
                      ? 'is-warn'
                      : 'is-filled';
                return (
                  <span
                    key={idx}
                    className={`cp-ram-slot ${slotClass} ${
                      isBeat ? 'is-beat' : ''
                    }`}
                  />
                );
              })}
            </div>
          </div>
        </section>

        {/* Top-Right: Kiroshi Circular Optical Scanner */}
        <section
          className={`cp-top-right cp-chamfer ${isHudHidden ? 'is-hud-hidden' : ''}`}
          aria-label="Kiroshi optical scanner"
        >
          <div className="cp-scanner-info">
            <span className="cp-scanner-title">NIGHT CITY RADAR</span>
            <span className="cp-scanner-loc">{districtText}</span>
            <span className="cp-scanner-coords">
              NC-{Math.round(35 + telemetry.intensity * 60)}°N ·{' '}
              {telemetry.connected ? 'BLE LINKED' : 'NEURAL SIM'}
            </span>
          </div>
          <KiroshiScannerSvg
            beatPhase={telemetry.beatPhase}
            pulse={telemetry.pulse}
            accent={zoneColor}
            isAlert={isRelicWarning}
          />
        </section>

        {/* Centerpiece: Relic / Sandevistan Alert + Biomonitor Card */}
        <main className="cp-center-stage">
          {isRelicWarning && (
            <div
              className="cp-relic-banner cp-chamfer-sm"
              role="alert"
            >
              <span>⚠ RELIC MALFUNCTION DETECTED // {telemetry.bpm} BPM</span>
            </div>
          )}

          {!isRelicWarning && isSandevistan && (
            <div className="cp-sandy-banner cp-chamfer-sm" role="status">
              <span>⚡ SANDEVISTAN MK.5 // TIME DILATION ACTIVE</span>
            </div>
          )}

          <div
            className={`cp-visor-card cp-chamfer ${
              isRelicWarning ? 'is-malfunction' : ''
            }`}
          >
            {isSandevistan && (
              <>
                <span className="cp-sandy-echo e1" aria-hidden="true" />
                <span className="cp-sandy-echo e2" aria-hidden="true" />
              </>
            )}

            <div className="cp-panel-head">
              <span>TRAUMA TEAM BIOMONITOR</span>
              <span style={{ color: zoneColor }}>
                {telemetry.deltaBpm !== 0
                  ? `Δ ${telemetry.deltaBpm > 0 ? '+' : ''}${telemetry.deltaBpm} BPM`
                  : 'SYNC LOCKED'}
              </span>
            </div>

            <div className="cp-visor-top">
              <div className="cp-bpm-group">
                <div
                  className="cp-bpm-digits"
                  style={{
                    color: zoneColor,
                    textShadow: bpmShadow,
                    transform: `scale(${(1 + telemetry.pulse * 0.045).toFixed(3)})`,
                  }}
                >
                  {telemetry.bpm}
                </div>
                <div className="cp-bpm-meta">
                  <span className="cp-bpm-unit">BPM</span>
                  <span className="cp-zone-tag" style={{ color: zoneColor }}>
                    {isRelicWarning
                      ? 'RELIC CRITICAL'
                      : isSandevistan
                        ? 'SANDEVISTAN'
                        : telemetry.zone.toUpperCase()}
                  </span>
                </div>
              </div>

              {showCrosshair && (
                <div className="cp-crosshair-box">
                  <CrosshairReticle
                    pulse={telemetry.pulse}
                    color={zoneColor}
                    isSandevistan={isSandevistan}
                  />
                </div>
              )}
            </div>

            <div className="cp-waveform-wrap">
              <BiomonitorCanvas
                telemetry={telemetry}
                traceColor={zoneColor}
                glitchLevel={glitchLevel}
                isRelicMalfunction={isRelicWarning}
                isSandevistan={isSandevistan}
              />
            </div>

            <div className="cp-visor-foot">
              <span>MIN {telemetry.minBpm}</span>
              <span>AVG {telemetry.avgBpm}</span>
              <span>MAX {telemetry.maxBpm}</span>
              <span>STRESS {Math.round(telemetry.intensity * 100)}%</span>
            </div>
          </div>
        </main>

        {/* Bottom-Right: Quickhacks & Relic/Sandevistan Trigger */}
        <div className="cp-bottom-right">
          <div className="cp-quickhacks">
            <span className="cp-hack-chip cp-chamfer-sm">PING</span>
            <span className="cp-hack-chip cp-chamfer-sm">SHORT CIRCUIT</span>
            <span
              className={`cp-hack-chip cp-chamfer-sm ${
                isRelicWarning ? 'is-hot' : ''
              }`}
            >
              {isRelicWarning ? 'CYBERPSYCHOSIS' : 'REBOOT OPTICS'}
            </span>
          </div>

          <button
            type="button"
            className="cp-fun-btn cp-chamfer-sm"
            onClick={(e) => {
              e.stopPropagation();
              triggerFunAction();
            }}
          >
            {isRelicWarning
              ? 'ACTIVATE SANDEVISTAN // 斯安威斯坦'
              : 'RELIC GLITCH // 触发 Relic 故障'}
          </button>
        </div>
      </div>
    </div>
  );
}

const cyberpunk2077Theme: HeartRateThemePlugin = {
  id: 'cyberpunk2077',
  name: '赛博朋克2077',
  subtitle: 'Kiroshi 义眼扫描与 Relic 监控',
  category: 'game',
  description:
    '夜之城 Kiroshi 光学义眼与创伤小组生物监测 HUD：斜切多边形面板、Cyberdeck RAM 脉冲槽、圆盘光学扫描器、实时故障撕裂与斯安威斯坦残影。',
  accentColor: '#00F0FF',
  bgColor: '#090B12',
  funActionLabel: 'Relic 故障 / 斯安威斯坦',
  audioProfile: 'cyber',
  zones: {
    rest: { label: 'OPTIC IDLE', color: '#00F0FF', sublabel: '义眼待机' },
    normal: { label: 'SCANNING', color: '#54C1E6', sublabel: '夜之城巡航' },
    elevated: { label: 'COMBAT', color: '#FCEE0A', sublabel: '战斗亢奋' },
    high: { label: 'OVERCLOCK', color: '#FF5E00', sublabel: '接入仓过载' },
    critical: { label: 'RELIC FAIL', color: '#FF003C', sublabel: 'Relic 故障' },
  },
  options: [
    {
      key: 'hudMode',
      label: '义眼系统配置',
      type: 'select',
      defaultValue: 'kiroshi',
      options: [
        { label: 'Kiroshi 光学', value: 'kiroshi' },
        { label: '黑客接入仓', value: 'netrunner' },
        { label: '斯安威斯坦', value: 'sandevistan' },
      ],
    },
    {
      key: 'glitchIntensity',
      label: 'Relic 故障撕裂强度',
      type: 'range',
      defaultValue: 75,
      min: 0,
      max: 100,
      step: 10,
      unit: '%',
    },
    {
      key: 'showCrosshair',
      label: '光学扫描准星',
      type: 'toggle',
      defaultValue: true,
    },
  ],
  Preview: CyberpunkPreview,
  Component: CyberpunkStage,
};

export default cyberpunk2077Theme;
