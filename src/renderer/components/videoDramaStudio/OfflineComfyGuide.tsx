import type { ReactElement } from 'react';
import { AlertCircle, ExternalLink, Play, RefreshCw, Rocket } from 'lucide-react';
import type { ComfyUiConfig, ComfyUiHealthStatus } from '@shared/types';

export interface OfflineComfyGuideProps {
  readonly busy: boolean;
  readonly checkingHealth: boolean;
  readonly comfyDraft: ComfyUiConfig;
  readonly health: ComfyUiHealthStatus;
  readonly handleRunOneClick: (useCurrentEpisode: boolean, engineOverride?: 'local-storyboard' | 'comfyui') => Promise<void>;
  readonly handleCheckHealth: (overrideCfg?: ComfyUiConfig, silent?: boolean) => Promise<ComfyUiHealthStatus | null>;
  readonly handleLaunchLocalComfy: () => Promise<void>;
  readonly openExternalUrl: (url: string) => Promise<unknown>;
}

export function OfflineComfyGuide({
  busy,
  checkingHealth,
  comfyDraft,
  health,
  handleRunOneClick,
  handleCheckHealth,
  handleLaunchLocalComfy,
  openExternalUrl,
}: OfflineComfyGuideProps): ReactElement {
  return (
    <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/35 space-y-2.5 text-xs">
      <div className="flex items-start gap-2 text-amber-300">
        <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
        <div className="space-y-0.5">
          <div className="font-semibold">本机尚未运行 ComfyUI 服务</div>
          <p className="text-[11px] opacity-90 leading-relaxed">{health.error}</p>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2 pl-6">
        <button
          type="button"
          disabled={busy}
          onClick={() => void handleRunOneClick(false, 'local-storyboard')}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-bold bg-accent hover:bg-orange-500 text-white"
        >
          <Rocket className="w-3.5 h-3.5" />
          用本地预览引擎一键成片（无需 ComfyUI）
        </button>
        <button
          type="button"
          disabled={checkingHealth}
          onClick={() => void handleCheckHealth(comfyDraft, false)}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-medium bg-panel hover:bg-canvas text-cyber border border-cyber/35"
        >
          <RefreshCw className={`w-3 h-3 ${checkingHealth ? 'animate-spin' : ''}`} />
          自动扫描 8188 / 8000 端口
        </button>
        {health.localInstallPath ? (
          <button
            type="button"
            onClick={() => void handleLaunchLocalComfy()}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/35"
          >
            <Play className="w-3 h-3" />
            一键启动本机 ComfyUI
          </button>
        ) : (
          <button
            type="button"
            onClick={() => void openExternalUrl('https://www.comfy.org/download')}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-medium bg-panel hover:bg-canvas text-slate-200 border border-border"
          >
            <ExternalLink className="w-3 h-3 text-cyber" />
            下载 Mac ComfyUI 桌面版
          </button>
        )}
      </div>
    </div>
  );
}
