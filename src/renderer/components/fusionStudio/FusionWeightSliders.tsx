import type { ReactElement } from 'react';
import { SlidersHorizontal } from 'lucide-react';
import { WRITING_WEIGHT_PRESETS } from '@shared/writingWeights';
import { ToggleChip } from '../ui/ToggleChip';
import { WEIGHT_SLIDERS } from './constants';
import type { FusionConfigState } from './useFusionConfig';

export interface FusionWeightSlidersProps {
  readonly config: FusionConfigState;
}

export function FusionWeightSliders({ config }: FusionWeightSlidersProps): ReactElement {
  const { weights, setWeights, handleWeightChange } = config;
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="space-y-0.5">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-200">
            <SlidersHorizontal className="w-3.5 h-3.5 text-accent-ink" />
            <span>开篇融书四维权重（立项后自动随章节演进）</span>
          </div>
          <p className="text-[11px] text-slate-400">
            此四项控制蓝图与前 15 章基调；开写第 16 章起默认自动拉高世界观纵深、收紧外挂防膨胀，也可在作品设定或写作工坊随时微调。
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {WRITING_WEIGHT_PRESETS.map((preset) => {
            const matched =
              weights.worldBuilding === preset.weights.worldBuilding &&
              weights.goldenFinger === preset.weights.goldenFinger &&
              weights.pacingAndCoolPoints === preset.weights.pacingAndCoolPoints &&
              weights.comedyAndMemes === preset.weights.comedyAndMemes;
            return (
              <ToggleChip
                key={preset.id}
                tone="accent"
                selected={matched}
                onClick={() => setWeights({ ...preset.weights })}
                title={preset.summary}
                className="text-[11px] px-2 py-0.5"
              >
                {preset.shortLabel}
              </ToggleChip>
            );
          })}
        </div>
      </div>

      {/* 4 Range Sliders */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {WEIGHT_SLIDERS.map((slider) => {
          const value = weights[slider.key];
          return (
            <div
              key={slider.key}
              className="p-3 rounded-xl bg-panel/70 border border-border space-y-1.5"
            >
              <div className="flex items-center justify-between">
                <label
                  htmlFor={`slider-${slider.key}`}
                  className="text-xs font-semibold text-slate-200"
                >
                  {slider.label}
                </label>
                <span className="text-xs font-mono tabular-nums font-bold text-accent-ink">
                  {value}%
                </span>
              </div>
              <input
                id={`slider-${slider.key}`}
                type="range"
                min={10}
                max={100}
                step={5}
                value={value}
                onChange={(e) => handleWeightChange(slider.key, Number(e.target.value))}
                className={`w-full ${slider.accentClass}`}
              />
              <p className="text-[11px] text-slate-400">{slider.desc}</p>
            </div>
          );
        })}
      </div>
    </div>
  );
}
