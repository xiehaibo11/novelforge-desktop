import type { Dispatch, ReactElement, SetStateAction } from 'react';
import { Check } from 'lucide-react';
import { COMFYUI_WORKFLOW_PRESETS, DRAMA_TTS_VOICES } from '@shared/comfyuiPresets';
import type { ComfyUiConfig, ComfyUiHealthStatus } from '@shared/types';
import { Field } from '@renderer/components/ui/Field';
import { Input, inputVariants } from '@renderer/components/ui/Input';
import { ToggleChip } from '@renderer/components/ui/ToggleChip';
import { cn } from '@renderer/components/ui/cn';
import { PRESET_ORDER } from './constants';

export interface ComfyPresetPanelProps {
  readonly comfyDraft: ComfyUiConfig;
  readonly setComfyDraft: Dispatch<SetStateAction<ComfyUiConfig>>;
  readonly health: ComfyUiHealthStatus | null;
}

/** 内置工作流预设、模型与采样参数；预设顺序取自 constants 的 PRESET_ORDER。 */
export function ComfyPresetPanel({ comfyDraft, setComfyDraft, health }: ComfyPresetPanelProps): ReactElement {
  return (
    <section className="p-5 rounded-2xl bg-surface border border-border space-y-4">
      <div>
        <h2 className="text-sm font-bold text-slate-100">2. 选择 ComfyUI 短剧渲染工作流（内置 4 套 + 自定义 API JSON）</h2>
        <p className="text-xs text-slate-400 mt-0.5">
          根据你的显卡显存选择「分镜出图+运镜」或「Wan 2.2/2.1 视频直出」，也可以直接导入你自己调好的任意 ComfyUI 工作流 JSON。
        </p>
      </div>

      {/* 预设卡片是大块的说明卡，不是小标签，保留原生按钮 */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
        {PRESET_ORDER.map((pid) => {
          const meta = COMFYUI_WORKFLOW_PRESETS[pid];
          const selected = comfyDraft.activePresetId === pid;
          return (
            <button
              key={pid}
              type="button"
              aria-pressed={selected}
              onClick={() => setComfyDraft((prev) => ({ ...prev, activePresetId: pid }))}
              className={cn(
                'p-3.5 rounded-xl border text-left space-y-1.5 transition-all',
                selected ? 'bg-accent/12 border-accent shadow-sm' : 'bg-panel/70 border-border hover:border-slate-500',
              )}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-100">{meta.label}</span>
                {selected && <Check className="w-4 h-4 text-accent shrink-0" />}
              </div>
              <div className="text-[10px] font-mono text-cyber-ink">{meta.vramHint}</div>
              <p className="text-[11px] text-slate-400 leading-relaxed">{meta.description}</p>
              <div className="text-[10px] text-slate-500 pt-1">推荐模型：{meta.recommendedModels}</div>
            </button>
          );
        })}
      </div>

      {/* Model Selection & Sampler Parameters */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-border/80">
        <Field label="Checkpoint 模型名（分镜/漫剧模式使用）">
          <Input
            size="sm"
            className="font-mono"
            value={comfyDraft.checkpointName}
            onChange={(e) => setComfyDraft((prev) => ({ ...prev, checkpointName: e.target.value }))}
            placeholder="sd_xl_base_1.0.safetensors"
          />
          {health && health.availableCheckpoints.length > 0 && (
            <div className="flex flex-wrap gap-1 pt-0.5">
              {health.availableCheckpoints.slice(0, 6).map((ckpt) => (
                <ToggleChip
                  key={ckpt}
                  size="sm"
                  selected={comfyDraft.checkpointName === ckpt}
                  onClick={() => setComfyDraft((prev) => ({ ...prev, checkpointName: ckpt }))}
                  className="font-mono truncate max-w-[220px]"
                >
                  {ckpt}
                </ToggleChip>
              ))}
            </div>
          )}
        </Field>

        <Field label="Wan / Flux UNET 模型名（Wan T2V / I2V 模式使用）">
          <Input
            size="sm"
            className="font-mono"
            value={comfyDraft.unetName}
            onChange={(e) => setComfyDraft((prev) => ({ ...prev, unetName: e.target.value }))}
            placeholder="wan2.1_t2v_1.3B_fp16.safetensors"
          />
          {health && health.availableUnets.length > 0 && (
            <div className="flex flex-wrap gap-1 pt-0.5">
              {health.availableUnets.slice(0, 6).map((unet) => (
                <ToggleChip
                  key={unet}
                  size="sm"
                  tone="accent"
                  selected={comfyDraft.unetName === unet}
                  onClick={() => setComfyDraft((prev) => ({ ...prev, unetName: unet }))}
                  className="font-mono truncate max-w-[220px]"
                >
                  {unet}
                </ToggleChip>
              ))}
            </div>
          )}
        </Field>
      </div>

      {/* Numeric Parameters & TTS Voice */}
      <div className="grid grid-cols-2 md:grid-cols-6 gap-3">
        <Field label="采样步数 Steps">
          <Input
            size="xs"
            type="number"
            min={4}
            max={80}
            className="font-mono"
            value={comfyDraft.steps}
            onChange={(e) => setComfyDraft((prev) => ({ ...prev, steps: Number(e.target.value) || 20 }))}
          />
        </Field>
        <Field label="引导强度 CFG">
          <Input
            size="xs"
            type="number"
            step={0.5}
            min={1}
            max={20}
            className="font-mono"
            value={comfyDraft.cfg}
            onChange={(e) => setComfyDraft((prev) => ({ ...prev, cfg: Number(e.target.value) || 7 }))}
          />
        </Field>
        <Field label="帧率 FPS">
          <Input
            size="xs"
            type="number"
            min={12}
            max={30}
            className="font-mono"
            value={comfyDraft.fps}
            onChange={(e) => setComfyDraft((prev) => ({ ...prev, fps: Number(e.target.value) || 24 }))}
          />
        </Field>
        <Field label="Wan 视频帧数">
          <Input
            size="xs"
            type="number"
            min={17}
            max={161}
            step={4}
            className="font-mono"
            value={comfyDraft.videoFrames}
            onChange={(e) => setComfyDraft((prev) => ({ ...prev, videoFrames: Number(e.target.value) || 49 }))}
          />
        </Field>
        <Field label="中文短剧配音音色（macOS 原生 TTS）" className="md:col-span-2">
          <select
            value={comfyDraft.ttsVoice}
            onChange={(e) => setComfyDraft((prev) => ({ ...prev, ttsVoice: e.target.value }))}
            className={cn(inputVariants({ size: 'xs' }), 'w-full')}
          >
            {DRAMA_TTS_VOICES.map((voice) => (
              <option key={voice.id} value={voice.id}>
                {voice.label}
              </option>
            ))}
          </select>
        </Field>
      </div>
    </section>
  );
}
