import type { Dispatch, ReactElement, SetStateAction } from 'react';
import { Subtitles, Volume2 } from 'lucide-react';
import { DRAMA_ASPECT_DIMENSIONS, DRAMA_VISUAL_STYLES } from '@shared/comfyuiPresets';
import type { DramaAspectRatio, DramaVisualStyle } from '@shared/types';
import { ASPECT_ORDER, STYLE_ORDER } from './constants';

export interface GeneratorOptionsProps {
  readonly aspectRatio: DramaAspectRatio;
  readonly setAspectRatio: Dispatch<SetStateAction<DramaAspectRatio>>;
  readonly visualStyle: DramaVisualStyle;
  readonly setVisualStyle: Dispatch<SetStateAction<DramaVisualStyle>>;
  readonly shotCount: number;
  readonly setShotCount: Dispatch<SetStateAction<number>>;
  readonly useLlmStoryboard: boolean;
  readonly setUseLlmStoryboard: Dispatch<SetStateAction<boolean>>;
  readonly hasLlmConfigured: boolean;
  readonly enableTts: boolean;
  readonly setEnableTts: Dispatch<SetStateAction<boolean>>;
  readonly enableSubtitleBurn: boolean;
  readonly setEnableSubtitleBurn: Dispatch<SetStateAction<boolean>>;
}

export function GeneratorOptions({
  aspectRatio,
  setAspectRatio,
  visualStyle,
  setVisualStyle,
  shotCount,
  setShotCount,
  useLlmStoryboard,
  setUseLlmStoryboard,
  hasLlmConfigured,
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
          <button
            key={ratio}
            type="button"
            onClick={() => setAspectRatio(ratio)}
            className={`px-2.5 py-1 rounded-lg border font-medium transition-colors ${
              aspectRatio === ratio
                ? 'bg-accent/15 text-accent border-accent/45'
                : 'bg-panel text-slate-400 border-border hover:text-slate-100'
            }`}
          >
            {DRAMA_ASPECT_DIMENSIONS[ratio].shortLabel}
          </button>
        ))}
      </div>

      <div className="flex items-center gap-1.5">
        <span className="text-slate-400">画风：</span>
        <select
          value={visualStyle}
          onChange={(e) => setVisualStyle(e.target.value as DramaVisualStyle)}
          className="px-2.5 py-1 rounded-lg bg-panel border border-border text-xs text-slate-100"
        >
          {STYLE_ORDER.map((st) => (
            <option key={st} value={st}>
              {DRAMA_VISUAL_STYLES[st].label}
            </option>
          ))}
        </select>
      </div>

      <div className="flex items-center gap-1.5">
        <span className="text-slate-400">分镜数：</span>
        <select
          value={shotCount}
          onChange={(e) => setShotCount(Number(e.target.value))}
          className="px-2.5 py-1 rounded-lg bg-panel border border-border text-xs text-slate-100 font-mono"
        >
          {[4, 6, 8, 10, 12].map((n) => (
            <option key={n} value={n}>
              {n} 镜（约 {n * 5}–{n * 10} 秒）
            </option>
          ))}
        </select>
      </div>

      <label className="inline-flex items-center gap-1.5 text-slate-300 cursor-pointer select-none">
        <input
          type="checkbox"
          checked={useLlmStoryboard && hasLlmConfigured}
          disabled={!hasLlmConfigured}
          onChange={(e) => setUseLlmStoryboard(e.target.checked)}
          className="rounded border-border accent-accent"
        />
        <span>LLM 导演拆镜</span>
      </label>

      <label className="inline-flex items-center gap-1.5 text-slate-300 cursor-pointer select-none">
        <input
          type="checkbox"
          checked={enableTts}
          onChange={(e) => setEnableTts(e.target.checked)}
          className="rounded border-border accent-accent"
        />
        <Volume2 className="w-3.5 h-3.5 text-cyber" />
        <span>中文配音 TTS</span>
      </label>

      <label className="inline-flex items-center gap-1.5 text-slate-300 cursor-pointer select-none">
        <input
          type="checkbox"
          checked={enableSubtitleBurn}
          onChange={(e) => setEnableSubtitleBurn(e.target.checked)}
          className="rounded border-border accent-accent"
        />
        <Subtitles className="w-3.5 h-3.5 text-accent" />
        <span>压制高清中文字幕</span>
      </label>
    </div>
  );
}
