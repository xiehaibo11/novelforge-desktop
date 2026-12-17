import type { ReactElement } from 'react';
import { Loader2, Plus, Sparkles, X } from 'lucide-react';
import { QUICK_KEYWORD_POOL } from './constants';
import type { TitleGeneration } from './useTitleGeneration';

export interface KeywordPanelProps {
  readonly hasLlmConfigured: boolean;
  readonly generation: TitleGeneration;
}

export function KeywordPanel({ hasLlmConfigured, generation }: KeywordPanelProps): ReactElement {
  const {
    useLlm,
    keywords,
    keywordInput,
    setKeywordInput,
    handleKeywordKeyDown,
    handleAddKeyword,
    handleRemoveKeyword,
    generating,
    handleGenerateTitles,
  } = generation;
  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium text-slate-300">核心爽点 / 玩梗关键词</span>
        {useLlm && !hasLlmConfigured && (
          <span className="text-xs text-amber-300">
            未配置 API Key，生成时将自动回退本地标题引擎
          </span>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2 p-2.5 rounded-xl bg-panel border border-border">
        {keywords.map((kw) => (
          <span
            key={kw}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium bg-cyber/15 text-sky-200 border border-cyber/30"
          >
            #{kw}
            <button
              type="button"
              onClick={() => handleRemoveKeyword(kw)}
              aria-label={`移除关键词 ${kw}`}
              className="text-sky-300/70 hover:text-white transition-colors"
            >
              <X className="w-3 h-3" />
            </button>
          </span>
        ))}
        <div className="flex items-center gap-1.5 flex-1 min-w-[160px]">
          <input
            type="text"
            value={keywordInput}
            onChange={(e) => setKeywordInput(e.target.value)}
            onKeyDown={handleKeywordKeyDown}
            placeholder="输入关键词按回车添加…"
            className="flex-1 bg-transparent text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none py-1 px-1"
          />
          <button
            type="button"
            onClick={() => handleAddKeyword()}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-medium bg-surface hover:bg-canvas text-slate-300 border border-border transition-colors"
          >
            <Plus className="w-3 h-3" />
            添加
          </button>
        </div>
      </div>

      {/* Quick keyword suggestions + Generate button */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-xs text-slate-500">快捷词：</span>
          {QUICK_KEYWORD_POOL.filter((item) => !keywords.includes(item)).map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => handleAddKeyword(item)}
              className="px-2 py-0.5 rounded-md text-xs bg-panel/70 hover:bg-panel text-slate-400 hover:text-slate-200 border border-border/70 transition-colors"
            >
              + {item}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => void handleGenerateTitles()}
          disabled={generating}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold bg-accent hover:bg-orange-500 text-white shadow-sm shadow-accent/25 transition-all disabled:opacity-60"
        >
          {generating ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Sparkles className="w-4 h-4" />
          )}
          {generating ? '正在孵化爆款书名…' : '生成爆款标题'}
        </button>
      </div>
    </div>
  );
}
