import { useEffect, useState } from 'react';
import { Activity, Cpu } from 'lucide-react';
import type { ThemeRenderProps } from '../core/types';

const ZONE_LABELS = {
  rest: { label: 'RESTING', sublabel: '静息平稳', color: '#38bdf8' },
  normal: { label: 'CRUISE', sublabel: '日常平稳', color: '#22c55e' },
  elevated: { label: 'CARDIO', sublabel: '燃脂亢奋', color: '#f59e0b' },
  high: { label: 'OVERDRIVE', sublabel: '高压激战', color: '#f97316' },
  critical: { label: 'CRITICAL', sublabel: '极限预警', color: '#ef4444' },
} as const;

/**
 * Clean telemetry stage shown automatically when zero theme plugins are installed
 * under `src/themes/`.
 */
export function FallbackStage({
  telemetry,
  interaction,
  chromaKey,
  triggerFunAction,
}: ThemeRenderProps) {
  const [rippleId, setRippleId] = useState<number>(0);

  useEffect(() => {
    if (interaction) {
      setRippleId(interaction.id);
    }
  }, [interaction]);

  const zoneMeta = ZONE_LABELS[telemetry.zone];
  const scale = 1 + telemetry.pulse * 0.14;
  const ringOpacity = 0.25 + telemetry.pulse * 0.55;

  const historyPts = telemetry.history
    .map((val, idx, arr) => {
      const x = (idx / Math.max(1, arr.length - 1)) * 320;
      const norm = (val - 35) / (220 - 35);
      const y = 74 - Math.min(1, Math.max(0, norm)) * 62;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

  return (
    <div
      className="fallback-stage"
      data-chroma={chromaKey}
      style={{
        background:
          chromaKey === 'none'
            ? `radial-gradient(circle at 50% 42%, ${zoneMeta.color}22 0%, #090b10 62%, #050609 100%)`
            : 'transparent',
      }}
    >
      <div className="fallback-grid" aria-hidden="true" />

      <div className="fallback-center">
        <div
          key={rippleId}
          className={`fallback-ripple ${rippleId > 0 ? 'is-active' : ''}`}
          style={{ borderColor: zoneMeta.color }}
        />

        <div
          className="fallback-orb"
          style={{
            transform: `scale(${scale.toFixed(3)})`,
            borderColor: zoneMeta.color,
            boxShadow: `0 0 ${28 + telemetry.pulse * 36}px ${zoneMeta.color}44`,
          }}
        >
          <span
            className="fallback-orb-ring"
            style={{
              opacity: ringOpacity,
              borderColor: zoneMeta.color,
            }}
          />
          <div className="fallback-zone-badge" style={{ color: zoneMeta.color }}>
            <Activity size={14} />
            <span>{zoneMeta.label}</span>
          </div>
          <div className="fallback-bpm-value">{telemetry.bpm}</div>
          <div className="fallback-bpm-unit">BPM · {zoneMeta.sublabel}</div>
        </div>

        <svg
          className="fallback-sparkline"
          viewBox="0 0 320 84"
          preserveAspectRatio="none"
          aria-label="Heart rate trend"
        >
          <polyline
            fill="none"
            stroke={zoneMeta.color}
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            points={historyPts}
          />
        </svg>

        <div className="fallback-sdk-note">
          <Cpu size={15} />
          <span>
            核心心率引擎已就绪 · 将皮肤包放入 <code>src/themes/&lt;id&gt;/</code>{' '}
            即可自动注册
          </span>
        </div>

        <button
          type="button"
          className="fallback-pulse-btn"
          style={{ borderColor: `${zoneMeta.color}88` }}
          onClick={(e) => {
            e.stopPropagation();
            triggerFunAction();
          }}
        >
          点击舞台或按 E 触发脉冲特效
        </button>
      </div>
    </div>
  );
}
