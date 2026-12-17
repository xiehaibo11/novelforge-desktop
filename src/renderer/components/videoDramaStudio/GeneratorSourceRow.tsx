import type { Dispatch, ReactElement, SetStateAction } from 'react';
import { Cpu, Sparkles } from 'lucide-react';
import type { ChapterItem, DramaRenderEngine } from '@shared/types';
import type { SourceMode } from './constants';

export interface GeneratorSourceRowProps {
  readonly sourceMode: SourceMode;
  readonly setSourceMode: Dispatch<SetStateAction<SourceMode>>;
  readonly selectedChapterId: string;
  readonly setSelectedChapterId: Dispatch<SetStateAction<string>>;
  readonly chapters: ChapterItem[];
  readonly renderEngine: DramaRenderEngine;
  readonly setRenderEngine: Dispatch<SetStateAction<DramaRenderEngine>>;
}

export function GeneratorSourceRow({
  sourceMode,
  setSourceMode,
  selectedChapterId,
  setSelectedChapterId,
  chapters,
  renderEngine,
  setRenderEngine,
}: GeneratorSourceRowProps): ReactElement {
  return (
  <div className="flex flex-wrap items-center justify-between gap-3">
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-xs font-semibold text-slate-200">剧本来源：</span>
      <div className="inline-flex rounded-xl bg-panel border border-border p-0.5 text-xs">
        <button
          type="button"
          onClick={() => setSourceMode('chapter')}
          className={`px-3 py-1 rounded-lg font-medium transition-colors ${
            sourceMode === 'chapter'
              ? 'bg-accent text-white'
              : 'text-slate-400 hover:text-slate-100'
          }`}
        >
          从小说章节导入
        </button>
        <button
          type="button"
          onClick={() => setSourceMode('custom')}
          className={`px-3 py-1 rounded-lg font-medium transition-colors ${
            sourceMode === 'custom'
              ? 'bg-accent text-white'
              : 'text-slate-400 hover:text-slate-100'
          }`}
        >
          粘贴自定义剧本
        </button>
      </div>

      {sourceMode === 'chapter' && (
        <select
          value={selectedChapterId}
          onChange={(e) => setSelectedChapterId(e.target.value)}
          className="px-3 py-1.5 rounded-xl bg-panel border border-border text-xs text-slate-100 max-w-[360px]"
        >
          {chapters.length === 0 ? (
            <option value="">（当前项目暂无章节，可切自定义剧本）</option>
          ) : (
            chapters.map((ch) => (
              <option key={ch.id} value={ch.id}>
                第{ch.chapterNo}章：{ch.title.replace(/^第\d+章[：:\s]*/, '')}（
                {ch.content.replace(/\s+/g, '').length}字）
              </option>
            ))
          )}
        </select>
      )}
    </div>

    {/* Render Engine Switcher */}
    <div className="flex flex-wrap items-center gap-2 text-xs">
      <span className="text-slate-400 font-medium">画面渲染引擎：</span>
      <div className="inline-flex rounded-xl bg-panel border border-border p-0.5">
        <button
          type="button"
          onClick={() => setRenderEngine('comfyui')}
          className={`inline-flex items-center gap-1 px-3 py-1 rounded-lg font-semibold transition-colors ${
            renderEngine === 'comfyui'
              ? 'bg-cyber text-white'
              : 'text-slate-400 hover:text-slate-100'
          }`}
        >
          <Cpu className="w-3.5 h-3.5" />
          ComfyUI 真实工作流
        </button>
        <button
          type="button"
          onClick={() => setRenderEngine('local-storyboard')}
          className={`inline-flex items-center gap-1 px-3 py-1 rounded-lg font-semibold transition-colors ${
            renderEngine === 'local-storyboard'
              ? 'bg-accent text-white'
              : 'text-slate-400 hover:text-slate-100'
          }`}
        >
          <Sparkles className="w-3.5 h-3.5" />
          本地故事板极速预览
        </button>
      </div>
    </div>
  </div>
  );
}
