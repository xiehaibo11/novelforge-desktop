import type { Dispatch, MutableRefObject, SetStateAction } from 'react';
import type { DesktopApi } from '@shared/ipc';
import type {
  AppSettings,
  ComfyUiConfig,
  DramaAspectRatio,
  DramaVisualStyle,
} from '@shared/types';

export interface ComfyConfigActionsOptions {
  readonly api: DesktopApi;
  readonly isMountedRef: MutableRefObject<boolean>;
  readonly settings: AppSettings;
  readonly comfyDraft: ComfyUiConfig;
  readonly aspectRatio: DramaAspectRatio;
  readonly visualStyle: DramaVisualStyle;
  readonly enableSubtitleBurn: boolean;
  readonly setComfyDraft: Dispatch<SetStateAction<ComfyUiConfig>>;
  readonly setSavingConfig: Dispatch<SetStateAction<boolean>>;
  readonly onSettingsSaved: (settings: AppSettings) => void;
  readonly onNotify: (message: string, level?: 'success' | 'info' | 'error') => void;
}

export interface ComfyConfigActions {
  readonly handleLaunchLocalComfy: () => Promise<void>;
  readonly handleSaveComfyConfig: () => Promise<void>;
  readonly handleImportWorkflowJson: () => Promise<void>;
}

/** ComfyUI 本机启动、配置保存与工作流 JSON 导入。 */
export function useComfyConfigActions(options: ComfyConfigActionsOptions): ComfyConfigActions {
  const {
    api,
    isMountedRef,
    settings,
    comfyDraft,
    aspectRatio,
    visualStyle,
    enableSubtitleBurn,
    setComfyDraft,
    setSavingConfig,
    onSettingsSaved,
    onNotify,
  } = options;

  async function handleLaunchLocalComfy(): Promise<void> {
    const res = await api.launchLocalComfyUi();
    if (!isMountedRef.current) return;
    if (res.ok) {
      onNotify(res.data.message, res.data.launched ? 'success' : 'info');
    } else {
      onNotify(`启动本机 ComfyUI 失败：${res.error.message}`, 'error');
    }
  }

  async function handleSaveComfyConfig(): Promise<void> {
    setSavingConfig(true);
    try {
      const nextSettings: AppSettings = {
        ...settings,
        comfyui: {
          ...comfyDraft,
          aspectRatio,
          visualStyle,
          enableSubtitleBurn,
        },
      };
      const res = await api.saveSettings(nextSettings);
      if (!isMountedRef.current) return;
      if (res.ok) {
        onSettingsSaved(res.data);
        onNotify('ComfyUI 工作流与短剧参数配置已保存', 'success');
      } else {
        onNotify(`保存配置失败：${res.error.message}`, 'error');
      }
    } finally {
      if (isMountedRef.current) {
        setSavingConfig(false);
      }
    }
  }

  async function handleImportWorkflowJson(): Promise<void> {
    const res = await api.importComfyWorkflowJson();
    if (!isMountedRef.current) return;
    if (!res.ok) {
      onNotify(`导入失败：${res.error.message}`, 'error');
      return;
    }
    if (!res.data) return;
    setComfyDraft((prev) => ({
      ...prev,
      activePresetId: 'custom-json',
      customWorkflowJson: res.data!.content,
    }));
    onNotify(`已导入 ComfyUI 工作流：${res.data.fileName}（记得点击保存配置）`, 'success');
  }


  return { handleLaunchLocalComfy, handleSaveComfyConfig, handleImportWorkflowJson };
}
