import type { ReactElement } from 'react';
import { AlertCircle, Cpu, RefreshCw, Sparkles, Zap } from 'lucide-react';
import type { NovelProject, TitleIdea } from '@shared/types';
import { KeywordPanel } from './KeywordPanel';
import { TitleCandidateList } from './TitleCandidateList';
import type { TitleChecks } from './useTitleChecks';
import type { TitleGeneration } from './useTitleGeneration';

export interface TitleWorkshopPanelProps {
  readonly project: NovelProject;
  readonly hasLlmConfigured: boolean;
  readonly titleIdeas: TitleIdea[];
  readonly hasGeneratedTitles: boolean;
  readonly checks: TitleChecks;
  readonly generation: TitleGeneration;
}

export function TitleWorkshopPanel({
  project,
  hasLlmConfigured,
  titleIdeas,
  hasGeneratedTitles,
  checks,
  generation,
}: TitleWorkshopPanelProps): ReactElement {
  const { useLlm, setUseLlm, generateError, handleGenerateTitles } = generation;
  return (
    <section className="xl:col-span-7 bg-surface border border-border rounded-2xl p-5 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-border/80">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-cyber/15 border border-cyber/30 flex items-center justify-center">
            <Sparkles className="w-4 h-4 text-cyber" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-slate-100">爆款标题工坊</h2>
            <p className="text-xs text-slate-400">
              输入关键词触发番茄高转化标题公式，点击即可设为项目书名
            </p>
          </div>
        </div>

        {/* Local vs LLM toggle */}
        <div className="inline-flex items-center rounded-xl bg-panel border border-border p-1">
          <button
            type="button"
            onClick={() => setUseLlm(false)}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium transition-colors ${
              !useLlm ? 'bg-surface text-slate-100 shadow-sm' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Zap className="w-3.5 h-3.5 text-accent" />
            本地极速
          </button>
          <button
            type="button"
            onClick={() => setUseLlm(true)}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium transition-colors ${
              useLlm ? 'bg-surface text-cyber shadow-sm' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Cpu className="w-3.5 h-3.5" />
            LLM 增强
          </button>
        </div>
      </div>

      {/* Keyword Chips Input */}
      <KeywordPanel hasLlmConfigured={hasLlmConfigured} generation={generation} />
      {/* Error Banner */}
      {generateError && (
        <div className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-200 text-sm">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-400" />
            <span>{generateError}</span>
          </div>
          <button
            type="button"
            onClick={() => void handleGenerateTitles()}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium bg-rose-500/20 hover:bg-rose-500/30 text-rose-100 shrink-0"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            重试
          </button>
        </div>
      )}

      {/* Title Candidates */}
      <TitleCandidateList
        project={project}
        titleIdeas={titleIdeas}
        hasGeneratedTitles={hasGeneratedTitles}
        checks={checks}
        generation={generation}
      />
    </section>
  );
}
