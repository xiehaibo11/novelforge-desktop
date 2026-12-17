import type { ReactElement, Dispatch, SetStateAction } from 'react';
import { FusionCompanionModal } from '../FusionCompanionModal';
import { LaunchNovelModal } from '../LaunchNovelModal';
import type { FusionNotify } from './constants';
import type { LaunchFromBlueprintFn, LaunchNovelState } from './useLaunchNovel';
import type { DesktopApi } from '@shared/ipc';
import type { DeconstructedBook, NovelProject, TitleUniquenessReport } from '@shared/types';

export interface FusionStudioModalsProps {
  readonly api: DesktopApi;
  readonly project: NovelProject;
  readonly deconstructedBooks: DeconstructedBook[];
  readonly launch: LaunchNovelState;
  readonly onLaunchFromBlueprint?: LaunchFromBlueprintFn;
  readonly companionSeedDecon: DeconstructedBook | null;
  readonly setCompanionSeedDecon: Dispatch<SetStateAction<DeconstructedBook | null>>;
  readonly setSelectedIds: Dispatch<SetStateAction<string[]>>;
  readonly onBookDeconstructed?: (book: DeconstructedBook) => void;
  readonly titleReports: Record<string, TitleUniquenessReport>;
  readonly useLlm: boolean;
  readonly onNotify: FusionNotify;
  readonly hasWrittenChapters?: boolean;
}

export function FusionStudioModals({
  api,
  hasWrittenChapters,
  project,
  deconstructedBooks,
  launch,
  onLaunchFromBlueprint,
  companionSeedDecon,
  setCompanionSeedDecon,
  setSelectedIds,
  onBookDeconstructed,
  titleReports,
  useLlm,
  onNotify,
}: FusionStudioModalsProps): ReactElement {
  const { launchModalState, setLaunchModalState, launchingNovel, handleConfirmLaunchNovel } = launch;
  return (
    <>
      {/* One-Click Blueprint-to-Novel Writing Launcher Modal */}
      {launchModalState && onLaunchFromBlueprint && (
        <LaunchNovelModal
          blueprint={launchModalState.blueprint}
          currentProjectTitle={project.title}
          hasWrittenChapters={hasWrittenChapters}
          defaultTargetWords={4000}
          initialStartChapterNo={launchModalState.startChapterNo}
          initialMode={launchModalState.initialMode}
          titleReports={titleReports}
          launching={launchingNovel}
          onConfirm={handleConfirmLaunchNovel}
          onClose={() => setLaunchModalState(null)}
        />
      )}

      {/* Smart Similar Book Recommender Modal directly inside Fusion Studio */}
      {companionSeedDecon && (
        <FusionCompanionModal
          api={api}
          seedBook={{
            bookId: companionSeedDecon.bookId,
            title: companionSeedDecon.title,
            author: companionSeedDecon.author,
            category: companionSeedDecon.category,
            tags: companionSeedDecon.tags,
            abstract: companionSeedDecon.coreHook,
          }}
          deconstructedBooks={deconstructedBooks}
          useLlmDeconstruct={useLlm}
          confirmLabel="拆书并加入本次融书"
          onBookDeconstructed={(b) => onBookDeconstructed?.(b)}
          onConfirmFusionSelection={(ids) => {
            setSelectedIds((prev) => Array.from(new Set([...prev, ...ids])));
          }}
          onClose={() => setCompanionSeedDecon(null)}
          onNotify={onNotify}
        />
      )}
    </>
  );
}
