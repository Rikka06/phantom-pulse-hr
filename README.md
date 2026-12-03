# PulseHUD · 女神异闻录5 心率广播监视台

纯前端代码构建的实时心率可视化 HUD 舞台，默认搭载 **女神异闻录 5 · 心之怪盗团（Persona 5 Phantom Thieves）心率广播监视台**，并内置 12 套纯代码绘制的游戏/动漫主题皮肤。支持 **Web Bluetooth (`0x180D`)** 真实心率硬件直连、真实生理学 PQRST 心电图波形、跨标签页同源心率广播与 **OBS 主播纯净推流模式**。

> 所有 HUD 视觉、图标、心电示波器、动画与心跳音效均由纯 CSS / SVG / Canvas / Web Audio API 实时生成，**零外部图片、零外部音频、零外部 CDN 字体依赖**。

---

## 核心特性（Persona 5 广播监视台）

- **移动端横屏优先 UI（Mobile Landscape-First）**：针对手机横屏（如 `844×390`、`667×375` 及刘海屏安全区 `env(safe-area-inset-*)`）和桌面宽屏深度优化，自动切换紧凑悬浮控制栏与可滚动抽屉面板；竖屏移动端同样保持清晰无遮挡。
- **超大号高对比 BPM 读数**：怪盗团斜切黑底白边主视窗搭配超大号等宽 BPM 数字，Clean 推流模式下进一步放大，配合心搏峰值红青色散残影（Chromatic Jitter）与可点击战斗印章（`WEAK!` / `1 MORE!` / `CRITICAL!`）。
- **真实生理学 PQRST 心电示波器**：Canvas 实时绘制固定时间窗口（类似 `25mm/s` 恒定扫速）的 P-Q-R-S-T 波形，PR 间期、Bazett 校准 QT 间期与 R-R 间期随实时心率动态缩放（60 BPM 舒张基线宽阔 vs 180 BPM 波群密集），支持导联脱落（Lead-Off）平线状态与暂停冻结。
- **Web Bluetooth (`0x180D`) + BroadcastChannel 多标签页广播**：
  - 支持标准 BLE 心率服务 `0x180D`（心率测量特征 `0x2A37` 及电量服务 `0x180F`）直连蓝牙心率带 / 运动手表。
  - 基于浏览器 `BroadcastChannel` 的同源多标签页广播：可在控制页连接蓝牙或使用模拟器并开启发送广播，在另一标签页 / OBS 浏览器源中零延迟接收实时心率、R-R 间期与电量状态。
- **OBS 纯净推流与绿幕/蓝幕去背**：
  - OBS 纯净展示地址：`?theme=persona5&clean=1`
  - OBS 广播接收地址：`?theme=persona5&clean=1&broadcast=receive`
  - 支持一键切换绿幕 / 蓝幕背景与快捷键隐藏全部控制 UI。

---

## 快速开始（本地开发）

```bash
npm install
npm run dev
```

严格类型检查与生产构建：

```bash
npx tsc --noEmit
npm run build
npm run preview
```

---

## GitHub Pages 部署指南

仓库已内置 [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml) 工作流，并已在 [`vite.config.ts`](vite.config.ts) 中配置 `base: './'` 与 `build.outDir: 'dist'`，静态资源全部采用相对路径，可直接部署到 `https://<用户名>.github.io/<仓库名>/` 子路径。GitHub Pages 默认提供 **HTTPS** 访问，满足浏览器 **Web Bluetooth** 所需的安全上下文要求。

### 部署步骤

1. **创建 GitHub 仓库**
   - 登录 GitHub，新建一个仓库（例如 `pulsehud`），建议保持为空仓库（不要勾选自动创建 `README` 或 `.gitignore`）。

2. **关联远程仓库并推送 `master` 或 `main` 分支**
   ```bash
   git remote add origin https://github.com/<你的用户名>/<你的仓库名>.git
   git push -u origin master
   ```
   > 如需使用 `main` 分支，可执行 `git branch -M main && git push -u origin main`。工作流同时支持 `main` 与 `master` 分支自动触发。

3. **开启 GitHub Pages（选择 GitHub Actions）**
   - 打开 GitHub 仓库页面，依次进入 **`Settings` -> `Pages`**。
   - 在 **`Build and deployment` -> `Source`** 下拉菜单中选择 **`GitHub Actions`**。

4. **等待自动构建与上线**
   - 切换至仓库的 **`Actions`** 标签页，查看 **`Deploy to GitHub Pages`** 工作流运行状态（也可在页面内点击 `Run workflow` 手动触发）。
   - 部署成功后，页面会显示线上访问地址：`https://<你的用户名>.github.io/<你的仓库名>/`。
   - 如需用于 OBS 推流，直接填入 `https://<你的用户名>.github.io/<你的仓库名>/?theme=persona5&clean=1`（同浏览器多标签广播接收可使用 `&broadcast=receive`）。

---

## 快捷键与 URL 参数

- **`Enter` / `E` / 点击舞台空白处**：触发当前主题专属互动特效（Persona 5 主题下为「全员总攻击 / 怪盗预告信」演出与战斗印章）
- **`H`**：纯净播流模式（隐藏全部 UI 控件，仅保留右上角半透明恢复胶囊）
- **`F`**：一键全屏（支持 Standard Fullscreen API、WebKit 前缀及移动端沉浸式回退）
- **`M`**：静音 / 开启纯 Web Audio 程序化心跳音效
- **`←` / `→`**：切换上一个 / 下一个主题皮肤
- **URL 参数**：
  - `?theme=<id>`：指定初始主题（如 `?theme=persona5`）
  - `?clean=1` 或 `?hud=0`：启动即进入 OBS 纯净模式（如 `?theme=persona5&clean=1`）
  - `?broadcast=receive`：以同源广播接收模式启动（如 `?theme=persona5&clean=1&broadcast=receive`）

---

## 插件化主题架构 (`src/core/`)

### 目录约定

```text
src/
├── core/
│   ├── types.ts            # 完整插件 SDK 类型契约
│   ├── themeRegistry.ts    # 基于 import.meta.glob 的自动发现与排序注册器
│   ├── bluetooth.ts        # Web Bluetooth 0x180D/0x2A37 & 0x180F GATT 客户端
│   ├── broadcastSync.ts    # 基于 BroadcastChannel 的同源心率广播同步
│   ├── heartRateEngine.ts  # 60fps 连续 beatPhase + lub-dub 脉冲 + 模拟器/Tap 引擎
│   └── audioPulse.ts       # 纯 Web Audio API 多音色心跳合成器
├── components/             # 响应式外壳（桌面侧边抽屉 / 移动横竖屏紧凑控制栏 / 错误边界）
└── themes/
    ├── persona5/           # 默认主打：女神异闻录5 怪盗团 HUD + 实时 PQRST ECG 示波器
    └── <your-theme-id>/
        └── index.tsx       # 导出 HeartRateThemePlugin 即自动完成注册
```

`src/core/themeRegistry.ts` 通过 `import.meta.glob('../themes/*/index.{ts,tsx}', { eager: true })` 自动扫描所有子目录。新增主题只需新建一个文件夹并导出插件对象，**无需修改任何核心文件**。

---

## 1 个文件夹接入新皮肤

创建 `src/themes/my-hud/index.tsx`（支持默认导出 `export default` 或命名导出）：

```tsx
import type { HeartRateThemePlugin, ThemeRenderProps } from '../../core/types';

function MyHudStage({ telemetry, chromaKey }: ThemeRenderProps) {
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
