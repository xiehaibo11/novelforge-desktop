import type { ReactElement } from 'react';
import { AlertCircle, Check, Copy, ImageIcon, Loader2, Play, RefreshCw } from 'lucide-react';
import { DRAMA_CAMERA_MOTION_META } from '@shared/comfyuiPresets';
import type { DramaCameraMotion, DramaEpisode, DramaShot } from '@shared/types';
import { CAMERA_ORDER } from './constants';
import { toMediaUrl } from './videoDramaHelpers';

export interface ShotCardProps {
  readonly shot: DramaShot;
  readonly activeEpisode: DramaEpisode;
  readonly mediaCacheKey: string;
  readonly renderingShotId: string | null;
  readonly copiedShotId: string | null;
  readonly busy: boolean;
  readonly handleRenderSingleShot: (shotId: string, newSeed: boolean) => Promise<void>;
  readonly handleCopyShotComfyJson: (shot: DramaShot) => Promise<void>;
  readonly updateShotField: <K extends keyof DramaShot>(shotId: string, key: K, value: DramaShot[K]) => void;
}

export function ShotCard({
  shot,
  activeEpisode,
  mediaCacheKey,
  renderingShotId,
  copiedShotId,
  busy,
  handleRenderSingleShot,
  handleCopyShotComfyJson,
  updateShotField,
}: ShotCardProps): ReactElement {
  const thumbUrl = toMediaUrl(shot.mediaPath, `${mediaCacheKey}-${shot.seed}`);
  const isRenderingThis = renderingShotId === shot.id;
  return (
    <article
      key={shot.id}
      className="p-4 rounded-2xl bg-surface border border-border space-y-3"
    >
      <div className="flex flex-col sm:flex-row gap-4">
        {/* Shot Media Preview Box */}
        <div className="w-full sm:w-[150px] shrink-0 space-y-2">
          <div
            className={`w-full rounded-xl overflow-hidden bg-panel border border-border flex items-center justify-center relative ${
              activeEpisode.aspectRatio === '16:9'
                ? 'aspect-video'
                : activeEpisode.aspectRatio === '3:4'
                  ? 'aspect-[3/4]'
                  : 'aspect-[9/16]'
            }`}
          >
            {thumbUrl ? (
              shot.mediaKind === 'video' ? (
                <video
                  src={thumbUrl}
                  className="w-full h-full object-cover"
                  muted
                  loop
                  playsInline
                  controls
                />
              ) : (
                <img
                  src={thumbUrl}
                  alt={shot.title}
                  className="w-full h-full object-cover"
                />
              )
            ) : (
              <div className="p-3 text-center space-y-1.5">
                <ImageIcon className="w-6 h-6 text-slate-500 mx-auto" />
                <div className="text-[11px] text-slate-500">待渲染画面</div>
              </div>
            )}
            <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded bg-canvas/85 text-[10px] font-mono font-bold text-accent border border-accent/35">
              #{String(shot.shotNo).padStart(2, '0')}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-1">
            <button
              type="button"
              onClick={() => void handleRenderSingleShot(shot.id, false)}
              disabled={busy}
              title="按当前提示词渲染此镜头"
              className="inline-flex items-center justify-center gap-1 py-1.5 rounded-lg text-[11px] font-semibold bg-accent/15 hover:bg-accent/25 text-accent border border-accent/35 disabled:opacity-50"
            >
              {isRenderingThis ? (
                <Loader2 className="w-3 h-3 animate-spin" />
              ) : (
                <Play className="w-3 h-3" />
              )}
              渲染
            </button>
            <button
              type="button"
              onClick={() => void handleRenderSingleShot(shot.id, true)}
              disabled={busy}
              title="更换随机 Seed 重刷此镜头"
              className="inline-flex items-center justify-center gap-1 py-1.5 rounded-lg text-[11px] font-medium bg-panel hover:bg-canvas text-slate-300 border border-border disabled:opacity-50"
            >
              <RefreshCw className="w-3 h-3" />
              换图
            </button>
          </div>
        </div>

        {/* Shot Script & ComfyUI Prompt Editor */}
        <div className="flex-1 min-w-0 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <input
              type="text"
              value={shot.title}
              onChange={(e) => updateShotField(shot.id, 'title', e.target.value)}
              className="flex-1 min-w-[160px] px-2.5 py-1 rounded-lg bg-panel border border-border text-xs font-semibold text-slate-100"
            />
            <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
              <select
                value={shot.cameraMotion}
                onChange={(e) =>
                  updateShotField(
                    shot.id,
                    'cameraMotion',
                    e.target.value as DramaCameraMotion,
                  )
                }
                className="px-2 py-1 rounded-lg bg-panel border border-border text-[11px] text-cyber"
              >
                {CAMERA_ORDER.map((cam) => (
                  <option key={cam} value={cam}>
                    {DRAMA_CAMERA_MOTION_META[cam]}
                  </option>
                ))}
              </select>
              <span className="px-2 py-1 rounded-lg bg-panel border border-border font-mono text-slate-300">
                {shot.durationSec}s
              </span>
              <button
                type="button"
                onClick={() => void handleCopyShotComfyJson(shot)}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-panel hover:bg-canvas text-slate-300 border border-border"
                title="复制此镜头的 ComfyUI API Workflow JSON"
              >
                {copiedShotId === shot.id ? (
                  <Check className="w-3 h-3 text-emerald-400" />
                ) : (
                  <Copy className="w-3 h-3 text-cyber" />
                )}
                JSON
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
            <input
              type="text"
              value={shot.speaker}
              onChange={(e) =>
                updateShotField(shot.id, 'speaker', e.target.value)
              }
              placeholder="说话人"
              className="sm:col-span-1 px-2.5 py-1.5 rounded-lg bg-panel border border-border text-xs text-accent font-medium"
            />
            <input
              type="text"
              value={shot.narration}
              onChange={(e) =>
                updateShotField(shot.id, 'narration', e.target.value)
              }
              placeholder="旁白 / 台词（用于 TTS 配音与中文字幕）"
              className="sm:col-span-3 px-2.5 py-1.5 rounded-lg bg-panel border border-border text-xs text-slate-100"
            />
          </div>

          <div className="space-y-1">
            <div className="flex items-center justify-between text-[11px] text-slate-400">
              <span>ComfyUI 画面正向提示词（English Prompt）</span>
              <span className="font-mono">Seed: {shot.seed}</span>
            </div>
            <textarea
              rows={2}
              value={shot.visualPromptEn}
              onChange={(e) =>
                updateShotField(shot.id, 'visualPromptEn', e.target.value)
              }
              className="w-full px-2.5 py-1.5 rounded-lg bg-panel border border-border text-[11px] font-mono text-slate-200 leading-relaxed resize-none"
            />
          </div>

          <div className="text-[11px] text-slate-400 flex flex-wrap items-center gap-2">
            <span>中文画面：{shot.visualPromptZh}</span>
          </div>

          {shot.errorMessage && (
            <div className="flex items-start gap-1.5 p-2 rounded-lg bg-rose-500/10 border border-rose-500/30 text-[11px] text-rose-300">
              <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
              <span>{shot.errorMessage}</span>
            </div>
          )}
        </div>
      </div>
    </article>
  );
}
