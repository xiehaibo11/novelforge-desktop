import type { ReactElement } from 'react';
import { CheckCircle2, Layers, Trash2 } from 'lucide-react';
import type { DramaEpisode } from '@shared/types';

export interface EpisodeSwitcherStripProps {
  readonly episodes: DramaEpisode[];
  readonly activeEpisode: DramaEpisode | null;
  readonly setActiveEpisodeId: (id: string) => void;
  readonly handleDeleteEpisode: (epId: string) => Promise<void>;
}

export function EpisodeSwitcherStrip({
  episodes,
  activeEpisode,
  setActiveEpisodeId,
  handleDeleteEpisode,
}: EpisodeSwitcherStripProps): ReactElement {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-xs font-semibold text-slate-400 flex items-center gap-1">
        <Layers className="w-3.5 h-3.5 text-cyber" />
        短剧分集库：
      </span>
      {episodes.map((ep) => {
        const selected = ep.id === activeEpisode?.id;
        return (
          <div
            key={ep.id}
            className={`inline-flex items-center gap-1.5 pl-3 pr-1.5 py-1 rounded-xl border text-xs transition-colors ${
              selected
                ? 'bg-accent/15 border-accent/45 text-accent font-semibold'
                : 'bg-surface border-border text-slate-300 hover:border-slate-500'
            }`}
          >
            <button
              type="button"
              onClick={() => setActiveEpisodeId(ep.id)}
              className="truncate max-w-[220px]"
            >
              {ep.title}（{ep.shots.length}镜）
            </button>
            {ep.finalVideoPath && (
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            )}
            <button
              type="button"
              onClick={() => void handleDeleteEpisode(ep.id)}
              title="删除此分集"
              className="p-1 rounded-md text-slate-400 hover:text-rose-400"
            >
              <Trash2 className="w-3 h-3" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
