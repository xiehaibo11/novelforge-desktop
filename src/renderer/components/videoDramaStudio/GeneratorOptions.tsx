import type { Dispatch, ReactElement, SetStateAction } from 'react';
import { Subtitles, Volume2 } from 'lucide-react';
import { DRAMA_ASPECT_DIMENSIONS, DRAMA_VISUAL_STYLES } from '@shared/comfyuiPresets';
import type { DramaAspectRatio, DramaVisualStyle } from '@shared/types';
import { ToggleChip } from '@renderer/components/ui/ToggleChip';
import { Switch } from '@renderer/components/ui/Switch';
import { cn } from '@renderer/components/ui/cn';
import { inputVariants } from '@renderer/components/ui/Input';
import { ASPECT_ORDER, STYLE_ORDER } from './constants';

export interface GeneratorOptionsProps {
  readonly aspectRatio: DramaAspectRatio;
  readonly setAspectRatio: Dispatch<SetStateAction<DramaAspectRatio>>;
  readonly visualStyle: DramaVisualStyle;
  readonly setVisualStyle: Dispatch<SetStateAction<DramaVisualStyle>>;
  readonly shotCount: number;
  readonly setShotCount: Dispatch<SetStateAction<number>>;
  readonly enableTts: boolean;
  readonly setEnableTts: Dispatch<SetStateAction<boolean>>;
  readonly enableSubtitleBurn: boolean;
  readonly setEnableSubtitleBurn: Dispatch<SetStateAction<boolean>>;
}

const SELECT_CLASS = cn(inputVariants({ size: 'xs' }), 'w-auto');

export function GeneratorOptions({
  aspectRatio,
  setAspectRatio,
  visualStyle,
  setVisualStyle,
  shotCount,
  setShotCount,
  enableTts,
  setEnableTts,
  enableSubtitleBurn,
  setEnableSubtitleBurn,
}: GeneratorOptionsProps): ReactElement {
  return (
    <div className="flex flex-wrap items-center gap-3 text-xs">
      <div className="flex items-center gap-1.5">
        <span className="text-slate-400">画面比例：</span>
        {ASPECT_ORDER.map((ratio) => (
          <ToggleChip
            key={ratio}
            size="md"
            tone="accent"
            selected={aspectRatio === ratio}
            onClick={() => setAspectRatio(ratio)}
          >
            {DRAMA_ASPECT_DIMENSIONS[ratio].shortLabel}
          </ToggleChip>
        ))}
      </div>

      <label className="flex items-center gap-1.5">
        <span className="text-slate-400">画风：</span>
        <select value={visualStyle} onChange={(e) => setVisualStyle(e.target.value as DramaVisualStyle)} className={SELECT_CLASS}>
          {STYLE_ORDER.map((st) => (
            <option key={st} value={st}>
              {DRAMA_VISUAL_STYLES[st].label}
            </option>
          ))}
        </select>
      </label>

      <label className="flex items-center gap-1.5">
        <span className="text-slate-400">分镜数：</span>
        <select value={shotCount} onChange={(e) => setShotCount(Number(e.target.value))} className={cn(SELECT_CLASS, 'font-mono')}>
          {[4, 6, 8, 10, 12].map((n) => (
            <option key={n} value={n}>
              {n} 镜（约 {n * 5}–{n * 10} 秒）
            </option>
          ))}
        </select>
      </label>

      <label className="inline-flex items-center gap-2 text-slate-300 cursor-pointer select-none">
        <Switch size="sm" tone="cyber" checked={enableTts} onCheckedChange={setEnableTts} />
        <Volume2 className="w-3.5 h-3.5 text-cyber" />
        <span>中文配音 TTS</span>
      </label>

      <label className="inline-flex items-center gap-2 text-slate-300 cursor-pointer select-none">
        <Switch size="sm" checked={enableSubtitleBurn} onCheckedChange={setEnableSubtitleBurn} />
        <Subtitles className="w-3.5 h-3.5 text-accent" />
        <span>压制高清中文字幕</span>
      </label>
    </div>
  );
}
