import type { ReactElement } from 'react';
import { Save, Video } from 'lucide-react';
import type { DramaEpisode, DramaShot } from '@shared/types';
import { Badge } from '@renderer/components/ui/Badge';
import { Button } from '@renderer/components/ui/Button';
import { Spinner } from '@renderer/components/ui/Spinner';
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
            <Badge size="sm" className="font-mono bg-panel text-cyber-ink">
              {activeEpisode.aspectRatio} · {displayedShots.length} 镜 · 约 {activeEpisode.totalDurationSec}s
            </Badge>
          </h2>
          <p className="text-xs text-slate-400">
            黄金 3 秒钩子：{activeEpisode.hookLine}
          </p>
        </div>

        <div className="flex items-center gap-2">
          {shotsDirty && (
            <Button variant="tinted" tone="success" size="sm" onClick={() => void handleSaveShotEdits()} disabled={savingShots || busy}>
              {savingShots ? <Spinner /> : <Save className="w-3.5 h-3.5" />}
              保存分镜修改
            </Button>
          )}
          <Button variant="tinted" tone="cyber" size="sm" onClick={() => void handleComposeOnly()} disabled={busy}>
            {composingVideo ? <Spinner /> : <Video className="w-3.5 h-3.5" />}
            重新合成成片 MP4
          </Button>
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
