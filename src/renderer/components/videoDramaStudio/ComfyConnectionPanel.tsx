import type { Dispatch, ReactElement, SetStateAction } from 'react';
import { ExternalLink, Play, RefreshCw, Rocket } from 'lucide-react';
import type { ComfyUiConfig, ComfyUiHealthStatus, DramaRenderEngine } from '@shared/types';
import { Button } from '@renderer/components/ui/Button';
import { Field } from '@renderer/components/ui/Field';
import { Input } from '@renderer/components/ui/Input';
import { Spinner } from '@renderer/components/ui/Spinner';
import type { StudioSubTab } from './constants';

export interface ComfyConnectionPanelProps {
  readonly comfyDraft: ComfyUiConfig;
  readonly setComfyDraft: Dispatch<SetStateAction<ComfyUiConfig>>;
  readonly checkingHealth: boolean;
  readonly health: ComfyUiHealthStatus | null;
  readonly handleCheckHealth: (overrideCfg?: ComfyUiConfig, silent?: boolean) => Promise<ComfyUiHealthStatus | null>;
  readonly handleLaunchLocalComfy: () => Promise<void>;
  readonly openExternalUrl: (url: string) => Promise<unknown>;
  readonly setRenderEngine: Dispatch<SetStateAction<DramaRenderEngine>>;
  readonly setSubTab: (tab: StudioSubTab) => void;
}

export function ComfyConnectionPanel({
  comfyDraft,
  setComfyDraft,
  checkingHealth,
  health,
  handleCheckHealth,
  handleLaunchLocalComfy,
  openExternalUrl,
  setRenderEngine,
  setSubTab,
}: ComfyConnectionPanelProps): ReactElement {
  return (
    <section className="p-5 rounded-2xl bg-surface border border-border space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-bold text-slate-100">
            1. 连接本地或云端 ComfyUI 服务
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            支持本机 ComfyUI（默认 <code className="font-mono text-cyber">http://127.0.0.1:8188</code>）、局域网显卡主机或 AutoDL / RunPod 云端 ComfyUI 反向代理地址。
          </p>
        </div>
        <Button variant="tinted" tone="cyber" size="md" disabled={checkingHealth} onClick={() => void handleCheckHealth(comfyDraft, false)} className="font-semibold">
          {checkingHealth ? <Spinner /> : <RefreshCw className="w-3.5 h-3.5" />}
          测试连接并自动拉取模型列表
        </Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <Field label="ComfyUI 服务地址">
          <Input
            size="sm"
            className="font-mono"
            value={comfyDraft.serverUrl}
            onChange={(e) => setComfyDraft((prev) => ({ ...prev, serverUrl: e.target.value }))}
            placeholder="http://127.0.0.1:8188"
          />
        </Field>
        <Field label="云端鉴权 Header（本地留空即可）">
          <Input
            size="sm"
            className="font-mono"
            value={comfyDraft.authHeader}
            onChange={(e) => setComfyDraft((prev) => ({ ...prev, authHeader: e.target.value }))}
            placeholder="Authorization"
          />
        </Field>
        <Field label="鉴权 Token（可选，加密保存）">
          <Input
            size="sm"
            type="password"
            className="font-mono"
            value={comfyDraft.authToken}
            onChange={(e) => setComfyDraft((prev) => ({ ...prev, authToken: e.target.value }))}
            placeholder="可选 Bearer Token"
          />
        </Field>
      </div>

      {health && (
        <div
          className={`p-3.5 rounded-xl border text-xs space-y-2.5 ${
            health.connected ? 'bg-success/10 border-success/35 text-success' : 'bg-warning/10 border-warning/35 text-warning'
          }`}
        >
          <div className="flex flex-wrap items-center gap-3">
            <span className="font-semibold">
              {health.connected ? '✓ ComfyUI 已就绪' : '⚠ 暂未检测到在线 ComfyUI'}
            </span>
            {health.connected ? (
              <>
                {health.gpuName && <span>GPU: {health.gpuName}</span>}
                {health.vramTotalGb !== undefined && (
                  <span className="font-mono">
                    显存: {health.vramFreeGb}/{health.vramTotalGb} GB
                  </span>
                )}
                <span className="font-mono">
                  队列: 运行 {health.queueRunning} · 排队 {health.queuePending}
                </span>
                <span>
                  VHS 视频节点: {health.hasVideoHelperSuite ? '已安装' : '未检测到（建议用分镜+运镜模式）'}
                </span>
              </>
            ) : (
              <span className="leading-relaxed">{health.error}</span>
            )}
          </div>

          {!health.connected && (
            <div className="flex flex-wrap items-center gap-2 pt-1">
              {health.localInstallPath ? (
                <Button variant="tinted" tone="success" size="xs" onClick={() => void handleLaunchLocalComfy()} className="text-[11px] font-semibold">
                  <Play className="w-3.5 h-3.5" />
                  一键启动本机 ComfyUI
                </Button>
              ) : (
                <Button variant="tinted" tone="cyber" size="xs" onClick={() => void openExternalUrl('https://www.comfy.org/download')} className="text-[11px] font-semibold">
                  <ExternalLink className="w-3.5 h-3.5" />
                  下载 ComfyUI Mac 官方桌面版（免费）
                </Button>
              )}
              <Button
                variant="primary"
                size="xs"
                onClick={() => {
                  setRenderEngine('local-storyboard');
                  setSubTab('workbench');
                }}
                className="text-[11px] font-semibold"
              >
                <Rocket className="w-3.5 h-3.5" />
                先用本地预览引擎一键生成短剧
              </Button>
              <span className="text-[11px] opacity-80">
                提示：Mac 官方 ComfyUI Desktop 默认端口为 <code className="font-mono">8000</code>，CLI 默认为 <code className="font-mono">8188</code>，点「测试连接」会自动扫描。
              </span>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
