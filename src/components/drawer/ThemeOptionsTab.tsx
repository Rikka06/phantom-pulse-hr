import { memo } from 'react';
import { RotateCcw, Sliders } from 'lucide-react';
import type {
  HeartRateThemePlugin,
  ThemeOptionsMap,
  ThemeOptionValue,
} from '../../core/types';

interface ThemeOptionsTabProps {
  activeTheme: HeartRateThemePlugin | undefined;
  values: ThemeOptionsMap;
  onSetOption: (key: string, value: ThemeOptionValue) => void;
  onResetOptions: () => void;
}

export const ThemeOptionsTab = memo(function ThemeOptionsTab({
  activeTheme,
  values,
  onSetOption,
  onResetOptions,
}: ThemeOptionsTabProps) {
  const optionDefs = activeTheme?.options ?? [];

  if (!activeTheme) {
    return (
      <div className="drawer-card empty-themes-card">
        <Sliders size={22} />
        <h3>未选择主题</h3>
        <p>选择任意主题皮肤后，可在此调整该主题专属 HUD 参数。</p>
      </div>
    );
  }

  return (
    <div className="drawer-section-stack">
      <div className="drawer-card">
        <div className="drawer-card-header">
          <div>
            <div className="drawer-card-title">
              <Sliders size={15} />
              <span>{activeTheme.name} · 专属设置</span>
            </div>
            <p className="drawer-helper-text">{activeTheme.description}</p>
          </div>
          {optionDefs.length > 0 && (
            <button
              type="button"
              className="shell-icon-btn"
              onClick={onResetOptions}
              title="恢复默认主题设置"
              aria-label="恢复默认主题设置"
            >
              <RotateCcw size={14} />
            </button>
          )}
        </div>

        {optionDefs.length === 0 ? (
          <p className="drawer-helper-text">
            当前主题已调校为开箱即用，暂无额外自定义参数。
          </p>
        ) : (
          <div className="theme-options-list">
            {optionDefs.map((opt) => {
              const currentVal = values[opt.key] ?? opt.defaultValue;

              if (opt.type === 'toggle') {
                return (
                  <label key={opt.key} className="shell-toggle-row">
                    <div>
                      <span>{opt.label}</span>
                      {opt.description && <small>{opt.description}</small>}
                    </div>
                    <input
                      type="checkbox"
                      checked={Boolean(currentVal)}
                      onChange={(e) => onSetOption(opt.key, e.target.checked)}
                    />
                  </label>
                );
              }

              if (opt.type === 'select') {
                return (
                  <div key={opt.key} className="theme-option-block">
                    <div className="theme-option-label-row">
                      <span>{opt.label}</span>
                    </div>
                    {opt.description && (
                      <small className="theme-option-desc">{opt.description}</small>
                    )}
                    <div className="segmented-control">
                      {opt.options.map((choice) => (
                        <button
                          key={choice.value}
                          type="button"
                          className={
                            String(currentVal) === choice.value ? 'is-active' : ''
                          }
                          onClick={() => onSetOption(opt.key, choice.value)}
                        >
                          {choice.label}
                        </button>
                      ))}
                    </div>
                  </div>
                );
              }

              return (
                <div key={opt.key} className="theme-option-block">
                  <div className="theme-option-label-row">
                    <span>{opt.label}</span>
                    <strong>
                      {Number(currentVal)}
                      {opt.unit ?? ''}
                    </strong>
                  </div>
                  {opt.description && (
                    <small className="theme-option-desc">{opt.description}</small>
                  )}
                  <input
                    type="range"
                    className="shell-range"
                    min={opt.min}
                    max={opt.max}
                    step={opt.step ?? 1}
                    value={Number(currentVal)}
                    aria-label={opt.label}
                    onChange={(e) => onSetOption(opt.key, Number(e.target.value))}
                  />
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
});
