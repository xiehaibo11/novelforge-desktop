// 写作生成结果回写章节的纯函数：续写拼接、分场剧本优先级、大纲转草稿与标题兜底。
import { factDoubtsAfterWriting } from '../../../shared/factDoubts';
import type { ChapterGenerateRequest, ChapterGenerateResponse, ChapterItem } from '../../../shared/types';

export function buildGeneratedChapterPatch(
  req: ChapterGenerateRequest,
  result: ChapterGenerateResponse,
  prevCh: ChapterItem,
): Partial<ChapterItem> {
  const nextContent =
    req.mode === 'continue' && req.chapter.content.trim().length > 0
      ? `${req.chapter.content.trimEnd()}\n\n${result.text}`
      : result.text;
  const nextBeats =
    result.generatedSceneBeats && result.generatedSceneBeats.length > 0
      ? result.generatedSceneBeats
      : req.sceneBeats && req.sceneBeats.length > 0
        ? req.sceneBeats
        : prevCh.sceneBeats;
  return {
    title: req.chapter.title.trim() || prevCh.title,
    outlineHook: req.chapter.outlineHook,
    outlineConflict: req.chapter.outlineConflict,
    outlinePayoff: req.chapter.outlinePayoff,
    memeLine: req.chapter.memeLine,
    content: nextContent,
    status: prevCh.status === 'outline' ? ('draft' as const) : prevCh.status,
    ...(nextBeats && nextBeats.length > 0 ? { sceneBeats: nextBeats } : {}),
    ...(result.skillIds ? { skillIds: result.skillIds } : {}),
    factDoubts: factDoubtsAfterWriting(req.mode, prevCh, result.factDoubts),
    updatedAt: new Date().toISOString(),
  };
}
