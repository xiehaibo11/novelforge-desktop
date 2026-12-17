import type { Dispatch, ReactElement, SetStateAction } from 'react';
import { ExternalLink, Loader2, Play, RefreshCw, Rocket } from 'lucide-react';
import type { ComfyUiConfig, ComfyUiHealthStatus, DramaRenderEngine } from '@shared/types';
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
        <button
          type="button"
          onClick={() => void handleCheckHealth(comfyDraft, false)}
          disabled={checkingHealth}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-cyber/15 hover:bg-cyber/25 text-cyber border border-cyber/40 disabled:opacity-50"
        >
          {checkingHealth ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <RefreshCw className="w-3.5 h-3.5" />
          )}
          测试连接并自动拉取模型列表
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <div className="space-y-1">
          <label className="text-[11px] font-medium text-slate-300">ComfyUI 服务地址</label>
          <input
            type="text"
            value={comfyDraft.serverUrl}
            onChange={(e) =>
              setComfyDraft((prev) => ({ ...prev, serverUrl: e.target.value }))
            }
            placeholder="http://127.0.0.1:8188"
            className="w-full px-3 py-2 rounded-xl bg-panel border border-border text-xs font-mono text-slate-100"
          />
        </div>
        <div className="space-y-1">
          <label className="text-[11px] font-medium text-slate-300">
            云端鉴权 Header（本地留空即可）
          </label>
          <input
            type="text"
            value={comfyDraft.authHeader}
            onChange={(e) =>
              setComfyDraft((prev) => ({ ...prev, authHeader: e.target.value }))
            }
            placeholder="Authorization"
            className="w-full px-3 py-2 rounded-xl bg-panel border border-border text-xs font-mono text-slate-100"
          />
        </div>
        <div className="space-y-1">
          <label className="text-[11px] font-medium text-slate-300">
            鉴权 Token（可选，加密保存）
          </label>
          <input
            type="password"
            value={comfyDraft.authToken}
            onChange={(e) =>
              setComfyDraft((prev) => ({ ...prev, authToken: e.target.value }))
            }
            placeholder="可选 Bearer Token"
            className="w-full px-3 py-2 rounded-xl bg-panel border border-border text-xs font-mono text-slate-100"
          />
        </div>
      </div>

      {health && (
        <div
          className={`p-3.5 rounded-xl border text-xs space-y-2.5 ${
            health.connected
              ? 'bg-emerald-500/10 border-emerald-500/35 text-emerald-300'
              : 'bg-amber-500/10 border-amber-500/35 text-amber-300'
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
                <button
                  type="button"
                  onClick={() => void handleLaunchLocalComfy()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-semibold bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-200 border border-emerald-500/40"
                >
                  <Play className="w-3.5 h-3.5" />
                  一键启动本机 ComfyUI
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => void openExternalUrl('https://www.comfy.org/download')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-semibold bg-cyber/15 hover:bg-cyber/25 text-cyber border border-cyber/40"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  下载 ComfyUI Mac 官方桌面版（免费）
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setRenderEngine('local-storyboard');
                  setSubTab('workbench');
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-semibold bg-accent hover:bg-orange-500 text-white"
              >
                <Rocket className="w-3.5 h-3.5" />
                先用本地预览引擎一键生成短剧
              </button>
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
