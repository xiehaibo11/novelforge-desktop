import type { ReactElement } from 'react';
import { Check, Moon, Palette, RotateCcw, Sparkles, Sun } from 'lucide-react';
import { ACCENT_PRESETS, THEME_PRESETS } from '@shared/constants';
import type { ThemePresetMeta } from '@shared/constants';
import type { AccentColorId, AppThemeId, AppearanceConfig } from '@shared/types';
import type { SettingsNotify } from './settingsTypes';

export interface AppearanceSectionProps {
  readonly currentThemeId: AppThemeId;
  readonly currentAccentId: AccentColorId;
  readonly currentThemeMeta: ThemePresetMeta;
  readonly onQuickAppearanceChange: (patch: Partial<AppearanceConfig>) => Promise<void>;
  readonly onNotify: SettingsNotify;
}

export function AppearanceSection({
  currentThemeId,
  currentAccentId,
  currentThemeMeta,
  onQuickAppearanceChange,
  onNotify,
}: AppearanceSectionProps): ReactElement {
  return (
      <section className="bg-surface border border-border rounded-2xl p-5 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3 pb-3.5 border-b border-border/80">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-accent/15 border border-accent/30 flex items-center justify-center shrink-0">
              <Palette className="w-4 h-4 text-accent" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-slate-100">
                外观与主题配色（即时切换 · 自动保存）
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                内置 4 款护眼浅色与 2 款深色主题，并支持 7 种主强调色自由组合；也可随时从顶部栏快速切换。
              </p>
            </div>
          </div>

          {(currentThemeId !== 'daylight' || currentAccentId !== 'theme-default') && (
            <button
              type="button"
              onClick={() => {
                void onQuickAppearanceChange({ theme: 'daylight', accent: 'theme-default' });
                onNotify('已恢复默认「晴空白昼」浅色主题', 'info');
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-panel hover:bg-canvas text-slate-300 border border-border transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              恢复默认浅色
            </button>
          )}
        </div>

        {/* 6 Theme Cards */}
        <div className="space-y-2.5">
          <span className="block text-xs font-medium text-slate-300">选择界面主题背景</span>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {THEME_PRESETS.map((preset) => {
              const selected = preset.id === currentThemeId;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => {
                    void onQuickAppearanceChange({ theme: preset.id });
                    onNotify(`已切换至「${preset.label}」主题`, 'success');
                  }}
                  className={`group p-3 rounded-xl border text-left transition-all ${
                    selected
                      ? 'bg-accent/10 border-accent shadow-sm ring-1 ring-accent/30'
                      : 'bg-panel/60 border-border hover:border-slate-500'
                  }`}
                >
                  {/* Mini Desktop UI Wireframe Preview */}
                  <div
                    className="h-16 rounded-lg border border-black/10 p-2 flex gap-2 mb-2.5 overflow-hidden"
                    style={{ backgroundColor: preset.canvasHex }}
                  >
                    {/* Mini Sidebar */}
                    <div
                      className="w-10 rounded-md p-1.5 flex flex-col gap-1 border border-black/5 shrink-0"
                      style={{ backgroundColor: preset.surfaceHex }}
                    >
                      <span
                        className="h-1.5 w-full rounded-full"
                        style={{ backgroundColor: preset.accentHex }}
                      />
                      <span
                        className={`h-1.5 w-4/5 rounded-full opacity-35 ${
                          preset.mode === 'light' ? 'bg-slate-600' : 'bg-slate-300'
                        }`}
                      />
                      <span
                        className={`h-1.5 w-3/5 rounded-full opacity-25 ${
                          preset.mode === 'light' ? 'bg-slate-600' : 'bg-slate-300'
                        }`}
                      />
                    </div>
                    {/* Mini Workspace Cards */}
                    <div className="flex-1 flex flex-col gap-1.5 min-w-0">
                      <div
                        className="flex-1 rounded-md p-1.5 border border-black/5 flex items-center justify-between"
                        style={{ backgroundColor: preset.surfaceHex }}
                      >
                        <div className="flex items-center gap-1">
                          <span
                            className="w-2.5 h-2.5 rounded-full"
                            style={{ backgroundColor: preset.accentHex }}
                          />
                          <span
                            className="w-2.5 h-2.5 rounded-full"
                            style={{ backgroundColor: preset.cyberHex }}
                          />
                        </div>
                        <span
                          className="h-2.5 w-8 rounded-full"
                          style={{ backgroundColor: preset.accentHex }}
                        />
                      </div>
                      <div
                        className="h-3.5 rounded-md border border-black/5"
                        style={{ backgroundColor: preset.panelHex }}
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="text-xs font-semibold text-slate-100 truncate">
                        {preset.label}
                      </span>
                      <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[10px] font-medium bg-surface text-slate-400 border border-border shrink-0">
                        {preset.mode === 'light' ? (
                          <>
                            <Sun className="w-2.5 h-2.5 text-amber-500" />
                            浅色
                          </>
                        ) : (
                          <>
                            <Moon className="w-2.5 h-2.5 text-sky-400" />
                            深色
                          </>
                        )}
                      </span>
                    </div>
                    {selected && (
                      <span className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-accent shrink-0">
                        <Check className="w-3.5 h-3.5" />
                        启用中
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-400 mt-1 leading-relaxed">{preset.desc}</p>
                </button>
              );
            })}
          </div>
        </div>

        {/* 7 Accent Color Overrides */}
        <div className="space-y-2.5 pt-2 border-t border-border/70">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-300">
              主强调色自定义（按钮、高亮边框与选中态）
            </span>
            <span className="text-[11px] text-slate-400">
              当前主题默认色：
              <span className="font-mono ml-1 text-slate-200">{currentThemeMeta.accentHex}</span>
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            {ACCENT_PRESETS.map((item) => {
              const selected = item.id === currentAccentId;
              const dotHex =
                item.id === 'theme-default' ? currentThemeMeta.accentHex : item.hex;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    void onQuickAppearanceChange({ accent: item.id });
                    onNotify(`已应用强调色：${item.label}`, 'success');
                  }}
                  className={`inline-flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold border transition-all ${
                    selected
                      ? 'bg-accent/15 text-accent border-accent/60 shadow-sm'
                      : 'bg-panel text-slate-300 border-border hover:border-slate-500'
                  }`}
                >
                  <span
                    className="w-3.5 h-3.5 rounded-full flex items-center justify-center border border-black/15 shrink-0"
                    style={{ backgroundColor: dotHex }}
                  >
                    {selected ? (
                      <Check className="w-2.5 h-2.5 text-white" />
                    ) : item.id === 'theme-default' ? (
                      <Sparkles className="w-2 h-2 text-white" />
                    ) : null}
                  </span>
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </section>
  );
}
