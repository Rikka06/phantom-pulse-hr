import { useEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import type {
  HeartRateThemePlugin,
  ThemePreviewProps,
  ThemeRenderProps,
} from '../../core/types';
import { LosSantosRadar } from './LosSantosRadar';
import './gta5.css';

type ProtagonistId = 'franklin' | 'michael' | 'trevor';
type FunModeId = 'cycle' | 'wanted' | 'wasted';

interface ProtagonistMeta {
  name: string;
  color: string;
  district: string;
  baseCash: number;
}

const PROTAGONISTS: Record<ProtagonistId, ProtagonistMeta> = {
  franklin: {
    name: 'FRANKLIN',
    color: '#359A47',
    district: 'STRAWBERRY · GROVE ST',
    baseCash: 1248500,
  },
  michael: {
    name: 'MICHAEL',
    color: '#5DB5E5',
    district: 'ROCKFORD HILLS',
    baseCash: 4820400,
  },
  trevor: {
    name: 'TREVOR',
    color: '#F08A24',
    district: 'BLAINE COUNTY · SANDY SHORES',
    baseCash: 342180,
  },
};

function Gta5Preview({ bgColor, isActive }: ThemePreviewProps) {
  return (
    <svg
      viewBox="0 0 160 90"
      width="100%"
      height="100%"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
    >
      <rect width="160" height="90" fill={bgColor} />
      <path
        d="M0 70 L20 55 L34 62 L52 44 L70 52 L92 38 L112 50 L135 42 L160 58 L160 90 L0 90 Z"
        fill="#141b17"
      />
      {/* Top-right wanted stars */}
      {[0, 1, 2, 3, 4].map((idx) => (
        <polygon
          key={idx}
          points="10,2 12.2,6.8 17.5,7.4 13.5,11 14.6,16.2 10,13.5 5.4,16.2 6.5,11 2.5,7.4 7.8,6.8"
          transform={`translate(${92 + idx * 12}, 8) scale(0.62)`}
          fill={idx < 3 ? (idx % 2 === 0 ? '#E03232' : '#5DB5E5') : '#3b4248'}
          stroke="#000000"
          strokeWidth="1.2"
        />
      ))}
      <text
        x="151"
        y="30"
        textAnchor="end"
        fill="#359A47"
        stroke="#000000"
        strokeWidth="0.8"
        fontFamily="Impact, sans-serif"
        fontSize="11"
        fontWeight="900"
      >
        $1,248,500
      </text>
      {/* Bottom-left radar + 3-bar split */}
      <g transform="translate(10, 46)">
        <rect width="46" height="29" fill="#131c17" stroke="#000000" strokeWidth="2" />
        <line x1="8" y1="0" x2="18" y2="29" stroke="#2c3a32" strokeWidth="2" />
        <line x1="0" y1="15" x2="46" y2="11" stroke="#2c3a32" strokeWidth="2" />
        <polygon points="23,11 27,20 23,18 19,20" fill="#FFFFFF" stroke="#000" strokeWidth="0.8" />
        <rect x="0" y="31" width="22" height="5" fill="#359A47" stroke="#000" strokeWidth="1" />
        <rect x="23" y="31" width="11" height="5" fill="#5DB5E5" stroke="#000" strokeWidth="1" />
        <rect x="35" y="31" width="11" height="5" fill="#F0C850" stroke="#000" strokeWidth="1" />
      </g>
      <text
        x="104"
        y="64"
        textAnchor="middle"
        fill={isActive ? '#F0C850' : '#FFFFFF'}
        stroke="#000000"
        strokeWidth="1"
        fontFamily="Impact, sans-serif"
        fontSize="18"
        fontWeight="900"
      >
        GTA5
      </text>
    </svg>
  );
}

function WantedStar({
  active,
  sirenRed,
  evading,
}: {
  active: boolean;
  sirenRed: boolean;
  evading: boolean;
}) {
  const fill = !active
    ? 'rgba(18, 22, 26, 0.72)'
    : evading
      ? sirenRed
        ? '#FFFFFF'
        : '#888888'
      : sirenRed
        ? '#E03232'
        : '#5DB5E5';

  return (
    <svg
      viewBox="0 0 24 24"
      className={`gta-star-svg ${active ? 'is-active' : ''}`}
      aria-hidden="true"
    >
      <polygon
        points="12,2.2 14.9,8.4 21.8,9.2 16.6,13.9 18.1,20.7 12,17.2 5.9,20.7 7.4,13.9 2.2,9.2 9.1,8.4"
        fill={fill}
        stroke="#000000"
        strokeWidth="1.9"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function Gta5Stage({
  telemetry,
  options,
  interaction,
  isMobile,
  isHudHidden,
  chromaKey,
  triggerFunAction,
}: ThemeRenderProps) {
  const protagonistKey =
    (options.protagonist as ProtagonistId | undefined) ?? 'franklin';
  const protagonist = PROTAGONISTS[protagonistKey] ?? PROTAGONISTS.franklin;
  const funMode = (options.funMode as FunModeId | undefined) ?? 'cycle';
  const showReticle = options.showReticle !== false;
  const rotateRadar = options.radarRotate !== false;

  const [forcedFiveStars, setForcedFiveStars] = useState(false);
  const [wastedUntil, setWastedUntil] = useState<number>(0);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [cashOffset, setCashOffset] = useState<number>(0);
  const [lastDelta, setLastDelta] = useState<{ id: number; amount: number } | null>(null);
  const [sirenFlip, setSirenFlip] = useState(false);

  const lastInteractionIdRef = useRef<number>(interaction?.id ?? 0);
  const lastBeatCountRef = useRef<number>(telemetry.beatCount);

  const isWasted = nowMs < wastedUntil;

  // One-shot expiration timer for WASTED overlay (no idle polling)
  useEffect(() => {
    const remaining = wastedUntil - Date.now();
    if (remaining <= 0) return;
    const timer = window.setTimeout(() => {
      setNowMs(Date.now());
    }, remaining + 20);
    return () => window.clearTimeout(timer);
  }, [wastedUntil]);

  // Siren red/blue toggle synced with BPM speed (only active when wanted)
  const isAutoWanted = !isWasted && (forcedFiveStars || telemetry.zone !== 'rest');
  useEffect(() => {
    if (!isAutoWanted) return;
    const intervalMs = Math.max(180, Math.round(620 - telemetry.intensity * 390));
    const timer = window.setInterval(() => {
      setSirenFlip((prev) => !prev);
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [isAutoWanted, telemetry.intensity]);

  // Increment cash on beat peaks (faster on high BPM / positive deltaBpm)
  useEffect(() => {
    if (telemetry.beatCount === lastBeatCountRef.current) return;
    lastBeatCountRef.current = telemetry.beatCount;
    if (isWasted) return;
    const gain = Math.round(75 + telemetry.intensity * 260 + Math.max(0, telemetry.deltaBpm) * 18);
    setCashOffset((prev) => prev + gain);
    if (telemetry.beatCount % 3 === 0 || telemetry.deltaBpm >= 4) {
      setLastDelta({ id: telemetry.beatCount, amount: gain });
    }
  }, [telemetry.beatCount, telemetry.intensity, telemetry.deltaBpm, isWasted]);

  // Handle Fun Action / stage click / keyboard E
  useEffect(() => {
    if (!interaction || interaction.id === lastInteractionIdRef.current) return;
    lastInteractionIdRef.current = interaction.id;

    if (funMode === 'wanted') {
      setForcedFiveStars((prev) => !prev);
      return;
    }

    if (funMode === 'wasted') {
      setWastedUntil(Date.now() + 4200);
      setCashOffset((prev) => prev - 5000);
      setLastDelta({ id: interaction.id * 1000, amount: -5000 });
      return;
    }

    // 'cycle' mode: toggle 5★ pursuit first, next action slams WASTED
    if (!forcedFiveStars && !isWasted) {
      setForcedFiveStars(true);
    } else if (forcedFiveStars && !isWasted) {
      setForcedFiveStars(false);
      setWastedUntil(Date.now() + 4200);
      setCashOffset((prev) => prev - 5000);
      setLastDelta({ id: interaction.id * 1000, amount: -5000 });
    } else {
      setWastedUntil(0);
    }
  }, [interaction, funMode, forcedFiveStars, isWasted]);

  const wantedStars = useMemo(() => {
    if (isWasted) return 0;
    if (forcedFiveStars) return 5;
    if (telemetry.zone === 'rest') return 0;
    if (telemetry.zone === 'normal') return 1;
    if (telemetry.zone === 'elevated') return telemetry.smoothBpm >= 128 ? 3 : 2;
    if (telemetry.zone === 'high') return 4;
    return 5;
  }, [forcedFiveStars, isWasted, telemetry.zone, telemetry.smoothBpm]);

  const healthPct = useMemo(() => {
    if (isWasted) return 0;
    return Math.round(Math.max(14, Math.min(100, 100 - telemetry.intensity * 74)));
  }, [isWasted, telemetry.intensity]);

  const armorPct = useMemo(() => {
    if (isWasted) return 0;
    const stability = Math.max(0, 100 - Math.abs(telemetry.deltaBpm) * 4.5 - telemetry.intensity * 42);
    return Math.round(Math.max(12, Math.min(100, stability)));
  }, [isWasted, telemetry.deltaBpm, telemetry.intensity]);

  const specialPct = useMemo(() => {
    if (isWasted) return 0;
    const surge =
      28 +
      telemetry.intensity * 48 +
      Math.max(0, telemetry.deltaBpm) * 4.5 +
      telemetry.pulse * 14 +
      (forcedFiveStars ? 18 : 0);
    return Math.round(Math.max(15, Math.min(100, surge)));
  }, [isWasted, telemetry.intensity, telemetry.deltaBpm, telemetry.pulse, forcedFiveStars]);

  const totalCash = Math.max(0, protagonist.baseCash + cashOffset);
  const formattedCash = `$${totalCash.toLocaleString('en-US')}`;
  const isWanted = wantedStars > 0;
  const isEvading = !forcedFiveStars && telemetry.deltaBpm <= -4 && wantedStars > 0;

  const zoneColors = {
    rest: '#359A47',
    normal: '#5DB5E5',
    elevated: '#F0C850',
    high: '#F08A24',
    critical: '#E03232',
  } as const;
  const activeColor = isWanted && wantedStars >= 4 ? (sirenFlip ? '#E03232' : '#5DB5E5') : zoneColors[telemetry.zone];

  const strobeMs = Math.max(240, Math.round(780 - telemetry.intensity * 500));

  const stageStyle = {
    background: chromaKey === 'none' ? undefined : 'transparent',
    '--gta-strobe-ms': `${strobeMs}ms`,
  } as CSSProperties;

  const scalePulse = 1 + telemetry.pulse * 0.065;

  return (
    <div
      className={`gta-stage ${isMobile ? 'is-mobile' : ''} ${
        isHudHidden ? 'is-hud-hidden' : ''
      } ${isWasted ? 'is-desaturated' : ''}`}
      style={stageStyle}
    >
      {chromaKey === 'none' && (
        <div className="gta-backdrop" aria-hidden="true">
          <div className="gta-backdrop-grid" />
          <svg
            className="gta-skyline-svg"
            viewBox="0 0 1200 260"
            preserveAspectRatio="none"
          >
            <path
              d="M0 260 L0 198 L44 198 L44 152 L82 152 L82 184 L126 184 L126 112 L176 112 L176 170 L230 170 L230 88 L280 88 L280 162 L322 162 L322 62 L374 62 L374 148 L430 148 L430 116 L496 116 L496 176 L552 176 L552 44 L612 44 L612 138 L668 138 L668 92 L724 92 L724 166 L786 166 L786 78 L842 78 L842 150 L902 150 L902 104 L960 104 L960 184 L1022 184 L1022 128 L1088 128 L1088 176 L1145 176 L1145 144 L1200 144 L1200 260 Z"
              fill="#0f1512"
            />
          </svg>
        </div>
      )}

      {isWanted && (
        <div
          className="gta-siren-wash is-wanted"
          aria-hidden="true"
        />
      )}

      <div className="gta-hud-layer">
        {/* Top-Right: 5 Wanted Stars + Cash + Los Santos District */}
        <div className={`gta-top-right ${isHudHidden ? 'is-hud-hidden' : ''}`}>
          <button
            type="button"
            className="gta-stars-row"
            onClick={(e) => {
              e.stopPropagation();
              setForcedFiveStars((prev) => !prev);
            }}
            title="点击切换 5★ 强制通缉"
            aria-label={`通缉等级 ${wantedStars} 星`}
          >
            {[0, 1, 2, 3, 4].map((idx) => (
              <WantedStar
                key={idx}
                active={idx < wantedStars}
                sirenRed={(idx + (sirenFlip ? 1 : 0)) % 2 === 0}
                evading={isEvading}
              />
            ))}
          </button>

          <div className="gta-cash-row">
            {lastDelta && (
              <span
                key={lastDelta.id}
                className="gta-cash-delta gta-stroke"
                style={{
                  color: lastDelta.amount >= 0 ? '#8CE399' : '#E03232',
                }}
              >
                {lastDelta.amount >= 0
                  ? `+$${lastDelta.amount.toLocaleString('en-US')}`
                  : `-$${Math.abs(lastDelta.amount).toLocaleString('en-US')}`}
              </span>
            )}
            <span className="gta-cash-value gta-stroke">{formattedCash}</span>
          </div>

          <div
            className="gta-district-badge"
            style={{ borderLeftColor: protagonist.color }}
          >
            <span
              className="gta-protagonist-tag"
              style={{ color: protagonist.color }}
            >
              {protagonist.name}
            </span>
            <span className="gta-district-sep">|</span>
            <span className="gta-district-name">{protagonist.district}</span>
          </div>
        </div>

        {/* Center Tactical Reticle & Live BPM */}
        <div className="gta-center-core">
          <div
            className="gta-reticle-wrap"
            style={{ transform: `scale(${scalePulse.toFixed(3)})` }}
          >
            {showReticle && (
              <svg className="gta-reticle-svg" viewBox="0 0 240 240" aria-hidden="true">
                {/* Outer weapon-wheel style segmented arc */}
                <circle
                  cx="120"
                  cy="120"
                  r="102"
                  fill="none"
                  stroke="rgba(255,255,255,0.12)"
                  strokeWidth="6"
                />
                <circle
                  cx="120"
                  cy="120"
                  r="102"
                  fill="none"
                  stroke={activeColor}
                  strokeWidth="6"
                  strokeDasharray={`${Math.round(telemetry.intensity * 641)} 641`}
                  strokeLinecap="butt"
                  transform="rotate(-90 120 120)"
                />
                {/* Tactical crosshair ticks */}
                <line x1="120" y1="6" x2="120" y2="24" stroke="#ffffff" strokeWidth="2.5" opacity="0.7" />
                <line x1="120" y1="216" x2="120" y2="234" stroke="#ffffff" strokeWidth="2.5" opacity="0.7" />
                <line x1="6" y1="120" x2="24" y2="120" stroke="#ffffff" strokeWidth="2.5" opacity="0.7" />
                <line x1="216" y1="120" x2="234" y2="120" stroke="#ffffff" strokeWidth="2.5" opacity="0.7" />
                <circle
                  cx="120"
                  cy="120"
                  r={76 + telemetry.pulse * 8}
                  fill="none"
                  stroke={protagonist.color}
                  strokeWidth="1.5"
                  opacity={0.35 + telemetry.pulse * 0.45}
                />
              </svg>
            )}

            <div className="gta-bpm-readout">
              <div
                className="gta-bpm-number gta-stroke"
                style={{ color: isWasted ? '#E03232' : '#FFFFFF' }}
              >
                {telemetry.bpm}
              </div>
              <div className="gta-bpm-unit-row gta-stroke">
                <span>BPM</span>
                {telemetry.deltaBpm !== 0 && (
                  <span
                    className="gta-delta-chip"
                    style={{
                      color: telemetry.deltaBpm > 0 ? '#F0C850' : '#5DB5E5',
                    }}
                  >
                    {telemetry.deltaBpm > 0
                      ? `+${telemetry.deltaBpm}`
                      : telemetry.deltaBpm}
                  </span>
                )}
              </div>
            </div>
          </div>

          <div
            className="gta-zone-banner"
            style={{ borderBottom: `3px solid ${activeColor}` }}
          >
            <span
              className="gta-zone-dot"
              style={{
                backgroundColor: activeColor,
                boxShadow: `0 0 10px ${activeColor}`,
              }}
            />
            <span>
              {forcedFiveStars
                ? '5★ PURSUIT · ALL UNITS RESPOND'
                : `${wantedStars}★ · ${
                    telemetry.zone === 'rest'
                      ? 'FREE ROAM'
                      : telemetry.zone === 'normal'
                        ? 'CRUISE'
                        : telemetry.zone === 'elevated'
                          ? 'HIGH SPEED'
                          : telemetry.zone === 'high'
                            ? 'SWAT ALERT'
                            : 'CRITICAL HEAT'
                  }`}
            </span>
          </div>
        </div>

        {/* Bottom-Left: Los Santos Radar Minimap + 3-Bar Split Dock */}
        <div
          className="gta-radar-dock gta-interactive"
          onClick={(e) => {
            e.stopPropagation();
            triggerFunAction();
          }}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              e.stopPropagation();
              triggerFunAction();
            }
          }}
          title="点击触发 通缉 / WASTED"
        >
          <div className="gta-radar-screen">
            <LosSantosRadar
              telemetry={telemetry}
              wantedStars={wantedStars}
              protagonistColor={protagonist.color}
              rotateRadar={rotateRadar}
              isWasted={isWasted}
            />
            <span className="gta-radar-north">N</span>
            <span className="gta-radar-speed">
              {Math.round(32 + telemetry.intensity * 138)} MPH
            </span>
          </div>

          {/* Iconic 50% Health / 25% Armor / 25% Special split bar */}
          <div className="gta-three-bars" aria-label="生命、护甲与特技槽">
            <div className="gta-bar-track gta-bar-health">
              <div
                className={`gta-bar-fill gta-bar-health-fill ${
                  healthPct <= 35 ? 'is-low' : ''
                }`}
                style={{ width: `${healthPct}%` }}
              />
            </div>
            <div className="gta-bar-track gta-bar-armor">
              <div
                className="gta-bar-fill gta-bar-armor-fill"
                style={{ width: `${armorPct}%` }}
              />
            </div>
            <div className="gta-bar-track gta-bar-special">
              <div
                className="gta-bar-fill gta-bar-special-fill"
                style={{ width: `${specialPct}%` }}
              />
            </div>
          </div>

          <div className="gta-bar-labels">
            <span style={{ color: healthPct <= 35 ? '#E03232' : '#73d684' }}>
              HP {healthPct}%
            </span>
            <span style={{ color: '#8ad0f5' }}>ARM {armorPct}%</span>
            <span style={{ color: '#f7dc7e' }}>SP {specialPct}%</span>
          </div>
        </div>

        {/* Bottom-Right: Fun Action & Telemetry Strip */}
        <div className="gta-bottom-right">
          <button
            type="button"
            className="gta-action-pill"
            onClick={(e) => {
              e.stopPropagation();
              triggerFunAction();
            }}
          >
            <span>
              {isWasted
                ? 'RESPAWN // 恢复体征'
                : forcedFiveStars
                  ? 'TRIGGER WASTED // 触发慢镜'
                  : '5★ WANTED // 触发通缉'}
            </span>
          </button>

          <div className="gta-telemetry-strip">
            <span>MIN {telemetry.minBpm}</span>
            <span>AVG {telemetry.avgBpm}</span>
            <span>MAX {telemetry.maxBpm}</span>
          </div>
        </div>
      </div>

      {/* WASTED Slow-Mo Overlay */}
      {isWasted && (
        <div className="gta-wasted-overlay" role="status" aria-live="polite">
          <div className="gta-wasted-band">
            <h2 className="gta-wasted-title">WASTED</h2>
            <p className="gta-wasted-sub">
              MOUNT ZONAH MEDICAL CENTER · -$5,000 · PEAK {telemetry.maxBpm} BPM
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

const gta5Theme: HeartRateThemePlugin = {
  id: 'gta5',
  name: 'GTA5',
  subtitle: '洛圣都雷达与五星通缉 HUD',
  category: 'game',
  description:
    '还原 Rockstar 经典洛圣都雷达小地图、左下生命/护甲/特技三色拼接槽、右上红蓝爆闪五星通缉与 WASTED 慢镜落幕效果。',
  accentColor: '#359A47',
  bgColor: '#0A0D0B',
  funActionLabel: '触发通缉 / WASTED',
  audioProfile: 'lubdub',
  zones: {
    rest: { label: 'FREE ROAM', color: '#359A47', sublabel: '0★ 街头漫步' },
    normal: { label: 'CRUISE', color: '#5DB5E5', sublabel: '1★ 巡逻警戒' },
    elevated: { label: 'HEAT', color: '#F0C850', sublabel: '2-3★ 警笛追逐' },
    high: { label: 'MANHUNT', color: '#F08A24', sublabel: '4★ 特警围捕' },
    critical: { label: '5★ WANTED', color: '#E03232', sublabel: '5★ 全城封锁' },
  },
  options: [
    {
      key: 'protagonist',
      label: '主角视角配色',
      type: 'select',
      defaultValue: 'franklin',
      options: [
        { label: '富兰克林', value: 'franklin' },
        { label: '麦克', value: 'michael' },
        { label: '崔佛', value: 'trevor' },
      ],
      description: '切换角色专属街区地标、脉冲光环与资产基数',
    },
    {
      key: 'funMode',
      label: '趣味交互模式',
      type: 'select',
      defaultValue: 'cycle',
      options: [
        { label: '交替 5★ / WASTED', value: 'cycle' },
        { label: '切换 5★ 通缉', value: 'wanted' },
        { label: '直接 WASTED', value: 'wasted' },
      ],
    },
    {
      key: 'showReticle',
      label: '中央武器轮盘准星',
      type: 'toggle',
      defaultValue: true,
    },
    {
      key: 'radarRotate',
      label: '雷达小地图动态旋转',
      type: 'toggle',
      defaultValue: true,
    },
  ],
  Preview: Gta5Preview,
  Component: Gta5Stage,
};

export default gta5Theme;
