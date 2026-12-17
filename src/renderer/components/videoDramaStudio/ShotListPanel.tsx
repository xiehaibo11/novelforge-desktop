import type { ReactElement } from 'react';
import { Loader2, Save, Video } from 'lucide-react';
import type { DramaEpisode, DramaShot } from '@shared/types';
import { ShotCard } from './ShotCard';

export interface ShotListPanelProps {
  readonly activeEpisode: DramaEpisode;
  readonly displayedShots: DramaShot[];
  readonly shotsDirty: boolean;
  readonly savingShots: boolean;
  readonly busy: boolean;
  readonly composingVideo: boolean;
  readonly mediaCacheKey: string;
  readonly renderingShotId: string | null;
  readonly copiedShotId: string | null;
  readonly handleSaveShotEdits: () => Promise<boolean>;
  readonly handleComposeOnly: () => Promise<void>;
  readonly handleRenderSingleShot: (shotId: string, newSeed: boolean) => Promise<void>;
  readonly handleCopyShotComfyJson: (shot: DramaShot) => Promise<void>;
  readonly updateShotField: <K extends keyof DramaShot>(shotId: string, key: K, value: DramaShot[K]) => void;
}

export function ShotListPanel({
  activeEpisode,
  displayedShots,
  shotsDirty,
  savingShots,
  busy,
  composingVideo,
  mediaCacheKey,
  renderingShotId,
  copiedShotId,
  handleSaveShotEdits,
  handleComposeOnly,
  handleRenderSingleShot,
  handleCopyShotComfyJson,
  updateShotField,
}: ShotListPanelProps): ReactElement {
  return (
    <div className="xl:col-span-7 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 px-1">
        <div className="space-y-0.5">
          <h2 className="text-sm font-bold text-slate-100 flex items-center gap-2">
            <span>{activeEpisode.title}</span>
            <span className="px-2 py-0.5 rounded-md text-[11px] font-mono bg-panel border border-border text-cyber">
              {activeEpisode.aspectRatio} · {displayedShots.length} 镜 · 约{' '}
              {activeEpisode.totalDurationSec}s
            </span>
          </h2>
          <p className="text-xs text-slate-400">
            黄金 3 秒钩子：{activeEpisode.hookLine}
          </p>
        </div>

        <div className="flex items-center gap-2">
          {shotsDirty && (
            <button
              type="button"
              onClick={() => void handleSaveShotEdits()}
              disabled={savingShots || busy}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 border border-emerald-500/40"
            >
              {savingShots ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Save className="w-3.5 h-3.5" />
              )}
              保存分镜修改
            </button>
          )}
          <button
            type="button"
            onClick={() => void handleComposeOnly()}
            disabled={busy}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-cyber/15 hover:bg-cyber/25 text-cyber border border-cyber/40 disabled:opacity-50"
          >
            {composingVideo ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Video className="w-3.5 h-3.5" />
            )}
            重新合成成片 MP4
          </button>
        </div>
      </div>

          {/* Shot List */}
          <div className="space-y-3">
            {displayedShots.map((shot) => (
              <ShotCard
                key={shot.id}
                shot={shot}
                activeEpisode={activeEpisode}
                mediaCacheKey={mediaCacheKey}
                renderingShotId={renderingShotId}
                copiedShotId={copiedShotId}
                busy={busy}
                handleRenderSingleShot={handleRenderSingleShot}
                handleCopyShotComfyJson={handleCopyShotComfyJson}
                updateShotField={updateShotField}
              />
            ))}
          </div>
        </div>
  );
}
