import type { Dispatch, ReactElement, SetStateAction } from 'react';
import { Check, Moon, Palette, Sparkles, Sun, X } from 'lucide-react';
import { ACCENT_PRESETS, THEME_PRESETS } from '@shared/constants';
import type { AccentColorId, AppThemeId, AppearanceConfig } from '@shared/types';
import type { NavTab } from './appTypes';

export interface ThemeMenuProps {
  readonly themeMenuOpen: boolean;
  readonly setThemeMenuOpen: Dispatch<SetStateAction<boolean>>;
  readonly setProjectMenuOpen: Dispatch<SetStateAction<boolean>>;
  readonly setActiveTab: Dispatch<SetStateAction<NavTab>>;
  readonly activeThemePreset: (typeof THEME_PRESETS)[number];
  readonly activeAccentPreset: (typeof ACCENT_PRESETS)[number];
  readonly effectiveAccentHex: string;
  readonly currentThemeId: AppThemeId;
  readonly currentAccentId: AccentColorId;
  readonly handleQuickAppearanceChange: (patch: Partial<AppearanceConfig>) => Promise<void>;
}

export function ThemeMenu({
  themeMenuOpen,
  setThemeMenuOpen,
  setProjectMenuOpen,
  setActiveTab,
  activeThemePreset,
  activeAccentPreset,
  effectiveAccentHex,
  currentThemeId,
  currentAccentId,
  handleQuickAppearanceChange,
}: ThemeMenuProps): ReactElement {
  return (
    <>
          {/* Quick Theme & Accent Switcher */}
          <button
            type="button"
            onClick={() => {
              setThemeMenuOpen((prev) => !prev);
              setProjectMenuOpen(false);
            }}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
              themeMenuOpen
                ? 'bg-accent/15 text-accent border-accent/50'
                : 'bg-panel hover:bg-canvas text-slate-200 border-border'
            }`}
            title="切换界面浅色/护眼/深色主题与强调色"
          >
            <Palette className="w-3.5 h-3.5 text-accent shrink-0" />
            <span className="hidden sm:inline">{activeThemePreset.label}</span>
            <span
              className="w-2.5 h-2.5 rounded-full border border-border shrink-0"
              style={{ backgroundColor: effectiveAccentHex }}
            />
          </button>

          {themeMenuOpen && (
            <div className="absolute right-0 top-11 w-[360px] rounded-2xl bg-surface border border-border shadow-2xl p-4 space-y-3.5 z-50">
              <div className="flex items-center justify-between pb-2.5 border-b border-border/80">
                <div className="flex items-center gap-2">
                  <Palette className="w-4 h-4 text-accent" />
                  <span className="text-xs font-semibold text-slate-100">主题与配色方案</span>
                  <span className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-panel text-slate-400 border border-border">
                    {activeThemePreset.mode === 'light' ? '浅色护眼' : '深色模式'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setThemeMenuOpen(false)}
                  aria-label="关闭主题选择"
                  className="p-0.5 text-slate-400 hover:text-slate-100"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* 6 Themes Grid */}
              <div className="space-y-2">
                <span className="block text-[11px] font-medium text-slate-400">
                  界面底色主题（4 款浅色护眼 · 2 款深色）
                </span>
                <div className="grid grid-cols-2 gap-2">
                  {THEME_PRESETS.map((preset) => {
                    const selected = preset.id === currentThemeId;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => void handleQuickAppearanceChange({ theme: preset.id })}
                        className={`p-2 rounded-xl border text-left transition-all ${
                          selected
                            ? 'bg-accent/10 border-accent shadow-sm'
                            : 'bg-panel/60 border-border hover:border-slate-500'
                        }`}
                      >
                        {/* Mini UI Preview Bar */}
                        <div
                          className="h-7 rounded-lg p-1.5 flex items-center justify-between border border-black/10 mb-1.5"
                          style={{ backgroundColor: preset.canvasHex }}
                        >
                          <div
                            className="h-full w-14 rounded-md border border-black/5 flex items-center gap-1 px-1"
                            style={{ backgroundColor: preset.surfaceHex }}
                          >
                            <span
                              className="w-2 h-2 rounded-full shrink-0"
                              style={{ backgroundColor: preset.accentHex }}
                            />
                            <span
                              className="w-2 h-2 rounded-full shrink-0"
                              style={{ backgroundColor: preset.cyberHex }}
                            />
                          </div>
                          {preset.mode === 'light' ? (
                            <Sun className="w-3 h-3 text-amber-500 shrink-0" />
                          ) : (
                            <Moon className="w-3 h-3 text-sky-300 shrink-0" />
                          )}
                        </div>
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-xs font-semibold text-slate-100 truncate">
                            {preset.label}
                          </span>
                          {selected && <Check className="w-3.5 h-3.5 text-accent shrink-0" />}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 7 Accent Chips */}
              <div className="space-y-2 pt-2 border-t border-border/80">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-medium text-slate-400">主强调色搭配</span>
                  <span className="text-[11px] font-semibold text-accent">
                    {activeAccentPreset.label}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-1.5">
                  {ACCENT_PRESETS.map((item) => {
                    const selected = item.id === currentAccentId;
                    const swatchColor =
                      item.id === 'theme-default' ? activeThemePreset.accentHex : item.hex;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => void handleQuickAppearanceChange({ accent: item.id })}
                        title={item.label}
                        aria-label={`选择强调色：${item.label}`}
                        className={`relative w-8 h-8 rounded-full flex items-center justify-center border-2 transition-transform hover:scale-105 ${
                          selected
                            ? 'border-slate-100 ring-2 ring-accent/40 scale-105'
                            : 'border-border'
                        }`}
                        style={{ backgroundColor: swatchColor }}
                      >
                        {selected ? (
                          <Check className="w-3.5 h-3.5 text-white drop-shadow" />
                        ) : item.id === 'theme-default' ? (
                          <Sparkles className="w-3 h-3 text-white/90 drop-shadow" />
                        ) : null}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="pt-2 border-t border-border/80 flex items-center justify-between text-[11px] text-slate-400">
                <span>实时切换并自动保存</span>
                <button
                  type="button"
                  onClick={() => {
                    setThemeMenuOpen(false);
                    setActiveTab('settings');
                  }}
                  className="text-cyber hover:underline font-medium"
                >
                  前往外观设置 →
                </button>
              </div>
            </div>
          )}
    </>
  );
}
