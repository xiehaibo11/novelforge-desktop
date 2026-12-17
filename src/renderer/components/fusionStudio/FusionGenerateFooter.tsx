import type { ReactElement } from 'react';
import type { FusionConfigState } from './useFusionConfig';
import type { FusionGenerationState } from './useFusionGeneration';
import type { FusionSelectionState } from './useFusionSelection';
import { Loader2, Sparkles } from 'lucide-react';

export interface FusionGenerateFooterProps {
  readonly config: FusionConfigState;
  readonly selection: FusionSelectionState;
  readonly generation: FusionGenerationState;
  readonly hasLlmConfigured: boolean;
}

export function FusionGenerateFooter({
  config,
  selection,
  generation,
  hasLlmConfigured,
}: FusionGenerateFooterProps): ReactElement {
  const { useLlm } = config;
  const { selectedIds } = selection;
  const { generating, handleGenerateFusion } = generation;
  return (
    <>
      {/* Generate CTA Footer */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <div className="text-xs text-slate-400">
          {useLlm && !hasLlmConfigured ? (
            <span className="text-amber-300">
              提示：尚未配置 LLM API Key，将自动回退本地融书引擎
            </span>
          ) : selectedIds.length === 0 ? (
            <span className="text-amber-300">请在左侧至少勾选 1 本已拆书目</span>
          ) : (
            <span>
              已就绪：将融合{' '}
              <strong className="font-mono tabular-nums text-slate-200">
                {selectedIds.length}
              </strong>{' '}
              本参考书的爆款结构基因
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={() => void handleGenerateFusion()}
          disabled={generating || selectedIds.length === 0}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold bg-accent hover:bg-orange-500 text-white shadow-sm shadow-accent/25 transition-all disabled:opacity-50"
        >
          {generating ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Sparkles className="w-4 h-4" />
          )}
          {generating ? '正在融书推演蓝图…' : '一键融书生成蓝图'}
        </button>
      </div>
    </>
  );
}
