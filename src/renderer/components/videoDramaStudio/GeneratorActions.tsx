import type { ReactElement } from 'react';
import { Loader2, RefreshCw, Rocket, Square, Wand2 } from 'lucide-react';
import { COMFYUI_WORKFLOW_PRESETS } from '@shared/comfyuiPresets';
import type {
  ComfyUiConfig,
  DramaEpisode,
  DramaRenderEngine,
  VideoPipelineProgressEvent,
} from '@shared/types';

export interface GeneratorActionsProps {
  readonly busy: boolean;
  readonly runningPipeline: boolean;
  readonly generatingStoryboard: boolean;
  readonly activeEpisode: DramaEpisode | null;
  readonly handleRunOneClick: (useCurrentEpisode: boolean, engineOverride?: DramaRenderEngine) => Promise<void>;
  readonly handleGenerateStoryboardOnly: () => Promise<void>;
  readonly handleCancelJob: () => Promise<void>;
  readonly renderEngine: DramaRenderEngine;
  readonly comfyDraft: ComfyUiConfig;
  readonly composingVideo: boolean;
  readonly renderingShotId: string | null;
  readonly progress: VideoPipelineProgressEvent | null;
}

export function GeneratorActions({
  busy,
  runningPipeline,
  generatingStoryboard,
  activeEpisode,
  handleRunOneClick,
  handleGenerateStoryboardOnly,
  handleCancelJob,
  renderEngine,
  comfyDraft,
  composingVideo,
  renderingShotId,
  progress,
}: GeneratorActionsProps): ReactElement {
  return (
    <>
{/* Primary CTA Buttons */}
<div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-border/80">
  <div className="flex flex-wrap items-center gap-2">
    <button
      type="button"
      onClick={() => void handleRunOneClick(false)}
      disabled={busy}
      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold bg-accent hover:bg-orange-500 text-white shadow-md shadow-accent/20 transition-all disabled:opacity-55"
    >
      {runningPipeline ? (
        <Loader2 className="w-4 h-4 animate-spin" />
      ) : (
        <Rocket className="w-4 h-4" />
      )}
      一键生成新短剧成片（拆镜 → 渲染 → 配音字幕合成 MP4）
    </button>

    <button
      type="button"
      onClick={() => void handleGenerateStoryboardOnly()}
      disabled={busy}
      className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-semibold bg-panel hover:bg-canvas text-cyber border border-cyber/35 transition-colors disabled:opacity-50"
    >
      {generatingStoryboard ? (
        <Loader2 className="w-3.5 h-3.5 animate-spin" />
      ) : (
        <Wand2 className="w-3.5 h-3.5" />
      )}
      仅先生成分镜脚本
    </button>

    {activeEpisode && (
      <button
        type="button"
        onClick={() => void handleRunOneClick(true)}
        disabled={busy}
        title="按当前右侧/下方已编辑的分镜全部重渲染并合成新 MP4"
        className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-semibold bg-panel hover:bg-canvas text-slate-200 border border-border transition-colors disabled:opacity-50"
      >
        <RefreshCw className="w-3.5 h-3.5 text-accent" />
        按当前分镜一键出片
      </button>
    )}

    {runningPipeline && (
      <button
        type="button"
        onClick={() => void handleCancelJob()}
        className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-semibold bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 border border-rose-500/40 transition-colors"
      >
        <Square className="w-3.5 h-3.5" />
        中止任务
      </button>
    )}
  </div>

  <span className="text-[11px] text-slate-400">
    {renderEngine === 'comfyui'
      ? `工作流：${COMFYUI_WORKFLOW_PRESETS[comfyDraft.activePresetId].label}`
      : '本地故事板引擎无需 GPU，可 15 秒内直接输出带运镜+配音+字幕的可播放 MP4'}
  </span>
</div>

{/* Live Pipeline Progress Bar */}
{progress && (runningPipeline || composingVideo || renderingShotId) && (
  <div className="p-3 rounded-xl bg-panel border border-cyber/35 space-y-2">
    <div className="flex items-center justify-between gap-2 text-xs">
      <span className="inline-flex items-center gap-1.5 font-semibold text-cyber">
        <Loader2 className="w-3.5 h-3.5 animate-spin" />
        {progress.message}
      </span>
      <span className="font-mono tabular-nums text-slate-300 font-semibold">
        {progress.percent}%
      </span>
    </div>
    <div className="h-2 rounded-full bg-surface overflow-hidden">
      <div
        className="h-full bg-gradient-to-r from-cyber to-accent transition-all duration-300"
        style={{ width: `${Math.max(4, Math.min(100, progress.percent))}%` }}
      />
    </div>
  </div>
)}
    </>
  );
}
