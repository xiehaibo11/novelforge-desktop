import type { ReactElement } from 'react';
import { Clapperboard, Rocket, Settings2 } from 'lucide-react';
import type { DramaRenderEngine } from '@shared/types';

export interface EmptyEpisodePanelProps {
  readonly busy: boolean;
  readonly handleRunOneClick: (useCurrentEpisode: boolean, engineOverride?: DramaRenderEngine) => Promise<void>;
  readonly setSubTab: (tab: 'comfyui') => void;
}

export function EmptyEpisodePanel({
  busy,
  handleRunOneClick,
  setSubTab,
}: EmptyEpisodePanelProps): ReactElement {
  return (
    <div className="p-12 rounded-2xl bg-surface border border-dashed border-border text-center space-y-4">
      <div className="w-14 h-14 rounded-2xl bg-accent/15 border border-accent/35 mx-auto flex items-center justify-center">
        <Clapperboard className="w-7 h-7 text-accent" />
      </div>
      <div className="space-y-1.5 max-w-lg mx-auto">
        <h2 className="text-base font-semibold text-slate-100">
          准备把小说变成爆款 AI 短剧了吗？
        </h2>
        <p className="text-xs text-slate-400 leading-relaxed">
          点上方「一键生成新短剧成片」，即可自动把你的小说章节拆分成 6–12 个电影级分镜、生成角色外貌一致性 ComfyUI 提示词、配音并合成可播放的竖屏/横屏 MP4 与剪映字幕包！
        </p>
      </div>
      <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
        <button
          type="button"
          onClick={() => void handleRunOneClick(false)}
          disabled={busy}
          className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl text-xs font-bold bg-accent hover:bg-orange-500 text-white shadow-sm"
        >
          <Rocket className="w-4 h-4" />
          立即一键生成第 1 集短剧
        </button>
        <button
          type="button"
          onClick={() => setSubTab('comfyui')}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-semibold bg-panel hover:bg-canvas text-cyber border border-cyber/35"
        >
          <Settings2 className="w-4 h-4" />
          配置 ComfyUI 服务与工作流
        </button>
      </div>
    </div>
  );
}
