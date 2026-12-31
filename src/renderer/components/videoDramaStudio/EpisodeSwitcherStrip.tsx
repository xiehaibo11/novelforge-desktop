import type { ReactElement } from 'react';
import { CheckCircle2, Layers, Trash2 } from 'lucide-react';
import type { DramaEpisode } from '@shared/types';
import { Button } from '@renderer/components/ui/Button';
import { IconButton } from '@renderer/components/ui/IconButton';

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
            className={`inline-flex items-center gap-1.5 pl-1.5 pr-1 py-1 rounded-xl border text-xs transition-colors ${
              selected ? 'bg-accent/15 border-accent/45 text-accent-ink font-semibold' : 'bg-surface border-border text-slate-300 hover:border-slate-500'
            }`}
          >
            <Button
              variant="ghost"
              size="xs"
              aria-pressed={selected}
              onClick={() => setActiveEpisodeId(ep.id)}
              className="truncate max-w-[220px] px-2 py-0.5 text-inherit"
            >
              {ep.title}（{ep.shots.length}镜）
            </Button>
            {ep.finalVideoPath && <CheckCircle2 className="w-3.5 h-3.5 text-success shrink-0" />}
            <IconButton aria-label={`删除分集《${ep.title}》`} tone="danger" size="sm" onClick={() => void handleDeleteEpisode(ep.id)}>
              <Trash2 className="w-3 h-3" />
            </IconButton>
          </div>
        );
      })}
    </div>
  );
}
