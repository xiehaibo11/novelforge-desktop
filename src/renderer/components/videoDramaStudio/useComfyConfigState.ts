import { useState } from 'react';
import type { Dispatch, SetStateAction } from 'react';
import type { AppSettings, ComfyUiConfig, ComfyUiHealthStatus } from '@shared/types';
import { DEFAULT_COMFYUI_CONFIG } from '@shared/constants';

export interface ComfyConfigState {
  readonly comfyDraft: ComfyUiConfig;
  readonly setComfyDraft: Dispatch<SetStateAction<ComfyUiConfig>>;
  readonly health: ComfyUiHealthStatus | null;
  readonly setHealth: Dispatch<SetStateAction<ComfyUiHealthStatus | null>>;
  readonly checkingHealth: boolean;
  readonly setCheckingHealth: Dispatch<SetStateAction<boolean>>;
  readonly savingConfig: boolean;
  readonly setSavingConfig: Dispatch<SetStateAction<boolean>>;
}

export function useComfyConfigState(settings: AppSettings): ComfyConfigState {
  const [comfyDraft, setComfyDraft] = useState<ComfyUiConfig>(() => ({
    ...DEFAULT_COMFYUI_CONFIG,
    ...(settings.comfyui ?? {}),
  }));
  const [health, setHealth] = useState<ComfyUiHealthStatus | null>(null);
  const [checkingHealth, setCheckingHealth] = useState<boolean>(false);
  const [savingConfig, setSavingConfig] = useState<boolean>(false);
  return {
    comfyDraft,
    setComfyDraft,
    health,
    setHealth,
    checkingHealth,
    setCheckingHealth,
    savingConfig,
    setSavingConfig,
  };
}
