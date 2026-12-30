import type { ChapterItem, StoryLedger } from '@shared/types';
import type { WriterStudioShared, ChapterListActions, LedgerActions } from './writerStudioTypes';

export function useLedgerActions(ctx: WriterStudioShared & ChapterListActions): LedgerActions {
  const {
    api, project, characters, foreshadows, onCharactersSaved, onForeshadowsSaved, onStoryLedgerSaved, onNotify,
    isMountedRef, stopRequestedRef, projectIdRef, setBibleTab, useLlm, premiseDraft, setExtractingLedger, setSavingLedger, ledgerDraft, hasLlmConfigured,
    setLedgerDraft, ledgerSaveTimerRef, activeChapterIdRef, charactersRef, foreshadowsRef, storyLedgerRef, chaptersRef, buildUpdatedActiveChapter, persistChapterList,
  } = ctx;
  function handleLedgerDraftChange(next: StoryLedger): void {
    const originProjectId = projectIdRef.current;
    setLedgerDraft(next);
    if (ledgerSaveTimerRef.current !== null) {
      window.clearTimeout(ledgerSaveTimerRef.current);
    }
    setSavingLedger(true);
    ledgerSaveTimerRef.current = window.setTimeout(() => {
      ledgerSaveTimerRef.current = null;
      void (async () => {
        try {
          const res = await api.saveStoryLedger(next, originProjectId);
          if (isMountedRef.current && res.ok && projectIdRef.current === originProjectId) {
            onStoryLedgerSaved(res.data);
          }
        } finally {
          if (isMountedRef.current) {
            setSavingLedger(false);
          }
        }
      })();
    }, 450);
  }

  /** 写完正文后用本地规则先更新账本（不到 10 毫秒）；没接大模型时顺带认出新人物 */
  async function autoSyncCastAndLedger(
    savedChapter: ChapterItem,
    originProjectId: string,
  ): Promise<void> {
    try {
      const res = await api.extractChapterLedger({
        chapter: savedChapter,
        project: {
          title: project.title,
          premise: premiseDraft.trim() || project.premise,
          goldenFinger: project.goldenFinger,
          styles: project.styles,
          writerSkillIds: project.writerSkillIds,
        },
        characters: charactersRef.current,
        openForeshadows: foreshadowsRef.current.filter((f) => f.status === 'open'),
        currentLedger: storyLedgerRef.current,
        useLlm: false,
      });
      if (!isMountedRef.current || !res.ok) return;
      const data = res.data;

      const savedLedgerRes = await api.saveStoryLedger(data.updatedLedger, originProjectId);
      if (isMountedRef.current && savedLedgerRes.ok && projectIdRef.current === originProjectId) {
        setLedgerDraft(savedLedgerRes.data);
        onStoryLedgerSaved(savedLedgerRes.data);
      }

      // 本地规则认人名常认错（「闻言」「双手」）；接了大模型就等写下一章前记账时由它来认，身份性格也一并写全
      if (data.newCharacters.length > 0 && !(useLlm && hasLlmConfigured)) {
        const existingNames = new Set(charactersRef.current.map((c) => c.name.trim()));
        const uniqueNew = data.newCharacters.filter((nc) => !existingNames.has(nc.name.trim()));
        if (uniqueNew.length > 0) {
          const mergedChars = [...charactersRef.current, ...uniqueNew];
          const charRes = await api.saveCharacters(mergedChars, originProjectId);
          if (isMountedRef.current && charRes.ok && projectIdRef.current === originProjectId) {
            onCharactersSaved(charRes.data);
            onNotify(
              `已自动识别并新增 ${uniqueNew.length} 位出场角色入右侧角色卡：${uniqueNew.map((c) => c.name).join('、')}`,
              'success',
            );
          }
        }
      }
    } catch {
      // Best-effort post-write cast discovery
    }
  }

  /** 同步记忆账本，不传章节就是正在看的这一章；返回账本和本章（含草稿与摘要）是否已存好 */
  async function handleExtractLedger(chapter?: ChapterItem): Promise<boolean> {
    const current = chapter ?? buildUpdatedActiveChapter();
    if (!current || !current.content.trim()) {
      onNotify('请先生成或填写本章正文后再同步记忆账本', 'info');
      return false;
    }
    const originProjectId = projectIdRef.current;
    const storedContent = chaptersRef.current.find((ch) => ch.id === current.id)?.content;
    stopRequestedRef.current = false;
    setExtractingLedger(true);
    try {
      const res = await api.extractChapterLedger({
        chapter: current,
        project: {
          title: project.title,
          premise: premiseDraft.trim() || project.premise,
          goldenFinger: project.goldenFinger,
          styles: project.styles,
          writerSkillIds: project.writerSkillIds,
        },
        characters,
        openForeshadows: foreshadows.filter((f) => f.status === 'open'),
        currentLedger: ledgerDraft,
        useLlm,
      });
      if (!isMountedRef.current) return false;
      if (!res.ok) {
        if (!stopRequestedRef.current) onNotify(`同步记忆账本失败：${res.error.message}`, 'error');
        return false;
      }

      const data = res.data;
      const savedLedgerRes = await api.saveStoryLedger(data.updatedLedger, originProjectId);
      if (!isMountedRef.current || projectIdRef.current !== originProjectId) return false;
      setLedgerDraft(data.updatedLedger);
      if (savedLedgerRes.ok) {
        onStoryLedgerSaved(savedLedgerRes.data);
      }

      // 将本章摘要连同分析所用的草稿一起写回章节，便于后续衔接
      const updatedChapter: ChapterItem = {
        ...current,
        chapterSummary: data.chapterSummary,
        updatedAt: new Date().toISOString(),
      };
      // 记账要半分钟，期间后台可能把这一章精修完了：作者自己没动过正文，就留精修版，只补上摘要
      const keepStored = (ch: ChapterItem): boolean => ch.content !== storedContent && current.content === storedContent;
      const chaptersSaved = await persistChapterList(
        (latest) =>
          latest.map((ch) => {
            if (ch.id !== current.id) return ch;
            return keepStored(ch)
              ? { ...updatedChapter, content: ch.content, status: ch.status, aiScore: ch.aiScore, factDoubts: ch.factDoubts, otherVersion: ch.otherVersion }
              : updatedChapter;
          }),
        undefined,
        originProjectId,
      );

      // 合并新出场具名人物 & 角色最新状态
      let addedCharsCount = 0;
      if (data.newCharacters.length > 0 || data.characterStateUpdates.length > 0) {
        const stateMap = new Map(
          data.characterStateUpdates.map((u) => [u.name.trim(), u.currentState]),
        );
        const existingNames = new Set(charactersRef.current.map((c) => c.name.trim()));
        const updatedExisting = charactersRef.current.map((c) => {
          const nextState = stateMap.get(c.name.trim());
          return nextState ? { ...c, currentState: nextState } : c;
        });
        const uniqueNew = data.newCharacters.filter((nc) => !existingNames.has(nc.name.trim()));
        addedCharsCount = uniqueNew.length;
        const mergedChars = [...updatedExisting, ...uniqueNew];
        const charRes = await api.saveCharacters(mergedChars, originProjectId);
        if (isMountedRef.current && charRes.ok && projectIdRef.current === originProjectId) {
          onCharactersSaved(charRes.data);
        }
      }

      // 合并伏笔变动
      if (data.resolvedForeshadowIds.length > 0 || data.newForeshadows.length > 0) {
        const resolvedSet = new Set(data.resolvedForeshadowIds);
        const updatedFs = foreshadowsRef.current.map((f) =>
          resolvedSet.has(f.id)
            ? { ...f, status: 'resolved' as const, resolvedChapter: current.chapterNo }
            : f,
        );
        const existingTitles = new Set(updatedFs.map((f) => f.title.trim()));
        const freshFs = data.newForeshadows.filter((nf) => !existingTitles.has(nf.title.trim()));
        const fsRes = await api.saveForeshadows([...freshFs, ...updatedFs], originProjectId);
        if (isMountedRef.current && fsRes.ok && projectIdRef.current === originProjectId) {
          onForeshadowsSaved(fsRes.data);
        }
      }

      if (activeChapterIdRef.current === current.id) setBibleTab('ledger');
      onNotify(
        `记忆账本已同步（第 ${current.chapterNo} 章摘要已记账${addedCharsCount > 0 ? ` · 自动沉淀 ${addedCharsCount} 位新人物入角色卡` : ''}）`,
        'success',
      );
      if (data.warning) {
        onNotify(data.warning, 'info');
      }
      return chaptersSaved;
    } catch (err: unknown) {
      if (isMountedRef.current) {
        onNotify(err instanceof Error ? err.message : '同步记忆账本异常', 'error');
      }
      return false;
    } finally {
      if (isMountedRef.current) {
        setExtractingLedger(false);
      }
    }
  }


  return {
    handleLedgerDraftChange,
    autoSyncCastAndLedger,
    handleExtractLedger,
  };
}
