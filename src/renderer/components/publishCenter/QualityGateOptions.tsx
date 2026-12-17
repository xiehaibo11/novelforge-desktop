import type { Dispatch, ReactElement, SetStateAction } from 'react';
import type { PublishApiConfig } from '@shared/types';

export interface QualityGateOptionsProps {
  readonly pubConfig: PublishApiConfig;
  readonly setPubConfig: Dispatch<SetStateAction<PublishApiConfig>>;
}

export function QualityGateOptions({ pubConfig, setPubConfig }: QualityGateOptionsProps): ReactElement {
  return (
    <div className="p-3.5 rounded-xl bg-panel/70 border border-border space-y-3 text-xs">
      <h3 className="font-semibold text-slate-200">发布前质检门禁与排版规范</h3>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="block text-slate-400 mb-1">单章最小发布字数门禁</label>
          <input
            type="number"
            min={0}
            max={10000}
            step={200}
            value={pubConfig.minWordCountGate}
            onChange={(e) =>
              setPubConfig((prev) => ({
                ...prev,
                minWordCountGate: Number(e.target.value),
              }))
            }
            className="w-full px-3 py-1.5 rounded-lg bg-surface border border-border text-slate-100 font-mono"
          />
        </div>
        <div>
          <label className="block text-slate-400 mb-1">最大允许 AI 味风险分（超过预警）</label>
          <input
            type="number"
            min={10}
            max={100}
            step={5}
            value={pubConfig.maxAiScoreGate}
            onChange={(e) =>
              setPubConfig((prev) => ({
                ...prev,
                maxAiScoreGate: Number(e.target.value),
              }))
            }
            className="w-full px-3 py-1.5 rounded-lg bg-surface border border-border text-slate-100 font-mono"
          />
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-4">
        <label className="inline-flex items-center gap-1.5 text-slate-300 cursor-pointer">
          <input
            type="checkbox"
            checked={pubConfig.autoCleanFormat}
            onChange={(e) =>
              setPubConfig((prev) => ({ ...prev, autoCleanFormat: e.target.checked }))
            }
            className="accent-orange-500"
          />
          自动清洗 Markdown 符号与多余空行
        </label>
        <label className="inline-flex items-center gap-1.5 text-slate-300 cursor-pointer">
          <input
            type="checkbox"
            checked={pubConfig.indentParagraphs}
            onChange={(e) =>
              setPubConfig((prev) => ({ ...prev, indentParagraphs: e.target.checked }))
            }
            className="accent-orange-500"
          />
          段首自动加两个全角空格
        </label>
      </div>
      <div>
        <label className="block text-slate-400 mb-1">默认章末「作家的话」</label>
        <input
          type="text"
          value={pubConfig.defaultAuthorNote}
          onChange={(e) =>
            setPubConfig((prev) => ({ ...prev, defaultAuthorNote: e.target.value }))
          }
          className="w-full px-3 py-1.5 rounded-lg bg-surface border border-border text-slate-100"
        />
      </div>
    </div>
  );
}
