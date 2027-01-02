import type { ReactElement, Dispatch, SetStateAction } from 'react';
import { FusionChapterSettings } from './FusionChapterSettings';
import { FusionGeneMapping } from './FusionGeneMapping';
import { FusionGenerateFooter } from './FusionGenerateFooter';
import { FusionStylePicker } from './FusionStylePicker';
import { FusionWeightSliders } from './FusionWeightSliders';
import type { FusionNotify } from './constants';
import type { FusionConfigState } from './useFusionConfig';
import type { FusionGenerationState } from './useFusionGeneration';
import type { FusionSelectionState } from './useFusionSelection';
import type { TitleUniquenessState } from './useTitleUniquenessChecks';
import { DEFAULT_FUSION_WEIGHTS } from '@shared/constants';
import type { DeconstructedBook, NovelProject } from '@shared/types';
import { AlertCircle, BookMarked, GitMerge, RefreshCw, Sparkles } from 'lucide-react';
import { Button } from '../ui/Button';
import { cn } from '../ui/cn';

export interface FusionConfigPanelProps {
  readonly config: FusionConfigState;
  readonly selection: FusionSelectionState;
  readonly generation: FusionGenerationState;
  readonly titleChecks: TitleUniquenessState;
  readonly deconstructedBooks: DeconstructedBook[];
  readonly hasLlmConfigured: boolean;
  readonly project: NovelProject;
  readonly onNotify: FusionNotify;
  readonly setCompanionSeedDecon: Dispatch<SetStateAction<DeconstructedBook | null>>;
}

/** 右栏上半：融书方式、风格、细纲规模、权重和生成按钮 */
export function FusionConfigPanel({
  config,
  selection,
  generation,
  titleChecks,
  deconstructedBooks,
  hasLlmConfigured,
  project,
  onNotify,
  setCompanionSeedDecon,
}: FusionConfigPanelProps): ReactElement {
  const { setWeights, setGenreFocus, setChapterCount, fullBookReference, setFullBookReference, setReferenceBookId, setCustomChapterInput, sourceDrivenOnly, setSourceDrivenOnly, setFusionStyles, setStyleInput } = config;
  const { selectedIds, setElementMapping } = selection;
  const { setCustomCheckInput, setCustomCheckReport } = titleChecks;
  const { fusionError, setFusionError, handleGenerateFusion } = generation;
  return (
    <div className="bg-surface border border-border rounded-2xl p-4 sm:p-5 space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-border/80">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-cyber/15 border border-cyber/30 flex items-center justify-center">
            <GitMerge className="w-4 h-4 text-cyber-ink" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-slate-100">多书融合与自由风格配置</h2>
            <p className="text-xs text-slate-400">
              {sourceDrivenOnly
                ? '完全依据已勾选拆书内容与自由风格生成标题和蓝图（不限题材，自动全网查重）'
                : `结合当前项目设定（${project.title}）与已选拆书融合生成`}
            </p>
          </div>
        </div>

        {/* Local vs LLM toggle */}
        <div className="flex items-center gap-2">
          <Button
            size="xs"
            onClick={() => {
              setGenreFocus('auto');
              setFusionStyles([]);
              setStyleInput('');
              setElementMapping({});
              setFullBookReference(false);
              setReferenceBookId('');
              setChapterCount(3);
              setCustomChapterInput('');
              setWeights({ ...DEFAULT_FUSION_WEIGHTS });
              setSourceDrivenOnly(true);
              setFusionError(null);
              setCustomCheckInput('');
              setCustomCheckReport(null);
              onNotify('已清空上一轮融书题材、风格与槽位配置，可重新勾选新书融合', 'info');
            }}
            className="gap-1 text-slate-300"
            title="清空上一轮的题材、风格、权重与映射配置，防止旧设置带入新融书"
          >
            <RefreshCw className="w-3 h-3 text-slate-400" />
            重置配置
          </Button>
        </div>
      </div>

      {/* Single-Book Full-Reference OR Smart Companion Banner */}
      {selectedIds.length === 1 && (() => {
        const soloBook = deconstructedBooks.find((b) => b.id === selectedIds[0]);
        if (!soloBook) return null;
        const soloTotal = soloBook.sourceChapterCount ?? soloBook.sourceChapters?.length ?? 0;
        return (
          <div className="p-3.5 rounded-xl bg-accent/10 border border-accent/35 flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-0.5 min-w-0 flex-1">
              <div className="text-xs font-semibold text-accent-ink flex flex-wrap items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 shrink-0" />
                <span>
                  当前已选单书《{soloBook.title.replace(/^《|》$/g, '')}》
                  {soloTotal > 0 ? `（全书共 ${soloTotal} 章）` : ''}
                </span>
              </div>
              <p className="text-[11px] text-slate-400">
                {fullBookReference
                  ? '已启用「整书全章参考」：将直接按该书全部分卷与章节节奏生成同体量 100% 原创长篇蓝图，无需强行配第二本书。'
                  : '可直接开启「整书全章参考」以这一整本书为蓝本创作长篇，也可按需再勾选相近搭档进行多书融合。'}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <Button
                variant={fullBookReference ? 'primary' : 'tinted'}
                aria-pressed={fullBookReference}
                onClick={() => {
                  const next = !fullBookReference;
                  setFullBookReference(next);
                  setReferenceBookId(soloBook.id);
                  if (next && soloTotal >= 3) {
                    setChapterCount(Math.min(2000, soloTotal));
                  }
                }}
                className={cn(fullBookReference && 'bg-success dark:text-canvas')}
              >
                <BookMarked className="w-3.5 h-3.5" />
                {fullBookReference
                  ? `已启用整书参考${soloTotal > 0 ? ` (${soloTotal}章)` : ''}`
                  : `按整书全章参考${soloTotal > 0 ? ` (${soloTotal}章)` : ''}`}
              </Button>
              <Button variant="primary" onClick={() => setCompanionSeedDecon(soloBook)}>
                <GitMerge className="w-3.5 h-3.5" />
                找相近搭档
              </Button>
            </div>
          </div>
        );
      })()}

      {/* Source-driven toggle + Open-ended Style Selector */}
      <div className="space-y-3 p-3.5 rounded-xl bg-panel/60 border border-border">
        <FusionStylePicker config={config} />
        <FusionChapterSettings config={config} selection={selection} />
        <FusionGeneMapping deconstructedBooks={deconstructedBooks} selection={selection} />
      </div>

      <FusionWeightSliders config={config} />

      <FusionGenerateFooter selection={selection} generation={generation} hasLlmConfigured={hasLlmConfigured} />

      {fusionError && (
        <div className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-danger/10 border border-danger/30 text-danger text-xs">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{fusionError}</span>
          </div>
          <Button variant="danger" size="xs" onClick={() => void handleGenerateFusion()} className="gap-1 text-xs font-medium shrink-0">
            <RefreshCw className="w-3.5 h-3.5" />
            重试
          </Button>
        </div>
      )}
    </div>
  );
}
