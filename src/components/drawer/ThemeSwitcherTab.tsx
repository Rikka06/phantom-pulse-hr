import { memo, useState } from 'react';
import { Gamepad2, Layers, Sparkles, Tv } from 'lucide-react';
import type { HeartRateThemePlugin, ThemeCategory } from '../../core/types';

interface ThemeSwitcherTabProps {
  themes: readonly HeartRateThemePlugin[];
  activeThemeId: string | null;
  onSelectTheme: (id: string) => void;
}

type FilterMode = 'all' | ThemeCategory;

function DefaultThemePreview({
  accentColor,
  bgColor,
  name,
}: {
  accentColor: string;
  bgColor: string;
  name: string;
}) {
  return (
    <div
      className="theme-fallback-preview"
      style={{
        background: `radial-gradient(circle at 30% 30%, ${accentColor}33, ${bgColor} 78%)`,
      }}
    >
      <div
        className="theme-fallback-swatch"
        style={{
          borderColor: accentColor,
          boxShadow: `0 0 12px ${accentColor}55`,
        }}
      >
        <span style={{ color: accentColor }}>{name.slice(0, 2)}</span>
      </div>
    </div>
  );
}

export const ThemeSwitcherTab = memo(function ThemeSwitcherTab({
  themes,
  activeThemeId,
  onSelectTheme,
}: ThemeSwitcherTabProps) {
  const [filter, setFilter] = useState<FilterMode>('all');

  const gameCount = themes.filter((t) => t.category === 'game').length;
  const animeCount = themes.filter((t) => t.category === 'anime').length;

  const filteredThemes =
    filter === 'all' ? themes : themes.filter((t) => t.category === filter);

  if (themes.length === 0) {
    return (
      <div className="drawer-card empty-themes-card">
        <Layers size={24} />
        <h3>暂无已安装主题皮肤</h3>
        <p>
          插件自动扫描目录 <code>src/themes/*/index.&#123;ts,tsx&#125;</code>。
          只要放入符合 <code>HeartRateThemePlugin</code> 规范的皮肤文件夹，即可在此自动显示。
        </p>
      </div>
    );
  }

  return (
    <div className="drawer-section-stack">
      <div className="theme-filter-bar">
        <button
          type="button"
          className={filter === 'all' ? 'is-active' : ''}
          onClick={() => setFilter('all')}
        >
          <Sparkles size={13} />
          <span>全部 ({themes.length})</span>
        </button>
        <button
          type="button"
          className={filter === 'game' ? 'is-active' : ''}
          onClick={() => setFilter('game')}
        >
          <Gamepad2 size={13} />
          <span>游戏 ({gameCount})</span>
        </button>
        <button
          type="button"
          className={filter === 'anime' ? 'is-active' : ''}
          onClick={() => setFilter('anime')}
        >
          <Tv size={13} />
          <span>动漫 ({animeCount})</span>
        </button>
      </div>

      <p className="theme-kbd-hint">提示：可使用键盘 ← / → 方向键快速切换主题</p>

      <div className="theme-card-grid" role="listbox" aria-label="心率主题列表">
        {filteredThemes.map((theme) => {
          const isActive = theme.id === activeThemeId;
          const Preview = theme.Preview;
          return (
            <button
              key={theme.id}
              type="button"
              role="option"
              aria-selected={isActive}
              className={`theme-card ${isActive ? 'is-active' : ''}`}
              style={{
                borderColor: isActive ? theme.accentColor : undefined,
                boxShadow: isActive ? `0 0 0 1px ${theme.accentColor}66` : undefined,
              }}
              onClick={() => onSelectTheme(theme.id)}
            >
              <div className="theme-card-preview-box">
                {Preview ? (
                  <Preview
                    accentColor={theme.accentColor}
                    bgColor={theme.bgColor}
                    isActive={isActive}
                  />
                ) : (
                  <DefaultThemePreview
                    accentColor={theme.accentColor}
                    bgColor={theme.bgColor}
                    name={theme.name}
                  />
                )}
                <span className="theme-cat-badge">
                  {theme.category === 'game' ? '游戏' : '动漫'}
                </span>
              </div>

              <div className="theme-card-info">
                <strong title={theme.name}>{theme.name}</strong>
                <span title={theme.subtitle}>{theme.subtitle}</span>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
});
