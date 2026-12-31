import type { Dispatch, ReactElement, SetStateAction } from 'react';
import { Cpu, Sparkles } from 'lucide-react';
import type { ChapterItem, DramaRenderEngine } from '@shared/types';
import { SegmentedControl } from '@renderer/components/ui/SegmentedControl';
import { cn } from '@renderer/components/ui/cn';
import { inputVariants } from '@renderer/components/ui/Input';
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
        <SegmentedControl
          aria-label="剧本来源"
          size="sm"
          tone="accent"
          value={sourceMode}
          onValueChange={setSourceMode}
          options={[
            { value: 'chapter', label: '从小说章节导入' },
            { value: 'custom', label: '粘贴自定义剧本' },
          ]}
        />

        {sourceMode === 'chapter' && (
          <select
            aria-label="选择章节"
            value={selectedChapterId}
            onChange={(e) => setSelectedChapterId(e.target.value)}
            className={cn(inputVariants({ size: 'sm' }), 'w-auto max-w-[360px]')}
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
        <SegmentedControl
          aria-label="画面渲染引擎"
          size="sm"
          tone="cyber"
          value={renderEngine}
          onValueChange={setRenderEngine}
          options={[
            {
              value: 'comfyui',
              label: (
                <span className="inline-flex items-center gap-1">
                  <Cpu className="w-3.5 h-3.5" />
                  ComfyUI 真实工作流
                </span>
              ),
            },
            {
              value: 'local-storyboard',
              label: (
                <span className="inline-flex items-center gap-1">
                  <Sparkles className="w-3.5 h-3.5" />
                  本地故事板极速预览
                </span>
              ),
            },
          ]}
        />
      </div>
    </div>
  );
}
