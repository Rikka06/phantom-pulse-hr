import { useEffect, useRef, useState } from 'react';
import type {
  HeartRateThemePlugin,
  HeartRateZone,
  ThemePreviewProps,
  ThemeRenderProps,
} from '../../core/types';
import {
  BloodMoonEmbersCanvas,
  ConcentricStaminaWheel,
  RuneIconSvg,
  SheikahAstrolabeSvg,
  SheikahEyeSvg,
  ZeldaHeartSvg,
} from './ZeldaArt';
import './styles.css';

const RED_QUARTERS_BY_ZONE: Record<HeartRateZone, number> = {
  rest: 48,
  normal: 44,
  elevated: 36,
  high: 25,
  critical: 14,
};

function ZeldaPreview({ accentColor, bgColor }: ThemePreviewProps) {
  return (
    <svg
      viewBox="0 0 160 90"
      width="100%"
      height="100%"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
    >
      <defs>
        <radialGradient id="zl-prev-bg" cx="50%" cy="45%" r="70%">
          <stop offset="0%" stopColor="#264770" />
          <stop offset="100%" stopColor={bgColor} />
        </radialGradient>
      </defs>
      <rect width="160" height="90" fill="url(#zl-prev-bg)" />

      {/* Top-left mini Zelda hearts */}
      {[0, 1, 2, 3].map((i) => (
        <path
          key={i}
          d="M6 10.8 C6 10.8 1 7.4 1 3.9 C1 2.2 2.3 1 3.9 1 C4.9 1 5.6 1.6 6 2.3 C6.4 1.6 7.1 1 8.1 1 C9.7 1 11 2.2 11 3.9 C11 7.4 6 10.8 6 10.8 Z"
          transform={`translate(${10 + i * 12}, 8) scale(0.9)`}
          fill={i === 3 ? '#FFEB3B' : '#E53935'}
          stroke="#111827"
          strokeWidth="0.9"
        />
      ))}

      {/* Top-right Sheikah Eye */}
      <g transform="translate(130, 8) scale(0.55)">
        <line x1="20" y1="3" x2="20" y2="10" stroke={accentColor} strokeWidth="2.6" />
        <line x1="9" y1="6" x2="13" y2="12" stroke={accentColor} strokeWidth="2.6" />
        <line x1="31" y1="6" x2="27" y2="12" stroke={accentColor} strokeWidth="2.6" />
        <path
          d="M5 20 Q20 9 35 20 Q20 31 5 20 Z"
          fill="none"
          stroke={accentColor}
          strokeWidth="2.4"
        />
        <circle cx="20" cy="20" r="4" fill={accentColor} />
      </g>

      {/* Center Concentric Stamina Wheel */}
      <circle cx="80" cy="48" r="24" fill="rgba(11,19,34,0.65)" />
      <circle
        cx="80"
        cy="48"
        r="22"
        fill="none"
        stroke="#FFD700"
        strokeWidth="3.5"
        strokeDasharray="138"
        strokeDashoffset="26"
        transform="rotate(-90 80 48)"
      />
      <circle
        cx="80"
        cy="48"
        r="16.5"
        fill="none"
        stroke="#40B56B"
        strokeWidth="4.5"
        strokeDasharray="104"
        strokeDashoffset="14"
        transform="rotate(-90 80 48)"
      />
      <text
        x="80"
        y="52"
        textAnchor="middle"
        fill="#FFFDF5"
        fontSize="11"
        fontWeight="700"
        fontFamily="Georgia, serif"
      >
        72
      </text>
    </svg>
  );
}

function ZeldaStage({
  telemetry,
  options,
  interaction,
  isMobile,
  isHudHidden,
  chromaKey,
}: ThemeRenderProps) {
  const showSheikahGrid = options.showSheikahGrid !== false;
  const showRunes = options.showRunes !== false;
  const wheelSensitivity = Math.min(1.6, Math.max(0.5, Number(options.wheelSensitivity ?? 1.0)));
  const bloodMoonMode = String(options.bloodMoonMode ?? 'auto');

  const [durianUntil, setDurianUntil] = useState<number>(0);
  const [bloodMoonManual, setBloodMoonManual] = useState<boolean>(false);
  const [eventBanner, setEventBanner] = useState<{
    id: number;
    text: string;
    isBlood: boolean;
  } | null>(null);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [selectedRune, setSelectedRune] = useState<number>(2);

  const actionSeqRef = useRef<number>(0);
  const lastHandledInteractionIdRef = useRef<number>(interaction?.id ?? 0);

  const eatHeartyDurian = () => {
    const t = Date.now();
    actionSeqRef.current += 1;
    setNowMs(t);
    setDurianUntil(t + 12000);
    setEventBanner({
      id: actionSeqRef.current,
      text: '✦ 生命榴莲料理 · +5 额外黄心 & 极限精力轮 ✦',
      isBlood: false,
    });
  };

  const toggleBloodMoon = () => {
    actionSeqRef.current += 1;
    setBloodMoonManual((prev) => {
      const next = !prev;
      setEventBanner({
        id: actionSeqRef.current,
        text: next
          ? '☾ THE BLOOD MOON RISES ONCE AGAIN... ☽'
          : '✦ 海拉鲁晴空恢复 · 血月消退 ✦',
        isBlood: next,
      });
      return next;
    });
  };

  // Timer for Hearty Durian buff and banner auto-clear
  useEffect(() => {
    if (durianUntil <= Date.now()) return;
    const timer = window.setInterval(() => {
      const t = Date.now();
      setNowMs(t);
      if (t >= durianUntil) {
        window.clearInterval(timer);
      }
    }, 120);
    return () => window.clearInterval(timer);
  }, [durianUntil]);

  // Listen to global Fun Action / Stage Click / E / Enter
  useEffect(() => {
    if (!interaction || interaction.id === lastHandledInteractionIdRef.current) {
      return;
    }
    lastHandledInteractionIdRef.current = interaction.id;

    if (actionSeqRef.current % 2 === 0) {
      eatHeartyDurian();
    } else {
      toggleBloodMoon();
    }
  }, [interaction]);

  const hasDurian = durianUntil > nowMs;
  const isBloodMoon =
    bloodMoonMode === 'always' ||
    bloodMoonManual ||
    (bloodMoonMode === 'auto' && telemetry.zone === 'critical');

  const isWarning = !isBloodMoon && (telemetry.zone === 'high' || telemetry.zone === 'critical');

  // Stamina wheel levels
  const baseStamina = Math.max(
    0.12,
    Math.min(1, 1 - telemetry.intensity * 0.78 * wheelSensitivity)
  );
  const staminaRatio = hasDurian ? 1 : baseStamina;
  const enduraRatio = hasDurian
    ? 1
    : isBloodMoon
      ? 0
      : Math.max(0, Math.min(1, (0.55 - telemetry.intensity) * 1.4));

  // Hearts calculation (12 red containers in quarters + 5 yellow temporary hearts)
  const redQuarters = hasDurian ? 48 : RED_QUARTERS_BY_ZONE[telemetry.zone];
  const baseHeartCount = isMobile ? 10 : 12;

  // Hyrule time & temperature dial
  const hyruleMinutes = isBloodMoon
    ? 23 * 60 + 55
    : (8 * 60 + telemetry.sessionSeconds * 3) % (24 * 60);
  const hh = String(Math.floor(hyruleMinutes / 60)).padStart(2, '0');
  const mm = String(hyruleMinutes % 60).padStart(2, '0');
  const tempCelsius = Math.round(18 + telemetry.intensity * 28 + (isBloodMoon ? 6 : 0));

  const stageBgClass =
    chromaKey !== 'none'
      ? 'zl-bg-transparent'
      : isBloodMoon
        ? 'zl-bg-bloodmoon'
        : isWarning
          ? 'zl-bg-alert'
          : 'zl-bg-hyrule';

  const zoneMeta = plugin.zones[telemetry.zone];
  const topPad = isHudHidden ? (isMobile ? 12 : 16) : isMobile ? 54 : 60;
  const botPad = isHudHidden ? (isMobile ? 14 : 18) : isMobile ? 78 : 20;

  return (
    <div className={`zl-stage ${stageBgClass}`}>
      {/* Backdrop Astrolabe & Blood Moon */}
      {chromaKey === 'none' && (
        <div className="zl-backdrop" aria-hidden="true">
          {showSheikahGrid && (
            <div className="zl-sheikah-astrolabe">
              <SheikahAstrolabeSvg />
            </div>
          )}
          {isBloodMoon && <div className="zl-blood-moon-orb" />}
        </div>
      )}

      {/* Rising Canvas Ash Embers during Blood Moon */}
      <BloodMoonEmbersCanvas active={isBloodMoon} />

      <div
        className="zl-foreground"
        style={{
          paddingTop: `${topPad}px`,
          paddingBottom: `${botPad}px`,
        }}
      >
        {/* Top-Left Hearts + Top-Right Sheikah Slate Sensor/Clock */}
        <header className="zl-top-row">
          <button
            type="button"
            className="zl-hearts-panel"
            onClick={eatHeartyDurian}
            title="点击食用生命榴莲 (+5 额外黄心)"
            aria-label="生命心槽，点击食用生命榴莲"
          >
            <div className="zl-hearts-grid">
              {Array.from({ length: baseHeartCount }).map((_, idx) => {
                const quarters = Math.min(4, Math.max(0, redQuarters - idx * 4));
                const isActiveLast = quarters > 0 && idx * 4 + 4 >= redQuarters;
                return (
                  <ZeldaHeartSvg
                    key={`red-${idx}`}
                    quarters={quarters}
                    size={isMobile ? 18 : 21}
                    pulse={isActiveLast ? telemetry.pulse : 0}
                  />
                );
              })}

              {hasDurian &&
                Array.from({ length: 5 }).map((_, idx) => (
                  <ZeldaHeartSvg
                    key={`yellow-${idx}`}
                    quarters={4}
                    isYellow
                    size={isMobile ? 18 : 21}
                    pulse={telemetry.pulse}
                  />
                ))}
            </div>
            <div className="zl-hearts-caption">
              <span>LIFE {Math.ceil(redQuarters / 4)}/{baseHeartCount}</span>
              {hasDurian && <span style={{ color: '#FFEB3B' }}>+5 HEARTY</span>}
            </div>
          </button>

          <button
            type="button"
            className={`zl-sheikah-hud ${isBloodMoon ? 'zl-is-bloodmoon' : ''}`}
            onClick={toggleBloodMoon}
            title="希卡之石传感器 · 点击切换血月事件"
            aria-label="希卡之石传感器，点击切换血月"
          >
            <div className="zl-sheikah-meta">
              <span className="zl-sheikah-time">
                {hh}:{mm}
              </span>
              <span
                className="zl-sheikah-temp"
                style={{ color: isBloodMoon ? '#FF6B6B' : '#FFD372' }}
              >
                {tempCelsius}°C · {isBloodMoon ? 'BLOOD MOON' : 'HYRULE'}
              </span>
            </div>
            <SheikahEyeSvg
              size={isMobile ? 24 : 30}
              bloodMoon={isBloodMoon}
              pulse={telemetry.pulse}
            />
          </button>
        </header>

        {/* Center Concentric Stamina Wheel + Live BPM */}
        <main className="zl-center-stage">
          {eventBanner && (
            <div
              key={eventBanner.id}
              className={`zl-event-banner ${eventBanner.isBlood ? 'zl-banner-blood' : ''}`}
            >
              {eventBanner.text}
            </div>
          )}

          <div
            className="zl-stamina-wrap"
            style={{
              transform: `scale(${(1 + telemetry.pulse * 0.04).toFixed(3)})`,
            }}
          >
            <ConcentricStaminaWheel
              staminaRatio={staminaRatio}
              enduraRatio={enduraRatio}
              warningRed={isWarning}
              bloodMoon={isBloodMoon}
              beatPhase={telemetry.beatPhase}
              pulse={telemetry.pulse}
            />

            <div className="zl-stamina-core">
              <span className="zl-bpm-kicker">SHEIKAH PULSE</span>
              <div className={`zl-bpm-digits ${isBloodMoon ? 'zl-is-blood' : ''}`}>
                {telemetry.bpm}
              </div>
              <span
                className="zl-zone-label"
                style={{ color: isBloodMoon ? '#FF6B6B' : zoneMeta.color }}
              >
                {isBloodMoon ? 'BLOOD MOON' : zoneMeta.label}
              </span>
              <span className="zl-stamina-sub">
                STAMINA {Math.round(staminaRatio * 100)}%
                {enduraRatio > 0.02 ? ` + ENDURA ${Math.round(enduraRatio * 100)}%` : ''}
              </span>
            </div>
          </div>
        </main>

        {/* Bottom-Left Quick Actions + Bottom-Right Sheikah Slate Runes */}
        <footer className="zl-bottom-row">
          <div className="zl-action-pills">
            <button
              type="button"
              className="zl-hyrule-btn"
              onClick={eatHeartyDurian}
            >
              <ZeldaHeartSvg quarters={4} isYellow size={15} />
              <span>{hasDurian ? '生命榴莲生效中' : '吃生命榴莲 (+5黄心)'}</span>
            </button>

            <button
              type="button"
              className={`zl-hyrule-btn ${isBloodMoon ? 'zl-btn-active-blood' : ''}`}
              onClick={toggleBloodMoon}
            >
              <span>☾ {isBloodMoon ? '解除血月' : '召唤血月'}</span>
            </button>
          </div>

          {showRunes && (
            <div className="zl-rune-dock" aria-label="希卡石板符文">
              {(['bomb', 'magnesis', 'stasis', 'cryonis'] as const).map((rune, idx) => (
                <button
                  key={rune}
                  type="button"
                  className={`zl-rune-slot ${selectedRune === idx ? 'zl-is-selected' : ''}`}
                  onClick={() => setSelectedRune(idx)}
                  title={rune.toUpperCase()}
                  aria-label={`希卡符文 ${rune}`}
                >
                  <RuneIconSvg kind={rune} />
                </button>
              ))}
            </div>
          )}
        </footer>
      </div>
    </div>
  );
}

const plugin: HeartRateThemePlugin = {
  id: 'zelda',
  name: '塞尔达传说',
  subtitle: '旷野之息 · 希卡精力轮 · 血月',
  category: 'game',
  description:
    '还原旷野之息 / 王国之泪四隅开放式 HUD：左上红心与生命榴莲黄心、中央同心圆双环精力轮、右上希卡传感器与温度时钟；极限心率触发血月绯红夜空与上升灰烬粒子！',
  accentColor: '#00F0FF',
  bgColor: '#1B2A4A',
  funActionLabel: '生命榴莲 / 血月',
  audioProfile: 'rpg',
  zones: {
    rest: { label: 'SHRINE CALM', sublabel: '试炼静谧', color: '#00F0FF' },
    normal: { label: 'HYRULE FIELD', sublabel: '草原漫游', color: '#40B56B' },
    elevated: { label: 'GUARDIAN', sublabel: '警惕巡逻', color: '#FFD700' },
    high: { label: 'STAMINA LOW', sublabel: '精力告急', color: '#F97316' },
    critical: { label: 'BLOOD MOON', sublabel: '血月降临', color: '#FF2A2A' },
  },
  options: [
    {
      key: 'showSheikahGrid',
      label: '显示希卡天球星象纹',
      type: 'toggle',
      defaultValue: true,
    },
    {
      key: 'showRunes',
      label: '显示右下希卡石板符文',
      type: 'toggle',
      defaultValue: true,
    },
    {
      key: 'wheelSensitivity',
      label: '精力轮消耗灵敏度',
      type: 'range',
      defaultValue: 1.0,
      min: 0.5,
      max: 1.6,
      step: 0.1,
      unit: '×',
    },
    {
      key: 'bloodMoonMode',
      label: '血月奇观模式',
      type: 'select',
      defaultValue: 'auto',
      options: [
        { label: '极限心率或彩蛋自动触发', value: 'auto' },
        { label: '常驻血月降临', value: 'always' },
        { label: '仅手动切换', value: 'manual' },
      ],
    },
  ],
  Preview: ZeldaPreview,
  Component: ZeldaStage,
};

export default plugin;
