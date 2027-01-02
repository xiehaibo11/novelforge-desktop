import { useState, type ReactElement } from 'react';
import { PenTool } from 'lucide-react';
import type { FusionBlueprint, LaunchFromBlueprintRequest, TitleUniquenessReport } from '@shared/types';
import { useLaunchNovelForm } from './launchNovel/useLaunchNovelForm';
import { LaunchNovelTitleSection } from './launchNovel/LaunchNovelTitleSection';
import { LaunchNovelModeSection } from './launchNovel/LaunchNovelModeSection';
import { LaunchNovelTargetSection } from './launchNovel/LaunchNovelTargetSection';
import { LaunchNovelAutoStartSection } from './launchNovel/LaunchNovelAutoStartSection';
import { LaunchNovelFooter } from './launchNovel/LaunchNovelFooter';
import { Badge } from './ui/Badge';
import { Dialog, DialogContent } from './ui/Dialog';

export interface LaunchNovelModalProps {
  readonly blueprint: FusionBlueprint;
  readonly currentProjectTitle: string;
  readonly defaultTargetWords?: number;
  readonly initialStartChapterNo?: number;
  readonly initialMode?: 'new-project' | 'apply-current';
  readonly titleReports?: Record<string, TitleUniquenessReport>;
  readonly launching: boolean;
  readonly hasWrittenChapters?: boolean;
  readonly onConfirm: (req: LaunchFromBlueprintRequest, autoStartWrite: boolean) => Promise<void>;
  readonly onClose: () => void;
}

/** 从融书蓝图一键立项进入写小说的弹窗 */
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
    hasWrittenChapters,
    onConfirm,
  });
  // 弹窗挂在自己所在的位置：页签被隐藏时跟着隐藏，不会盖到别的页签上
  const [anchor, setAnchor] = useState<HTMLDivElement | null>(null);
  const chapterTotal = blueprint.goldenThreeChapters.length;

  return (
    <div ref={setAnchor} className="contents">
      <Dialog
        open={anchor !== null}
        onOpenChange={(open) => {
          if (!open) onClose();
        }}
      >
        <DialogContent
          title={
            <span className="flex flex-wrap items-center gap-2">
              <PenTool className="w-4 h-4 text-accent-ink" />
              一键立项，进入小说写作工坊
              <Badge tone="cyber" size="sm" className="font-semibold">
                逐章推进 · 先建第 1 章
              </Badge>
              {blueprint.fullBookReference && (
                <Badge size="sm" className="font-normal">
                  整书脉络参考 · {chapterTotal} 章
                </Badge>
              )}
            </span>
          }
          description={
            <>
              逐章推进：先载入第 1 章开篇细纲（单章目标{' '}
              <span className="font-mono text-accent-ink font-semibold">{targetChapterWords}</span>{' '}
              字），写完一章后由 AI 结合已写正文与账本逐章续推下一章高质量标题与四拍细纲。
            </>
          }
          closeOnOutside={false}
          locked={launching || checkingTitle}
          container={anchor}
          className="flex flex-col overflow-hidden"
        >
          <div className="flex-1 min-h-0 overflow-y-auto -mx-5 px-5 py-4 border-y border-border space-y-5">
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
        </DialogContent>
      </Dialog>
    </div>
  );
}
