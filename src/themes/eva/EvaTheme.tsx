import { useEffect, useMemo, useRef, useState } from 'react';
import type { ThemeRenderProps } from '../../core/types';
import './styles.css';

type EvaOverrideMode = 'normal' | 'pattern-blue' | 'berserk';

const UNIT_META: Record<string, { code: string; label: string; accent: string }> = {
  '01': { code: 'EVA-01', label: 'TEST TYPE · 初号機', accent: '#A855F7' },
  '02': { code: 'EVA-02', label: 'PRODUCTION · 弐号機', accent: '#E60012' },
  '00': { code: 'EVA-00', label: 'PROTOTYPE · 零号機', accent: '#38BDF8' },
};

function formatBatteryClock(secondsLeft: number): string {
  const clamped = Math.max(0, Math.min(299.99, secondsLeft));
  const mins = Math.floor(clamped / 60);
  const secs = Math.floor(clamped % 60);
  const centis = Math.floor((clamped * 100) % 100);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}:${String(centis).padStart(2, '0')}`;
}

export function EvaTheme({
  telemetry,
  options,
  interaction,
  isMobile,
  isHudHidden,
  chromaKey,
  triggerFunAction,
}: ThemeRenderProps) {
  const evaUnitKey = String(options.evaUnit ?? '01');
  const unitInfo = UNIT_META[evaUnitKey] ?? UNIT_META['01'];
  const showHazardStripes = options.showHazardStripes !== false;
  const syncGain = typeof options.syncGain === 'number' ? options.syncGain : 1.0;

  const [overrideMode, setOverrideMode] = useState<EvaOverrideMode>('normal');
  const overrideModeRef = useRef<EvaOverrideMode>('normal');
  overrideModeRef.current = overrideMode;
  const [stampMode, setStampMode] = useState<'none' | 'pattern-blue' | 'berserk'>('none');
  const lastInteractionIdRef = useRef<number>(0);

  // Internal Battery 04:59:99 countdown state
  const [batterySec, setBatterySec] = useState<number>(299.99);
  const batteryRef = useRef<number>(299.99);

  const isCriticalZone = telemetry.zone === 'critical';
  const isPatternBlue = overrideMode === 'pattern-blue' || (overrideMode === 'normal' && isCriticalZone);
  const isBerserk = overrideMode === 'berserk';
  const isInternalPower = telemetry.zoneIndex >= 2 || overrideMode !== 'normal';

  // Trigger cycle on Fun Action / keyboard / stage click
  useEffect(() => {
    if (!interaction || interaction.id === lastInteractionIdRef.current) return;
    lastInteractionIdRef.current = interaction.id;

    const prev = overrideModeRef.current;
    const next: EvaOverrideMode =
      prev === 'normal' ? 'pattern-blue' : prev === 'pattern-blue' ? 'berserk' : 'normal';
    overrideModeRef.current = next;
    setOverrideMode(next);

    if (next === 'pattern-blue' || next === 'berserk') {
      setStampMode(next);
    } else {
      setStampMode('none');
      batteryRef.current = 299.99;
      setBatterySec(299.99);
    }
  }, [interaction]);

  // Clear temporary center alert stamp after 2.6s so scope remains visible
  useEffect(() => {
    if (stampMode === 'none') return;
    const timer = window.setTimeout(() => {
      setStampMode('none');
    }, 2600);
    return () => window.clearTimeout(timer);
  }, [stampMode]);

  // Segmented 04:59:99 countdown ticking faster under high BPM
  useEffect(() => {
    if (!isInternalPower) {
      batteryRef.current = 299.99;
      setBatterySec(299.99);
      return;
    }

    let raf = 0;
    let lastTs = performance.now();
    const rateMultiplier = isBerserk
      ? 3.4
      : telemetry.zone === 'critical'
        ? 2.8
        : telemetry.zone === 'high'
          ? 1.9
          : 1.0;

    const tick = (now: number) => {
      const dt = Math.min(0.1, (now - lastTs) / 1000);
      lastTs = now;
      if (!telemetry.isPaused) {
        let next = batteryRef.current - dt * rateMultiplier;
        if (next <= 0) {
          next = 299.99;
        }
        batteryRef.current = next;
        setBatterySec(next);
      }
      raf = window.requestAnimationFrame(tick);
    };

    raf = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(raf);
  }, [isInternalPower, isBerserk, telemetry.zone, telemetry.isPaused]);

  // Dual-sine Entry Plug Oscilloscope Canvas
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const telemetryRef = useRef(telemetry);
  telemetryRef.current = telemetry;
  const scopeConfigRef = useRef({ isPatternBlue, isBerserk, syncGain });
  scopeConfigRef.current = { isPatternBlue, isBerserk, syncGain };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let raf = 0;

    const renderScope = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const width = Math.max(200, Math.floor(rect.width * dpr));
      const height = Math.max(100, Math.floor(rect.height * dpr));
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }

      const t = telemetryRef.current;
      const cfg = scopeConfigRef.current;
      const w = canvas.width;
      const h = canvas.height;
      const midY = h * 0.5;

      ctx.clearRect(0, 0, w, h);

      // Orthogonal NERV grid
      const stepX = Math.max(20, Math.floor(w / 14));
      const stepY = Math.max(16, Math.floor(h / 8));
      ctx.strokeStyle = cfg.isBerserk
        ? 'rgba(88, 242, 165, 0.14)'
        : cfg.isPatternBlue
          ? 'rgba(230, 0, 18, 0.22)'
          : 'rgba(255, 106, 0, 0.16)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let x = 0; x <= w; x += stepX) {
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
      }
      for (let y = 0; y <= h; y += stepY) {
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
      }
      ctx.stroke();

      // Center horizontal axis & target hexagon reticle
      ctx.strokeStyle = cfg.isPatternBlue
        ? 'rgba(230, 0, 18, 0.45)'
        : 'rgba(255, 106, 0, 0.38)';
      ctx.beginPath();
      ctx.moveTo(0, midY);
      ctx.lineTo(w, midY);
      ctx.stroke();

      const hexRadius = Math.min(w, h) * 0.34;
      ctx.save();
      ctx.translate(w * 0.5, midY);
      ctx.strokeStyle = cfg.isBerserk
        ? 'rgba(168, 85, 247, 0.55)'
        : cfg.isPatternBlue
          ? 'rgba(230, 0, 18, 0.48)'
          : 'rgba(88, 242, 165, 0.3)';
      ctx.lineWidth = 1.5 * dpr;
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const angle = (Math.PI / 3) * i - Math.PI / 6;
        const px = Math.cos(angle) * hexRadius;
        const py = Math.sin(angle) * hexRadius;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.stroke();
      ctx.restore();

      // Dual-phase Entry Plug sine harmonics synchronized to beatPhase & pulse
      const phaseRad = t.beatPhase * Math.PI * 2;
      const baseAmp =
        h *
        (0.16 + t.intensity * 0.16 + t.pulse * 0.14) *
        cfg.syncGain *
        (cfg.isBerserk ? 1.28 : 1);
      const waveCycles = 2.6 + t.intensity * 2.2 + (cfg.isBerserk ? 1.8 : 0);
      const pts = 160;

      // Wave 1: Reference / LCL Carrier (#58F2A5 or #00E5FF)
      ctx.save();
      ctx.strokeStyle = cfg.isPatternBlue && !cfg.isBerserk ? '#FF9E44' : '#58F2A5';
      ctx.shadowColor = cfg.isPatternBlue && !cfg.isBerserk ? '#FF6A00' : '#58F2A5';
      ctx.shadowBlur = 8 * dpr;
      ctx.lineWidth = 2.2 * dpr;
      ctx.beginPath();
      for (let i = 0; i <= pts; i++) {
        const u = i / pts;
        const x = u * w;
        const env = Math.sin(u * Math.PI);
        const y =
          midY +
          Math.sin(u * Math.PI * 2 * waveCycles - phaseRad) *
            baseAmp *
            0.78 *
            (0.45 + 0.55 * env) +
          (cfg.isBerserk
            ? Math.sin(u * Math.PI * 16 + phaseRad * 2) * baseAmp * 0.24
            : 0);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.restore();

      // Wave 2: Pilot A10 Nerve Signal (#FF6A00 / #E60012 / #C084FC)
      ctx.save();
      const wave2Color = cfg.isBerserk
        ? '#C084FC'
        : cfg.isPatternBlue
          ? '#E60012'
          : '#FF6A00';
      ctx.strokeStyle = wave2Color;
      ctx.shadowColor = wave2Color;
      ctx.shadowBlur = 10 * dpr;
      ctx.lineWidth = 2.6 * dpr;
      ctx.beginPath();
      const phaseOffset = cfg.isBerserk ? 1.35 : 0.35 + (1 - t.intensity) * 0.55;
      for (let i = 0; i <= pts; i++) {
        const u = i / pts;
        const x = u * w;
        const env = Math.sin(u * Math.PI);
        const harmonic =
          Math.sin(u * Math.PI * 2 * (waveCycles + 0.5) + phaseRad + phaseOffset) +
          0.35 * Math.sin(u * Math.PI * 6 - phaseRad * 2);
        const y = midY + harmonic * baseAmp * 0.65 * (0.4 + 0.6 * env);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.restore();

      raf = window.requestAnimationFrame(renderScope);
    };

    raf = window.requestAnimationFrame(renderScope);
    return () => window.cancelAnimationFrame(raf);
  }, []);

  // Sync Rate Calculation
  const syncRate = useMemo(() => {
    if (isBerserk) {
      return 408.2 + telemetry.pulse * 18.7 + telemetry.intensity * 12.4;
    }
    const base = 38.4 + telemetry.intensity * 56.5 + telemetry.pulse * 4.2;
    return Math.min(99.9, Math.max(12.0, base));
  }, [isBerserk, telemetry.intensity, telemetry.pulse]);

  // MAGI Consensus states
  const magiStatus = useMemo(() => {
    if (isBerserk) {
      return {
        melchior: { vote: 'BERSERK', color: '#58F2A5' },
        balthasar: { vote: '400%↑', color: '#C084FC' },
        casper: { vote: 'LIMIT OFF', color: '#E60012' },
      };
    }
    if (isPatternBlue) {
      return {
        melchior: { vote: 'BLUE', color: '#E60012' },
        balthasar: { vote: 'ALERT', color: '#E60012' },
        casper: { vote: 'LOCK', color: '#FFD000' },
      };
    }
    if (telemetry.zoneIndex >= 3) {
      return {
        melchior: { vote: '可決', color: '#FF6A00' },
        balthasar: { vote: 'CAUTION', color: '#FFD000' },
        casper: { vote: '可決', color: '#FF6A00' },
      };
    }
    return {
      melchior: { vote: '可決', color: '#58F2A5' },
      balthasar: { vote: '可決', color: '#58F2A5' },
      casper: { vote: '可決', color: '#58F2A5' },
    };
  }, [isBerserk, isPatternBlue, telemetry.zoneIndex]);

  const latestRr = telemetry.rrIntervalsMs[telemetry.rrIntervalsMs.length - 1] ?? 800;
  const batteryPct = batterySec / 299.99;
  const litSegments = Math.max(0, Math.min(12, Math.ceil(batteryPct * 12)));
  const isDangerClock = isInternalPower && (batterySec < 60 || telemetry.zoneIndex >= 3 || isBerserk);
  const clockSpeedLabel = !isInternalPower
    ? 'EXTERNAL'
    : isBerserk || telemetry.zone === 'critical'
      ? 'RACING'
      : telemetry.zone === 'high'
        ? 'FAST'
        : 'NORMAL';

  const stageClass = [
    'eva-stage',
    chromaKey !== 'none' ? 'is-chroma' : '',
    isMobile ? 'is-mobile' : '',
    isHudHidden ? 'is-hud-hidden' : '',
    isPatternBlue && !isBerserk ? 'is-critical' : '',
    isBerserk ? 'is-berserk' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div className={stageClass}>
      <div className="eva-backdrop-grid" aria-hidden="true" />
      <div className="eva-scanlines" aria-hidden="true" />

      {showHazardStripes && (
        <div
          className={`eva-hazard-bar ${
            isBerserk ? 'is-berserk' : isPatternBlue ? 'is-emergency' : ''
          }`}
        >
          <span className="eva-hazard-tag">
            {isBerserk
              ? 'EVA-01 BERSERK // 初号機暴走 // SYNC > 400%'
              : isPatternBlue
                ? 'EMERGENCY // パターン青 // 緊急事態'
                : 'NERV CENTRAL DOGMA // TELEMETRY LINK'}
          </span>
        </div>
      )}

      <div className="eva-shell-body">
        <div className="eva-header-row">
          <div className="eva-brand-block">
            <span className="eva-mincho eva-nerv-title">特務機関 NERV</span>
            <span className="eva-unit-tag" style={{ color: unitInfo.accent, borderColor: unitInfo.accent }}>
              {unitInfo.code}
            </span>
          </div>
          <div className="eva-header-meta">
            <span
              className={`eva-pattern-pill ${
                isBerserk ? 'is-berserk' : isPatternBlue ? 'is-blue' : ''
              }`}
            >
              {isBerserk
                ? 'BERSERK · 暴走'
                : isPatternBlue
                  ? 'PATTERN BLUE · パターン青'
                  : 'PATTERN ORANGE · 監視中'}
            </span>
          </div>
        </div>

        <div className="eva-main-grid">
          {/* Left Panel: MAGI 3-Node Hexagonal Consensus */}
          <section className="eva-panel" aria-label="MAGI Consensus System">
            <div className="eva-panel-head">
              <span className="eva-mincho">MAGI SYSTEM</span>
              <span className="eva-panel-sub">第壱〜参号機合議</span>
            </div>
            <div className="eva-magi-wrap">
              <svg
                className="eva-magi-svg"
                viewBox="0 0 260 210"
                role="img"
                aria-label="MAGI 三重表决节点"
              >
                {/* Honeycomb / Data Bus Links */}
                <g
                  stroke={isPatternBlue ? '#E60012' : isBerserk ? '#58F2A5' : '#FF6A00'}
                  strokeWidth={1.5 + telemetry.pulse * 1.5}
                  strokeOpacity={0.55 + telemetry.pulse * 0.45}
                  fill="none"
                >
                  <line x1="130" y1="78" x2="72" y2="140" />
                  <line x1="130" y1="78" x2="188" y2="140" />
                  <line x1="72" y1="140" x2="188" y2="140" />
                  <circle cx="130" cy="116" r={10 + telemetry.pulse * 5} strokeDasharray="3 3" />
                </g>

                {/* BALTHASAR-2 (Top Center) */}
                <g transform="translate(130, 52)">
                  <polygon
                    points="-38,-34 38,-34 48,14 26,34 -26,34 -48,14"
                    fill={`${magiStatus.balthasar.color}24`}
                    stroke={magiStatus.balthasar.color}
                    strokeWidth="2.4"
                  />
                  <text y="-8" textAnchor="middle" fill="#FFFFFF" fontSize="10" fontWeight="800">
                    BALTHASAR・2
                  </text>
                  <text
                    y="12"
                    textAnchor="middle"
                    fill={magiStatus.balthasar.color}
                    fontSize="13"
                    fontWeight="900"
                  >
                    {magiStatus.balthasar.vote}
                  </text>
                </g>

                {/* MELCHIOR-1 (Bottom Left) */}
                <g transform="translate(64, 152)">
                  <polygon
                    points="-44,-28 24,-34 46,0 26,34 -44,28"
                    fill={`${magiStatus.melchior.color}24`}
                    stroke={magiStatus.melchior.color}
                    strokeWidth="2.4"
                  />
                  <text y="-6" textAnchor="middle" fill="#FFFFFF" fontSize="9.5" fontWeight="800">
                    MELCHIOR・1
                  </text>
                  <text
                    y="13"
                    textAnchor="middle"
                    fill={magiStatus.melchior.color}
                    fontSize="12.5"
                    fontWeight="900"
                  >
                    {magiStatus.melchior.vote}
                  </text>
                </g>

                {/* CASPER-3 (Bottom Right) */}
                <g transform="translate(196, 152)">
                  <polygon
                    points="-24,-34 44,-28 44,28 -26,34 -46,0"
                    fill={`${magiStatus.casper.color}24`}
                    stroke={magiStatus.casper.color}
                    strokeWidth="2.4"
                  />
                  <text y="-6" textAnchor="middle" fill="#FFFFFF" fontSize="9.5" fontWeight="800">
                    CASPER・3
                  </text>
                  <text
                    y="13"
                    textAnchor="middle"
                    fill={magiStatus.casper.color}
                    fontSize="12.5"
                    fontWeight="900"
                  >
                    {magiStatus.casper.vote}
                  </text>
                </g>
              </svg>

              <div className="eva-magi-legend">
                <div className="eva-magi-chip">
                  <strong>SCIENTIST</strong>
                  <span style={{ color: magiStatus.melchior.color }}>{magiStatus.melchior.vote}</span>
                </div>
                <div className="eva-magi-chip">
                  <strong>MOTHER</strong>
                  <span style={{ color: magiStatus.balthasar.color }}>{magiStatus.balthasar.vote}</span>
                </div>
                <div className="eva-magi-chip">
                  <strong>WOMAN</strong>
                  <span style={{ color: magiStatus.casper.color }}>{magiStatus.casper.vote}</span>
                </div>
              </div>
            </div>
          </section>

          {/* Center Panel: Entry Plug Sync Oscilloscope & Live BPM */}
          <section className="eva-panel eva-center-panel" aria-label="Entry Plug Synchronization">
            <div className="eva-panel-head">
              <span className="eva-mincho">ENTRY PLUG · シンクロ率</span>
              <span className="eva-panel-sub">LCL PSYCHOMETRY</span>
            </div>

            <div className="eva-sync-top">
              <div className="eva-bpm-block">
                <span
                  className="eva-bpm-digits"
                  style={{
                    transform: `scale(${(1 + telemetry.pulse * 0.045).toFixed(3)})`,
                    display: 'inline-block',
                  }}
                >
                  {telemetry.bpm}
                </span>
                <span className="eva-bpm-unit">BPM</span>
              </div>

              <div className="eva-sync-readout">
                <span className="eva-sync-label eva-mincho">シンクロ率 // SYNC RATIO</span>
                <span className={`eva-sync-value ${isPatternBlue || isBerserk ? 'is-danger' : ''}`}>
                  {isBerserk ? `>${syncRate.toFixed(1)}%` : `${syncRate.toFixed(1)}%`}
                </span>
              </div>
            </div>

            <div className="eva-scope-box">
              <canvas ref={canvasRef} className="eva-scope-canvas" />
              <span className="eva-scope-corner tl">REF: NORMAL HARMONIC</span>
              <span className="eva-scope-corner tr">CH-A10: PILOT PULSE</span>
              <span className="eva-scope-corner bl">
                PHASE {(telemetry.beatPhase * 360).toFixed(0)}°
              </span>
              <span className="eva-scope-corner br">
                {unitInfo.label}
              </span>
            </div>
          </section>

          {/* Right Panel: Internal Battery Countdown & A10 Nerve Telemetry */}
          <section className="eva-panel" aria-label="Internal Battery and A10 Nerve">
            <div className="eva-panel-head">
              <span className="eva-mincho">活動限界 // POWER</span>
              <span className="eva-panel-sub">INTERNAL BATTERY</span>
            </div>

            <div className="eva-right-stack">
              <div
                className="eva-battery-box"
                onClick={(e) => {
                  e.stopPropagation();
                  batteryRef.current = 299.99;
                  setBatterySec(299.99);
                }}
                title="点击重置 04:59:99 内部电源计时"
              >
                <div className="eva-battery-mode-row">
                  <span>ACTIVE TIME REMAINING</span>
                  <span
                    className={`eva-battery-badge ${
                      !isInternalPower
                        ? 'is-external'
                        : clockSpeedLabel === 'RACING'
                          ? 'is-racing'
                          : 'is-internal'
                    }`}
                  >
                    {clockSpeedLabel}
                  </span>
                </div>
                <div className={`eva-battery-clock ${isDangerClock ? 'is-danger' : ''}`}>
                  {formatBatteryClock(batterySec)}
                </div>
                <div className="eva-battery-track" aria-hidden="true">
                  {Array.from({ length: 12 }, (_, idx) => (
                    <span
                      key={idx}
                      className={`eva-battery-seg ${idx < litSegments ? 'is-lit' : ''} ${
                        isDangerClock ? 'is-danger' : ''
                      }`}
                    />
                  ))}
                </div>
              </div>

              <div className="eva-a10-logs">
                <div className="eva-a10-row">
                  <span>A10 NERVE LINK</span>
                  <strong>{isBerserk ? 'OVERLOAD' : `${Math.round(70 + telemetry.intensity * 30)}%`}</strong>
                </div>
                <div className="eva-a10-row">
                  <span>R-R INTERVAL</span>
                  <strong>{Math.round(latestRr)} ms</strong>
                </div>
                <div className="eva-a10-row">
                  <span>HEART RATE DELTA</span>
                  <strong>
                    {telemetry.deltaBpm > 0 ? `+${telemetry.deltaBpm}` : telemetry.deltaBpm} BPM
                  </strong>
                </div>
                <div className="eva-a10-row">
                  <span>SESSION RANGE</span>
                  <strong>
                    {telemetry.minBpm}–{telemetry.maxBpm}
                  </strong>
                </div>
                <button
                  type="button"
                  className="eva-action-btn"
                  onClick={(e) => {
                    e.stopPropagation();
                    triggerFunAction();
                  }}
                >
                  {isBerserk
                    ? '解除暴走 · RESET NERV'
                    : isPatternBlue
                      ? '初号机暴走 · BERSERK (>400%)'
                      : '触发警报 · PATTERN BLUE'}
                </button>
              </div>
            </div>
          </section>
        </div>
      </div>

      {showHazardStripes && (
        <div
          className={`eva-hazard-bar ${
            isBerserk ? 'is-berserk' : isPatternBlue ? 'is-emergency' : ''
          }`}
        >
          <span className="eva-hazard-tag">
            {isInternalPower
              ? `UMBILICAL SEVERED // INTERNAL POWER ${clockSpeedLabel}`
              : 'UMBILICAL CABLE CONNECTED // STANDBY'}
          </span>
        </div>
      )}

      {stampMode !== 'none' && (
        <div className="eva-alert-stamp" aria-live="polite">
          <div className={`eva-alert-hex-card ${stampMode === 'berserk' ? 'is-berserk' : ''}`}>
            <div className="eva-mincho-center eva-alert-title">
              {stampMode === 'berserk' ? '初号機 暴走 · BERSERK' : '緊急事態 · PATTERN BLUE'}
            </div>
            <div className="eva-alert-sub">
              {stampMode === 'berserk'
                ? 'SYNCHRONIZATION RATIO > 400.0% // LIMITER RELEASED'
                : 'BLOOD TYPE BLUE CONFIRMED // ANGEL DETECTED'}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
