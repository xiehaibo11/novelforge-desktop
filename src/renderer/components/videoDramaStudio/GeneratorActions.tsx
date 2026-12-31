import type { ReactElement } from 'react';
import { Rocket, Square, Wand2, RefreshCw } from 'lucide-react';
import { COMFYUI_WORKFLOW_PRESETS } from '@shared/comfyuiPresets';
import type { ComfyUiConfig, DramaEpisode, DramaRenderEngine, VideoPipelineProgressEvent } from '@shared/types';
import { Button } from '@renderer/components/ui/Button';
import { Progress } from '@renderer/components/ui/Progress';
import { Spinner } from '@renderer/components/ui/Spinner';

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
          <Button variant="primary" size="lg" disabled={busy} onClick={() => void handleRunOneClick(false)} className="rounded-xl font-bold shadow-md shadow-accent/20">
            {runningPipeline ? <Spinner className="w-4 h-4" /> : <Rocket className="w-4 h-4" />}
            一键生成新短剧成片（拆镜 → 渲染 → 配音字幕合成 MP4）
          </Button>

          <Button variant="tinted" tone="cyber" size="lg" disabled={busy} onClick={() => void handleGenerateStoryboardOnly()} className="rounded-xl font-semibold">
            {generatingStoryboard ? <Spinner /> : <Wand2 className="w-3.5 h-3.5" />}
            仅先生成分镜脚本
          </Button>

          {activeEpisode && (
            <Button
              variant="secondary"
              size="lg"
              disabled={busy}
              title="按当前右侧/下方已编辑的分镜全部重渲染并合成新 MP4"
              onClick={() => void handleRunOneClick(true)}
              className="rounded-xl font-semibold"
            >
              <RefreshCw className="w-3.5 h-3.5 text-accent" />
              按当前分镜一键出片
            </Button>
          )}

          {runningPipeline && (
            <Button variant="danger" size="lg" onClick={() => void handleCancelJob()} className="rounded-xl font-semibold">
              <Square className="w-3.5 h-3.5" />
              中止任务
            </Button>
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
            <span className="inline-flex items-center gap-1.5 font-semibold text-cyber-ink">
              <Spinner />
              {progress.message}
            </span>
            <span className="font-mono tabular-nums text-slate-300 font-semibold">{progress.percent}%</span>
          </div>
          <Progress value={Math.max(4, Math.min(100, progress.percent))} label={progress.message} tone="cyber" className="h-2" />
        </div>
      )}
    </>
  );
}
