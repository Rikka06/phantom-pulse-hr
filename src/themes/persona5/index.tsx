import React, { useEffect, useMemo, useRef, useState } from 'react';
import type {
  HeartRateThemePlugin,
  ThemeOptionDef,
  ThemePreviewProps,
  ThemeRenderProps,
} from '../../core/types';
import {
  JaggedStarburstSvg,
  P5StarSvg,
  PhantomEmblemSvg,
  PhantomMaskIcon,
  RansomText,
} from './P5Artwork';
import { P5EcgCanvas } from './P5EcgCanvas';
import './styles.css';

interface BurstStamp {
  id: number;
  xPct: number;
  yPct: number;
  label: string;
}

type UltVariant = 'all-out' | 'calling-card';

const PERSONA5_OPTIONS: ThemeOptionDef[] = [
  {
    key: 'funMode',
    label: '特效演出模式',
    type: 'select',
    defaultValue: 'auto',
    options: [
      { label: '交替触发（总攻击 / 预告信）', value: 'auto' },
      { label: '全员总攻击 THE SHOW’S OVER', value: 'all-out' },
      { label: '怪盗预告信 TAKE YOUR HEART', value: 'calling-card' },
    ],
    description: '控制触发特效或按 E 键时的怪盗团高潮演出',
  },
  {
    key: 'characterSlot',
    label: '怪盗成员代号',
    type: 'select',
    defaultValue: 'joker',
    options: [
      { label: 'JOKER（雨宫莲）', value: 'joker' },
      { label: 'MONA（摩尔加纳）', value: 'mona' },
      { label: 'CROW（明智吾郎）', value: 'crow' },
    ],
  },
  {
    key: 'halftoneBg',
    label: '半调网点与星爆背景',
    type: 'toggle',
    defaultValue: true,
    description: '开启高对比波普网点与动态旋转斜纹',
  },
  {
    key: 'chromaticJitter',
    label: '节拍红青色散震动',
    type: 'toggle',
    defaultValue: true,
    description: '心搏峰值时为 BPM 数字添加红青错位残影',
  },
  {
    key: 'showEcgGrid',
    label: 'ECG 心电走纸刻度网格',
    type: 'toggle',
    defaultValue: true,
    description: '在实时 PQRST 心电监护面板中显示背景刻度网格',
  },
];

const CHAR_META: Record<string, { name: string; maxHp: number; maxSp: number }> = {
  joker: { name: 'JOKER', maxHp: 620, maxSp: 340 },
  mona: { name: 'MONA', maxHp: 490, maxSp: 390 },
  crow: { name: 'CROW', maxHp: 660, maxSp: 360 },
};

const STAMP_LABELS = ['WEAK!', '1 MORE!', 'CRITICAL!', 'TECHNICAL!'];

const Persona5Preview: React.FC<ThemePreviewProps> = ({ accentColor, bgColor }) => (
  <svg viewBox="0 0 160 90" width="100%" height="100%" aria-hidden="true">
    <rect width="160" height="90" fill={bgColor || '#0D0D0D'} />
    <polygon points="-10,90 48,0 100,0 42,90" fill={accentColor || '#D92323'} />
    {/* Left Hero Starburst + Giant BPM */}
    <polygon
      points="46,12 54,26 70,20 64,36 80,44 64,52 70,68 54,62 46,78 38,62 22,68 28,52 12,44 28,36 22,20 38,26"
      fill="#0D0D0D"
      stroke="#FFFFFF"
      strokeWidth="2"
    />
    <g transform="translate(22,30) skewX(-16)">
      <rect width="54" height="28" fill="#0D0D0D" stroke="#FFFFFF" strokeWidth="2" />
      <rect x="3" y="3" width="54" height="28" fill="none" stroke="#D92323" strokeWidth="1.5" />
      <text
        x="26"
        y="22"
        textAnchor="middle"
        fill="#FFFFFF"
        fontSize="20"
        fontWeight="900"
        fontStyle="italic"
      >
        128
      </text>
    </g>
    {/* Corner Mask Crest */}
    <path
      d="M17 22 L28 20 L33 25 L38 20 L49 22 L44 33 L33 37 L22 33 Z"
      fill="#FFFFFF"
      stroke="#0D0D0D"
      strokeWidth="1.8"
    />
    <path d="M23 25 L30 27 L28 30 L22 29 Z" fill="#0D0D0D" />
    <path d="M43 25 L36 27 L38 30 L44 29 Z" fill="#0D0D0D" />
    {/* Right Panel: P5 ECG Monitor + HP/SP Status */}
    <rect x="88" y="12" width="64" height="36" fill="#090A0F" stroke="#FFFFFF" strokeWidth="2" />
    <rect x="88" y="12" width="30" height="8" fill="#D92323" />
    <polyline
      fill="none"
      stroke="#21F98F"
      strokeWidth="2"
      points="91,34 100,34 104,31 107,34 111,36 114,20 117,40 120,34 127,31 133,34 148,34"
    />
    <g transform="translate(88,56) skewX(-14)">
      <rect width="62" height="20" fill="#0D0D0D" stroke="#FFFFFF" strokeWidth="1.8" />
      <rect x="5" y="5" width="42" height="4" fill="#21F98F" />
      <rect x="5" y="12" width="32" height="3.5" fill="#21C1F9" />
    </g>
  </svg>
);

const Persona5Component: React.FC<ThemeRenderProps> = ({
  telemetry,
  options,
  interaction,
  isMobile,
  isHudHidden,
  chromaKey,
  triggerFunAction,
  setOption,
}) => {
  const funMode = typeof options.funMode === 'string' ? options.funMode : 'auto';
  const characterSlot =
    typeof options.characterSlot === 'string' ? options.characterSlot : 'joker';
  const halftoneBg = options.halftoneBg !== false;
  const chromaticJitter = options.chromaticJitter !== false;
  const showEcgGrid = options.showEcgGrid !== false;

  const [ultState, setUltState] = useState<{ key: number; variant: UltVariant } | null>(null);
  const [stamps, setStamps] = useState<BurstStamp[]>([]);

  const funModeRef = useRef<string>(funMode);
  funModeRef.current = funMode;

  const lastInteractionIdRef = useRef<number>(0);
  const autoAlternateRef = useRef<number>(0);
  const comboRef = useRef<number>(0);
  const ultTimerRef = useRef<number | null>(null);
  const stampTimersRef = useRef<number[]>([]);

  const launchUlt = (forced?: UltVariant) => {
    const activeMode = funModeRef.current;
    let variant: UltVariant;
    if (forced) {
      variant = forced;
    } else if (activeMode === 'all-out' || activeMode === 'calling-card') {
      variant = activeMode;
    } else {
      autoAlternateRef.current += 1;
      variant = autoAlternateRef.current % 2 === 1 ? 'all-out' : 'calling-card';
    }

    setUltState({ key: Date.now(), variant });
    if (ultTimerRef.current !== null) {
      window.clearTimeout(ultTimerRef.current);
    }
    ultTimerRef.current = window.setTimeout(() => {
      setUltState(null);
    }, 2500);
  };

  useEffect(() => {
    return () => {
      if (ultTimerRef.current !== null) {
        window.clearTimeout(ultTimerRef.current);
      }
      for (const timer of stampTimersRef.current) {
        window.clearTimeout(timer);
      }
    };
  }, []);

  useEffect(() => {
    if (!interaction || interaction.id === lastInteractionIdRef.current) return;
    lastInteractionIdRef.current = interaction.id;

    if (interaction.type === 'fun-action' || interaction.type === 'keyboard') {
      launchUlt();
      return;
    }

    // Stage click: WEAK -> 1 MORE -> HOLD UP! All-Out Attack!
    const nextCombo = (comboRef.current + 1) % 3;
    comboRef.current = nextCombo;
    const label =
      nextCombo === 0 ? 'HOLD UP!' : STAMP_LABELS[interaction.id % STAMP_LABELS.length];

    const stampId = interaction.id;
    const xPct = (interaction.x ?? 0.5) * 100;
    const yPct = (interaction.y ?? 0.5) * 100;
    setStamps((prev) => [...prev.slice(-4), { id: stampId, xPct, yPct, label }]);
    const t = window.setTimeout(() => {
      setStamps((prev) => prev.filter((item) => item.id !== stampId));
    }, 950);
    stampTimersRef.current.push(t);

    if (nextCombo === 0) {
      launchUlt();
    }
  }, [interaction]);

  const isChroma = chromaKey !== 'none';
  const charInfo = CHAR_META[characterSlot] ?? CHAR_META.joker;
  const zoneMeta = P5_ZONES[telemetry.zone];
  const accent = telemetry.zone === 'rest' ? '#21C1F9' : '#D92323';
  const ecgAccent = zoneMeta.color;

  // Map physiological intensity to P5 HP/SP bars
  const hpPct = Math.round(Math.max(12, Math.min(100, 100 - telemetry.intensity * 76)));
  const spPct = Math.round(
    Math.max(18, Math.min(100, 52 + telemetry.deltaBpm * 3.5 + telemetry.pulse * 18))
  );
  const currentHp = Math.round((charInfo.maxHp * hpPct) / 100);
  const currentSp = Math.round((charInfo.maxSp * spPct) / 100);
  const hpColor =
    hpPct > 50 ? '#21F98F' : hpPct > 25 ? '#F4F11C' : '#FF1428';
  const spColor = telemetry.deltaBpm >= 4 ? '#FF5A00' : '#21C1F9';

  const starburstRot = (telemetry.beatCount * 11 + telemetry.beatPhase * 11) % 360;
  const jitterOffset =
    chromaticJitter && (telemetry.isBeatPeak || telemetry.zone === 'critical')
      ? 3 + telemetry.pulse * 6
      : 0;

  const latestRrMs =
    telemetry.rrIntervalsMs.length > 0
      ? Math.round(telemetry.rrIntervalsMs[telemetry.rrIntervalsMs.length - 1])
      : Math.round(60000 / Math.max(35, telemetry.smoothBpm));

  const isLeadOff = telemetry.connected && telemetry.sensorContact === false;

  const calloutPhrase = useMemo(() => {
    if (telemetry.deltaBpm >= 5) return '1 MORE!';
    if (telemetry.zone === 'critical') return 'SHOWTIME!';
    if (telemetry.zone === 'high') return 'WEAK!';
    if (telemetry.zone === 'elevated') return 'HOLD UP!';
    if (telemetry.zone === 'rest') return 'VELVET ROOM';
    return 'TAKE YOUR HEART';
  }, [telemetry.deltaBpm, telemetry.zone]);

  const sessionClock = useMemo(() => {
    const mins = Math.floor(telemetry.sessionSeconds / 60);
    const secs = Math.floor(telemetry.sessionSeconds % 60);
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }, [telemetry.sessionSeconds]);

  const cycleCharacter = (e: React.MouseEvent) => {
    e.stopPropagation();
    const order = ['joker', 'mona', 'crow'];
    const next = order[(order.indexOf(characterSlot) + 1) % order.length];
    setOption('characterSlot', next);
  };

  return (
    <div
      className={[
        'p5-stage',
        `p5-zone-${telemetry.zone}`,
        isMobile ? 'p5-is-mobile' : '',
        isHudHidden ? 'p5-hud-hidden' : '',
        isChroma ? 'p5-chroma' : '',
      ]
        .filter(Boolean)
        .join(' ')}
    >
      {/* Pure-CSS/SVG Comic Backdrop (hidden under Chroma Key) */}
      {!isChroma && halftoneBg && (
        <>
          <div className="p5-bg-stripes" />
          <div
            className="p5-bg-halftone"
            style={{
              transform: `scale(${(1 + telemetry.pulse * 0.08).toFixed(3)})`,
              opacity: 0.65 + telemetry.intensity * 0.35,
            }}
          />
          <P5StarSvg
            size={34}
            fill="#FFFFFF"
            style={{ top: '12%', right: '14%', animationDelay: '0s' }}
          />
          <P5StarSvg
            size={26}
            fill="#F4F11C"
            style={{ bottom: '18%', left: '8%', animationDelay: '1.1s' }}
          />
          <P5StarSvg
            size={30}
            fill={accent}
            stroke="#FFFFFF"
            style={{ top: '20%', left: '16%', animationDelay: '0.6s' }}
          />
        </>
      )}

      {/* Top-Left Metaverse Calendar & Zone Badge */}
      <div className="p5-top-badge">
        <div className="p5-date-card">
          <span className="p5-date-num">11/19</span>
          <span className="p5-day-pill">{sessionClock}</span>
        </div>
        <div className="p5-zone-ribbon">
          <span className="p5-zone-dot" style={{ backgroundColor: zoneMeta.color }} />
          <span>{zoneMeta.label}</span>
          <span className="p5-zone-sep">·</span>
          <span className="p5-zone-sub">{zoneMeta.sublabel}</span>
        </div>
      </div>

      {/* Asymmetric 2-Column Mobile-Landscape-First Broadcast Grid */}
      <div className="p5-hud-grid">
        {/* Left / Center Hero: Starburst + Giant Skewed BPM Slab + Corner Mask Crest + Ransom Callout */}
        <section className="p5-hero-col" aria-label="实时心率主视觉">
          <div className="p5-bg-starburst-wrap">
            <JaggedStarburstSvg
              accent={accent}
              pulse={telemetry.pulse}
              rotationDeg={starburstRot}
            />
          </div>

          <div
            className="p5-emblem-wrap"
            style={{
              transform: `scale(${(1 + telemetry.pulse * 0.045).toFixed(3)})`,
            }}
          >
            <div className="p5-bpm-anchor">
              <PhantomEmblemSvg className="p5-mask-badge" accent={accent} />

              <div className="p5-bpm-slab">
                <div className="p5-bpm-digits-wrap">
                  {jitterOffset > 0 && (
                    <>
                      <span
                        className="p5-bpm-ghost-cyan"
                        style={{ transform: `translate(${-jitterOffset}px, -2px)` }}
                        aria-hidden="true"
                      >
                        {telemetry.bpm}
                      </span>
                      <span
                        className="p5-bpm-ghost-red"
                        style={{ transform: `translate(${jitterOffset}px, 2px)` }}
                        aria-hidden="true"
                      >
                        {telemetry.bpm}
                      </span>
                    </>
                  )}
                  <span className="p5-bpm-digits">{telemetry.bpm}</span>
                </div>

                <div className="p5-bpm-unit-tag">
                  <span className="p5-bpm-unit">BPM</span>
                  {telemetry.deltaBpm !== 0 && (
                    <span className="p5-delta-chip">
                      {telemetry.deltaBpm > 0 ? `+${telemetry.deltaBpm}` : telemetry.deltaBpm}
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="p5-callout-banner">
              <RansomText
                text={calloutPhrase}
                size={isMobile ? 13 : 19}
                pulseBoost={telemetry.isBeatPeak ? 4 : 0}
                className="p5-callout-ransom"
              />
            </div>
          </div>
        </section>

        {/* Right Panel: Prominent Real-Time P5 ECG Monitor + Compact Party HP/SP Card & Actions */}
        <section className="p5-right-col" aria-label="实时心电与怪盗团状态">
          <div className="p5-ecg-frame">
            <div className="p5-ecg-header">
              <div className="p5-ecg-title-tab">
                <span
                  className="p5-ecg-live-dot"
                  style={{
                    backgroundColor: isLeadOff ? '#F4F11C' : ecgAccent,
                    boxShadow: `0 0 8px ${isLeadOff ? '#F4F11C' : ecgAccent}`,
                  }}
                />
                <span>ECG // LIVE PQRST</span>
              </div>

              <div className="p5-ecg-meta-strip">
                <span className="p5-ecg-rr-pill">RR {latestRrMs}ms</span>
                <span
                  className="p5-ecg-zone-pill"
                  style={{
                    backgroundColor: isLeadOff ? '#F4F11C' : zoneMeta.color,
                    color: '#0D0D0D',
                  }}
                >
                  {telemetry.isPaused
                    ? 'PAUSED'
                    : isLeadOff
                      ? 'LEAD OFF'
                      : zoneMeta.label}
                </span>
              </div>
            </div>

            <div className="p5-ecg-viewport">
              <P5EcgCanvas
                telemetry={telemetry}
                accentColor={ecgAccent}
                showGrid={showEcgGrid}
                sweepSeconds={3.8}
                className="p5-ecg-canvas"
              />
            </div>
          </div>

          <div className="p5-party-dock" data-no-stage-tap>
            <div className="p5-status-card">
              <button
                type="button"
                className="p5-char-portrait"
                onClick={cycleCharacter}
                title="点击切换怪盗成员"
                aria-label="切换怪盗成员"
              >
                <PhantomMaskIcon slot={characterSlot} />
              </button>

              <div className="p5-bars-col">
                <div className="p5-char-row">
                  <span className="p5-char-name">{charInfo.name}</span>
                  <span className="p5-mini-stats">
                    AVG {telemetry.avgBpm} · MAX {telemetry.maxBpm} · MIN {telemetry.minBpm}
                  </span>
                </div>

                <div className="p5-bar-row">
                  <span className="p5-bar-label">HP</span>
                  <div className="p5-bar-track">
                    <div
                      className="p5-bar-fill"
                      style={{ width: `${hpPct}%`, backgroundColor: hpColor }}
                    />
                  </div>
                  <span className="p5-bar-num">{currentHp}</span>
                </div>

                <div className="p5-bar-row">
                  <span className="p5-bar-label">SP</span>
                  <div className="p5-bar-track">
                    <div
                      className="p5-bar-fill"
                      style={{ width: `${spPct}%`, backgroundColor: spColor }}
                    />
                  </div>
                  <span className="p5-bar-num">{currentSp}</span>
                </div>
              </div>
            </div>

            <div className="p5-cmd-strip">
              <button
                type="button"
                className="p5-cmd-btn p5-cmd-btn-alt"
                onClick={() => launchUlt('calling-card')}
              >
                CALLING CARD
              </button>
              <button
                type="button"
                className="p5-cmd-btn"
                onClick={() => triggerFunAction()}
              >
                ALL-OUT ATTACK
              </button>
            </div>
          </div>
        </section>
      </div>

      {/* Stage Tap WEAK! / 1 MORE! Comic Stamps */}
      {stamps.map((stamp) => (
        <div
          key={stamp.id}
          className="p5-burst-stamp"
          style={{ left: `${stamp.xPct}%`, top: `${stamp.yPct}%` }}
        >
          <RansomText text={stamp.label} size={isMobile ? 18 : 22} inverted />
        </div>
      ))}

      {/* Fun Action Full-Screen Slash / Calling Card Overlay */}
      {ultState && (
        <div key={ultState.key} className="p5-ult-overlay" aria-live="polite">
          {ultState.variant === 'all-out' ? (
            <>
              <div className="p5-aoa-backdrop" />
              <div className="p5-aoa-slash-band">
                <RansomText
                  text="THE SHOW'S OVER"
                  size={isMobile ? 20 : 34}
                  inverted
                />
                <div className="p5-card-sub">
                  ALL-OUT ATTACK · {telemetry.bpm} BPM · {charInfo.name}
                </div>
              </div>
            </>
          ) : (
            <div className="p5-calling-card">
              <PhantomEmblemSvg className="p5-card-emblem" accent="#0D0D0D" />
              <RansomText text="TAKE YOUR HEART" size={isMobile ? 17 : 28} />
              <div className="p5-card-sub">
                TARGET HEARTBEAT: {telemetry.bpm} BPM · PHANTOM THIEVES
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

const P5_ZONES = {
  rest: { label: 'VELVET', color: '#21C1F9', sublabel: '静谧潜入' },
  normal: { label: 'SNEAK', color: '#21F98F', sublabel: '潜行探索' },
  elevated: { label: 'ALERT', color: '#F4F11C', sublabel: '警戒上升' },
  high: { label: '1 MORE!', color: '#FF5A00', sublabel: '弱点追击' },
  critical: { label: 'SHOWTIME', color: '#FF1428', sublabel: '全力突入' },
};

const plugin: HeartRateThemePlugin = {
  id: 'persona5',
  name: '女神异闻录5',
  subtitle: 'PHANTOM THIEVES HUD',
  category: 'anime',
  description:
    '怪盗团高对比横屏广播 HUD：超大冲击力 BPM 主视觉、实时 PQRST 心电监护面板、斜切 HP/SP 状态条与全员总攻击 / 预告信演出。',
  accentColor: '#D92323',
  bgColor: '#0D0D0D',
  funActionLabel: '总攻击 / 预告信',
  zones: P5_ZONES,
  audioProfile: 'comic',
  options: PERSONA5_OPTIONS,
  Preview: Persona5Preview,
  Component: Persona5Component,
};

export default plugin;
