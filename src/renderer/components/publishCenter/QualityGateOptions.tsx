import type { Dispatch, ReactElement, SetStateAction } from 'react';
import type { PublishApiConfig } from '@shared/types';
import { Field } from '../ui/Field';
import { Input } from '../ui/Input';

export interface QualityGateOptionsProps {
  readonly pubConfig: PublishApiConfig;
  readonly setPubConfig: Dispatch<SetStateAction<PublishApiConfig>>;
}

export function QualityGateOptions({ pubConfig, setPubConfig }: QualityGateOptionsProps): ReactElement {
  return (
    <div className="p-3.5 rounded-xl bg-panel/70 border border-border space-y-3 text-xs">
      <h3 className="font-semibold text-slate-200">发布前质检门禁与排版规范</h3>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <Field label="单章最小发布字数门禁">
          <Input
            size="sm"
            type="number"
            min={0}
            max={10000}
            step={200}
            className="py-2 rounded-xl font-mono"
            value={pubConfig.minWordCountGate}
            onChange={(e) => setPubConfig((prev) => ({ ...prev, minWordCountGate: Number(e.target.value) }))}
          />
        </Field>
        <Field label="最大允许 AI 味风险分（超过预警）">
          <Input
            size="sm"
            type="number"
            min={10}
            max={100}
            step={5}
            className="py-2 rounded-xl font-mono"
            value={pubConfig.maxAiScoreGate}
            onChange={(e) => setPubConfig((prev) => ({ ...prev, maxAiScoreGate: Number(e.target.value) }))}
          />
        </Field>
      </div>
      <div className="flex flex-wrap items-center gap-4">
        <label className="inline-flex items-center gap-1.5 text-slate-300 cursor-pointer">
          <input
            type="checkbox"
            checked={pubConfig.autoCleanFormat}
            onChange={(e) => setPubConfig((prev) => ({ ...prev, autoCleanFormat: e.target.checked }))}
            className="accent-accent"
          />
          自动清洗 Markdown 符号与多余空行
        </label>
        <label className="inline-flex items-center gap-1.5 text-slate-300 cursor-pointer">
          <input
            type="checkbox"
            checked={pubConfig.indentParagraphs}
            onChange={(e) => setPubConfig((prev) => ({ ...prev, indentParagraphs: e.target.checked }))}
            className="accent-accent"
          />
          段首自动加两个全角空格
        </label>
      </div>
      <Field label="默认章末「作家的话」">
        <Input
          size="sm"
          className="py-2 rounded-xl"
          value={pubConfig.defaultAuthorNote}
          onChange={(e) => setPubConfig((prev) => ({ ...prev, defaultAuthorNote: e.target.value }))}
        />
      </Field>
    </div>
  );
}
