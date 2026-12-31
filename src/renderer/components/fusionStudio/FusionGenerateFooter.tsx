import type { ReactElement } from 'react';
import type { FusionGenerationState } from './useFusionGeneration';
import type { FusionSelectionState } from './useFusionSelection';
import { Sparkles } from 'lucide-react';
import { Button } from '../ui/Button';
import { Spinner } from '../ui/Spinner';

export interface FusionGenerateFooterProps {
  readonly selection: FusionSelectionState;
  readonly generation: FusionGenerationState;
  readonly hasLlmConfigured: boolean;
}

export function FusionGenerateFooter({
  selection,
  generation,
  hasLlmConfigured,
}: FusionGenerateFooterProps): ReactElement {
  const { selectedIds } = selection;
  const { generating, handleGenerateFusion } = generation;
  return (
    <>
      {/* Generate CTA Footer */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <div className="text-xs text-slate-400">
          {!hasLlmConfigured ? (
            <span className="text-warning">
              还没接入 AI，融书由 AI 来做，请先到「主题与接口设置」里连接大模型
            </span>
          ) : selectedIds.length === 0 ? (
            <span className="text-warning">请在左侧至少勾选 1 本已拆书目</span>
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

        <Button
          variant="primary"
          size="lg"
          onClick={() => void handleGenerateFusion()}
          disabled={generating || selectedIds.length === 0}
          className="gap-2 px-5 py-2.5 shadow-sm shadow-accent/25"
        >
          {generating ? <Spinner className="w-4 h-4" /> : <Sparkles className="w-4 h-4" />}
          {generating ? '正在融书推演蓝图…' : '一键融书生成蓝图'}
        </Button>
      </div>
    </>
  );
}
