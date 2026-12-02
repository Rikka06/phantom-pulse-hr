import type { HeartRateThemePlugin, ThemePreviewProps } from '../../core/types';
import { JojoTheme } from './JojoTheme';

function JojoPreview({ accentColor, bgColor, isActive }: ThemePreviewProps) {
  return (
    <svg
      viewBox="0 0 160 90"
      width="100%"
      height="100%"
      role="img"
      aria-label="JoJo Stand Panel Preview"
      style={{ display: 'block', background: bgColor }}
    >
      {/* Pop-art diagonal split */}
      <polygon points="0,0 105,0 68,90 0,90" fill={accentColor} fillOpacity="0.32" />
      <polygon points="105,0 160,0 160,90 68,90" fill="#B7A972" fillOpacity="0.16" />

      {/* Mini Stand Hexagonal Radar Disc */}
      <g transform="translate(52, 42)">
        <circle cx="0" cy="0" r="28" fill="#120F24" stroke="#000000" strokeWidth="2.5" />
        <polygon
          points="0,-22 19,-11 19,11 0,22 -19,11 -19,-11"
          fill="none"
          stroke="#FDFBF7"
          strokeOpacity="0.45"
          strokeWidth="0.9"
        />
        <polygon
          points="0,-19 16,-8 12,12 0,16 -14,9 -15,-10"
          fill="#30DEB0"
          fillOpacity="0.65"
          stroke="#30DECF"
          strokeWidth="1.6"
        />
      </g>

      {/* Menacing Katakana Glyphs */}
      <text
        x="114"
        y="34"
        fill={isActive ? '#FDE047' : accentColor}
        stroke="#000000"
        strokeWidth="1"
        fontSize="22"
        fontWeight="900"
      >
        ゴゴ
      </text>

      {/* Mini TO BE CONTINUED Arrow */}
      <polygon points="74,73 86,65 86,69 152,69 147,73 152,77 86,77 86,81" fill="#FDFBF7" stroke="#221B15" strokeWidth="1.4" />
      <text x="116" y="75.5" textAnchor="middle" fill="#221B15" fontSize="6.5" fontWeight="900" fontStyle="italic">
        To Be Continued
      </text>
    </svg>
  );
}

const jojoThemePlugin: HeartRateThemePlugin = {
  id: 'jojo',
  name: 'JOJO的奇妙冒险',
  subtitle: '替身六维面板 · 荒木波普',
  category: 'anime',
  description:
    '荒木飞吕彦波普撞色视觉与替身六维雷达面板。心率与 HRV 实时驱动六维能力变形和「ゴゴゴゴ」震动，触发「ZA WARUDO」反色时停冲击或「TO BE CONTINUED」棕褐定格。',
  accentColor: '#EB008B',
  bgColor: '#2D2854',
  funActionLabel: 'THE WORLD 时停 / 未完待续',
  audioProfile: 'comic',
  zones: {
    rest: { label: 'STAND BY', sublabel: '替身待命', color: '#30DEB0' },
    normal: { label: 'MORIOH POP', sublabel: '波普律动', color: '#EB008B' },
    elevated: { label: 'MENACING', sublabel: 'ゴゴゴ威压', color: '#F797D0' },
    high: { label: 'RUSH MODE', sublabel: '欧拉连打', color: '#B7A972' },
    critical: { label: 'OVER HEAVEN', sublabel: '绯红限界', color: '#D71820' },
  },
  options: [
    {
      key: 'paletteMode',
      label: '波普撞色方案',
      type: 'select',
      defaultValue: 'auto',
      description: '跟随心率区间自动切换粉紫/杜王町/金红命运配色',
      options: [
        { label: '区间撞色', value: 'auto' },
        { label: '粉紫经典', value: 'pink-purple' },
        { label: '杜王町青金', value: 'morioh' },
        { label: '金红命运', value: 'gold-crimson' },
      ],
    },
    {
      key: 'standStyle',
      label: '替身代号',
      type: 'select',
      defaultValue: 'star',
      description: '切换替身面板名称与战吼拟声词',
      options: [
        { label: '白金之星', value: 'star' },
        { label: '世界 THE WORLD', value: 'world' },
        { label: '黄金体验', value: 'experience' },
      ],
    },
    {
      key: 'menacingDensity',
      label: '「ゴゴゴ」拟声词密度',
      type: 'range',
      defaultValue: 2,
      min: 1,
      max: 3,
      step: 1,
      description: '调整屏幕周围随心跳颤动的片假名拟声词数量',
    },
  ],
  Preview: JojoPreview,
  Component: JojoTheme,
};

export default jojoThemePlugin;
