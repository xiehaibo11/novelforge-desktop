import type { ReactElement } from 'react';
import { AlertCircle, ExternalLink, Play, RefreshCw, Rocket } from 'lucide-react';
import type { ComfyUiConfig, ComfyUiHealthStatus } from '@shared/types';
import { Button } from '@renderer/components/ui/Button';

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
    <div className="p-3.5 rounded-xl bg-warning/10 border border-warning/35 space-y-2.5 text-xs">
      <div className="flex items-start gap-2 text-warning">
        <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
        <div className="space-y-0.5">
          <div className="font-semibold">本机尚未运行 ComfyUI 服务</div>
          <p className="text-[11px] opacity-90 leading-relaxed">{health.error}</p>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2 pl-6">
        <Button variant="primary" size="xs" disabled={busy} onClick={() => void handleRunOneClick(false, 'local-storyboard')} className="font-bold">
          <Rocket className="w-3.5 h-3.5" />
          用本地预览引擎一键成片（无需 ComfyUI）
        </Button>
        <Button variant="secondary" size="xs" disabled={checkingHealth} onClick={() => void handleCheckHealth(comfyDraft, false)}>
          <RefreshCw className={`w-3 h-3 ${checkingHealth ? 'animate-spin' : ''}`} />
          自动扫描 8188 / 8000 端口
        </Button>
        {health.localInstallPath ? (
          <Button variant="tinted" tone="success" size="xs" onClick={() => void handleLaunchLocalComfy()} className="font-semibold">
            <Play className="w-3 h-3" />
            一键启动本机 ComfyUI
          </Button>
        ) : (
          <Button variant="secondary" size="xs" onClick={() => void openExternalUrl('https://www.comfy.org/download')}>
            <ExternalLink className="w-3 h-3 text-cyber" />
            下载 Mac ComfyUI 桌面版
          </Button>
        )}
      </div>
    </div>
  );
}
