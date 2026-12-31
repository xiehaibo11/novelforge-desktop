import type { Dispatch, SetStateAction } from 'react';
import type { ReactElement } from 'react';
import { Info, Radar, RotateCcw } from 'lucide-react';
import { DEFAULT_FANQIE_CATEGORY_URL, DEFAULT_FANQIE_SEARCH_URL } from '@shared/constants';
import type { AppSettings } from '@shared/types';
import { Button } from '../ui/Button';
import { Field } from '../ui/Field';
import { Input } from '../ui/Input';
import { Switch } from '../ui/Switch';
import { URL_PLACEHOLDERS } from './settingsConstants';

export interface FanqieSectionProps {
  readonly draft: AppSettings;
  readonly setDraft: Dispatch<SetStateAction<AppSettings>>;
  readonly handleResetFanqieDefaults: () => void;
}

const NUMBER_BOX = 'p-3.5 rounded-xl bg-panel/70 border border-border';
const NUMBER_INPUT = 'bg-surface text-sm font-mono tabular-nums';

export function FanqieSection({
  draft,
  setDraft,
  handleResetFanqieDefaults,
}: FanqieSectionProps): ReactElement {
  const patchFanqie = (patch: Partial<AppSettings['fanqie']>): void =>
    setDraft((prev) => ({ ...prev, fanqie: { ...prev.fanqie, ...patch } }));

  return (
    <section className="bg-surface border border-border rounded-2xl p-5 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3.5 border-b border-border/80">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-accent/15 border border-accent/30 flex items-center justify-center shrink-0">
            <Radar className="w-4 h-4 text-accent-ink" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-slate-100">番茄小说 API 抓取配置</h2>
            <p className="text-xs text-slate-400 mt-0.5">
              仅抓取公开榜单元数据，内置合规限频与离线快照降级机制。
            </p>
          </div>
        </div>

        <Button onClick={handleResetFanqieDefaults} className="text-slate-300">
          <RotateCcw className="w-3.5 h-3.5" />
          恢复默认模板
        </Button>
      </div>

      <div className="space-y-4">
        <Field label="热榜接口 URL 模板" id="fanqie-api-template">
          <Input
            value={draft.fanqie.rankingApiTemplate}
            onChange={(e) => patchFanqie({ rankingApiTemplate: e.target.value })}
            className="text-xs font-mono"
          />
          <div className="flex flex-wrap items-center gap-2 pt-0.5 text-[11px] text-slate-400">
            <span className="inline-flex items-center gap-1">
              <Info className="w-3 h-3 text-cyber-ink" />
              支持占位符：
            </span>
            {URL_PLACEHOLDERS.map((item) => (
              <span
                key={item.token}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-panel border border-border"
              >
                <code className="font-mono text-cyber-ink">{item.token}</code>
                <span>{item.desc}</span>
              </span>
            ))}
          </div>
        </Field>

        <Field
          id="fanqie-category-template"
          label={
            <>
              31 大分类子榜接口 URL 模板（支持 <code>{'{gender}'}</code> / <code>{'{categoryId}'}</code> / <code>{'{offset}'}</code> / <code>{'{limit}'}</code>）
            </>
          }
        >
          <Input
            value={draft.fanqie.categoryApiTemplate ?? DEFAULT_FANQIE_CATEGORY_URL}
            onChange={(e) => patchFanqie({ categoryApiTemplate: e.target.value })}
            className="text-xs font-mono"
          />
        </Field>

        <Field
          id="fanqie-search-template"
          label={
            <>
              公开搜书接口 URL 模板（支持 <code>{'{query}'}</code> / <code>{'{offset}'}</code> / <code>{'{limit}'}</code>）
            </>
          }
        >
          <Input
            value={draft.fanqie.searchApiTemplate ?? DEFAULT_FANQIE_SEARCH_URL}
            onChange={(e) => patchFanqie({ searchApiTemplate: e.target.value })}
            className="text-xs font-mono"
          />
        </Field>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Field label="抓取超时时间 (ms)" id="fanqie-timeout" className={NUMBER_BOX}>
            <Input
              type="number"
              size="sm"
              min={2000}
              max={60000}
              step={500}
              value={draft.fanqie.timeoutMs}
              onChange={(e) => patchFanqie({ timeoutMs: Number(e.target.value) })}
              className={NUMBER_INPUT}
            />
          </Field>

          <Field label="最小请求间隔 (ms)" id="fanqie-interval" className={NUMBER_BOX}>
            <Input
              type="number"
              size="sm"
              min={500}
              max={30000}
              step={100}
              value={draft.fanqie.minIntervalMs}
              onChange={(e) => patchFanqie({ minIntervalMs: Number(e.target.value) })}
              className={NUMBER_INPUT}
            />
          </Field>
        </div>

        <label className="flex items-center justify-between gap-4 p-3.5 rounded-xl bg-panel/70 border border-border cursor-pointer select-none">
          <div>
            <span className="block text-xs font-semibold text-slate-200">启用离线热榜快照降级</span>
            <span className="block text-[11px] text-slate-400 mt-0.5">
              当远端榜单接口超时、限流或断网时，平滑切换至内置高热度参考榜单并标注来源。
            </span>
          </div>
          <Switch
            checked={draft.fanqie.enableOfflineFallback}
            onCheckedChange={(checked) => patchFanqie({ enableOfflineFallback: checked })}
          />
        </label>
      </div>
    </section>
  );
}
