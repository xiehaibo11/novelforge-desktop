import type { ReactElement } from 'react';
import { CheckCircle2, Download, FileCode2, FileText, Film, FolderOpen, Video } from 'lucide-react';
import type { DramaEpisode } from '@shared/types';
import { Badge } from '@renderer/components/ui/Badge';
import { Button } from '@renderer/components/ui/Button';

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
          <Badge tone="success" size="sm" pill className="gap-1 font-medium">
            <CheckCircle2 className="w-3 h-3" />
            MP4 已合成 ({activeEpisode.totalDurationSec}s)
          </Badge>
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
        <Button variant="tinted" tone="accent" size="md" onClick={() => void openVideoOutputDir(activeEpisode.bundleDir)} className="justify-center rounded-xl">
          <FolderOpen className="w-3.5 h-3.5" />
          打开成片与剪映包
        </Button>
        <Button variant="secondary" size="md" onClick={() => void handleExportSrt()} className="justify-center rounded-xl">
          <Download className="w-3.5 h-3.5 text-cyber" />
          导出 SRT 字幕
        </Button>
        <Button variant="secondary" size="md" onClick={() => void handleExportScriptMd()} className="justify-center rounded-xl font-medium">
          <FileText className="w-3.5 h-3.5 text-accent" />
          导出导演脚本 (.md)
        </Button>
        <Button variant="tinted" tone="cyber" size="md" onClick={() => void handleExportComfyWorkflowJson()} className="justify-center rounded-xl font-medium">
          <FileCode2 className="w-3.5 h-3.5" />
          导出 ComfyUI JSON
        </Button>
      </div>
    </section>
  );
}
