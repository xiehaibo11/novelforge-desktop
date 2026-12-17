import type { Dispatch, ReactElement, SetStateAction } from 'react';
import { Check } from 'lucide-react';
import {
  COMFYUI_WORKFLOW_PRESETS,
  DRAMA_TTS_VOICES,
} from '@shared/comfyuiPresets';
import type { ComfyUiConfig, ComfyUiHealthStatus } from '@shared/types';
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
        <h2 className="text-sm font-bold text-slate-100">
          2. 选择 ComfyUI 短剧渲染工作流（内置 4 套 + 自定义 API JSON）
        </h2>
        <p className="text-xs text-slate-400 mt-0.5">
          根据你的显卡显存选择「分镜出图+运镜」或「Wan 2.2/2.1 视频直出」，也可以直接导入你自己调好的任意 ComfyUI 工作流 JSON。
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
        {PRESET_ORDER.map((pid) => {
          const meta = COMFYUI_WORKFLOW_PRESETS[pid];
          const selected = comfyDraft.activePresetId === pid;
          return (
            <button
              key={pid}
              type="button"
              onClick={() => setComfyDraft((prev) => ({ ...prev, activePresetId: pid }))}
              className={`p-3.5 rounded-xl border text-left space-y-1.5 transition-all ${
                selected
                  ? 'bg-accent/12 border-accent shadow-sm'
                  : 'bg-panel/70 border-border hover:border-slate-500'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-100">{meta.label}</span>
                {selected && <Check className="w-4 h-4 text-accent shrink-0" />}
              </div>
              <div className="text-[10px] font-mono text-cyber">{meta.vramHint}</div>
              <p className="text-[11px] text-slate-400 leading-relaxed">{meta.description}</p>
              <div className="text-[10px] text-slate-500 pt-1">
                推荐模型：{meta.recommendedModels}
              </div>
            </button>
          );
        })}
      </div>

      {/* Model Selection & Sampler Parameters */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-border/80">
        <div className="space-y-1.5">
          <label className="text-xs font-medium text-slate-200">
            Checkpoint 模型名（分镜/漫剧模式使用）
          </label>
          <input
            type="text"
            value={comfyDraft.checkpointName}
            onChange={(e) =>
              setComfyDraft((prev) => ({ ...prev, checkpointName: e.target.value }))
            }
            placeholder="sd_xl_base_1.0.safetensors"
            className="w-full px-3 py-2 rounded-xl bg-panel border border-border text-xs font-mono text-slate-100"
          />
          {health && health.availableCheckpoints.length > 0 && (
            <div className="flex flex-wrap gap-1 pt-0.5">
              {health.availableCheckpoints.slice(0, 6).map((ckpt) => (
                <button
                  key={ckpt}
                  type="button"
                  onClick={() =>
                    setComfyDraft((prev) => ({ ...prev, checkpointName: ckpt }))
                  }
                  className="px-2 py-0.5 rounded-md text-[10px] font-mono bg-cyber/10 hover:bg-cyber/20 text-cyber border border-cyber/30 truncate max-w-[220px]"
                >
                  {ckpt}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-medium text-slate-200">
            Wan / Flux UNET 模型名（Wan T2V / I2V 模式使用）
          </label>
          <input
            type="text"
            value={comfyDraft.unetName}
            onChange={(e) =>
              setComfyDraft((prev) => ({ ...prev, unetName: e.target.value }))
            }
            placeholder="wan2.1_t2v_1.3B_fp16.safetensors"
            className="w-full px-3 py-2 rounded-xl bg-panel border border-border text-xs font-mono text-slate-100"
          />
          {health && health.availableUnets.length > 0 && (
            <div className="flex flex-wrap gap-1 pt-0.5">
              {health.availableUnets.slice(0, 6).map((unet) => (
                <button
                  key={unet}
                  type="button"
                  onClick={() => setComfyDraft((prev) => ({ ...prev, unetName: unet }))}
                  className="px-2 py-0.5 rounded-md text-[10px] font-mono bg-accent/10 hover:bg-accent/20 text-accent border border-accent/30 truncate max-w-[220px]"
                >
                  {unet}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Numeric Parameters & TTS Voice */}
      <div className="grid grid-cols-2 md:grid-cols-6 gap-3">
        <div className="space-y-1">
          <label className="text-[11px] text-slate-400">采样步数 Steps</label>
          <input
            type="number"
            min={4}
            max={80}
            value={comfyDraft.steps}
            onChange={(e) =>
              setComfyDraft((prev) => ({ ...prev, steps: Number(e.target.value) || 20 }))
            }
            className="w-full px-2.5 py-1.5 rounded-lg bg-panel border border-border text-xs font-mono text-slate-100"
          />
        </div>
        <div className="space-y-1">
          <label className="text-[11px] text-slate-400">引导强度 CFG</label>
          <input
            type="number"
            step={0.5}
            min={1}
            max={20}
            value={comfyDraft.cfg}
            onChange={(e) =>
              setComfyDraft((prev) => ({ ...prev, cfg: Number(e.target.value) || 7 }))
            }
            className="w-full px-2.5 py-1.5 rounded-lg bg-panel border border-border text-xs font-mono text-slate-100"
          />
        </div>
        <div className="space-y-1">
          <label className="text-[11px] text-slate-400">帧率 FPS</label>
          <input
            type="number"
            min={12}
            max={30}
            value={comfyDraft.fps}
            onChange={(e) =>
              setComfyDraft((prev) => ({ ...prev, fps: Number(e.target.value) || 24 }))
            }
            className="w-full px-2.5 py-1.5 rounded-lg bg-panel border border-border text-xs font-mono text-slate-100"
          />
        </div>
        <div className="space-y-1">
          <label className="text-[11px] text-slate-400">Wan 视频帧数</label>
          <input
            type="number"
            min={17}
            max={161}
            step={4}
            value={comfyDraft.videoFrames}
            onChange={(e) =>
              setComfyDraft((prev) => ({
                ...prev,
                videoFrames: Number(e.target.value) || 49,
              }))
            }
            className="w-full px-2.5 py-1.5 rounded-lg bg-panel border border-border text-xs font-mono text-slate-100"
          />
        </div>
        <div className="space-y-1 md:col-span-2">
          <label className="text-[11px] text-slate-400">中文短剧配音音色（macOS 原生 TTS）</label>
          <select
            value={comfyDraft.ttsVoice}
            onChange={(e) =>
              setComfyDraft((prev) => ({ ...prev, ttsVoice: e.target.value }))
            }
            className="w-full px-2.5 py-1.5 rounded-lg bg-panel border border-border text-xs text-slate-100"
          >
            {DRAMA_TTS_VOICES.map((voice) => (
              <option key={voice.id} value={voice.id}>
                {voice.label}
              </option>
            ))}
          </select>
        </div>
      </div>
    </section>
  );
}
