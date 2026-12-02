import React, { useEffect, useMemo, useRef, useState } from 'react';
import type {
  HeartRateThemePlugin,
  ThemeOptionDef,
  ThemePreviewProps,
  ThemeRenderProps,
} from '../../core/types';
import {
  CaptureStarSvg,
  PixelHeartMonSvg,
  PokeBallSvg,
  type BallKind,
} from './PkSprites';
import './styles.css';

type CapturePhase = 'idle' | 'throwing' | 'shaking' | 'caught';

const BALL_SEQUENCE: BallKind[] = ['pokeball', 'greatball', 'ultraball', 'masterball'];

const BALL_NAMES: Record<BallKind, string> = {
  pokeball: 'POKÉ BALL',
  greatball: 'GREAT BALL',
  ultraball: 'ULTRA BALL',
  masterball: 'MASTER BALL',
};

const POKEMON_OPTIONS: ThemeOptionDef[] = [
  {
    key: 'ballType',
    label: '精灵球种类',
    type: 'select',
    defaultValue: 'pokeball',
    options: [
      { label: '红白精灵球 Poké Ball', value: 'pokeball' },
      { label: '超级球 Great Ball', value: 'greatball' },
      { label: '高级球 Ultra Ball', value: 'ultraball' },
      { label: '大师球 Master Ball', value: 'masterball' },
    ],
    description: '切换竞技场与投掷动画所使用的精灵球样式',
  },
  {
    key: 'genStyle',
    label: '对战舞台世代',
    type: 'select',
    defaultValue: 'gba',
    options: [
      { label: 'GBA 绿宝石草地', value: 'gba' },
      { label: 'DS 心金魂银晴空', value: 'ds' },
      { label: '紫苑镇暗夜竞技场', value: 'night' },
    ],
  },
  {
    key: 'genderSymbol',
    label: '宝可梦性别标识',
    type: 'select',
    defaultValue: 'male',
    options: [
      { label: '♂ 雄性', value: 'male' },
      { label: '♀ 雌性', value: 'female' },
    ],
  },
  {
    key: 'showBattleMenu',
    label: '显示底部指令面板',
    type: 'toggle',
    defaultValue: true,
    description: '开启或关闭经典双边框对战日志与 2×2 行动菜单',
  },
];

const POKEMON_ZONES = {
  rest: { label: 'SLP 睡眠', color: '#808080', sublabel: 'HP 稳定休眠' },
  normal: { label: 'FINE 健康', color: '#48E068', sublabel: 'HP > 50%' },
  elevated: { label: 'PAR 麻痹', color: '#FAC000', sublabel: 'HP 20–50%' },
  high: { label: 'BRN 灼伤', color: '#F08030', sublabel: '警戒状态' },
  critical: { label: 'LOW HP!', color: '#F83800', sublabel: '红血急促警报' },
};

const PokemonPreview: React.FC<ThemePreviewProps> = ({ bgColor }) => (
  <svg viewBox="0 0 160 90" width="100%" height="100%" aria-hidden="true">
    <rect width="160" height="90" fill={bgColor || '#1E2D24'} />
    <rect x="0" y="54" width="160" height="36" fill="#5CA45A" />
    {/* Opponent Mini Box */}
    <rect x="8" y="8" width="76" height="24" rx="4" fill="#F8F8D8" stroke="#283038" strokeWidth="2.5" />
    <rect x="14" y="14" width="32" height="4" rx="1" fill="#283038" />
    <rect x="14" y="22" width="62" height="5" rx="2.5" fill="#283038" />
    <rect x="15" y="23" width="44" height="3" rx="1.5" fill="#48E068" />
    {/* Pokeball */}
    <circle cx="118" cy="40" r="19" fill="#FFFFFF" stroke="#283038" strokeWidth="3" />
    <path d="M99 40 A19 19 0 0 1 137 40 Z" fill="#E83030" stroke="#283038" strokeWidth="3" />
    <rect x="99" y="37.5" width="38" height="5" fill="#283038" />
    <circle cx="118" cy="40" r="6" fill="#FFFFFF" stroke="#283038" strokeWidth="2.5" />
    {/* Player EXP strip */}
    <rect x="74" y="64" width="78" height="18" rx="4" fill="#F8F8D8" stroke="#283038" strokeWidth="2.5" />
    <rect x="80" y="69" width="64" height="4" rx="2" fill="#48E068" />
    <rect x="80" y="76" width="54" height="3" rx="1.5" fill="#00D8FF" />
  </svg>
);

const PokemonComponent: React.FC<ThemeRenderProps> = ({
  telemetry,
  options,
  interaction,
  isMobile,
  isHudHidden,
  chromaKey,
  triggerFunAction,
  setOption,
}) => {
  const ballType = (
    typeof options.ballType === 'string' && BALL_SEQUENCE.includes(options.ballType as BallKind)
      ? options.ballType
      : 'pokeball'
  ) as BallKind;
  const genStyle = typeof options.genStyle === 'string' ? options.genStyle : 'gba';
  const genderSymbol = options.genderSymbol === 'female' ? 'female' : 'male';
  const showBattleMenu = options.showBattleMenu !== false;

  const [capturePhase, setCapturePhase] = useState<CapturePhase>('idle');
  const [customLog, setCustomLog] = useState<string | null>(null);

  const lastInteractionIdRef = useRef<number>(0);
  const latestRef = useRef({ ballType, bpm: telemetry.bpm });
  latestRef.current = { ballType, bpm: telemetry.bpm };
  const timersRef = useRef<number[]>([]);
  const clearAllTimers = () => {
    for (const id of timersRef.current) {
      window.clearTimeout(id);
    }
    timersRef.current = [];
  };

  useEffect(() => {
    return () => clearAllTimers();
  }, []);

  const startBallThrow = () => {
    clearAllTimers();
    const { ballType: activeBall, bpm: activeBpm } = latestRef.current;
    setCustomLog(`Player threw a ${BALL_NAMES[activeBall]}!`);
    setCapturePhase('throwing');

    const t1 = window.setTimeout(() => {
      setCapturePhase('shaking');
    }, 450);

    const t2 = window.setTimeout(() => {
      setCapturePhase('caught');
      setCustomLog(`Gotcha! WILD PULSEMON (Lv.${activeBpm}) was caught!`);
    }, 2610);

    const t3 = window.setTimeout(() => {
      setCapturePhase('idle');
      setCustomLog(null);
    }, 4700);

    timersRef.current.push(t1, t2, t3);
  };

  useEffect(() => {
    if (!interaction || interaction.id === lastInteractionIdRef.current) return;
    lastInteractionIdRef.current = interaction.id;
    startBallThrow();
  }, [interaction]);

  const isChroma = chromaKey !== 'none';

  // Map BPM intensity to authentic >50% Green, 20-50% Yellow, <20% Red
  const hpPct = Math.round(Math.max(8, Math.min(100, 100 - telemetry.intensity * 90)));
  const hpColor = hpPct > 50 ? '#48E068' : hpPct >= 20 ? '#F8D030' : '#F83800';
  const isCriticalHp = hpPct < 20;

  const maxHpVal = 180;
  const currentHpVal = Math.max(1, Math.round((maxHpVal * hpPct) / 100));

  // EXP bar advances smoothly per heartbeat
  const expPct = ((telemetry.beatCount % 16) / 15) * 100;

  // Dynamic status badge driven by zone & BPM spike
  const statusBadge = useMemo(() => {
    if (telemetry.deltaBpm >= 6) {
      return { code: 'PSN', bg: '#A040A0' };
    }
    if (telemetry.zone === 'rest') {
      return telemetry.bpm < 56
        ? { code: 'FRZ', bg: '#98D8D8', darkText: true }
        : { code: 'SLP', bg: '#808080' };
    }
    if (telemetry.zone === 'elevated') {
      return { code: 'PAR', bg: '#FAC000', darkText: true };
    }
    if (telemetry.zone === 'high') {
      return { code: 'BRN', bg: '#F08030' };
    }
    if (telemetry.zone === 'critical') {
      return { code: 'TOX', bg: '#682A68' };
    }
    return null;
  }, [telemetry.bpm, telemetry.deltaBpm, telemetry.zone]);

  const battleLogText = useMemo(() => {
    if (customLog) return customLog;
    if (telemetry.deltaBpm >= 5) {
      return `Wild PULSEMON's BPM surged +${telemetry.deltaBpm}! It's super effective!`;
    }
    if (isCriticalHp) {
      return `Warning! HEARTBEAT is in critical condition (${telemetry.bpm} BPM)!`;
    }
    if (telemetry.zone === 'rest') {
      return `PULSEMON is fast asleep at ${telemetry.bpm} BPM...`;
    }
    if (telemetry.zone === 'high' || telemetry.zone === 'elevated') {
      return `Wild PULSEMON used OVERDRIVE! Rate climbed to Lv.${telemetry.bpm}!`;
    }
    return `What will HEARTBEAT do? (AVG ${telemetry.avgBpm} · MAX ${telemetry.maxBpm} BPM)`;
  }, [customLog, isCriticalHp, telemetry.avgBpm, telemetry.bpm, telemetry.deltaBpm, telemetry.maxBpm, telemetry.zone]);

  const handleMenuAction = (action: 'fight' | 'bag' | 'pokemon' | 'run') => {
    if (action === 'bag') {
      triggerFunAction();
      return;
    }
    if (action === 'fight') {
      setCustomLog(`HEARTBEAT used LUB-DUB PULSE! (${telemetry.bpm} BPM)`);
      const t = window.setTimeout(() => setCustomLog(null), 2200);
      timersRef.current.push(t);
      return;
    }
    if (action === 'pokemon') {
      const nextBall =
        BALL_SEQUENCE[(BALL_SEQUENCE.indexOf(ballType) + 1) % BALL_SEQUENCE.length];
      setOption('ballType', nextBall);
      setCustomLog(`Switched Poké Ball to ${BALL_NAMES[nextBall]}!`);
      const t = window.setTimeout(() => setCustomLog(null), 2000);
      timersRef.current.push(t);
      return;
    }
    setCustomLog(`Cannot run from live heart telemetry (${telemetry.bpm} BPM)!`);
    const t = window.setTimeout(() => setCustomLog(null), 2000);
    timersRef.current.push(t);
  };

  const ballTilt = telemetry.isBeatPeak ? (telemetry.beatCount % 2 === 0 ? -9 : 9) : 0;

  return (
    <div
      className={[
        'pk-stage',
        `pk-gen-${genStyle}`,
        isMobile ? 'pk-is-mobile' : '',
        isHudHidden ? 'pk-hud-hidden' : '',
        isChroma ? 'pk-chroma' : '',
      ]
        .filter(Boolean)
        .join(' ')}
    >
      {!isChroma && <div className="pk-bg-grid" />}

      <div className="pk-arena-body">
        {/* Top-Left Opponent Box (No EXP Bar) */}
        <section
          className={`pk-status-box pk-enemy-box ${isCriticalHp ? 'pk-box-urgent' : ''}`}
          aria-label="对手状态框"
        >
          <div className="pk-box-header">
            <span className="pk-name-group">
              <span>PULSEMON</span>
              <span className={genderSymbol === 'male' ? 'pk-gender-m' : 'pk-gender-f'}>
                {genderSymbol === 'male' ? '♂' : '♀'}
              </span>
            </span>
            <span className="pk-level-group">
              {statusBadge && (
                <span
                  className="pk-status-badge"
                  style={{
                    backgroundColor: statusBadge.bg,
                    color: statusBadge.darkText ? '#283038' : '#FFFFFF',
                  }}
                >
                  {statusBadge.code}
                </span>
              )}
              <span>Lv.{telemetry.bpm}</span>
            </span>
          </div>

          <div className="pk-hp-row">
            <span className="pk-hp-tag">HP</span>
            <div className="pk-hp-track">
              <div
                className={`pk-hp-fill ${isCriticalHp ? 'pk-hp-critical' : ''}`}
                style={{ width: `${hpPct}%`, backgroundColor: hpColor }}
              />
            </div>
          </div>
        </section>

        {/* Battle Center Arena */}
        <div className="pk-battle-center">
          {/* Player Side Pokeball Companion */}
          {!isMobile && (
            <div className="pk-pad-slot">
              <div
                style={{
                  transform: `rotate(${ballTilt}deg) scale(${(1 + telemetry.pulse * 0.08).toFixed(3)})`,
                  transition: 'transform 0.12s ease',
                }}
              >
                <PokeBallSvg kind={ballType} size={62} />
              </div>
              <div className="pk-turf-pad" />
            </div>
          )}

          {/* Opponent Sprite + Thrown Ball Capture Anchor */}
          <div className="pk-pad-slot">
            {capturePhase === 'idle' ? (
              <div
                className="pk-sprite-wrap"
                style={{
                  transform: `translateY(${(-telemetry.pulse * 8).toFixed(1)}px)`,
                }}
              >
                <PixelHeartMonSvg
                  zone={telemetry.zone}
                  pulse={telemetry.pulse}
                  size={isMobile ? 84 : 108}
                />
              </div>
            ) : (
              <div className="pk-ball-anchor">
                {capturePhase === 'caught' && (
                  <div className="pk-capture-stars">
                    <CaptureStarSvg delayMs={0} />
                    <CaptureStarSvg delayMs={80} />
                    <CaptureStarSvg delayMs={160} />
                  </div>
                )}
                <PokeBallSvg
                  kind={ballType}
                  size={isMobile ? 60 : 72}
                  className={
                    capturePhase === 'throwing'
                      ? 'pk-ball-throw-arc'
                      : capturePhase === 'shaking'
                        ? 'pk-ball-wobble'
                        : 'pk-ball-caught'
                  }
                />
                {capturePhase === 'caught' && (
                  <div className="pk-gotcha-pill">GOTCHA!</div>
                )}
              </div>
            )}
            <div className="pk-turf-pad" />
          </div>
        </div>

        {/* Bottom-Right Player Status Box (Numeric HP + Cyan EXP Bar) */}
        <section
          className={`pk-status-box pk-player-box ${isCriticalHp ? 'pk-box-urgent' : ''}`}
          aria-label="我方心率状态框"
        >
          <div className="pk-box-header">
            <span className="pk-name-group">
              <span>HEARTBEAT</span>
              <span className={genderSymbol === 'male' ? 'pk-gender-m' : 'pk-gender-f'}>
                {genderSymbol === 'male' ? '♂' : '♀'}
              </span>
            </span>
            <span className="pk-level-group">
              {statusBadge && (
                <span
                  className="pk-status-badge"
                  style={{
                    backgroundColor: statusBadge.bg,
                    color: statusBadge.darkText ? '#283038' : '#FFFFFF',
                  }}
                >
                  {statusBadge.code}
                </span>
              )}
              <span>Lv.{telemetry.bpm}</span>
            </span>
          </div>

          <div className="pk-hp-row">
            <span className="pk-hp-tag">HP</span>
            <div className="pk-hp-track">
              <div
                className={`pk-hp-fill ${isCriticalHp ? 'pk-hp-critical' : ''}`}
                style={{ width: `${hpPct}%`, backgroundColor: hpColor }}
              />
            </div>
          </div>

          <div className="pk-player-numbers">
            <span>
              MIN {telemetry.minBpm} / MAX {telemetry.maxBpm}
            </span>
            <span>
              {currentHpVal}/ {maxHpVal}
            </span>
          </div>

          <div className="pk-exp-strip-row">
            <span className="pk-exp-label">EXP</span>
            <div className="pk-exp-track">
              <div className="pk-exp-fill" style={{ width: `${expPct}%` }} />
            </div>
          </div>
        </section>
      </div>

      {/* Bottom Double-Bordered Dialogue & 2x2 Command Menu */}
      {showBattleMenu && (
        <div className="pk-bottom-deck" data-no-stage-tap>
          <div className="pk-command-frame">
            <div className="pk-dialogue-box" aria-live="polite">
              <div>{battleLogText}</div>
              <div className="pk-dialogue-sub">
                BEATS {telemetry.beatCount} · ZONE: {POKEMON_ZONES[telemetry.zone].label}
              </div>
            </div>

            <div className="pk-menu-grid">
              <button
                type="button"
                className="pk-menu-btn pk-menu-primary"
                onClick={() => handleMenuAction('fight')}
              >
                <span className="pk-menu-cursor" />
                <span>FIGHT</span>
              </button>
              <button
                type="button"
                className="pk-menu-btn"
                onClick={() => handleMenuAction('bag')}
              >
                <span className="pk-menu-cursor" />
                <span>BAG</span>
              </button>
              <button
                type="button"
                className="pk-menu-btn"
                onClick={() => handleMenuAction('pokemon')}
              >
                <span className="pk-menu-cursor" />
                <span>POKÉMON</span>
              </button>
              <button
                type="button"
                className="pk-menu-btn"
                onClick={() => handleMenuAction('run')}
              >
                <span className="pk-menu-cursor" />
                <span>RUN</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

const plugin: HeartRateThemePlugin = {
  id: 'pokemon',
  name: '宝可梦',
  subtitle: 'GBA/DS BATTLE HUD',
  category: 'game',
  description:
    '经典 GBA/DS 宝可梦对战界面：红黄绿三段血条、异常状态徽章、EXP 光条与精灵球三段晃动收服演出。',
  accentColor: '#FF5555',
  bgColor: '#1E2D24',
  funActionLabel: '投掷精灵球',
  zones: POKEMON_ZONES,
  audioProfile: 'chiptune',
  options: POKEMON_OPTIONS,
  Preview: PokemonPreview,
  Component: PokemonComponent,
};

export default plugin;
