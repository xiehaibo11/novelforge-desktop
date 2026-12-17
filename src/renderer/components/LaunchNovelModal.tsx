import type { ReactElement } from 'react';
import type { FusionBlueprint, LaunchFromBlueprintRequest, TitleUniquenessReport } from '@shared/types';
import { useLaunchNovelForm } from './launchNovel/useLaunchNovelForm';
import { LaunchNovelHeader } from './launchNovel/LaunchNovelHeader';
import { LaunchNovelTitleSection } from './launchNovel/LaunchNovelTitleSection';
import { LaunchNovelModeSection } from './launchNovel/LaunchNovelModeSection';
import { LaunchNovelTargetSection } from './launchNovel/LaunchNovelTargetSection';
import { LaunchNovelAutoStartSection } from './launchNovel/LaunchNovelAutoStartSection';
import { LaunchNovelFooter } from './launchNovel/LaunchNovelFooter';

export interface LaunchNovelModalProps {
  blueprint: FusionBlueprint;
  currentProjectTitle: string;
  defaultTargetWords?: number;
  initialStartChapterNo?: number;
  initialMode?: 'new-project' | 'apply-current';
  titleReports?: Record<string, TitleUniquenessReport>;
  launching: boolean;
  hasWrittenChapters?: boolean;
  onConfirm: (req: LaunchFromBlueprintRequest, autoStartWrite: boolean) => Promise<void>;
  onClose: () => void;
}

export function LaunchNovelModal({
  blueprint,
  currentProjectTitle,
  defaultTargetWords = 4000,
  initialStartChapterNo = 1,
  initialMode = 'new-project',
  titleReports,
  launching,
  hasWrittenChapters,
  onConfirm,
  onClose,
}: LaunchNovelModalProps): ReactElement {
  const {
    chosenTitle,
    setChosenTitle,
    mode,
    setMode,
    chapterMergeMode,
    setChapterMergeMode,
    targetChapterWords,
    setTargetChapterWords,
    autoStartWrite,
    setAutoStartWrite,
    confirmingReplace,
    forceChapterOne,
    checkingTitle,
    titleCheckError,
    titleCheckNote,
    handleSubmit,
  } = useLaunchNovelForm({
    blueprint,
    defaultTargetWords,
    initialMode,
    initialStartChapterNo,
    titleReports,
    launching,
    hasWrittenChapters,
    onConfirm,
    onClose,
  });

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="从融书蓝图一键立项进入写小说"
    >
      <div className="w-full max-w-2xl max-h-[90vh] flex flex-col bg-surface border border-border rounded-2xl shadow-2xl overflow-hidden">
        <LaunchNovelHeader
          blueprint={blueprint}
          targetChapterWords={targetChapterWords}
          launching={launching}
          onClose={onClose}
        />

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          <LaunchNovelTitleSection
            blueprint={blueprint}
            chosenTitle={chosenTitle}
            setChosenTitle={setChosenTitle}
            titleReports={titleReports}
          />
          <LaunchNovelModeSection
            mode={mode}
            setMode={setMode}
            chapterMergeMode={chapterMergeMode}
            setChapterMergeMode={setChapterMergeMode}
            currentProjectTitle={currentProjectTitle}
          />
          <LaunchNovelTargetSection
            targetChapterWords={targetChapterWords}
            setTargetChapterWords={setTargetChapterWords}
          />
          <LaunchNovelAutoStartSection
            forceChapterOne={forceChapterOne}
            blueprint={blueprint}
            targetChapterWords={targetChapterWords}
            autoStartWrite={autoStartWrite}
            setAutoStartWrite={setAutoStartWrite}
            initialStartChapterNo={initialStartChapterNo}
          />
        </div>

        <LaunchNovelFooter
          launching={launching}
          checkingTitle={checkingTitle}
          titleCheckError={titleCheckError}
          titleCheckNote={titleCheckNote}
          chosenTitle={chosenTitle}
          confirmingReplace={confirmingReplace}
          onClose={onClose}
          handleSubmit={handleSubmit}
        />
      </div>
    </div>
  );
}
