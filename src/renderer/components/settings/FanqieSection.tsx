import type { Dispatch, SetStateAction } from 'react';
import type { ReactElement } from 'react';
import { Info, Radar, RotateCcw } from 'lucide-react';
import { DEFAULT_FANQIE_CATEGORY_URL, DEFAULT_FANQIE_SEARCH_URL } from '@shared/constants';
import type { AppSettings } from '@shared/types';
import { URL_PLACEHOLDERS } from './settingsConstants';

export interface FanqieSectionProps {
  readonly draft: AppSettings;
  readonly setDraft: Dispatch<SetStateAction<AppSettings>>;
  readonly handleResetFanqieDefaults: () => void;
}

export function FanqieSection({
  draft,
  setDraft,
  handleResetFanqieDefaults,
}: FanqieSectionProps): ReactElement {
  return (
      <section className="bg-surface border border-border rounded-2xl p-5 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3.5 border-b border-border/80">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-accent/15 border border-accent/30 flex items-center justify-center shrink-0">
              <Radar className="w-4 h-4 text-accent" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-slate-100">番茄小说 API 抓取配置</h2>
              <p className="text-xs text-slate-400 mt-0.5">
                仅抓取公开榜单元数据，内置合规限频与离线快照降级机制。
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleResetFanqieDefaults}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-panel hover:bg-canvas text-slate-300 border border-border transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            恢复默认模板
          </button>
        </div>

        <div className="space-y-4">
          <div>
            <label
              className="block text-xs font-medium text-slate-300 mb-1.5"
              htmlFor="fanqie-api-template"
            >
              热榜接口 URL 模板
            </label>
            <input
              id="fanqie-api-template"
              type="text"
              value={draft.fanqie.rankingApiTemplate}
              onChange={(e) =>
                setDraft((prev) => ({
                  ...prev,
                  fanqie: { ...prev.fanqie, rankingApiTemplate: e.target.value },
                }))
              }
              className="w-full px-3.5 py-2.5 rounded-xl bg-panel border border-border text-xs font-mono text-slate-100 focus:outline-none focus:border-accent/70"
            />
            <div className="flex flex-wrap items-center gap-2 mt-2 text-[11px] text-slate-400">
              <span className="inline-flex items-center gap-1">
                <Info className="w-3 h-3 text-cyber" />
                支持占位符：
              </span>
              {URL_PLACEHOLDERS.map((item) => (
                <span
                  key={item.token}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-panel border border-border"
                >
                  <code className="font-mono text-cyber">{item.token}</code>
                  <span>{item.desc}</span>
                </span>
              ))}
            </div>
          </div>

          <div>
            <label
              className="block text-xs font-medium text-slate-300 mb-1.5"
              htmlFor="fanqie-category-template"
            >
              31 大分类子榜接口 URL 模板（支持 <code>{'{gender}'}</code> / <code>{'{categoryId}'}</code> / <code>{'{offset}'}</code> / <code>{'{limit}'}</code>）
            </label>
            <input
              id="fanqie-category-template"
              type="text"
              value={draft.fanqie.categoryApiTemplate ?? DEFAULT_FANQIE_CATEGORY_URL}
              onChange={(e) =>
                setDraft((prev) => ({
                  ...prev,
                  fanqie: { ...prev.fanqie, categoryApiTemplate: e.target.value },
                }))
              }
              className="w-full px-3.5 py-2.5 rounded-xl bg-panel border border-border text-xs font-mono text-slate-100 focus:outline-none focus:border-accent/70"
            />
          </div>

          <div>
            <label
              className="block text-xs font-medium text-slate-300 mb-1.5"
              htmlFor="fanqie-search-template"
            >
              公开搜书接口 URL 模板（支持 <code>{'{query}'}</code> / <code>{'{offset}'}</code> / <code>{'{limit}'}</code>）
            </label>
            <input
              id="fanqie-search-template"
              type="text"
              value={draft.fanqie.searchApiTemplate ?? DEFAULT_FANQIE_SEARCH_URL}
              onChange={(e) =>
                setDraft((prev) => ({
                  ...prev,
                  fanqie: { ...prev.fanqie, searchApiTemplate: e.target.value },
                }))
              }
              className="w-full px-3.5 py-2.5 rounded-xl bg-panel border border-border text-xs font-mono text-slate-100 focus:outline-none focus:border-accent/70"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-3.5 rounded-xl bg-panel/70 border border-border space-y-1.5">
              <label htmlFor="fanqie-timeout" className="block text-xs font-medium text-slate-300">
                抓取超时时间 (ms)
              </label>
              <input
                id="fanqie-timeout"
                type="number"
                min={2000}
                max={60000}
                step={500}
                value={draft.fanqie.timeoutMs}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    fanqie: { ...prev.fanqie, timeoutMs: Number(e.target.value) },
                  }))
                }
                className="w-full px-3 py-1.5 rounded-lg bg-surface border border-border text-sm font-mono tabular-nums text-slate-100 focus:outline-none focus:border-accent/70"
              />
            </div>

            <div className="p-3.5 rounded-xl bg-panel/70 border border-border space-y-1.5">
              <label htmlFor="fanqie-interval" className="block text-xs font-medium text-slate-300">
                最小请求间隔 (ms)
              </label>
              <input
                id="fanqie-interval"
                type="number"
                min={500}
                max={30000}
                step={100}
                value={draft.fanqie.minIntervalMs}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    fanqie: { ...prev.fanqie, minIntervalMs: Number(e.target.value) },
                  }))
                }
                className="w-full px-3 py-1.5 rounded-lg bg-surface border border-border text-sm font-mono tabular-nums text-slate-100 focus:outline-none focus:border-accent/70"
              />
            </div>
          </div>

          <label className="flex items-center justify-between gap-4 p-3.5 rounded-xl bg-panel/70 border border-border cursor-pointer select-none">
            <div>
              <span className="block text-xs font-semibold text-slate-200">
                启用离线热榜快照降级
              </span>
              <span className="block text-[11px] text-slate-400 mt-0.5">
                当远端榜单接口超时、限流或断网时，平滑切换至内置高热度参考榜单并标注来源。
              </span>
            </div>
            <input
              type="checkbox"
              checked={draft.fanqie.enableOfflineFallback}
              onChange={(e) =>
                setDraft((prev) => ({
                  ...prev,
                  fanqie: { ...prev.fanqie, enableOfflineFallback: e.target.checked },
                }))
              }
              className="sr-only"
            />
            <span
              className={`w-10 h-5 rounded-full transition-colors flex items-center px-0.5 shrink-0 ${
                draft.fanqie.enableOfflineFallback ? 'bg-accent' : 'bg-slate-600'
              }`}
            >
              <span
                className={`w-4 h-4 rounded-full bg-canvas transition-transform ${
                  draft.fanqie.enableOfflineFallback ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </span>
          </label>
        </div>
      </section>
  );
}
