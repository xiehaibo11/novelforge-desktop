import type { ReactElement } from 'react';
import { WEIGHT_SLIDERS } from './constants';
import type { FusionConfigState } from './useFusionConfig';

export interface FusionWeightSlidersProps {
  readonly config: FusionConfigState;
}

export function FusionWeightSliders({ config }: FusionWeightSlidersProps): ReactElement {
  const { weights, handleWeightChange } = config;
  return (
    <>
      {/* 4 Range Sliders */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {WEIGHT_SLIDERS.map((slider) => {
          const value = weights[slider.key];
          return (
            <div
              key={slider.key}
              className="p-3.5 rounded-xl bg-panel/70 border border-border space-y-2"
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
    </>
  );
}
