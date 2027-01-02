import type { ChapterItem } from '@shared/types';
import { buildAvoidRepeatNote } from '@shared/bookRepetition';
import { buildNeighborContext, replaceWith } from './writerStudioHelpers';
import type { WriterStudioShared, ChapterListActions, QualityActions } from './writerStudioTypes';

export function useChapterQualityActions(ctx: WriterStudioShared & ChapterListActions): QualityActions {
  const {
    api, project, characters, foreshadows, onNotify, isMountedRef, projectIdRef,
    targetChapterWords, setDraftStatus, setDraftSceneBeats, setDraftContent, premiseDraft, setPlanningBeats, setReviewingChapter, setRevisingChapter,
    reviewReport, setReviewReport, ledgerDraft, chaptersRef, activeChapterIdRef, buildUpdatedActiveChapter, persistChapterList,
  } = ctx;
  async function handlePlanSceneBeats(): Promise<void> {
    const current = buildUpdatedActiveChapter();
    if (!current) return;
    const originProjectId = projectIdRef.current;
    const originChapters = [...chaptersRef.current];
    setPlanningBeats(true);
    try {
      const res = await api.planChapterSceneBeats({
        chapter: current,
        project: {
          title: project.title,
          premise: premiseDraft.trim() || project.premise,
          goldenFinger: project.goldenFinger,
          styles: project.styles,
          writerSkillIds: project.writerSkillIds,
          writingWeights: project.writingWeights,
        },
        characters,
        openForeshadows: foreshadows.filter((f) => f.status === 'open'),
        storyLedger: ledgerDraft,
        ...buildNeighborContext(originChapters, current.id),
        avoidRepeatNote: buildAvoidRepeatNote(
          originChapters.filter((c) => c.chapterNo < current.chapterNo),
          { project, characters, storyLedger: ledgerDraft },
        ),
      });
      if (!isMountedRef.current) return;
      if (res.ok) {
        const beats = res.data.sceneBeats;
        if (projectIdRef.current === originProjectId && activeChapterIdRef.current === current.id) {
          setDraftSceneBeats(beats);
        }
        const latestChapter = (projectIdRef.current === originProjectId ? chaptersRef.current : originChapters).find((ch) => ch.id === current.id) ?? current;
        const updatedChapter: ChapterItem = {
          ...latestChapter,
          sceneBeats: beats,
          ...(res.data.skillIds ? { skillIds: res.data.skillIds } : {}),
          updatedAt: new Date().toISOString(),
        };
        await persistChapterList(
          projectIdRef.current === originProjectId ? replaceWith(updatedChapter) : replaceWith(updatedChapter)(originChapters),
          `已锁定本章 ${beats.length} 幕分场剧本（首幕场景：${beats[0]?.location || '已锚定'}）`,
          originProjectId,
        );
      } else {
        onNotify(`拆解分场剧本失败：${res.error.message}`, 'error');
      }
    } catch (err: unknown) {
      if (isMountedRef.current) {
        onNotify(err instanceof Error ? err.message : '拆解分场剧本异常', 'error');
      }
    } finally {
      if (isMountedRef.current) {
        setPlanningBeats(false);
      }
    }
  }

  async function handleReviewChapter(): Promise<void> {
    const current = buildUpdatedActiveChapter();
    if (!current || !current.content.trim()) {
      onNotify('请先生成或填写本章正文后再执行主编审稿', 'info');
      return;
    }
    const originProjectId = projectIdRef.current;
    setReviewingChapter(true);
    try {
      const res = await api.reviewChapter({
        chapter: current,
        project: {
          title: project.title,
          premise: premiseDraft.trim() || project.premise,
          goldenFinger: project.goldenFinger,
          styles: project.styles,
          writerSkillIds: project.writerSkillIds,
          writingWeights: project.writingWeights,
        },
        characters,
        openForeshadows: foreshadows.filter((f) => f.status === 'open'),
        storyLedger: ledgerDraft,
        targetWords: targetChapterWords,
      });
      if (!isMountedRef.current || projectIdRef.current !== originProjectId) return;
      if (res.ok) {
        if (activeChapterIdRef.current === current.id) {
          setReviewReport(res.data);
        }
        onNotify(
          `主编审稿完成：综合 ${res.data.overallScore} 分，发现 ${res.data.issues.length} 条改进项`,
          res.data.issues.some((i) => i.severity === 'high') ? 'info' : 'success',
        );
      } else {
        onNotify(`主编审稿失败：${res.error.message}`, 'error');
      }
    } catch (err: unknown) {
      if (isMountedRef.current) {
        onNotify(err instanceof Error ? err.message : '主编审稿异常', 'error');
      }
    } finally {
      if (isMountedRef.current) {
        setReviewingChapter(false);
      }
    }
  }

  async function handleReviseByReview(): Promise<void> {
    const current = buildUpdatedActiveChapter();
    if (!current || !reviewReport) return;
    const originProjectId = projectIdRef.current;
    const originChapters = [...chaptersRef.current];
    setRevisingChapter(true);
    try {
      const res = await api.reviseChapterByReview({
        chapter: current,
        project: {
          title: project.title,
          premise: premiseDraft.trim() || project.premise,
          goldenFinger: project.goldenFinger,
          styles: project.styles,
          writerSkillIds: project.writerSkillIds,
          writingWeights: project.writingWeights,
        },
        characters,
        openForeshadows: foreshadows.filter((f) => f.status === 'open'),
        storyLedger: ledgerDraft,
        issues: [...reviewReport.issues],
        targetWords: targetChapterWords,
      });
      if (!isMountedRef.current) return;
      if (res.ok) {
        const revised = res.data.revisedContent;
        const stillSameProject = projectIdRef.current === originProjectId;
        if (stillSameProject && activeChapterIdRef.current === current.id) {
          setDraftContent(revised);
          setDraftStatus('polished');
          setReviewReport(null);
        }
        // 精修期间章节可能已被其他字段改动，只替换正文与状态，并将精修前原文存进 otherVersion 留底防改坏
        const now = new Date().toISOString();
        const baseChapters = stillSameProject ? chaptersRef.current : originChapters;
        const latestChapter = baseChapters.find((ch) => ch.id === current.id) ?? current;
        const savedChapter: ChapterItem = {
          ...latestChapter,
          content: revised,
          status: 'polished',
          ...(res.data.warning && !latestChapter.reviewReason
            ? { reviewReason: '精修未完整完成，请比对修改和原稿后确认。' } : {}),
          otherVersion: {
            content: latestChapter.content,
            ...(typeof latestChapter.aiScore === 'number' ? { aiScore: latestChapter.aiScore } : {}),
            polishedAt: now,
          },
          updatedAt: now,
        };
        await persistChapterList(stillSameProject ? replaceWith(savedChapter) : replaceWith(savedChapter)(originChapters), res.data.fixedSummary, originProjectId);
        if (res.data.warning) {
          onNotify(res.data.warning, 'info');
        }
      } else {
        onNotify(`按审稿意见精修失败：${res.error.message}`, 'error');
      }
    } catch (err: unknown) {
      if (isMountedRef.current) {
        onNotify(err instanceof Error ? err.message : '精修正文异常', 'error');
      }
    } finally {
      if (isMountedRef.current) {
        setRevisingChapter(false);
      }
    }
  }


  return {
    handlePlanSceneBeats,
    handleReviewChapter,
    handleReviseByReview,
  };
}
