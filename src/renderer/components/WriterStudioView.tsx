// 章节写作工坊视图入口：纯粹组合聚合 Hook 与三栏子视图及弹窗（≤ 75 行）。
import type { ReactElement } from 'react';
import { LaunchNovelModal } from './LaunchNovelModal';
import { WriterBiblePane } from './writerStudio/WriterBiblePane';
import { WriterChapterEditorPane } from './writerStudio/WriterChapterEditorPane';
import { WriterChapterRail } from './writerStudio/WriterChapterRail';
import { WriterFusionBanner } from './writerStudio/WriterFusionBanner';
import { WriterStudioHeader } from './writerStudio/WriterStudioHeader';
import { useWriterStudio } from './writerStudio/useWriterStudio';
import type { WriterStudioViewProps } from './writerStudio/writerStudioTypes';

export type { WriterStudioViewProps } from './writerStudio/writerStudioTypes';

export function WriterStudioView(props: WriterStudioViewProps): ReactElement {
  const s = useWriterStudio(props);

  return (
    <div className="p-3.5 xl:p-4 max-w-[1720px] mx-auto lg:h-[calc(100vh-56px)] flex flex-col gap-3">
      <WriterStudioHeader {...s} />

      {s.fusionHistory.length > 0 &&
        s.selectedImportBlueprint &&
        // 看整个书库：蓝图已经写成了别的书，换书后就不再提示载入（误点会清空眼前这本）
        !props.projects.some((p) => p.sourceBlueprintId === s.fusionHistory[0].id) && (
          <WriterFusionBanner {...s} selectedImportBlueprint={s.selectedImportBlueprint} />
        )}

      <div className="flex-1 min-h-0 flex flex-col lg:flex-row gap-3">
        {s.showChapterRail && <WriterChapterRail {...s} />}
        <WriterChapterEditorPane {...s} />
        {s.showBibleRail && <WriterBiblePane {...s} />}
      </div>

      {s.showLaunchModal && s.selectedImportBlueprint && (
        <LaunchNovelModal
          blueprint={s.selectedImportBlueprint}
          currentProjectTitle={s.project.title}
          defaultTargetWords={s.targetChapterWords}
          initialMode={s.launchModalInitialMode}
          launching={s.launchingBp}
          hasWrittenChapters={s.chapters.some((ch) => ch.content.trim().length > 0)}
          onConfirm={s.handleConfirmBlueprintLaunch}
          onClose={() => s.setShowLaunchModal(false)}
        />
      )}
    </div>
  );
}
