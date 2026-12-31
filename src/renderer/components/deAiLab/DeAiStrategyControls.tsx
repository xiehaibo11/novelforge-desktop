import type { ReactElement } from 'react';
import { SegmentedControl } from '../ui/SegmentedControl';
import { Switch } from '../ui/Switch';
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
    <div className="flex flex-wrap items-center gap-3">
      <div className="flex items-center gap-1.5">
        <span className="text-xs text-slate-400">去味强度</span>
        <SegmentedControl aria-label="去味强度" value={intensity} onValueChange={setIntensity} options={INTENSITY_OPTIONS} />
      </div>

      <label className="inline-flex items-center gap-2 cursor-pointer select-none px-2.5 py-1.5 rounded-xl bg-panel/70 border border-border text-xs text-slate-200">
        <Switch size="sm" tone="cyber" checked={preserveDialogue} onCheckedChange={setPreserveDialogue} />
        台词一字不改
      </label>
    </div>
  );
}
