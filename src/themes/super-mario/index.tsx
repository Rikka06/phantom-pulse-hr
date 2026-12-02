import { useEffect, useRef, useState } from 'react';
import type {
  HeartRateThemePlugin,
  HeartRateZone,
  ThemePreviewProps,
  ThemeRenderProps,
} from '../../core/types';
import {
  KartItemIcon,
  Mario64PowerMeter,
  OdysseyHeartSvg,
  PixelCloudSvg,
  PixelCoinIcon,
  PixelMarioSprite,
  PixelMushroomIcon,
  PixelPipeSvg,
  PixelQuestionBlock,
  PixelStarmanIcon,
  type RewardKind,
} from './MarioArt';
import './styles.css';

const WORLD_BY_ZONE: Record<HeartRateZone, string> = {
  rest: '1-1',
  normal: '2-3',
  elevated: '5-2',
  high: '7-4',
  critical: '8-4',
};

const KART_BY_ZONE: Record<HeartRateZone, { rank: string; color: string; cc: string }> = {
  rest: { rank: '1st', color: '#FBD000', cc: '50cc' },
  normal: { rank: '3rd', color: '#38BDF8', cc: '100cc' },
  elevated: { rank: '6th', color: '#43B047', cc: '150cc' },
  high: { rank: '10th', color: '#FF7A00', cc: '150cc' },
  critical: { rank: '12th', color: '#E52521', cc: '200cc' },
};

const WEDGES_BY_ZONE: Record<HeartRateZone, number> = {
  rest: 8,
  normal: 7,
  elevated: 5,
  high: 3,
  critical: 2,
};

function SuperMarioPreview({ accentColor, bgColor }: ThemePreviewProps) {
  return (
    <svg
      viewBox="0 0 160 90"
      width="100%"
      height="100%"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="sm-prev-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={bgColor} />
          <stop offset="100%" stopColor="#7AB2FF" />
        </linearGradient>
      </defs>
      <rect width="160" height="90" fill="url(#sm-prev-sky)" />
      {/* Ground */}
      <rect x="0" y="72" width="160" height="18" fill="#C84C0C" />
      <rect x="0" y="72" width="160" height="2.5" fill="#000000" />
      {/* Pipe */}
      <rect x="126" y="48" width="20" height="24" fill="#43B047" stroke="#000000" strokeWidth="2" />
      <rect x="123" y="42" width="26" height="8" fill="#43B047" stroke="#000000" strokeWidth="2" />
      {/* ? Block */}
      <rect x="66" y="18" width="24" height="24" fill="#FBD000" stroke="#000000" strokeWidth="2.5" />
      <text
        x="78"
        y="36"
        textAnchor="middle"
        fill="#FFFFFF"
        stroke="#000000"
        strokeWidth="1"
        fontSize="16"
        fontWeight="900"
        fontFamily="monospace"
      >
        ?
      </text>
      {/* Mini Mario 64 badge */}
      <circle cx="34" cy="44" r="18" fill="#0E172A" stroke="#000000" strokeWidth="2.5" />
      <path d="M34 26 A18 18 0 0 1 52 44 L43 44 A9 9 0 0 0 34 35 Z" fill="#049CD8" />
      <path d="M52 44 A18 18 0 0 1 34 62 L34 53 A9 9 0 0 0 43 44 Z" fill="#43B047" />
      <path d="M34 62 A18 18 0 0 1 16 44 L25 44 A9 9 0 0 0 34 53 Z" fill="#FBD000" />
      <path d="M16 44 A18 18 0 0 1 34 26 L34 35 A9 9 0 0 0 25 44 Z" fill={accentColor} />
      <circle cx="34" cy="44" r="9" fill="#0E172A" stroke="#FFFFFF" strokeWidth="1.2" />
      <text
        x="34"
        y="47"
        textAnchor="middle"
        fill="#FFFFFF"
        fontSize="8"
        fontWeight="900"
        fontFamily="monospace"
      >
        BPM
      </text>
      {/* Coin */}
      <ellipse cx="106" cy="30" rx="5" ry="7.5" fill="#FBD000" stroke="#000000" strokeWidth="2" />
    </svg>
  );
}

interface PopRewardState {
  id: number;
  kind: RewardKind;
  text: string;
  color: string;
}

function SuperMarioStage({
  telemetry,
  options,
  interaction,
  isMobile,
  isHudHidden,
  chromaKey,
  triggerFunAction,
}: ThemeRenderProps) {
  const showScenery = options.showScenery !== false;
  const marioActionStyle = String(options.marioActionStyle ?? 'auto');
  const showKartBadge = options.showKartBadge !== false;
  const powerSegments = options.powerSegments !== false;

  const [coins, setCoins] = useState<number>(12);
  const [score, setScore] = useState<number>(2400);
  const [bonusHearts, setBonusHearts] = useState<number>(0);
  const [bumpKey, setBumpKey] = useState<number>(0);
  const [lastBumpAt, setLastBumpAt] = useState<number>(0);
  const [starmanUntil, setStarmanUntil] = useState<number>(0);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [reward, setReward] = useState<PopRewardState | null>(null);
  const [lastBoxItem, setLastBoxItem] = useState<RewardKind>('coin');

  const hitSeqRef = useRef<number>(0);
  const lastHandledInteractionIdRef = useRef<number>(interaction?.id ?? 0);

  // Track Starman or recent block-bump timer
  useEffect(() => {
    const endTarget = Math.max(starmanUntil, lastBumpAt + 420);
    if (endTarget <= Date.now()) return;
    const timer = window.setInterval(() => {
      const t = Date.now();
      setNowMs(t);
      if (t >= endTarget) {
        window.clearInterval(timer);
      }
    }, 80);
    return () => window.clearInterval(timer);
  }, [starmanUntil, lastBumpAt]);

  // Respond to Fun Action / Stage Click / E / Enter
  useEffect(() => {
    if (!interaction || interaction.id === lastHandledInteractionIdRef.current) {
      return;
    }
    lastHandledInteractionIdRef.current = interaction.id;

    hitSeqRef.current += 1;
    const seq = hitSeqRef.current;
    const cycle = seq % 3;
    const triggerNow = Date.now();

    setNowMs(triggerNow);
    setLastBumpAt(triggerNow);
    setBumpKey((k) => k + 1);

    if (cycle === 1) {
      setCoins((c) => (c + 1) % 100);
      setScore((s) => s + 100);
      setLastBoxItem('coin');
      setReward({
        id: seq,
        kind: 'coin',
        text: '+100 COIN!',
        color: '#FFEF03',
      });
    } else if (cycle === 2) {
      setBonusHearts(3);
      setScore((s) => s + 1000);
      setLastBoxItem('1up');
      setReward({
        id: seq,
        kind: '1up',
        text: '1-UP! +3 HP',
        color: '#43B047',
      });
    } else {
      const until = Date.now() + 6500;
      setNowMs(Date.now());
      setStarmanUntil(until);
      setScore((s) => s + 2000);
      setLastBoxItem('starman');
      setReward({
        id: seq,
        kind: 'starman',
        text: 'STARMAN!!',
        color: '#FFEF03',
      });
    }
  }, [interaction]);

  const isStarmanManual = starmanUntil > nowMs;
  const isCritical = telemetry.zone === 'critical';
  const isHighOrCritical = telemetry.zone === 'high' || isCritical;
  const isStarman = isStarmanManual || isCritical;

  // Hurry-up < 100 timer at high/critical BPM
  const timeReadout = isCritical
    ? Math.max(12, 99 - (telemetry.beatCount % 88))
    : telemetry.zone === 'high'
      ? Math.max(45, 99 - (telemetry.beatCount % 40))
      : Math.max(120, 400 - (telemetry.sessionSeconds % 240));

  const stageBgClass =
    chromaKey !== 'none'
      ? 'sm-bg-transparent'
      : isStarman
        ? 'sm-bg-starman'
        : isHighOrCritical
          ? 'sm-bg-hurry'
          : telemetry.zone === 'elevated'
            ? 'sm-bg-elevated'
            : 'sm-bg-normal';

  const activeWedges = WEDGES_BY_ZONE[telemetry.zone];
  const blinkPhase = Math.floor(telemetry.beatPhase * 4);
  const isJumpWindow = lastBumpAt > 0 && nowMs - lastBumpAt < 380;

  // Sync Mario jump/stride with beatPhase & block hit
  const marioJumpOffset = isJumpWindow
    ? 24
    : marioActionStyle === 'run'
      ? Math.round(telemetry.pulse * 8)
      : marioActionStyle === 'jump'
        ? Math.round(Math.sin(telemetry.beatPhase * Math.PI) * 26)
        : Math.round(telemetry.pulse * 22);

  const marioPose: 'runA' | 'runB' | 'jump' =
    marioActionStyle === 'jump' || (marioActionStyle === 'auto' && telemetry.pulse > 0.42) || isJumpWindow
      ? 'jump'
      : Math.floor(telemetry.beatPhase * 4) % 2 === 0
        ? 'runA'
        : 'runB';

  const kartInfo = isStarman
    ? { rank: '1st', color: '#FFEF03', cc: '200cc ★' }
    : KART_BY_ZONE[telemetry.zone];

  const zoneMeta = plugin.zones[telemetry.zone];

  const topPad = isHudHidden ? (isMobile ? 12 : 16) : isMobile ? 54 : 60;
  const botPad = isHudHidden ? (isMobile ? 14 : 18) : isMobile ? 78 : 22;

  return (
    <div className={`sm-stage ${stageBgClass}`}>
      {/* Pure-CSS/SVG Scenery (omitted during OBS Chroma Key) */}
      {showScenery && chromaKey === 'none' && (
        <div className="sm-scenery" aria-hidden="true">
          <div className="sm-cloud sm-cloud-1">
            <PixelCloudSvg width={112} />
          </div>
          <div className="sm-cloud sm-cloud-2">
            <PixelCloudSvg width={86} />
          </div>
          <div className="sm-cloud sm-cloud-3">
            <PixelCloudSvg width={98} />
          </div>
          <div className="sm-hill sm-hill-left" />
          <div className="sm-hill sm-hill-right" />
          <div className="sm-pipe">
            <PixelPipeSvg />
          </div>
          <div className="sm-ground-strip" />
        </div>
      )}

      <div
        className="sm-foreground"
        style={{
          paddingTop: `${topPad}px`,
          paddingBottom: `${botPad}px`,
        }}
      >
        {/* NES / SMB Top HUD Strip */}
        <header className="sm-smb-header">
          <div className="sm-smb-col">
            <span className="sm-smb-label sm-pixel-text-sm">MARIO</span>
            <span className="sm-smb-val sm-pixel-text-sm">
              {String(score + telemetry.beatCount * 10).padStart(6, '0')}
            </span>
          </div>
          <div className="sm-smb-col">
            <span className="sm-smb-label sm-pixel-text-sm">COINS</span>
            <span className="sm-smb-val sm-pixel-text-sm">
              <PixelCoinIcon size={16} />
              <span>×{String(coins).padStart(2, '0')}</span>
            </span>
          </div>
          <div className="sm-smb-col">
            <span className="sm-smb-label sm-pixel-text-sm">WORLD</span>
            <span className="sm-smb-val sm-pixel-text-sm">{WORLD_BY_ZONE[telemetry.zone]}</span>
          </div>
          <div className="sm-smb-col">
            <span className="sm-smb-label sm-pixel-text-sm">TIME</span>
            <span
              className={`sm-smb-val sm-pixel-text-sm ${isHighOrCritical ? 'sm-is-hurry' : ''}`}
            >
              {String(timeReadout).padStart(3, '0')}
            </span>
          </div>
        </header>

        {isHighOrCritical && (
          <div className="sm-hurry-banner sm-pixel-text-sm">
            {isStarman ? '★ STARMAN INVINCIBLE! TIME <100 ★' : '⚠ HURRY UP! TIME <100 ⚠'}
          </div>
        )}

        {/* Center Stage: Mario 64 8-Wedge Power Meter + Odyssey Hearts + ? Block + Pixel Mario */}
        <section className={`sm-center-arena ${isMobile ? 'sm-is-mobile' : ''}`}>
          <div className="sm-meter-cluster">
            <div
              className="sm-power-meter-wrap"
              style={{
                transform: `scale(${(1 + telemetry.pulse * 0.045).toFixed(3)})`,
              }}
            >
              <Mario64PowerMeter
                activeWedges={activeWedges}
                beatPhase={telemetry.beatPhase}
                pulse={telemetry.pulse}
                zone={telemetry.zone}
                starman={isStarman}
                animateWedges={powerSegments}
              />

              <div className="sm-power-core-readout">
                <span className="sm-bpm-num sm-pixel-text">{telemetry.bpm}</span>
                <span className="sm-bpm-unit sm-pixel-text-sm">BPM</span>
                <span
                  className="sm-zone-pill sm-pixel-text-sm"
                  style={{ backgroundColor: zoneMeta.color }}
                >
                  {zoneMeta.label}
                </span>
              </div>
            </div>

            {/* Odyssey Heart Segments (3 base + up to 3 bonus from 1-UP) */}
            <div className="sm-odyssey-hearts" aria-label="Odyssey Life Hearts">
              <span className="sm-odyssey-count sm-pixel-text-sm">
                {3 + bonusHearts}
              </span>
              {[0, 1, 2].map((i) => (
                <OdysseyHeartSvg
                  key={`base-${i}`}
                  filled={isStarman || i < Math.max(1, Math.ceil((activeWedges / 8) * 3))}
                  pulse={telemetry.pulse}
                />
              ))}
              {bonusHearts > 0 &&
                [0, 1, 2].map((i) => (
                  <OdysseyHeartSvg
                    key={`bonus-${i}`}
                    filled={i < bonusHearts}
                    isBonus
                    pulse={telemetry.pulse}
                  />
                ))}
            </div>
          </div>

          {/* Interactive ? Block + Jumping Pixel Mario */}
          <div className="sm-action-column">
            <div className="sm-block-stage">
              <button
                key={bumpKey}
                type="button"
                className={`sm-qblock-btn ${bumpKey > 0 ? 'sm-qblock-bump' : ''}`}
                onClick={() => triggerFunAction()}
                title="点击顶 ? 砖块 (或按 E / Enter)"
                aria-label="顶问号砖块触发彩蛋"
              >
                {reward && (
                  <div key={reward.id} className="sm-pop-reward">
                    {reward.kind === 'coin' ? (
                      <PixelCoinIcon size={24} />
                    ) : reward.kind === '1up' ? (
                      <PixelMushroomIcon size={26} />
                    ) : (
                      <PixelStarmanIcon size={28} />
                    )}
                    <span
                      className="sm-reward-text sm-pixel-text-sm"
                      style={{ color: reward.color }}
                    >
                      {reward.text}
                    </span>
                  </div>
                )}

                <PixelQuestionBlock blinkPhase={blinkPhase} />
              </button>

              <div
                className={`sm-mario-wrap ${isStarman ? 'sm-mario-starman' : ''}`}
                style={{
                  transform: `translateY(${-marioJumpOffset}px)`,
                }}
              >
                <PixelMarioSprite pose={marioPose} starman={isStarman} />
              </div>
            </div>

            <div className="sm-tap-hint sm-pixel-text-sm">
              点击舞台 / ? 砖块: {isStarman ? '无敌星冲刺中!' : '顶砖块掉金币 / 1-UP / 无敌星'}
            </div>
          </div>
        </section>

        {/* Bottom Mario Kart Placement & Item Box */}
        <footer className="sm-bottom-bar">
          {showKartBadge ? (
            <div className="sm-kart-badge">
              <span
                className="sm-kart-rank sm-pixel-text"
                style={{ color: kartInfo.color }}
              >
                {kartInfo.rank}
              </span>
              <div className="sm-kart-meta">
                <span className="sm-kart-lap sm-pixel-text-sm">LAP 3/3</span>
                <span className="sm-kart-cc sm-pixel-text-sm">{kartInfo.cc}</span>
              </div>
            </div>
          ) : (
            <div />
          )}

          <button
            type="button"
            className="sm-item-box-btn"
            onClick={() => triggerFunAction()}
            title="触发道具箱 / 顶 ? 砖块"
          >
            <KartItemIcon reward={isStarman ? 'starman' : lastBoxItem} />
            <div className="sm-item-box-label">
              <span>ITEM BOX</span>
              <strong>{isStarman ? 'STARMAN!' : 'HIT BLOCK'}</strong>
            </div>
          </button>
        </footer>
      </div>
    </div>
  );
}

const plugin: HeartRateThemePlugin = {
  id: 'super-mario',
  name: '超级马里奥',
  subtitle: 'SMB · 马里奥64 · 奥德赛 · 马车',
  category: 'game',
  description:
    '经典 FC 顶部状态条、马里奥 64 八瓣旋转能量盘、奥德赛心槽与马里奥赛车名次框合体；心跳驱动像素马里奥跃动，极限心率触发 <100 急促计时与无敌星虹彩模式！',
  accentColor: '#E52521',
  bgColor: '#5C94FC',
  funActionLabel: '顶?砖块 / 无敌星',
  audioProfile: 'chiptune',
  zones: {
    rest: { label: 'WORLD 1-1', sublabel: '草地漫步', color: '#049CD8' },
    normal: { label: 'SUPER', sublabel: '元气跃动', color: '#43B047' },
    elevated: { label: 'FIRE', sublabel: '火球加速', color: '#FBD000' },
    high: { label: 'HURRY UP', sublabel: '时间紧迫', color: '#FF7A00' },
    critical: { label: 'STARMAN', sublabel: '无敌冲刺', color: '#E52521' },
  },
  options: [
    {
      key: 'showScenery',
      label: '显示蘑菇王国场景',
      type: 'toggle',
      defaultValue: true,
      description: '包含漂浮像素云、绿山丘、砖地与绿水管',
    },
    {
      key: 'marioActionStyle',
      label: '马里奥角色动作',
      type: 'select',
      defaultValue: 'auto',
      options: [
        { label: '随心率自动跃动', value: 'auto' },
        { label: '持续跳跃顶砖块', value: 'jump' },
        { label: '疾驰奔跑', value: 'run' },
      ],
    },
    {
      key: 'showKartBadge',
      label: '显示马车名次角标',
      type: 'toggle',
      defaultValue: true,
    },
    {
      key: 'powerSegments',
      label: '8 瓣能量盘逐瓣脉冲',
      type: 'toggle',
      defaultValue: true,
    },
  ],
  Preview: SuperMarioPreview,
  Component: SuperMarioStage,
};

export default plugin;
