import React, { useEffect, useRef, useState } from 'react';
import type {
  HeartRateThemePlugin,
  ThemeOptionDef,
  ThemePreviewProps,
  ThemeRenderProps,
} from '../../core/types';
import { SaoEffectsCanvas, type SaoFxMode, type SaoFxTrigger } from './SaoEffectsCanvas';
import './styles.css';

interface CardinalBannerState {
  key: number;
  title: string;
  subtitle: string;
  isDead?: boolean;
}

const SAO_OPTIONS: ThemeOptionDef[] = [
  {
    key: 'funSkill',
    label: '剑技与碎裂演出',
    type: 'select',
    defaultValue: 'auto',
    options: [
      { label: '自动切换（高心率碎裂 / 常规星爆）', value: 'auto' },
      { label: '十六连击 星爆气流斩 STARBURST STREAM', value: 'starburst' },
      { label: '多边形碎裂 YOU ARE DEAD', value: 'shatter' },
    ],
    description: '控制触发互动特效或按 E 键时的 Canvas 剑技与多边形碎裂特效',
  },
  {
    key: 'playerName',
    label: '攻略组角色名牌',
    type: 'select',
    defaultValue: 'KIRITO',
    options: [
      { label: 'KIRITO · LV.96', value: 'KIRITO' },
      { label: 'ASUNA · LV.94', value: 'ASUNA' },
      { label: 'BEATER · LV.99', value: 'BEATER' },
    ],
  },
  {
    key: 'showParty',
    label: '显示小队成员状态栏',
    type: 'toggle',
    defaultValue: true,
    description: '在主血条下方展示亚丝娜、克莱因、艾基尔的迷你 HP 栏',
  },
  {
    key: 'glassBlur',
    label: '艾恩葛朗特磨砂玻璃',
    type: 'toggle',
    defaultValue: true,
    description: '开启半透明毛玻璃背景模糊效果（OBS 低性能设备可关闭）',
  },
];

const PLAYER_LEVELS: Record<string, { lv: number; maxHp: number }> = {
  KIRITO: { lv: 96, maxHp: 14500 },
  ASUNA: { lv: 94, maxHp: 13200 },
  BEATER: { lv: 99, maxHp: 16800 },
};

const PARTY_MEMBERS = [
  { name: 'ASUNA', basePct: 92 },
  { name: 'KLEIN', basePct: 78 },
  { name: 'AGIL', basePct: 86 },
];

const SAO_ZONES = {
  rest: { label: 'SAFETY ZONE', color: '#2ECC71', sublabel: '22层木屋休整' },
  normal: { label: 'GREEN · NORMAL', color: '#55FF55', sublabel: '系统稳定' },
  elevated: { label: 'CAUTION · YELLOW', color: '#F1C40F', sublabel: '警戒中' },
  high: { label: 'SWITCH! · ORANGE', color: '#F39C12', sublabel: '高强度交战' },
  critical: { label: 'CRITICAL · RED', color: '#E74C3C', sublabel: '低血量警报' },
};

const SaoPreview: React.FC<ThemePreviewProps> = ({ bgColor }) => (
  <svg viewBox="0 0 160 90" width="100%" height="100%" aria-hidden="true">
    <rect width="160" height="90" fill={bgColor || '#0B141D'} />
    {/* Tapering wedge HP bar */}
    <polygon
      points="10,12 108,12 99,26 10,26"
      fill="rgba(200,220,240,0.2)"
      stroke="#A4F3FF"
      strokeWidth="1.5"
    />
    <polygon points="13,15 86,15 80,23 13,23" fill="#2ECC71" />
    {/* NerveGear Center Ring */}
    <circle
      cx="80"
      cy="54"
      r="24"
      fill="rgba(200,220,240,0.14)"
      stroke="#A4F3FF"
      strokeWidth="1.5"
    />
    <circle
      cx="80"
      cy="54"
      r="19"
      fill="none"
      stroke="#00F0FF"
      strokeWidth="2"
      strokeDasharray="48 18"
    />
    {/* Dual slash trail */}
    <line x1="26" y1="76" x2="132" y2="28" stroke="#00F0FF" strokeWidth="2.5" strokeLinecap="round" />
    <line x1="42" y1="22" x2="120" y2="78" stroke="#E74C3C" strokeWidth="2" strokeLinecap="round" />
    {/* Action Orbs */}
    <circle cx="140" cy="24" r="6" fill="rgba(200,220,240,0.22)" stroke="#A4F3FF" strokeWidth="1.2" />
    <circle cx="140" cy="42" r="6" fill="rgba(0,240,255,0.28)" stroke="#00F0FF" strokeWidth="1.4" />
    <circle cx="140" cy="60" r="6" fill="rgba(200,220,240,0.22)" stroke="#A4F3FF" strokeWidth="1.2" />
  </svg>
);

const SaoOrbIcon: React.FC<{ kind: 'skill' | 'switch' | 'heal' | 'shatter' }> = ({
  kind,
}) => {
  if (kind === 'skill') {
    return (
      <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="#FFFFFF" strokeWidth="1.8" aria-hidden="true">
        <path d="M5 19 L19 5 M15 5 H19 V9" />
        <path d="M19 19 L5 5" stroke="#00F0FF" />
      </svg>
    );
  }
  if (kind === 'switch') {
    return (
      <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="#FFFFFF" strokeWidth="1.8" aria-hidden="true">
        <path d="M4 9 H18 L14 5" />
        <path d="M20 15 H6 L10 19" stroke="#A4F3FF" />
      </svg>
    );
  }
  if (kind === 'heal') {
    return (
      <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="#2ECC71" strokeWidth="1.8" aria-hidden="true">
        <polygon points="12,3 18,9 12,21 6,9" fill="rgba(46,204,113,0.25)" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="#E74C3C" strokeWidth="1.8" aria-hidden="true">
      <polygon points="12,3 20,10 15,20 7,18 4,9" />
      <line x1="12" y1="3" x2="10" y2="14" />
    </svg>
  );
};

const SaoComponent: React.FC<ThemeRenderProps> = ({
  telemetry,
  options,
  interaction,
  isMobile,
  isHudHidden,
  chromaKey,
  triggerFunAction,
  setOption,
}) => {
  const funSkill = typeof options.funSkill === 'string' ? options.funSkill : 'auto';
  const playerName = typeof options.playerName === 'string' ? options.playerName : 'KIRITO';
  const showParty = options.showParty !== false;
  const glassBlur = options.glassBlur !== false;

  const [fxTrigger, setFxTrigger] = useState<SaoFxTrigger | null>(null);
  const [banner, setBanner] = useState<CardinalBannerState | null>(null);
  const [activeOrb, setActiveOrb] = useState<string>('skill');

  const lastInteractionIdRef = useRef<number>(0);
  const fxCounterRef = useRef<number>(0);
  const bannerTimerRef = useRef<number | null>(null);
  const latestRef = useRef({
    funSkill,
    zone: telemetry.zone,
    bpm: telemetry.bpm,
  });
  latestRef.current = { funSkill, zone: telemetry.zone, bpm: telemetry.bpm };

  useEffect(() => {
    return () => {
      if (bannerTimerRef.current !== null) {
        window.clearTimeout(bannerTimerRef.current);
      }
    };
  }, []);

  const showBanner = (title: string, subtitle: string, durationMs = 2100, isDead = false) => {
    setBanner({ key: Date.now(), title, subtitle, isDead });
    if (bannerTimerRef.current !== null) {
      window.clearTimeout(bannerTimerRef.current);
    }
    bannerTimerRef.current = window.setTimeout(() => {
      setBanner(null);
    }, durationMs);
  };

  const fireEffect = (forcedMode?: SaoFxMode, x?: number, y?: number) => {
    const { funSkill: modeOpt, zone, bpm } = latestRef.current;
    let resolved: SaoFxMode;
    if (forcedMode) {
      resolved = forcedMode;
    } else if (modeOpt === 'starburst' || modeOpt === 'shatter') {
      resolved = modeOpt;
    } else {
      resolved = zone === 'critical' || bpm >= 155 ? 'shatter' : 'starburst';
    }

    fxCounterRef.current += 1;
    setFxTrigger({ id: fxCounterRef.current, mode: resolved, x, y });

    if (resolved === 'starburst') {
      setActiveOrb('skill');
      showBanner('STARBURST STREAM', `16-HIT DUAL BLADE COMBO · ${bpm} BPM`, 2000);
    } else if (resolved === 'shatter') {
      setActiveOrb('shatter');
      showBanner('YOU ARE DEAD', 'IMMORTAL OBJECT REVIVAL STANDBY...', 1900, true);
    } else {
      showBanner('SWITCH!', `CARDINAL PULSE SYNC · ${bpm} BPM`, 1200);
    }
  };

  useEffect(() => {
    if (!interaction || interaction.id === lastInteractionIdRef.current) return;
    lastInteractionIdRef.current = interaction.id;
    fireEffect(undefined, interaction.x, interaction.y);
  }, [interaction]);

  const isChroma = chromaKey !== 'none';
  const playerSpec = PLAYER_LEVELS[playerName] ?? PLAYER_LEVELS.KIRITO;

  // Map physiological load into Aincrad HP wedge (Green >50%, Yellow 25-50%, Red <25%)
  const hpPct = Math.round(Math.max(10, Math.min(100, 100 - telemetry.intensity * 88)));
  const hpColor =
    hpPct > 50 ? '#2ECC71' : hpPct >= 25 ? '#F1C40F' : '#E74C3C';
  const currentHp = Math.round((playerSpec.maxHp * hpPct) / 100);
  const isCritical = hpPct < 25;

  const zoneMeta = SAO_ZONES[telemetry.zone];
  const ringCircumference = 2 * Math.PI * 108;
  const ringDashOffset = ringCircumference * (1 - Math.max(0.08, telemetry.intensity));
  const cardinalRot = (telemetry.beatCount * 15 + telemetry.beatPhase * 15) % 360;

  const handleOrbClick = (orb: 'skill' | 'switch' | 'heal' | 'shatter') => {
    setActiveOrb(orb);
    if (orb === 'skill') {
      fireEffect('starburst');
      return;
    }
    if (orb === 'shatter') {
      fireEffect('shatter');
      return;
    }
    if (orb === 'switch') {
      const names = ['KIRITO', 'ASUNA', 'BEATER'];
      const next = names[(names.indexOf(playerName) + 1) % names.length];
      setOption('playerName', next);
      showBanner('SWITCH!', `ACTIVE LINK -> ${next}`, 1300);
      return;
    }
    showBanner('HEALING CRYSTAL', `CARDINAL RECOVERY · ${telemetry.bpm} BPM`, 1300);
    triggerFunAction();
  };

  const glassClass = glassBlur ? 'sao-glass-blur' : '';

  return (
    <div
      className={[
        'sao-stage',
        `sao-zone-${telemetry.zone}`,
        isMobile ? 'sao-is-mobile' : '',
        isHudHidden ? 'sao-hud-hidden' : '',
        isChroma ? 'sao-chroma' : '',
      ]
        .filter(Boolean)
        .join(' ')}
    >
      {!isChroma && <div className="sao-bg-grid" />}
      {!isChroma && <div className="sao-bg-vignette" />}

      {/* 60fps HTML5 Canvas for 16-Hit Starburst Stream & 3D Polygon Shatter */}
      <SaoEffectsCanvas trigger={fxTrigger} />

      {/* Top-Left Aincrad Chamfered HP Wedge & Party Stack */}
      <div className="sao-top-left-hud">
        <div className={`sao-player-frame ${glassClass}`}>
          <div className="sao-player-top">
            <span className="sao-player-ident">
              <span
                className="sao-status-diamond"
                style={{ backgroundColor: hpColor, color: hpColor }}
              />
              <span className="sao-player-name">{playerName}</span>
            </span>
            <span className="sao-player-lv">LV.{playerSpec.lv}</span>
          </div>

          <div className="sao-hp-wedge-shell">
            <div className="sao-hp-wedge-track">
              <div
                className={`sao-hp-wedge-fill ${isCritical ? 'sao-hp-critical' : ''}`}
                style={{ width: `${hpPct}%`, backgroundColor: hpColor }}
              />
            </div>
          </div>

          <div className="sao-hp-meta-row">
            <span>HP</span>
            <span>
              {currentHp} / {playerSpec.maxHp}
            </span>
          </div>
        </div>

        {showParty && (
          <div className="sao-party-stack">
            {PARTY_MEMBERS.map((member, idx) => {
              const memberPct = Math.max(
                18,
                Math.min(100, Math.round(member.basePct - telemetry.intensity * (24 + idx * 8)))
              );
              const memberColor =
                memberPct > 50 ? '#2ECC71' : memberPct >= 25 ? '#F1C40F' : '#E74C3C';
              return (
                <div key={member.name} className={`sao-party-row ${glassClass}`}>
                  <span className="sao-party-orb">
                    <span
                      className="sao-party-orb-dot"
                      style={{ backgroundColor: memberColor }}
                    />
                  </span>
                  <span className="sao-party-name">{member.name}</span>
                  <div className="sao-party-bar">
                    <div
                      className="sao-party-bar-fill"
                      style={{ width: `${memberPct}%`, backgroundColor: memberColor }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Center NerveGear / Cardinal System Sync Ring */}
      <div className="sao-center-wrap">
        <div
          className={`sao-sync-ring-box ${glassClass}`}
          style={{
            transform: `scale(${(1 + telemetry.pulse * 0.045).toFixed(3)})`,
          }}
        >
          <svg className="sao-ring-svg" viewBox="0 0 240 240" aria-hidden="true">
            <g transform={`rotate(${cardinalRot.toFixed(1)} 120 120)`}>
              <circle
                cx="120"
                cy="120"
                r="114"
                fill="none"
                stroke="rgba(164,243,255,0.42)"
                strokeWidth="1.2"
                strokeDasharray="6 10"
              />
            </g>
            <circle
              cx="120"
              cy="120"
              r="108"
              fill="none"
              stroke="rgba(255,255,255,0.16)"
              strokeWidth="4"
            />
            <circle
              cx="120"
              cy="120"
              r="108"
              fill="none"
              stroke={hpColor}
              strokeWidth="4.5"
              strokeLinecap="round"
              strokeDasharray={ringCircumference}
              strokeDashoffset={ringDashOffset}
              transform="rotate(-90 120 120)"
            />
          </svg>

          <div className="sao-zone-chip" style={{ color: zoneMeta.color }}>
            {zoneMeta.label}
          </div>
          <div className="sao-bpm-value">{telemetry.bpm}</div>
          <div className="sao-bpm-subrow">
            <span>BPM</span>
            <span>·</span>
            <span>{telemetry.zone === 'high' ? 'SWITCH!' : 'CARDINAL SYNC'}</span>
          </div>
        </div>

        <div className={`sao-telemetry-strip ${glassClass}`}>
          <span>MIN {telemetry.minBpm}</span>
          <span>·</span>
          <span>AVG {telemetry.avgBpm}</span>
          <span>·</span>
          <span>MAX {telemetry.maxBpm}</span>
        </div>
      </div>

      {/* Right-Side Floating Circular Action Orbs */}
      <div className="sao-orb-dock" data-no-stage-tap>
        {(
          [
            { id: 'skill', label: 'SKILL' },
            { id: 'switch', label: 'SWITCH' },
            { id: 'heal', label: 'CRYSTAL' },
            { id: 'shatter', label: 'SHATTER' },
          ] as const
        ).map((item, idx) => {
          const orbPulse = Math.sin((telemetry.beatPhase + idx * 0.25) * Math.PI * 2) * 0.045;
          return (
            <button
              key={item.id}
              type="button"
              className={`sao-action-orb ${glassClass} ${
                activeOrb === item.id ? 'sao-orb-active' : ''
              }`}
              style={{
                transform: `scale(${(1 + orbPulse + telemetry.pulse * 0.04).toFixed(3)})`,
              }}
              onClick={() => handleOrbClick(item.id)}
              title={item.label}
            >
              <SaoOrbIcon kind={item.id} />
              <span className="sao-orb-label">{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* Cardinal Banner Callout */}
      {banner && (
        <div
          key={banner.key}
          className={`sao-cardinal-banner ${glassClass} ${
            banner.isDead ? 'sao-banner-dead' : ''
          }`}
          aria-live="polite"
        >
          <div className="sao-banner-title">{banner.title}</div>
          <div className="sao-banner-sub">{banner.subtitle}</div>
        </div>
      )}
    </div>
  );
};

const plugin: HeartRateThemePlugin = {
  id: 'sao',
  name: '刀剑神域',
  subtitle: 'AINCRAD CARDINAL HUD',
  category: 'anime',
  description:
    '艾恩葛朗特磨砂玻璃界面：经典锥形渐变血条、小队状态栏、右侧圆形技能球、NerveGear 同步环与星爆气流斩 / 多边形碎裂。',
  accentColor: '#00F0FF',
  bgColor: '#0B141D',
  funActionLabel: '星爆气流斩 / 碎裂',
  zones: SAO_ZONES,
  audioProfile: 'rpg',
  options: SAO_OPTIONS,
  Preview: SaoPreview,
  Component: SaoComponent,
};

export default plugin;
