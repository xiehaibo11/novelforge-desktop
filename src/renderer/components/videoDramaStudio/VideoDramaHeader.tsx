import type { ReactElement } from 'react';
import { Clapperboard, FolderOpen, Wifi, WifiOff } from 'lucide-react';
import type { ComfyUiConfig, ComfyUiHealthStatus, DramaEpisode } from '@shared/types';
import { Badge } from '@renderer/components/ui/Badge';
import { Button } from '@renderer/components/ui/Button';
import { Spinner } from '@renderer/components/ui/Spinner';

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
          <Badge tone="accent" size="md" pill className="px-2.5 py-0.5 font-mono tabular-nums">
            已制短剧 {episodes.length} 集
          </Badge>
        </div>
        <p className="text-sm text-slate-400">
          小说章节 → AI 导演拆镜 &amp; 角色一致性圣经 → ComfyUI（Wan 2.2 / Flux / SDXL / 自定义 API JSON）→ 中文配音 + 字幕 + FFmpeg 一键合成成片。
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Button
          variant={health?.connected ? 'tinted' : 'secondary'}
          tone={health?.connected ? 'success' : 'cyber'}
          size="sm"
          disabled={checkingHealth}
          onClick={() => void handleCheckHealth(undefined, false)}
          className="rounded-xl"
        >
          {checkingHealth ? (
            <Spinner className="text-accent" />
          ) : health?.connected ? (
            <Wifi className="w-3.5 h-3.5 text-success" />
          ) : (
            <WifiOff className="w-3.5 h-3.5 text-warning" />
          )}
          {health?.connected
            ? `ComfyUI 在线${health.vramFreeGb !== undefined ? ` · 余 ${health.vramFreeGb}GB 显存` : ''}`
            : 'ComfyUI 未连接（点击探测）'}
        </Button>

        {health && (
          <Badge tone={health.ffmpegAvailable ? 'cyber' : 'danger'} size="md" className="px-2.5 py-1.5 rounded-xl font-medium">
            {health.ffmpegAvailable ? 'FFmpeg 就绪' : '缺少 FFmpeg'}
          </Badge>
        )}

        <Button
          variant="secondary"
          size="sm"
          onClick={() => void openVideoOutputDir(activeEpisode?.bundleDir)}
          className="rounded-xl"
        >
          <FolderOpen className="w-3.5 h-3.5 text-cyber" />
          打开成片目录
        </Button>
      </div>
    </div>
  );
}
