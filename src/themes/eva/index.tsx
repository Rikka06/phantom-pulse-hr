import type { HeartRateThemePlugin, ThemePreviewProps } from '../../core/types';
import { EvaTheme } from './EvaTheme';

function EvaPreview({ accentColor, bgColor, isActive }: ThemePreviewProps) {
  return (
    <svg
      viewBox="0 0 160 90"
      width="100%"
      height="100%"
      role="img"
      aria-label="EVA NERV MAGI Preview"
      style={{ display: 'block', background: bgColor }}
    >
      {/* Top & bottom hazard stripe accents */}
      <rect x="0" y="0" width="160" height="6" fill="#FFD000" />
      <path d="M0 0h10l-6 6H0zm20 0h10l-6 6H14zm20 0h10l-6 6H34zm20 0h10l-6 6H54zm20 0h10l-6 6H74zm20 0h10l-6 6H94zm20 0h10l-6 6H114zm20 0h10l-6 6H134zm20 0h6v6h-12z" fill="#000000" />
      <rect x="0" y="84" width="160" height="6" fill="#E60012" />
      <path d="M0 84h10l-6 6H0zm20 0h10l-6 6H14zm20 0h10l-6 6H34zm20 0h10l-6 6H54zm20 0h10l-6 6H74zm20 0h10l-6 6H94zm20 0h10l-6 6H114zm20 0h10l-6 6H134zm20 0h6v6h-12z" fill="#000000" />

      {/* Background NERV Grid */}
      <g stroke={accentColor} strokeOpacity="0.2" strokeWidth="0.6">
        <line x1="0" y1="30" x2="160" y2="30" />
        <line x1="0" y1="60" x2="160" y2="60" />
        <line x1="54" y1="6" x2="54" y2="84" />
        <line x1="106" y1="6" x2="106" y2="84" />
      </g>

      {/* 3-Node MAGI Hexagons */}
      <g transform="translate(34, 46)" stroke={accentColor} strokeWidth="1.4" fill="none">
        <polygon points="0,-24 12,-17 12,-5 0,2 -12,-5 -12,-17" fill="#58F2A522" stroke="#58F2A5" />
        <polygon points="-14,4 -2,11 -2,23 -14,30 -26,23 -26,11" fill="#FF6A0028" />
        <polygon points="14,4 26,11 26,23 14,30 2,23 2,11" fill="#FF6A0028" />
      </g>

      {/* Dual-Sine Sync Wave */}
      <path
        d="M62 48 Q74 22, 86 48 T110 48 T134 48 T156 48"
        fill="none"
        stroke="#58F2A5"
        strokeWidth="2"
      />
      <path
        d="M62 48 Q74 68, 86 48 T110 48 T134 48 T156 48"
        fill="none"
        stroke={isActive ? '#E60012' : accentColor}
        strokeWidth="2.2"
      />
      <text x="64" y="23" fill={accentColor} fontSize="11" fontWeight="900" fontFamily="serif">
        NERV · MAGI
      </text>
    </svg>
  );
}

const evaThemePlugin: HeartRateThemePlugin = {
  id: 'eva',
  name: 'EVA',
  subtitle: 'NERV MAGI · 插入栓同步监视',
  category: 'anime',
  description:
    '新世纪福音战士 NERV 中央教条区 HUD：MAGI 三重六边形合议、双相位同步率示波器、04:59:99 内部电源倒计时与「PATTERN BLUE / 初号机暴走」警报。',
  accentColor: '#FF6A00',
  bgColor: '#000000',
  funActionLabel: '初号机暴走 / 模式切换',
  audioProfile: 'alarm',
  zones: {
    rest: { label: 'SYNC NORMAL', sublabel: '低负荷待机', color: '#58F2A5' },
    normal: { label: 'A10 LINKED', sublabel: '神经同步稳定', color: '#FF6A00' },
    elevated: { label: 'HARMONICS ↑', sublabel: '同步率上升', color: '#FFD000' },
    high: { label: 'INTERNAL', sublabel: '内部电源倒计时', color: '#FF6A00' },
    critical: { label: 'PATTERN BLUE', sublabel: '緊急事態 / 暴走警戒', color: '#E60012' },
  },
  options: [
    {
      key: 'evaUnit',
      label: '机体编号',
      type: 'select',
      defaultValue: '01',
      description: '切换插入栓连接机体编号与识别标识',
      options: [
        { label: 'EVA-01 初号机', value: '01' },
        { label: 'EVA-02 贰号机', value: '02' },
        { label: 'EVA-00 零号机', value: '00' },
      ],
    },
    {
      key: 'showHazardStripes',
      label: '警戒斜纹边条',
      type: 'toggle',
      defaultValue: true,
      description: '显示顶部与底部的 NERV 黑黄 / 黑红警戒条',
    },
    {
      key: 'syncGain',
      label: '示波器波幅增益',
      type: 'range',
      defaultValue: 1.0,
      min: 0.6,
      max: 1.8,
      step: 0.1,
      unit: 'x',
      description: '调节双相位同步率波形振幅缩放',
    },
  ],
  Preview: EvaPreview,
  Component: EvaTheme,
};

export default evaThemePlugin;
