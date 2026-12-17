import type { ReactElement } from 'react';
import { CheckCircle2, Download, FileCode2, FileText, Film, FolderOpen, Video } from 'lucide-react';
import type { DramaEpisode } from '@shared/types';

export interface FinalPlayerPanelProps {
  readonly activeEpisode: DramaEpisode;
  readonly finalVideoUrl: string | null;
  readonly openVideoOutputDir: (dirPath?: string) => Promise<unknown>;
  readonly handleExportSrt: () => Promise<void>;
  readonly handleExportScriptMd: () => Promise<void>;
  readonly handleExportComfyWorkflowJson: () => Promise<void>;
}

export function FinalPlayerPanel({
  activeEpisode,
  finalVideoUrl,
  openVideoOutputDir,
  handleExportSrt,
  handleExportScriptMd,
  handleExportComfyWorkflowJson,
}: FinalPlayerPanelProps): ReactElement {
  return (
    <section className="p-4 rounded-2xl bg-surface border border-border space-y-3.5">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-bold text-slate-100 flex items-center gap-1.5">
          <Video className="w-4 h-4 text-accent" />
          成片预览播放器
        </h3>
        {activeEpisode.finalVideoPath ? (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-emerald-500/15 text-emerald-300 border border-emerald-500/35">
            <CheckCircle2 className="w-3 h-3" />
            MP4 已合成 ({activeEpisode.totalDurationSec}s)
          </span>
        ) : (
          <span className="text-[11px] text-slate-400">尚未合成 MP4</span>
        )}
      </div>

      {finalVideoUrl ? (
        <div className="rounded-2xl overflow-hidden bg-canvas border border-border flex items-center justify-center p-2">
          <video
            key={finalVideoUrl}
            src={finalVideoUrl}
            controls
            playsInline
            className={`rounded-xl bg-black shadow-lg ${
              activeEpisode.aspectRatio === '16:9'
                ? 'w-full aspect-video'
                : 'max-h-[460px] w-auto'
            }`}
          />
        </div>
      ) : (
        <div className="py-12 px-4 rounded-2xl bg-panel/60 border border-dashed border-border text-center space-y-2.5">
          <Film className="w-8 h-8 text-slate-500 mx-auto" />
          <p className="text-xs text-slate-400">
            点击「按当前分镜一键出片」或「重新合成成片 MP4」，成片会直接在此播放。
          </p>
        </div>
      )}

      {/* Quick Export Buttons */}
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => void openVideoOutputDir(activeEpisode.bundleDir)}
          className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-accent/15 hover:bg-accent/25 text-accent border border-accent/40"
        >
          <FolderOpen className="w-3.5 h-3.5" />
          打开成片与剪映包
        </button>
        <button
          type="button"
          onClick={() => void handleExportSrt()}
          className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-panel hover:bg-canvas text-slate-200 border border-border"
        >
          <Download className="w-3.5 h-3.5 text-cyber" />
          导出 SRT 字幕
        </button>
        <button
          type="button"
          onClick={() => void handleExportScriptMd()}
          className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium bg-panel hover:bg-canvas text-slate-200 border border-border"
        >
          <FileText className="w-3.5 h-3.5 text-accent" />
          导出导演脚本 (.md)
        </button>
        <button
          type="button"
          onClick={() => void handleExportComfyWorkflowJson()}
          className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium bg-panel hover:bg-canvas text-cyber border border-cyber/35"
        >
          <FileCode2 className="w-3.5 h-3.5" />
          导出 ComfyUI JSON
        </button>
      </div>
    </section>
  );
}
