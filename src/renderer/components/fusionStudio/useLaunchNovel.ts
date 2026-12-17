import { useState } from 'react';
import type { Dispatch, SetStateAction } from 'react';
import type { FusionBlueprint, LaunchFromBlueprintRequest } from '@shared/types';

export type LaunchModalState = {
  blueprint: FusionBlueprint;
  startChapterNo: number;
  initialMode?: 'new-project' | 'apply-current';
};

export type LaunchFromBlueprintFn = (req: LaunchFromBlueprintRequest, autoStartWrite: boolean) => Promise<void>;

export interface LaunchNovelState {
  readonly launchModalState: LaunchModalState | null;
  readonly setLaunchModalState: Dispatch<SetStateAction<LaunchModalState | null>>;
  readonly launchingNovel: boolean;
  readonly handleConfirmLaunchNovel: (req: LaunchFromBlueprintRequest, autoStartWrite: boolean) => Promise<void>;
}

interface UseLaunchNovelParams {
  readonly isMountedRef: { current: boolean };
  readonly onLaunchFromBlueprint: LaunchFromBlueprintFn | undefined;
}

export function useLaunchNovel({ isMountedRef, onLaunchFromBlueprint }: UseLaunchNovelParams): LaunchNovelState {
  const [launchModalState, setLaunchModalState] = useState<{
    blueprint: FusionBlueprint;
    startChapterNo: number;
    initialMode?: 'new-project' | 'apply-current';
  } | null>(null);
  const [launchingNovel, setLaunchingNovel] = useState<boolean>(false);

  async function handleConfirmLaunchNovel(
    req: LaunchFromBlueprintRequest,
    autoStartWrite: boolean,
  ): Promise<void> {
    if (!onLaunchFromBlueprint) return;
    setLaunchingNovel(true);
    try {
      await onLaunchFromBlueprint(req, autoStartWrite);
      if (isMountedRef.current) {
        setLaunchModalState(null);
      }
    } finally {
      if (isMountedRef.current) {
        setLaunchingNovel(false);
      }
    }
  }

  return { launchModalState, setLaunchModalState, launchingNovel, handleConfirmLaunchNovel };
}
