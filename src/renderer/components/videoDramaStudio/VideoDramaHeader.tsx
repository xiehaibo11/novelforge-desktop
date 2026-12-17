import type { ReactElement } from 'react';
import { Clapperboard, FolderOpen, Loader2, Wifi, WifiOff } from 'lucide-react';
import type { ComfyUiConfig, ComfyUiHealthStatus, DramaEpisode } from '@shared/types';

export interface VideoDramaHeaderProps {
  readonly episodes: DramaEpisode[];
  readonly checkingHealth: boolean;
  readonly health: ComfyUiHealthStatus | null;
  readonly handleCheckHealth: (
    overrideCfg?: ComfyUiConfig,
    silent?: boolean,
  ) => Promise<ComfyUiHealthStatus | null>;
  readonly activeEpisode: DramaEpisode | null;
  readonly openVideoOutputDir: (dirPath?: string) => Promise<unknown>;
}

export function VideoDramaHeader({
  episodes,
  checkingHealth,
  health,
  handleCheckHealth,
  activeEpisode,
  openVideoOutputDir,
}: VideoDramaHeaderProps): ReactElement {
  /* Studio Header */
  return (
    <div className="flex flex-wrap items-start justify-between gap-4">
      <div className="space-y-1">
        <div className="flex flex-wrap items-center gap-2.5">
          <h1 className="text-xl font-semibold tracking-tight text-slate-100 flex items-center gap-2">
            <Clapperboard className="w-5 h-5 text-accent" />
            AI 短剧视频工坊 · ComfyUI 一键工作流
          </h1>
          <span className="px-2 py-0.5 rounded-full text-xs font-mono tabular-nums bg-accent/15 text-accent border border-accent/35">
            已制短剧 {episodes.length} 集
          </span>
        </div>
        <p className="text-sm text-slate-400">
          小说章节 → AI 导演拆镜 &amp; 角色一致性圣经 → ComfyUI（Wan 2.2 / Flux / SDXL / 自定义 API JSON）→ 中文配音 + 字幕 + FFmpeg 一键合成成片。
        </p>
      </div>
  
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => void handleCheckHealth(undefined, false)}
          disabled={checkingHealth}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium border transition-colors ${
            health?.connected
              ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35 hover:bg-emerald-500/20'
              : 'bg-panel text-slate-300 border-border hover:border-slate-500'
          }`}
        >
          {checkingHealth ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin text-accent" />
          ) : health?.connected ? (
            <Wifi className="w-3.5 h-3.5 text-emerald-400" />
          ) : (
            <WifiOff className="w-3.5 h-3.5 text-amber-400" />
          )}
          {health?.connected
            ? `ComfyUI 在线${health.vramFreeGb !== undefined ? ` · 余 ${health.vramFreeGb}GB 显存` : ''}`
            : 'ComfyUI 未连接（点击探测）'}
        </button>
  
        {health && (
          <span
            className={`px-2.5 py-1.5 rounded-xl text-[11px] font-medium border ${
              health.ffmpegAvailable
                ? 'bg-cyber/10 text-cyber border-cyber/30'
                : 'bg-rose-500/10 text-rose-300 border-rose-500/30'
            }`}
          >
            {health.ffmpegAvailable ? 'FFmpeg 就绪' : '缺少 FFmpeg'}
          </span>
        )}
  
        <button
          type="button"
          onClick={() => void openVideoOutputDir(activeEpisode?.bundleDir)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium bg-panel hover:bg-canvas text-slate-200 border border-border transition-colors"
        >
          <FolderOpen className="w-3.5 h-3.5 text-cyber" />
          打开成片目录
        </button>
      </div>
    </div>
  );
}
