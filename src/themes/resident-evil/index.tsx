import { useEffect, useMemo, useRef, useState } from 'react';
import type {
  HeartRateThemePlugin,
  ThemePreviewProps,
  ThemeRenderProps,
} from '../../core/types';
import { EcgMonitorCanvas, type BioCondition } from './EcgMonitorCanvas';
import './resident-evil.css';

type MonitorStyleId = 'classic-crt' | 'umbrella-lab' | 're2-remake';
type OverrideMode = 'none' | 'poison' | 'herb-calm';

/**
 * Pure-SVG 8-segment octagonal Umbrella Corporation emblem.
 */
function UmbrellaEmblem({
  className,
  pulse = 0,
}: {
  className?: string;
  pulse?: number;
}) {
  const sectors = useMemo(() => {
    const cx = 50;
    const cy = 50;
    const r = 44;
    const result: Array<{ d: string; isRed: boolean }> = [];

    for (let i = 0; i < 8; i++) {
      const a0 = ((i * 45 - 22.5) * Math.PI) / 180;
      const a1 = (((i + 1) * 45 - 22.5) * Math.PI) / 180;
      const x0 = cx + r * Math.cos(a0);
      const y0 = cy + r * Math.sin(a0);
      const x1 = cx + r * Math.cos(a1);
      const y1 = cy + r * Math.sin(a1);
      // Slight inward curve along outer edge for iconic umbrella ribs
      const am = (a0 + a1) * 0.5;
      const xm = cx + r * 0.87 * Math.cos(am);
      const ym = cy + r * 0.87 * Math.sin(am);
      const d = `M ${cx} ${cy} L ${x0.toFixed(2)} ${y0.toFixed(2)} Q ${xm.toFixed(
        2
      )} ${ym.toFixed(2)} ${x1.toFixed(2)} ${y1.toFixed(2)} Z`;
      result.push({ d, isRed: i % 2 === 0 });
    }
    return result;
  }, []);

  const scale = 1 + pulse * 0.08;

  return (
    <svg
      viewBox="0 0 100 100"
      className={className}
      style={{ transform: `scale(${scale.toFixed(3)})` }}
      aria-hidden="true"
    >
      <circle cx="50" cy="50" r="46" fill="#0d0d0d" />
      {sectors.map((sec, idx) => (
        <path
          key={idx}
          d={sec.d}
          fill={sec.isRed ? '#CC0000' : '#FFFFFF'}
          stroke="#111111"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
      ))}
      <circle
        cx="50"
        cy="50"
        r="5.2"
        fill="#111111"
        stroke="#FFFFFF"
        strokeWidth="1.2"
      />
    </svg>
  );
}

function HerbMixIcon() {
  return (
    <svg viewBox="0 0 40 40" className="re-item-svg" aria-hidden="true">
      {/* Green, Red, Blue classic herb trio */}
      <path
        d="M20 34 C20 24 10 20 8 10 C15 11 20 17 20 25 Z"
        fill="#00CC44"
        stroke="#062810"
        strokeWidth="1.4"
      />
      <path
        d="M20 34 C20 22 30 18 33 9 C25 10 20 17 20 25 Z"
        fill="#E60012"
        stroke="#2c0508"
        strokeWidth="1.4"
      />
      <path
        d="M20 35 C16 25 16 14 20 5 C24 14 24 25 20 35 Z"
        fill="#38BDF8"
        stroke="#062235"
        strokeWidth="1.4"
      />
    </svg>
  );
}

function FirstAidSprayIcon() {
  return (
    <svg viewBox="0 0 40 40" className="re-item-svg" aria-hidden="true">
      <rect
        x="12"
        y="12"
        width="16"
        height="23"
        rx="3"
        fill="#E5E7EB"
        stroke="#111827"
        strokeWidth="1.6"
      />
      <rect x="12" y="12" width="16" height="5" fill="#00CC44" />
      <rect x="16" y="6" width="8" height="6" rx="1.2" fill="#9CA3AF" stroke="#111827" strokeWidth="1.3" />
      <rect x="19" y="7" width="4" height="2" fill="#00FF55" />
      <path d="M18.5 21 H21.5 V24 H24.5 V27 H21.5 V30 H18.5 V27 H15.5 V24 H18.5 Z" fill="#CC0000" />
    </svg>
  );
}

function TVirusVialIcon() {
  return (
    <svg viewBox="0 0 40 40" className="re-item-svg" aria-hidden="true">
      <rect
        x="13"
        y="8"
        width="14"
        height="26"
        rx="4"
        fill="rgba(153, 50, 204, 0.25)"
        stroke="#C084FC"
        strokeWidth="1.6"
      />
      <rect x="15" y="4" width="10" height="4" rx="1" fill="#64748B" />
      <rect x="15" y="32" width="10" height="4" rx="1" fill="#64748B" />
      {/* Double helix */}
      <path
        d="M16 13 C24 16 16 21 24 24 C16 27 24 30 16 31"
        fill="none"
        stroke="#00F0FF"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path
        d="M24 13 C16 16 24 21 16 24 C24 27 16 30 24 31"
        fill="none"
        stroke="#A855F7"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}

function ResidentEvilPreview({ bgColor, isActive }: ThemePreviewProps) {
  return (
    <svg
      viewBox="0 0 160 90"
      width="100%"
      height="100%"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
    >
      <rect width="160" height="90" fill={bgColor} />
      <rect
        x="8"
        y="8"
        width="144"
        height="74"
        rx="6"
        fill="#08160a"
        stroke="#27472c"
        strokeWidth="1.8"
      />
      {/* Faint grid */}
      <line x1="8" y1="30" x2="152" y2="30" stroke="#133318" strokeWidth="0.8" />
      <line x1="8" y1="54" x2="152" y2="54" stroke="#133318" strokeWidth="0.8" />
      <line x1="48" y1="8" x2="48" y2="82" stroke="#133318" strokeWidth="0.8" />
      <line x1="96" y1="8" x2="96" y2="82" stroke="#133318" strokeWidth="0.8" />
      {/* ECG waveform */}
      <polyline
        fill="none"
        stroke="#00FF55"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
        points="14,56 32,56 38,51 43,56 48,60 54,24 60,68 66,56 76,47 86,56 108,56"
      />
      <circle cx="108" cy="56" r="3" fill="#FFFFFF" />
      {/* Mini Umbrella emblem */}
      <g transform="translate(115, 16) scale(0.32)">
        <UmbrellaEmblem />
      </g>
      <text
        x="16"
        y="24"
        fill={isActive ? '#00FF55' : '#86EFAC'}
        fontFamily="monospace"
        fontSize="10"
        fontWeight="900"
      >
        FINE
      </text>
      <text
        x="144"
        y="74"
        textAnchor="end"
        fill="#00FF55"
        fontFamily="monospace"
        fontSize="9"
        fontWeight="700"
      >
        UMBRELLA BIO
      </text>
    </svg>
  );
}

const CONDITION_CONFIG: Record<
  BioCondition,
  { label: string; zhLabel: string; color: string }
> = {
  FINE: { label: 'FINE', zhLabel: '状态良好', color: '#00FF55' },
  CAUTION_Y: { label: 'CAUTION', zhLabel: '黄色警戒', color: '#FFCC00' },
  CAUTION_O: { label: 'CAUTION', zhLabel: '橙色高压', color: '#FF7700' },
  DANGER: { label: 'DANGER', zhLabel: '危险警告', color: '#FF0000' },
  POISON: { label: 'POISON', zhLabel: 'T-病毒感染', color: '#9932CC' },
};

function ResidentEvilStage({
  telemetry,
  options,
  interaction,
  isMobile,
  isHudHidden,
  chromaKey,
  triggerFunAction,
}: ThemeRenderProps) {
  const monitorStyle =
    (options.monitorStyle as MonitorStyleId | undefined) ?? 'classic-crt';
  const showScanlines = options.crtScanlines !== false;
  const gridIntensity =
    typeof options.gridIntensity === 'number' ? options.gridIntensity : 60;

  const [overrideMode, setOverrideMode] = useState<OverrideMode>('none');
  const [overrideUntil, setOverrideUntil] = useState<number>(0);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [toast, setToast] = useState<{ id: number; text: string; color: string } | null>(
    null
  );

  const lastInteractionIdRef = useRef<number>(interaction?.id ?? 0);

  useEffect(() => {
    const remaining = overrideUntil - Date.now();
    if (remaining <= 0) return;
    const timer = window.setTimeout(() => {
      setNowMs(Date.now());
    }, remaining + 20);
    return () => window.clearTimeout(timer);
  }, [overrideUntil]);

  const activeOverride: OverrideMode =
    overrideMode !== 'none' && nowMs < overrideUntil ? overrideMode : 'none';

  const applyHerbOrSpray = (sourceName: string, actionId: number) => {
    setOverrideMode('herb-calm');
    setOverrideUntil(Date.now() + 7000);
    setToast({ id: actionId, text: `${sourceName} // CONDITION RESTORED`, color: '#00FF55' });
  };

  const injectTVirus = (actionId: number) => {
    setOverrideMode('poison');
    setOverrideUntil(Date.now() + 14000);
    setToast({ id: actionId, text: 'BIOHAZARD // T-VIRUS INJECTED', color: '#9932CC' });
  };

  useEffect(() => {
    if (!interaction || interaction.id === lastInteractionIdRef.current) return;
    lastInteractionIdRef.current = interaction.id;

    if (activeOverride === 'poison' || telemetry.zone === 'high' || telemetry.zone === 'critical') {
      applyHerbOrSpray('FIRST AID SPRAY', interaction.id);
    } else {
      injectTVirus(interaction.id);
    }
  }, [interaction, activeOverride, telemetry.zone]);

  const condition: BioCondition = useMemo(() => {
    if (activeOverride === 'poison') return 'POISON';
    if (activeOverride === 'herb-calm') return 'FINE';
    if (telemetry.zone === 'rest' || telemetry.zone === 'normal') return 'FINE';
    if (telemetry.zone === 'elevated') return 'CAUTION_Y';
    if (telemetry.zone === 'high') return 'CAUTION_O';
    return 'DANGER';
  }, [activeOverride, telemetry.zone]);

  const condMeta = CONDITION_CONFIG[condition];
  const latestRr =
    telemetry.rrIntervalsMs[telemetry.rrIntervalsMs.length - 1] ??
    Math.round(60000 / Math.max(35, telemetry.bpm));

  const formatSession = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = Math.floor(secs % 60);
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  return (
    <div
      className={`re-stage ${isMobile ? 'is-mobile' : ''} ${
        isHudHidden ? 'is-hud-hidden' : ''
      }`}
      style={{
        background: chromaKey === 'none' ? undefined : 'transparent',
      }}
    >
      {chromaKey === 'none' && (
        <div
          className={`re-backdrop ${
            condition === 'DANGER'
              ? 'is-danger'
              : condition === 'POISON'
                ? 'is-poison'
                : ''
          }`}
          aria-hidden="true"
        />
      )}

      <div className={`re-terminal style-${monitorStyle}`}>
        {/* Header Bar */}
        <div className="re-header-bar">
          <div className="re-brand-group">
            <UmbrellaEmblem className="re-mini-umbrella" pulse={telemetry.pulse} />
            <div>
              <div className="re-brand-title">UMBRELLA BIO-MONITOR // T-OS v4.2</div>
              <div className="re-brand-sub">
                RACCOON CITY UNDERGROUND LAB · SECTOR B4
              </div>
            </div>
          </div>

          <div className="re-header-badges">
            <span className="re-rec-pill">
              <span className="re-rec-dot" />
              <span>LIVE ECG</span>
            </span>
          </div>
        </div>

        {/* Main Split Body */}
        <div className="re-body-grid">
          {/* Left CRT ECG Oscilloscope */}
          <div
            className="re-crt-panel"
            style={{
              borderColor:
                condition === 'POISON'
                  ? '#5b287c'
                  : condition === 'DANGER'
                    ? '#7f1d1d'
                    : undefined,
            }}
          >
            {showScanlines && <div className="re-crt-scanlines" aria-hidden="true" />}

            <div className="re-crt-top-row">
              <div>
                <div className="re-cond-label">CONDITION // {condMeta.zhLabel}</div>
                <div
                  className={`re-cond-value ${
                    condition === 'DANGER' || condition === 'POISON' ? 'is-strobe' : ''
                  }`}
                  style={{ color: condMeta.color }}
                >
                  {condMeta.label}
                </div>
              </div>

              <div className="re-bpm-corner" style={{ color: condMeta.color }}>
                <div className="re-bpm-big">{telemetry.bpm}</div>
                <div className="re-bpm-sub">
                  BPM {telemetry.deltaBpm !== 0 ? `(${telemetry.deltaBpm > 0 ? '+' : ''}${telemetry.deltaBpm})` : ''}
                </div>
              </div>
            </div>

            <div className="re-ecg-viewport">
              <EcgMonitorCanvas
                telemetry={telemetry}
                condition={condition}
                traceColor={condMeta.color}
                gridIntensity={gridIntensity}
              />
            </div>

            {toast && nowMs < overrideUntil && (
              <div
                key={toast.id}
                className="re-status-toast"
                style={{ color: toast.color }}
              >
                {toast.text}
              </div>
            )}

            <div className="re-crt-footer">
              <span>R-R: {latestRr} MS</span>
              <span>
                MIN {telemetry.minBpm} · AVG {telemetry.avgBpm} · MAX {telemetry.maxBpm}
              </span>
              <span>TIME {formatSession(telemetry.sessionSeconds)}</span>
            </div>
          </div>

          {/* Right Diagnostics + Herb / Spray Inventory */}
          <div className="re-side-panel">
            <div className="re-umbrella-card">
              <div className="re-umbrella-emblem-box">
                <UmbrellaEmblem className="re-umbrella-spin" pulse={telemetry.pulse} />
              </div>
              <div className="re-subject-meta">
                <div className="re-subject-row">
                  <span>UNIT</span>
                  <strong>S.T.A.R.S. ALPHA</strong>
                </div>
                <div className="re-subject-row">
                  <span>STATUS</span>
                  <strong style={{ color: condMeta.color }}>{condMeta.label}</strong>
                </div>
                <div className="re-subject-row">
                  <span>LINK</span>
                  <strong>{telemetry.connected ? 'BLE BIO-SENSOR' : 'LAB SIMULATOR'}</strong>
                </div>
                <div className="re-subject-row">
                  <span>STRESS</span>
                  <strong>{Math.round(telemetry.intensity * 100)}%</strong>
                </div>
              </div>
            </div>

            <div className="re-inventory-card">
              <div className="re-inventory-title">
                <span>INVENTORY // 医疗与样本槽</span>
                <span>SLOTS [3/3]</span>
              </div>

              <div className="re-slots-grid">
                <button
                  type="button"
                  className={`re-item-slot ${
                    activeOverride === 'herb-calm' ? 'is-active' : ''
                  }`}
                  onClick={(e) => {
                    e.stopPropagation();
                    applyHerbOrSpray('G+R+B HERB', Date.now());
                  }}
                  title="使用三色混合草药恢复至 FINE"
                >
                  <HerbMixIcon />
                  <span>G+R+B HERB</span>
                </button>

                <button
                  type="button"
                  className="re-item-slot"
                  onClick={(e) => {
                    e.stopPropagation();
                    applyHerbOrSpray('FIRST AID SPRAY', Date.now());
                  }}
                  title="使用急救喷雾清除异常状态"
                >
                  <FirstAidSprayIcon />
                  <span>FIRST AID</span>
                </button>

                <button
                  type="button"
                  className={`re-item-slot is-virus ${
                    activeOverride === 'poison' ? 'is-active' : ''
                  }`}
                  onClick={(e) => {
                    e.stopPropagation();
                    injectTVirus(Date.now());
                  }}
                  title="注入 T-病毒触发 POISON 心律不齐"
                >
                  <TVirusVialIcon />
                  <span>T-VIRUS</span>
                </button>
              </div>

              <button
                type="button"
                className="re-fun-btn"
                onClick={(e) => {
                  e.stopPropagation();
                  triggerFunAction();
                }}
              >
                {activeOverride === 'poison' ||
                telemetry.zone === 'high' ||
                telemetry.zone === 'critical'
                  ? 'APPLY FIRST AID SPRAY // 使用急救喷雾'
                  : 'INJECT T-VIRUS // 注入 T-病毒样本'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

const residentEvilTheme: HeartRateThemePlugin = {
  id: 'resident-evil',
  name: '生化危机',
  subtitle: '保护伞生命体征 CRT 监护仪',
  category: 'game',
  description:
    '经典保护伞公司 CRT 生物心电监护终端：实时同步心跳相位的 PQRST 心电波、FINE/CAUTION/DANGER/POISON 状态切换、八瓣保护伞徽标与三色草药/急救喷雾/T-病毒交互槽。',
  accentColor: '#00FF55',
  bgColor: '#071209',
  funActionLabel: '急救喷雾 / T-病毒',
  audioProfile: 'alarm',
  zones: {
    rest: { label: 'FINE', color: '#00FF55', sublabel: '体征平稳' },
    normal: { label: 'FINE', color: '#00CC44', sublabel: '正常监测' },
    elevated: { label: 'CAUTION', color: '#FFCC00', sublabel: '黄区警戒' },
    high: { label: 'CAUTION', color: '#FF7700', sublabel: '橙区高压' },
    critical: { label: 'DANGER', color: '#FF0000', sublabel: '红区濒危' },
  },
  options: [
    {
      key: 'monitorStyle',
      label: '监护仪外壳风格',
      type: 'select',
      defaultValue: 'classic-crt',
      options: [
        { label: '经典绿屏 CRT', value: 'classic-crt' },
        { label: '蜂巢实验室', value: 'umbrella-lab' },
        { label: '战术重制框', value: 're2-remake' },
      ],
    },
    {
      key: 'crtScanlines',
      label: 'CRT 扫描线与玻璃反光',
      type: 'toggle',
      defaultValue: true,
    },
    {
      key: 'gridIntensity',
      label: '示波器网格亮度',
      type: 'range',
      defaultValue: 60,
      min: 0,
      max: 100,
      step: 10,
      unit: '%',
    },
  ],
  Preview: ResidentEvilPreview,
  Component: ResidentEvilStage,
};

export default residentEvilTheme;
