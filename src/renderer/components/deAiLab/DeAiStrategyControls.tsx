import type { ReactElement } from 'react';
import { INTENSITY_OPTIONS } from './deAiLabFormat';
import type { DeAiLabState } from './useDeAiLabState';

export type DeAiStrategyControlsProps = Pick<
  DeAiLabState,
  | 'intensity'
  | 'setIntensity'
  | 'preserveDialogue'
  | 'setPreserveDialogue'
>;

export function DeAiStrategyControls({
  intensity,
  setIntensity,
  preserveDialogue,
  setPreserveDialogue,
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
            台词一字不改
          </label>
        </div>
    </>
  );
}
