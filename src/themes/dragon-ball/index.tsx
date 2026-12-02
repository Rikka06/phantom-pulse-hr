import type { HeartRateThemePlugin, ThemePreviewProps } from '../../core/types';
import { DragonBallTheme } from './DragonBallTheme';

function DragonBallPreview({ accentColor, bgColor, isActive }: ThemePreviewProps) {
  return (
    <svg
      viewBox="0 0 160 90"
      width="100%"
      height="100%"
      role="img"
      aria-label="Dragon Ball Scouter Preview"
      style={{ display: 'block', background: bgColor }}
    >
      {/* Translucent Scouter Lens Tint */}
      <rect x="0" y="0" width="160" height="90" fill={accentColor} fillOpacity="0.12" />

      {/* Curved Left/Right Reticle Arcs */}
      <path d="M 24 8 Q 4 45 24 82" fill="none" stroke={accentColor} strokeWidth="2" />
      <path d="M 136 8 Q 156 45 136 82" fill="none" stroke={accentColor} strokeWidth="2" />

      {/* Central SSJ Golden Ki Flame Silhouette */}
      <path
        d="M80 14 L92 38 L106 30 L98 56 L112 72 L80 68 L48 72 L62 56 L54 30 L68 38 Z"
        fill="#FFE800"
        fillOpacity={isActive ? '0.45' : '0.28'}
        stroke="#FFE800"
        strokeWidth="1.2"
      />

      {/* Target Lock Triangles */}
      <polygon points="44,18 54,18 44,28" fill={accentColor} />
      <polygon points="116,18 106,18 116,28" fill={accentColor} />
      <polygon points="44,72 54,72 44,62" fill={accentColor} />
      <polygon points="116,72 106,72 116,62" fill={accentColor} />

      <text
        x="80"
        y="48"
        textAnchor="middle"
        fill="#FFE800"
        fontSize="16"
        fontWeight="900"
        fontFamily="monospace"
      >
        9000+
      </text>
      <text
        x="80"
        y="61"
        textAnchor="middle"
        fill={accentColor}
        fontSize="7"
        fontWeight="800"
        fontFamily="monospace"
      >
        POWER LEVEL
      </text>
    </svg>
  );
}

const dragonBallThemePlugin: HeartRateThemePlugin = {
  id: 'dragon-ball',
  name: '七龙珠',
  subtitle: '战斗力探测器 · 赛亚人爆气',
  category: 'anime',
  description:
    '弗利萨军团全视界 Scouter 扫描镜片与赛亚人爆气变身。心率指数映射战斗力突破 9000+，动态进化界王拳/超级赛亚人/超蓝/自在极意功并可触发探测器过载碎裂。',
  accentColor: '#00FF66',
  bgColor: '#040B07',
  funActionLabel: '爆气变身 / 捏碎探测器',
  audioProfile: 'cyber',
  zones: {
    rest: { label: 'BASE FORM', sublabel: '常态压制', color: '#00FF66' },
    normal: { label: 'KAIOKEN', sublabel: '界王拳', color: '#FF1A1A' },
    elevated: { label: 'SUPER SAIYAN', sublabel: '超级赛亚人', color: '#FFE800' },
    high: { label: 'SSJ BLUE', sublabel: '超赛神蓝', color: '#00E1FF' },
    critical: { label: 'ULTRA INSTINCT', sublabel: '自在极意功', color: '#E2E8F0' },
  },
  options: [
    {
      key: 'scouterLens',
      label: '探测器镜片配色',
      type: 'select',
      defaultValue: 'auto',
      description: '自动跟随形态变色或锁定经典绿/红/紫镜片',
      options: [
        { label: '随区变色', value: 'auto' },
        { label: '经典绿', value: 'green' },
        { label: '战神红', value: 'red' },
        { label: '邪恶紫', value: 'magenta' },
      ],
    },
    {
      key: 'auraDensity',
      label: '气焰与电弧密度',
      type: 'range',
      defaultValue: 1.0,
      min: 0.4,
      max: 1.8,
      step: 0.1,
      unit: 'x',
      description: '调节上升斗气火焰粒子与生物电弧数量',
    },
    {
      key: 'showAlienGlyphs',
      label: '外星扫描字符流',
      type: 'toggle',
      defaultValue: true,
      description: '在探测器底部显示滚动的几何外星识别符',
    },
  ],
  Preview: DragonBallPreview,
  Component: DragonBallTheme,
};

export default dragonBallThemePlugin;
