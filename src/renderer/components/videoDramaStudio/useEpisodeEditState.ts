import { useState } from 'react';
import type { Dispatch, SetStateAction } from 'react';
import type { DramaEpisode, DramaShot } from '@shared/types';

export interface EpisodeEditState {
  readonly activeEpisodeId: string | null;
  readonly setActiveEpisodeId: Dispatch<SetStateAction<string | null>>;
  readonly editingShots: DramaShot[] | null;
  readonly setEditingShots: Dispatch<SetStateAction<DramaShot[] | null>>;
  readonly shotsDirty: boolean;
  readonly setShotsDirty: Dispatch<SetStateAction<boolean>>;
  readonly savingShots: boolean;
  readonly setSavingShots: Dispatch<SetStateAction<boolean>>;
  readonly copiedShotId: string | null;
  readonly setCopiedShotId: Dispatch<SetStateAction<string | null>>;
  readonly updateShotField: <K extends keyof DramaShot>(shotId: string, key: K, value: DramaShot[K]) => void;
}

export function useEpisodeEditState(episodes: DramaEpisode[]): EpisodeEditState {
  // Active episode & editing
  const [activeEpisodeId, setActiveEpisodeId] = useState<string | null>(episodes[0]?.id ?? null);
  const [editingShots, setEditingShots] = useState<DramaShot[] | null>(null);
  const [shotsDirty, setShotsDirty] = useState<boolean>(false);
  const [savingShots, setSavingShots] = useState<boolean>(false);
  const [copiedShotId, setCopiedShotId] = useState<string | null>(null);

  function updateShotField<K extends keyof DramaShot>(
    shotId: string,
    key: K,
    value: DramaShot[K],
  ): void {
    setEditingShots((prev) =>
      prev ? prev.map((s) => (s.id === shotId ? { ...s, [key]: value } : s)) : prev,
    );
    setShotsDirty(true);
  }

  return {
    activeEpisodeId,
    setActiveEpisodeId,
    editingShots,
    setEditingShots,
    shotsDirty,
    setShotsDirty,
    savingShots,
    setSavingShots,
    copiedShotId,
    setCopiedShotId,
    updateShotField,
  };
}
