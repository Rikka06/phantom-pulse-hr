import { useEffect, useRef, useState } from 'react';
import type {
  HeartRateThemePlugin,
  HeartRateZone,
  ThemePreviewProps,
  ThemeRenderProps,
} from '../../core/types';
import {
  DiamondPickaxeSprite,
  DiamondSwordSprite,
  EnderPearlSprite,
  GoldenAppleSprite,
  McArmorSvg,
  McHeartSvg,
  McHungerSvg,
  RedstoneClockSprite,
  SteakSprite,
  TorchSprite,
  TotemOfUndyingSprite,
  type McHeartFill,
  type McHeartMode,
} from './PixelSprites';
import './styles.css';

const TOTEM_PARTICLES = Array.from({ length: 16 }, (_, idx) => {
  const angle = (idx / 16) * Math.PI * 2;
  const dist = 62 + (idx % 3) * 34;
  return {
    dx: `${Math.round(Math.cos(angle) * dist)}px`,
    dy: `${Math.round(Math.sin(angle) * dist - 14)}px`,
    color: idx % 2 === 0 ? '#80FF20' : '#FCD640',
  };
});

function MinecraftPreview({ accentColor, bgColor }: ThemePreviewProps) {
  return (
    <svg
      viewBox="0 0 160 90"
      width="100%"
      height="100%"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="mc-prev-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={bgColor} />
          <stop offset="100%" stopColor="#3B74BF" />
        </linearGradient>
      </defs>
      <rect width="160" height="90" fill="url(#mc-prev-sky)" />
      {/* Sun */}
      <rect x="122" y="10" width="18" height="18" fill="#FFF9A6" />
      {/* Grass horizon */}
      <rect x="0" y="74" width="160" height="16" fill="#569E32" />
      <rect x="0" y="80" width="160" height="10" fill="#6E4A2F" />
      {/* Pixel Hearts row */}
      {[0, 1, 2, 3, 4].map((i) => (
        <g key={i} transform={`translate(${24 + i * 16}, 24) scale(1.4)`}>
          <path
            d="M1 0 h2 v1 h-2 z M5 0 h2 v1 h-2 z M0 1 h4 v3 h-4 z M4 1 h4 v3 h-4 z M1 4 h6 v1 h-6 z M2 5 h4 v1 h-4 z M3 6 h2 v1 h-2 z"
            fill="#B81E1E"
            stroke="#490A0A"
            strokeWidth="0.6"
          />
          <rect x="1.5" y="1.5" width="1" height="1" fill="#FFFFFF" />
        </g>
      ))}
      {/* Golden Absorption heart */}
      <g transform="translate(110, 20) scale(1.6)">
        <path
          d="M1 0 h2 v1 h-2 z M5 0 h2 v1 h-2 z M0 1 h8 v3 h-8 z M1 4 h6 v1 h-6 z M2 5 h4 v1 h-4 z M3 6 h2 v1 h-2 z"
          fill="#FCD640"
          stroke="#694404"
          strokeWidth="0.6"
        />
      </g>
      {/* XP Bar & Level */}
      <text
        x="80"
        y="49"
        textAnchor="middle"
        fill={accentColor}
        stroke="#000000"
        strokeWidth="2"
        paintOrder="stroke"
        fontSize="12"
        fontWeight="900"
        fontFamily="monospace"
      >
        72
      </text>
      <rect x="20" y="52" width="120" height="5" fill="#1A2117" stroke="#000000" strokeWidth="1.2" />
      <rect x="21" y="53" width="84" height="3" fill={accentColor} />
      {/* Hotbar strip */}
      <rect x="24" y="61" width="112" height="14" fill="#373737" stroke="#101010" strokeWidth="1.2" />
      {[0, 1, 2, 3, 4, 5, 6].map((slot) => (
        <rect
          key={slot}
          x={26 + slot * 15.5}
          y="63"
          width="13"
          height="10"
          fill="#8B8B8B"
          stroke={slot === 2 ? '#FFFFFF' : '#555555'}
          strokeWidth={slot === 2 ? '1.6' : '0.8'}
        />
      ))}
    </svg>
  );
}

const HP_POINTS_BY_ZONE: Record<HeartRateZone, number> = {
  rest: 20,
  normal: 19,
  elevated: 15,
  high: 11,
  critical: 6,
};

function MinecraftStage({
  telemetry,
  options,
  interaction,
  isMobile,
  isHudHidden,
  chromaKey,
  setOption,
}: ThemeRenderProps) {
  const skyCycle = String(options.skyCycle ?? 'auto');
  const regenWave = options.regenWave !== false;
  const showArmorHunger = options.showArmorHunger !== false;
  const selectedSlot = Math.min(9, Math.max(1, Number(options.hotbarSlot ?? 3)));

  const [absorptionUntil, setAbsorptionUntil] = useState<number>(0);
  const [totemBurstKey, setTotemBurstKey] = useState<number>(0);
  const [totemActiveUntil, setTotemActiveUntil] = useState<number>(0);
  const [appleToast, setAppleToast] = useState<{ id: number; text: string } | null>(null);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  const actionSeqRef = useRef<number>(0);
  const lastHandledInteractionIdRef = useRef<number>(interaction?.id ?? 0);

  const triggerGoldenApple = () => {
    const t = Date.now();
    actionSeqRef.current += 1;
    setNowMs(t);
    setAbsorptionUntil(t + 10000);
    setAppleToast({
      id: actionSeqRef.current,
      text: '✦ 附魔金苹果 · 伤害吸收 +6 ❤',
    });
    setOption('hotbarSlot', 3);
  };

  const triggerTotem = () => {
    const t = Date.now();
    actionSeqRef.current += 1;
    setNowMs(t);
    setTotemBurstKey((k) => k + 1);
    setTotemActiveUntil(t + 1600);
    setAbsorptionUntil(t + 8500);
    setAppleToast({
      id: actionSeqRef.current,
      text: '✦ 不死图腾发动 · 生命重燃! ✦',
    });
    setOption('hotbarSlot', 4);
  };

  // Timer loop while buffs/animations are active
  useEffect(() => {
    const targetEnd = Math.max(absorptionUntil, totemActiveUntil);
    if (targetEnd <= Date.now()) return;
    const timer = window.setInterval(() => {
      const t = Date.now();
      setNowMs(t);
      if (t >= targetEnd) {
        window.clearInterval(timer);
      }
    }, 100);
    return () => window.clearInterval(timer);
  }, [absorptionUntil, totemActiveUntil]);

  // Listen to global Fun Action / E / Enter / Stage tap
  useEffect(() => {
    if (!interaction || interaction.id === lastHandledInteractionIdRef.current) {
      return;
    }
    lastHandledInteractionIdRef.current = interaction.id;

    if (actionSeqRef.current % 2 === 0) {
      triggerGoldenApple();
    } else {
      triggerTotem();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [interaction]);

  const hasAbsorption = absorptionUntil > nowMs;
  const isTotemPopping = totemActiveUntil > nowMs;

  // Determine sky phase
  const resolvedSky =
    skyCycle !== 'auto'
      ? skyCycle
      : telemetry.zone === 'critical' || telemetry.zone === 'high'
        ? 'night'
        : telemetry.zone === 'elevated'
          ? 'sunset'
          : 'day';

  const skyClass =
    chromaKey !== 'none'
      ? 'mc-sky-transparent'
      : resolvedSky === 'night'
        ? 'mc-sky-night'
        : resolvedSky === 'sunset'
          ? 'mc-sky-sunset'
          : 'mc-sky-day';

  // Determine heart status mode (Normal, Poison, Freezing, Wither)
  const heartMode: McHeartMode = hasAbsorption
    ? 'normal'
    : telemetry.zone === 'critical'
      ? 'wither'
      : telemetry.zone === 'high'
        ? telemetry.deltaBpm < -4
          ? 'freezing'
          : 'poison'
        : telemetry.zone === 'elevated' && telemetry.deltaBpm > 8
          ? 'poison'
          : 'normal';

  const hpPoints = hasAbsorption ? 20 : HP_POINTS_BY_ZONE[telemetry.zone];
  const isJittering =
    !hasAbsorption && (telemetry.zone === 'high' || telemetry.zone === 'critical');

  const zoneMeta = plugin.zones[telemetry.zone];
  const xpFillPct = Math.round(14 + telemetry.intensity * 86);
  const heartSize = isMobile ? 17 : 21;
  const miniIconSize = isMobile ? 14 : 17;

  const topPad = isHudHidden ? (isMobile ? 12 : 16) : isMobile ? 54 : 60;
  const botPad = isHudHidden ? (isMobile ? 14 : 18) : isMobile ? 78 : 20;

  const statusTagText =
    heartMode === 'wither'
      ? 'WITHER II'
      : heartMode === 'freezing'
        ? 'FREEZING'
        : heartMode === 'poison'
          ? 'POISON'
          : hasAbsorption
            ? 'ABSORPTION II'
            : 'REGENERATION';

  const statusTagColor =
    heartMode === 'wither'
      ? '#9CA3AF'
      : heartMode === 'freezing'
        ? '#7CAFC6'
        : heartMode === 'poison'
          ? '#7EBA34'
          : hasAbsorption
            ? '#FCD640'
            : '#F34848';

  const hotbarItems = [
    { label: '钻石剑', node: <DiamondSwordSprite size={isMobile ? 20 : 24} />, count: '' },
    {
      label: '生命核心',
      node: <McHeartSvg mode="normal" fill="full" size={isMobile ? 18 : 22} />,
      count: String(Math.ceil(hpPoints / 2)),
    },
    {
      label: '附魔金苹果 (点击食用)',
      node: <GoldenAppleSprite size={isMobile ? 20 : 24} />,
      count: '64',
      enchanted: true,
      onClick: triggerGoldenApple,
    },
    {
      label: '不死图腾 (点击激活)',
      node: <TotemOfUndyingSprite size={isMobile ? 20 : 24} />,
      count: '1',
      onClick: triggerTotem,
    },
    { label: '钻石镐', node: <DiamondPickaxeSprite size={isMobile ? 20 : 24} />, count: '' },
    { label: '末影珍珠', node: <EnderPearlSprite size={isMobile ? 20 : 24} />, count: '16' },
    { label: '熟牛排', node: <SteakSprite size={isMobile ? 20 : 24} />, count: '32' },
    { label: '火把', node: <TorchSprite size={isMobile ? 20 : 24} />, count: '64' },
    { label: '红石心率钟', node: <RedstoneClockSprite size={isMobile ? 20 : 24} />, count: '' },
  ];

  return (
    <div className={`mc-stage ${skyClass}`}>
      {/* Pure-CSS Sky Backdrop (hidden during OBS Chroma Key) */}
      {chromaKey === 'none' && (
        <div className="mc-backdrop" aria-hidden="true">
          {resolvedSky === 'night' && <div className="mc-star-layer" />}
          <div
            className={`mc-celestial ${
              resolvedSky === 'night'
                ? 'mc-celestial-moon'
                : resolvedSky === 'sunset'
                  ? 'mc-celestial-sunset'
                  : 'mc-celestial-sun'
            }`}
          />
          <div
            className={`mc-cloud-block mc-cloud-a ${
              resolvedSky === 'night' ? 'mc-is-night' : ''
            }`}
          />
          <div
            className={`mc-cloud-block mc-cloud-b ${
              resolvedSky === 'night' ? 'mc-is-night' : ''
            }`}
          />
          <div
            className={`mc-cloud-block mc-cloud-c ${
              resolvedSky === 'night' ? 'mc-is-night' : ''
            }`}
          />
          <div className="mc-terrain-horizon" />
        </div>
      )}

      <div
        className="mc-foreground"
        style={{
          paddingTop: `${topPad}px`,
          paddingBottom: `${botPad}px`,
        }}
      >
        {/* Top Bossbar Status */}
        <header className="mc-top-status-strip">
          <div className="mc-bossbar-label mc-text-shadow">
            <span>{zoneMeta.label}</span>
            <span style={{ color: zoneMeta.color }}>· {zoneMeta.sublabel}</span>
          </div>
          <div className="mc-bossbar-track">
            <div
              className="mc-bossbar-fill"
              style={{
                width: `${Math.round(10 + telemetry.intensity * 90)}%`,
                backgroundColor: zoneMeta.color,
              }}
            />
            <div className="mc-bossbar-ticks" />
          </div>
        </header>

        {/* Centerpiece BPM Readout & Totem Animation */}
        <main className="mc-center-focus">
          {appleToast && (
            <div key={appleToast.id} className="mc-apple-toast mc-text-shadow">
              {appleToast.text}
            </div>
          )}

          {isTotemPopping && (
            <div key={totemBurstKey} className="mc-totem-pop" aria-hidden="true">
              <div className="mc-totem-sprite">
                <TotemOfUndyingSprite size={isMobile ? 104 : 136} />
              </div>
              {TOTEM_PARTICLES.map((p, idx) => (
                <span
                  key={idx}
                  className="mc-totem-spark"
                  style={
                    {
                      backgroundColor: p.color,
                      '--mc-dx': p.dx,
                      '--mc-dy': p.dy,
                    } as React.CSSProperties
                  }
                />
              ))}
            </div>
          )}

          <div
            className="mc-bpm-stone-panel"
            style={{
              transform: `scale(${(1 + telemetry.pulse * 0.055).toFixed(3)})`,
            }}
          >
            <span className="mc-bpm-title mc-text-shadow">HEARTBEAT TELEMETRY</span>
            <div className="mc-bpm-big mc-text-shadow-lg" style={{ color: '#80FF20' }}>
              {telemetry.bpm}
            </div>
            <div className="mc-effect-badges">
              <span
                className="mc-effect-badge mc-text-shadow"
                style={{ color: statusTagColor, borderColor: statusTagColor }}
              >
                <McHeartSvg mode={heartMode} fill="full" size={13} />
                <span>{statusTagText}</span>
              </span>
              <span className="mc-effect-badge mc-text-shadow" style={{ color: '#E2E8F0' }}>
                AVG {telemetry.avgBpm} · MAX {telemetry.maxBpm}
              </span>
            </div>
          </div>
        </main>

        {/* Classic Lower-Third Minecraft HUD Stack */}
        <footer className="mc-hud-stack">
          {/* Absorption Extra Row (when Enchanted Golden Apple / Totem is active) */}
          {hasAbsorption && (
            <div className="mc-bars-row" aria-label="Absorption Hearts">
              <div className="mc-icon-row">
                {Array.from({ length: 6 }).map((_, idx) => {
                  const wavePos = telemetry.beatPhase * 10;
                  const dist = Math.abs(wavePos - idx);
                  const bounce =
                    regenWave && dist < 1.3
                      ? -Math.round((1 - dist / 1.3) * (3 + telemetry.pulse * 4))
                      : 0;
                  return (
                    <span
                      key={idx}
                      className="mc-heart-cell"
                      style={{ transform: `translateY(${bounce}px)` }}
                    >
                      <McHeartSvg mode="absorption" fill="full" size={heartSize} />
                    </span>
                  );
                })}
              </div>
            </div>
          )}

          {/* Armor + 10 Hearts + Hunger Row */}
          <div className="mc-bars-row">
            <div className="mc-bars-left">
              {showArmorHunger && (
                <div className="mc-icon-row" aria-label="Armor">
                  {Array.from({ length: 10 }).map((_, i) => (
                    <McArmorSvg
                      key={i}
                      filled={i < (hasAbsorption ? 10 : 7)}
                      size={miniIconSize}
                    />
                  ))}
                </div>
              )}

              <div className="mc-icon-row" aria-label="Health Hearts">
                {Array.from({ length: 10 }).map((_, idx) => {
                  const heartHp = hpPoints - idx * 2;
                  const fill: McHeartFill =
                    heartHp >= 2 ? 'full' : heartHp === 1 ? 'half' : 'empty';

                  const wavePos = telemetry.beatPhase * 12;
                  const dist = Math.abs(wavePos - idx);
                  const bounce =
                    regenWave && dist < 1.35
                      ? -Math.round((1 - dist / 1.35) * (4 + telemetry.pulse * 4))
                      : 0;

                  return (
                    <span
                      key={idx}
                      className={`mc-heart-cell ${isJittering ? 'mc-heart-jitter' : ''}`}
                      style={{ transform: `translateY(${bounce}px)` }}
                    >
                      <McHeartSvg mode={heartMode} fill={fill} size={heartSize} />
                    </span>
                  );
                })}
              </div>
            </div>

            {showArmorHunger && (
              <div className="mc-bars-right" aria-label="Hunger">
                <div className="mc-icon-row">
                  {Array.from({ length: 10 }).map((_, idx) => {
                    const filledCount =
                      telemetry.zone === 'critical'
                        ? 5
                        : telemetry.zone === 'high'
                          ? 7
                          : 10;
                    return (
                      <McHungerSvg
                        key={idx}
                        filled={idx >= 10 - filledCount}
                        size={miniIconSize}
                      />
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* 182x5 Proportioned Segmented XP Bar with Centered Level = Live BPM */}
          <div className="mc-xp-wrap">
            <div
              className="mc-xp-level"
              style={{
                transform: `translateX(-50%) scale(${(1 + telemetry.pulse * 0.14).toFixed(3)})`,
              }}
            >
              {telemetry.bpm}
            </div>
            <div className="mc-xp-bar" role="progressbar" aria-valuenow={xpFillPct}>
              <div className="mc-xp-fill" style={{ width: `${xpFillPct}%` }} />
              <div className="mc-xp-segments" />
            </div>
          </div>

          {/* 9-Slot Beveled Hotbar */}
          <div className="mc-hotbar" role="toolbar" aria-label="Minecraft Hotbar">
            {hotbarItems.map((item, idx) => {
              const slotNum = idx + 1;
              const isSelected = selectedSlot === slotNum;
              return (
                <button
                  key={item.label}
                  type="button"
                  className={`mc-hotbar-slot ${isSelected ? 'is-selected' : ''} ${
                    item.enchanted ? 'mc-slot-enchant' : ''
                  }`}
                  title={item.label}
                  aria-label={item.label}
                  onClick={() => {
                    if (item.onClick) {
                      item.onClick();
                    } else {
                      setOption('hotbarSlot', slotNum);
                    }
                  }}
                >
                  {item.node}
                  {item.count && <span className="mc-slot-count">{item.count}</span>}
                </button>
              );
            })}
          </div>

          <div className="mc-quick-hint mc-text-shadow">
            点击第 3 格金苹果 / 第 4 格不死图腾 或按 E 触发彩蛋
          </div>
        </footer>
      </div>
    </div>
  );
}

const plugin: HeartRateThemePlugin = {
  id: 'minecraft',
  name: '我的世界',
  subtitle: '像素心槽 · 经验等级 · 附魔金苹果',
  category: 'game',
  description:
    '原汁原味的 9×9 像素心槽（支持生命恢复波浪跳跃、中毒/冰冻/凋零心率态与金苹果吸收心）、#80FF20 分段经验条、九格斜面快捷栏，以及不死图腾全屏爆发特效。',
  accentColor: '#80FF20',
  bgColor: '#1E3A5F',
  funActionLabel: '吃金苹果 / 不死图腾',
  audioProfile: 'chiptune',
  zones: {
    rest: { label: 'PEACEFUL', sublabel: '白昼静息', color: '#55FF55' },
    normal: { label: 'SURVIVAL', sublabel: '探索平稳', color: '#80FF20' },
    elevated: { label: 'DUSK HUNT', sublabel: '黄昏激战', color: '#F59E0B' },
    high: { label: 'FROST / POISON', sublabel: '深夜高压', color: '#7CAFC6' },
    critical: { label: 'WITHER BOSS', sublabel: '极限凋零', color: '#EF4444' },
  },
  options: [
    {
      key: 'skyCycle',
      label: '天空昼夜模式',
      type: 'select',
      defaultValue: 'auto',
      options: [
        { label: '随心率自动切换昼夜', value: 'auto' },
        { label: '晴朗白昼', value: 'day' },
        { label: '黄昏日落', value: 'sunset' },
        { label: '星夜深空', value: 'night' },
      ],
    },
    {
      key: 'regenWave',
      label: '生命恢复顺序波浪',
      type: 'toggle',
      defaultValue: true,
      description: '心跳推动 10 颗红心从左到右逐颗弹起',
    },
    {
      key: 'showArmorHunger',
      label: '显示护甲与饥饿槽',
      type: 'toggle',
      defaultValue: true,
    },
    {
      key: 'hotbarSlot',
      label: '快捷栏当前格位',
      type: 'range',
      defaultValue: 3,
      min: 1,
      max: 9,
      step: 1,
    },
  ],
  Preview: MinecraftPreview,
  Component: MinecraftStage,
};

export default plugin;
