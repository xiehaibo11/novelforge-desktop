import { useCallback, useEffect, useRef } from 'react';
import type { Dispatch, MutableRefObject, SetStateAction } from 'react';
import type { DesktopApi } from '@shared/ipc';
import type {
  ComfyUiConfig,
  ComfyUiHealthStatus,
  DramaRenderEngine,
} from '@shared/types';

export interface ComfyHealthOptions {
  readonly api: DesktopApi;
  readonly isMountedRef: MutableRefObject<boolean>;
  readonly comfyDraft: ComfyUiConfig;
  readonly setComfyDraft: Dispatch<SetStateAction<ComfyUiConfig>>;
  readonly setHealth: Dispatch<SetStateAction<ComfyUiHealthStatus | null>>;
  readonly setCheckingHealth: Dispatch<SetStateAction<boolean>>;
  readonly setRenderEngine: Dispatch<SetStateAction<DramaRenderEngine>>;
  readonly onNotify: (message: string, level?: 'success' | 'info' | 'error') => void;
}

export interface ComfyHealthState {
  readonly handleCheckHealth: (
    overrideCfg?: ComfyUiConfig,
    silent?: boolean,
  ) => Promise<ComfyUiHealthStatus | null>;
}

/** ComfyUI 健康检测与启动时静默探测；effect 顺序与原视图一致。 */
export function useComfyHealth(options: ComfyHealthOptions): ComfyHealthState {
  const {
    api,
    isMountedRef,
    comfyDraft,
    setComfyDraft,
    setHealth,
    setCheckingHealth,
    setRenderEngine,
    onNotify,
  } = options;

  const handleCheckHealth = useCallback(
    async (overrideCfg?: ComfyUiConfig, silent = false): Promise<ComfyUiHealthStatus | null> => {
      setCheckingHealth(true);
      try {
        const res = await api.checkComfyUiHealth(overrideCfg ?? comfyDraft);
        if (!isMountedRef.current) return null;
        if (res.ok) {
          setHealth(res.data);
          // 若自动扫描到其他本机端口（如 Mac ComfyUI Desktop 默认 8000），同步更新地址
          if (res.data.discoveredServerUrl) {
            setComfyDraft((prev) => ({ ...prev, serverUrl: res.data.discoveredServerUrl! }));
          }
          // 若探测到 ComfyUI 已上线，自动优先切换为真实 ComfyUI 引擎
          if (res.data.connected) {
            setRenderEngine('comfyui');
            if (!silent) {
              const portNote = res.data.discoveredServerUrl
                ? `（已自动发现端口 ${res.data.discoveredServerUrl}）`
                : '';
              onNotify(
                `ComfyUI 连接成功${portNote}！检测到 ${res.data.gpuName || 'GPU'} · ${res.data.availableCheckpoints.length} 个主模型`,
                'success',
              );
            }
          } else if (!silent) {
            onNotify(
              res.data.error || '本机暂未运行 ComfyUI，可直接切换「本地故事板极速预览」一键成片',
              'info',
            );
          }
          return res.data;
        }
        if (!silent) {
          onNotify(`检测失败：${res.error.message}`, 'error');
        }
      } finally {
        if (isMountedRef.current) {
          setCheckingHealth(false);
        }
      }
      return null;
    },
    [api, comfyDraft, onNotify],
  );

  // Initial silent probe on mount
  const didAutoProbeRef = useRef<boolean>(false);
  useEffect(() => {
    if (didAutoProbeRef.current) return;
    didAutoProbeRef.current = true;
    void handleCheckHealth(undefined, true);
  }, [handleCheckHealth]);

  return { handleCheckHealth };
}
