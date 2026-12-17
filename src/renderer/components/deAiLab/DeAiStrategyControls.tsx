import type { ReactElement } from 'react';
import { Cpu, Zap } from 'lucide-react';
import { INTENSITY_OPTIONS } from './deAiLabFormat';
import type { DeAiLabState } from './useDeAiLabState';

export type DeAiStrategyControlsProps = Pick<
  DeAiLabState,
  | 'intensity'
  | 'setIntensity'
  | 'mode'
  | 'setMode'
  | 'preserveDialogue'
  | 'setPreserveDialogue'
  | 'chunkLongText'
  | 'setChunkLongText'
> & {
  readonly hasLlmConfigured: boolean;
};

export function DeAiStrategyControls({
  intensity,
  setIntensity,
  mode,
  setMode,
  hasLlmConfigured,
  preserveDialogue,
  setPreserveDialogue,
  chunkLongText,
  setChunkLongText,
}: DeAiStrategyControlsProps): ReactElement {
  return (
    <>
        <div className="flex flex-wrap items-center gap-3">
          {/* Intensity Selector */}
          <div className="flex items-center gap-1.5">
            <span className="text-xs text-slate-400">去味强度</span>
            <div className="inline-flex items-center p-1 rounded-xl bg-panel border border-border">
              {INTENSITY_OPTIONS.map((opt) => {
                const active = intensity === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    title={opt.hint}
                    onClick={() => setIntensity(opt.value)}
                    className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all ${
                      active
                        ? 'bg-accent text-white shadow-sm'
                        : 'text-slate-400 hover:text-slate-100'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Mode Selector */}
          <div className="inline-flex items-center p-1 rounded-xl bg-panel border border-border">
            <button
              type="button"
              onClick={() => setMode('local')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium transition-colors ${
                mode === 'local'
                  ? 'bg-surface text-slate-100 shadow-sm'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Zap className="w-3.5 h-3.5 text-accent" />
              本地极速引擎
            </button>
            <button
              type="button"
              onClick={() => setMode('llm')}
              title={!hasLlmConfigured ? '未配置 API Key 时自动回退本地极速引擎' : '使用大模型精修'}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium transition-colors ${
                mode === 'llm'
                  ? 'bg-surface text-cyber shadow-sm'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Cpu className="w-3.5 h-3.5" />
              LLM 深度精修
            </button>
          </div>

          {/* Toggle Switches */}
          <label className="inline-flex items-center gap-2 cursor-pointer select-none px-2.5 py-1.5 rounded-xl bg-panel/70 border border-border text-xs text-slate-200">
            <input
              type="checkbox"
              checked={preserveDialogue}
              onChange={(e) => setPreserveDialogue(e.target.checked)}
              className="sr-only"
            />
            <span
              className={`w-7 h-4 rounded-full transition-colors flex items-center px-0.5 ${
                preserveDialogue ? 'bg-cyber' : 'bg-slate-600'
              }`}
            >
              <span
                className={`w-3 h-3 rounded-full bg-canvas transition-transform ${
                  preserveDialogue ? 'translate-x-3' : 'translate-x-0'
                }`}
              />
            </span>
            保留对话骨架
          </label>

          <label className="inline-flex items-center gap-2 cursor-pointer select-none px-2.5 py-1.5 rounded-xl bg-panel/70 border border-border text-xs text-slate-200">
            <input
              type="checkbox"
              checked={chunkLongText}
              onChange={(e) => setChunkLongText(e.target.checked)}
              className="sr-only"
            />
            <span
              className={`w-7 h-4 rounded-full transition-colors flex items-center px-0.5 ${
                chunkLongText ? 'bg-emerald-400' : 'bg-slate-600'
              }`}
            >
              <span
                className={`w-3 h-3 rounded-full bg-canvas transition-transform ${
                  chunkLongText ? 'translate-x-3' : 'translate-x-0'
                }`}
              />
            </span>
            长文自动分段
          </label>
        </div>
    </>
  );
}
