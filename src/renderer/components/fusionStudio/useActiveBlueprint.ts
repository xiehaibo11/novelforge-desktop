import { useEffect, useMemo, useState } from 'react';
import type { Dispatch, SetStateAction } from 'react';
import type { DeconstructedBook, FusionBlueprint } from '@shared/types';

export interface ActiveBlueprintState {
  readonly activeBlueprintId: string | null;
  readonly setActiveBlueprintId: Dispatch<SetStateAction<string | null>>;
  readonly activeBlueprint: FusionBlueprint | null;
  readonly selectionDiffersFromBlueprint: boolean;
}

interface UseActiveBlueprintParams {
  readonly fusionHistory: FusionBlueprint[];
  readonly selectedIds: string[];
  readonly deconstructedBooks: DeconstructedBook[];
}

export function useActiveBlueprint({
  fusionHistory,
  selectedIds,
  deconstructedBooks,
}: UseActiveBlueprintParams): ActiveBlueprintState {
  const [activeBlueprintId, setActiveBlueprintId] = useState<string | null>(
    fusionHistory[0]?.id ?? null
  );

  // Ensure activeBlueprintId points to an existing history entry
  useEffect(() => {
    if (fusionHistory.length === 0) {
      setActiveBlueprintId(null);
      return;
    }
    const exists = fusionHistory.some((bp) => bp.id === activeBlueprintId);
    if (!exists) {
      setActiveBlueprintId(fusionHistory[0].id);
    }
  }, [fusionHistory, activeBlueprintId]);

  const activeBlueprint: FusionBlueprint | null =
    fusionHistory.find((bp) => bp.id === activeBlueprintId) ?? fusionHistory[0] ?? null;

  const selectionDiffersFromBlueprint = useMemo(() => {
    if (!activeBlueprint || selectedIds.length === 0) return false;
    if (activeBlueprint.sourceBookIds && activeBlueprint.sourceBookIds.length > 0) {
      const a = [...selectedIds].sort().join('|');
      const b = [...activeBlueprint.sourceBookIds].sort().join('|');
      return a !== b;
    }
    const selectedTitles = selectedIds
      .map((id) => deconstructedBooks.find((book) => book.id === id)?.title.replace(/^《|》$/g, '').trim() ?? '')
      .filter(Boolean)
      .sort()
      .join('|');
    const bpTitles = activeBlueprint.sourceBookTitles
      .map((t) => t.replace(/^《|》$/g, '').trim())
      .filter(Boolean)
      .sort()
      .join('|');
    return selectedTitles.length > 0 && bpTitles.length > 0 && selectedTitles !== bpTitles;
  }, [activeBlueprint, deconstructedBooks, selectedIds]);

  return { activeBlueprintId, setActiveBlueprintId, activeBlueprint, selectionDiffersFromBlueprint };
}
