# PulseHUD · 沉浸式游戏动漫心率监测台

纯前端代码构建的实时心率可视化 HUD 舞台，支持 **Web Bluetooth (0x180D)** 真实心率硬件直连、60fps 无跳变拟真心跳引擎、纯 Web Audio API 合成心跳音效、OBS 主播绿幕/蓝幕纯净推流模式，以及**零侵入式单目录插件主题系统**。

> 所有 HUD 视觉、图标、动画与音效均由纯 CSS / SVG / Canvas / Web Audio 代码实时生成，**零外部图片、零外部音频、零外部 CDN 字体或资源依赖**。

---

## 快速开始

```bash
npm install
npm run dev
```

严格类型检查与生产构建：

```bash
npx tsc --noEmit
npm run build
```

---

## 快捷键与URL参数

- **`Enter` / `E` / 点击舞台空白处**：触发当前主题的专属互动特效 (`Fun Action`)
- **`H`**：纯净播流模式（隐藏全部 UI 控件，仅保留右上角半透明恢复胶囊）
- **`F`**：一键全屏（支持 Standard Fullscreen API、WebKit 前缀及移动端沉浸式回退）
- **`M`**：静音 / 开启纯 Web Audio 程序化心跳音效
- **`←` / `→`**：切换上一个 / 下一个主题皮肤
- **URL 参数**：支持 `?theme=<id>` 指定初始主题，`?clean=1` 或 `?hud=0` 启动即进入 OBS 纯净模式

---

## 插件化主题架构 (`src/core/`)

### 目录约定

```text
src/
├── core/
│   ├── types.ts            # 完整插件 SDK 类型契约
│   ├── themeRegistry.ts    # 基于 import.meta.glob 的自动发现与排序注册器
│   ├── bluetooth.ts        # Web Bluetooth 0x180D/0x2A37 & 0x180F GATT 客户端
│   ├── heartRateEngine.ts  # 60fps 连续 beatPhase + lub-dub 脉冲 + 模拟器/Tap 引擎
│   └── audioPulse.ts       # 纯 Web Audio API 多音色心跳合成器
├── components/             # 响应式外壳（PC 侧边抽屉 / 移动底栏抽屉 / 错误边界）
└── themes/
    └── <your-theme-id>/
        └── index.tsx       # 导出 HeartRateThemePlugin 即自动完成注册
```

`src/core/themeRegistry.ts` 通过 `import.meta.glob('../themes/*/index.{ts,tsx}', { eager: true })` 自动扫描所有子目录。新增主题只需新建一个文件夹并导出插件对象，**无需修改任何核心文件**。

---

## 1 个文件夹接入新皮肤

创建 `src/themes/my-hud/index.tsx`（支持默认导出 `export default` 或命名导出）：

```tsx
import type { HeartRateThemePlugin, ThemeRenderProps } from '../../core/types';

function MyHudStage({ telemetry, options, interaction, isMobile, chromaKey }: ThemeRenderProps) {
  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        background: chromaKey === 'none' ? '#0b0e14' : 'transparent',
        display: 'grid',
        placeItems: 'center',
      }}
    >
      <div style={{ transform: `scale(${1 + telemetry.pulse * 0.12})` }}>
        <strong>{telemetry.bpm}</strong> BPM · {telemetry.zone}
      </div>
    </div>
  );
}

const myTheme: HeartRateThemePlugin = {
  id: 'my-hud',
  name: '示例主题',
  subtitle: 'MY HUD // TELEMETRY',
  category: 'game',
  description: '纯代码响应实时心率与互动事件的自定义 HUD。',
  accentColor: '#38bdf8',
  bgColor: '#0b0e14',
  funActionLabel: '触发脉冲',
  audioProfile: 'cyber',
  zones: {
    rest: { label: 'REST', color: '#38bdf8', sublabel: '静息' },
    normal: { label: 'NORMAL', color: '#22c55e', sublabel: '平稳' },
    elevated: { label: 'CARDIO', color: '#f59e0b', sublabel: '亢奋' },
    high: { label: 'HIGH', color: '#f97316', sublabel: '激战' },
    critical: { label: 'CRITICAL', color: '#ef4444', sublabel: '危险' },
  },
  options: [
    { key: 'scanlines', label: '扫描线特效', type: 'toggle', defaultValue: true },
  ],
  Component: MyHudStage,
};

export default myTheme;
```

### 舞台根级 CSS 自定义变量

`HeartRateEngine` 每帧自动在舞台根节点更新以下 CSS 变量，可直接用于 CSS 动画与发光效果：

- `--hr-bpm`：当前心率整数字符串（如 `72`）
- `--hr-beat-ms`：当前单次心动周期时长（如 `833ms`）
- `--hr-pulse`：逼真的 `lub-dub` 双峰动脉脉冲包络（`0.000` ~ `1.000`）
- `--hr-intensity`：从静息到校准 `MaxHR` 的归一化强度（`0.000` ~ `1.000`）
