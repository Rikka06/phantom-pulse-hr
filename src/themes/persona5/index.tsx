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
  P5WaveformSvg,
  PhantomEmblemSvg,
  PhantomMaskIcon,
  RansomText,
} from './P5Artwork';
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
    <polygon points="-10,90 52,0 108,0 44,90" fill={accentColor || '#D92323'} />
    <polygon
      points="80,8 92,26 116,18 106,38 128,46 105,56 114,76 92,66 80,84 68,66 46,76 55,56 32,46 54,38 44,18 68,26"
      fill="#0D0D0D"
      stroke="#FFFFFF"
      strokeWidth="2.5"
    />
    <path
      d="M54 34 L72 32 L80 42 L88 32 L106 34 L98 52 L80 60 L62 52 Z"
      fill="#FFFFFF"
      stroke="#0D0D0D"
      strokeWidth="2"
    />
    <path d="M64 39 L76 42 L72 47 L62 45 Z" fill="#0D0D0D" />
    <path d="M96 39 L84 42 L88 47 L98 45 Z" fill="#0D0D0D" />
    <g transform="translate(86,62) skewX(-18)">
      <rect width="58" height="16" fill="#0D0D0D" stroke="#FFFFFF" strokeWidth="1.5" />
      <rect x="4" y="4" width="38" height="4" fill="#21F98F" />
      <rect x="4" y="10" width="30" height="3" fill="#21C1F9" />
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
  const accent = telemetry.zone === 'rest' ? '#21C1F9' : '#D92323';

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

  const starburstRot = ((telemetry.beatCount * 11 + telemetry.beatPhase * 11) % 360);
  const jitterOffset =
    chromaticJitter && (telemetry.isBeatPeak || telemetry.zone === 'critical')
      ? 3 + telemetry.pulse * 6
      : 0;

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

  const zoneMeta = P5_ZONES[telemetry.zone];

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
            size={36}
            fill="#FFFFFF"
            style={{ top: '14%', right: '16%', animationDelay: '0s' }}
          />
          <P5StarSvg
            size={28}
            fill="#F4F11C"
            style={{ bottom: '28%', left: '12%', animationDelay: '1.1s' }}
          />
          <P5StarSvg
            size={32}
            fill={accent}
            stroke="#FFFFFF"
            style={{ top: '26%', left: '22%', animationDelay: '0.6s' }}
          />
        </>
      )}

      {/* Center Jagged Starburst */}
      <div className="p5-bg-starburst-wrap">
        <JaggedStarburstSvg
          accent={accent}
          pulse={telemetry.pulse}
          rotationDeg={starburstRot}
        />
      </div>

      {/* Top-Left Metaverse Calendar & Zone Badge */}
      <div className="p5-top-badge">
        <div className="p5-date-card">
          <span className="p5-date-num">11/19</span>
          <span className="p5-day-pill">{sessionClock}</span>
        </div>
        <div className="p5-zone-ribbon">
          <span className="p5-zone-dot" style={{ backgroundColor: zoneMeta.color }} />
          <span>{zoneMeta.label}</span>
          <span>·</span>
          <span>{zoneMeta.sublabel}</span>
        </div>
      </div>

      {/* Centerpiece Emblem + Giant Skewed Ransom BPM */}
      <div className="p5-center-stage">
        <div
          className="p5-emblem-wrap"
          style={{
            transform: `scale(${(1 + telemetry.pulse * 0.055).toFixed(3)})`,
          }}
        >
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

          <div className="p5-callout-banner">
            <RansomText
              text={calloutPhrase}
              size={isMobile ? 15 : 20}
              pulseBoost={telemetry.isBeatPeak ? 4 : 0}
            />
          </div>

          <div className="p5-wave-ribbon">
            <P5WaveformSvg
              history={telemetry.history}
              pulse={telemetry.pulse}
              accent={telemetry.zone === 'critical' ? '#F4F11C' : '#21F98F'}
            />
          </div>
        </div>
      </div>

      {/* Bottom-Right Acute-Angled HP/SP Party Status Dock */}
      <div className="p5-party-dock" data-no-stage-tap>
        <div className="p5-status-card">
          <button
            type="button"
            className="p5-char-portrait"
            onClick={cycleCharacter}
            title="点击切换怪盗成员"
            aria-label="切换怪盗成员"
            style={{ cursor: 'pointer' }}
          >
            <PhantomMaskIcon slot={characterSlot} />
          </button>

          <div className="p5-bars-col">
            <div className="p5-char-row">
              <span className="p5-char-name">{charInfo.name}</span>
              <span className="p5-mini-stats">
                AVG {telemetry.avgBpm} · MAX {telemetry.maxBpm}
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

      {/* Stage Tap WEAK! / 1 MORE! Comic Stamps */}
      {stamps.map((stamp) => (
        <div
          key={stamp.id}
          className="p5-burst-stamp"
          style={{ left: `${stamp.xPct}%`, top: `${stamp.yPct}%` }}
        >
          <RansomText text={stamp.label} size={22} inverted />
        </div>
      ))}

      {/* Fun Action Full-Screen Slash / Calling Card Overlay */}
      {ultState && (
        <div key={ultState.key} className="p5-ult-overlay" aria-live="polite">
          {ultState.variant === 'all-out' ? (
            <>
              <div className="p5-aoa-backdrop" />
              <div className="p5-aoa-slash-band">
                <RansomText text="THE SHOW'S OVER" size={isMobile ? 22 : 34} inverted />
                <div className="p5-card-sub">
                  ALL-OUT ATTACK · {telemetry.bpm} BPM · {charInfo.name}
                </div>
              </div>
            </>
          ) : (
            <div className="p5-calling-card">
              <PhantomEmblemSvg width={108} height={84} accent="#0D0D0D" />
              <RansomText text="TAKE YOUR HEART" size={isMobile ? 20 : 28} />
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
    '怪盗团高对比波普风心率监控：勒索信剪切文字、半调网点星爆、斜切 HP/SP 状态条与全员总攻击 / 预告信演出。',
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
