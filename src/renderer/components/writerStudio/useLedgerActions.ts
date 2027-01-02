import type { ChapterItem, StoryLedger } from '@shared/types';
import type { WriterStudioShared, ChapterListActions, LedgerActions } from './writerStudioTypes';

export function useLedgerActions(ctx: WriterStudioShared & ChapterListActions): LedgerActions {
  const {
    api, project, characters, foreshadows, onCharactersSaved, onForeshadowsSaved, onStoryLedgerSaved, onNotify,
    isMountedRef, stopRequestedRef, projectIdRef, setBibleTab, premiseDraft, setExtractingLedger, setSavingLedger, setGenWarning, ledgerDraft,
    setLedgerDraft, ledgerSaveTimerRef, activeChapterIdRef, charactersRef, foreshadowsRef, chaptersRef, storyLedgerRef, buildUpdatedActiveChapter, persistChapterList,
  } = ctx;
  const getLiveCharacters = () => (Array.isArray(charactersRef?.current) ? charactersRef.current : characters);
  const getLiveForeshadows = () => (Array.isArray(foreshadowsRef?.current) ? foreshadowsRef.current : foreshadows);
  const getLiveLedger = (): StoryLedger | undefined =>
    storyLedgerRef && typeof storyLedgerRef === 'object' && storyLedgerRef.current
      ? storyLedgerRef.current
      : ledgerDraft && typeof ledgerDraft === 'object'
        ? ledgerDraft
        : undefined;
  function handleLedgerDraftChange(next: StoryLedger): void {
    const originProjectId = projectIdRef.current;
    setLedgerDraft(next);
    if (storyLedgerRef && typeof storyLedgerRef === 'object') storyLedgerRef.current = next;
    if (ledgerSaveTimerRef.current !== null) {
      window.clearTimeout(ledgerSaveTimerRef.current);
    }
    setSavingLedger(true);
    ledgerSaveTimerRef.current = window.setTimeout(() => {
      ledgerSaveTimerRef.current = null;
      void (async () => {
        try {
          if (!isMountedRef.current || projectIdRef.current !== originProjectId) return;
          // 防抖期间若另一个保存移除了旧事件，只写当前这份，不能把旧事件写回来。
          const pending = getLiveLedger() ?? next;
          const res = await api.saveStoryLedger(pending, originProjectId);
          if (isMountedRef.current && res.ok && projectIdRef.current === originProjectId && !ledgerSaveTimerRef.current) {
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

  /** 同步记忆账本，不传章节就是正在看的这一章；返回账本和本章（含草稿与摘要）是否已存好 */
  async function handleExtractLedger(chapter?: ChapterItem): Promise<boolean> {
    const current = chapter ?? buildUpdatedActiveChapter();
    if (!current || !current.content.trim()) {
      onNotify('请先生成或填写本章正文后再同步记忆账本', 'info');
      return false;
    }
    const originProjectId = projectIdRef.current;
    const sameBook = (): boolean => isMountedRef.current && projectIdRef.current === originProjectId;
    const findChapter = (): ChapterItem | undefined => chaptersRef.current.find((ch) => ch.id === current.id);
    const stored = findChapter();
    const storedContent = stored?.content;
    // 只写回作者在本次同步前动过的编辑字段。后台新产生的精修版、发布状态和中断标记跟随最新存档。
    const fields = {
      ...(current.title !== stored?.title ? { title: current.title } : {}),
      ...(current.outlineHook !== stored?.outlineHook ? { outlineHook: current.outlineHook } : {}),
      ...(current.outlineConflict !== stored?.outlineConflict ? { outlineConflict: current.outlineConflict } : {}),
      ...(current.outlinePayoff !== stored?.outlinePayoff ? { outlinePayoff: current.outlinePayoff } : {}),
      ...(current.memeLine !== stored?.memeLine ? { memeLine: current.memeLine } : {}),
      ...(current.sceneBeats !== stored?.sceneBeats ? { sceneBeats: current.sceneBeats } : {}),
      ...(current.status !== stored?.status ? { status: current.status } : {}),
    };
    const baselineLedger = getLiveLedger();
    const baselineCharacters = getLiveCharacters();
    const baselineForeshadows = getLiveForeshadows();
    const baselineIrreversible = baselineLedger?.irreversibleFacts ?? [];
    stopRequestedRef.current = false;
    setExtractingLedger(true);
    try {
      const extract = (source: ChapterItem) => api.extractChapterLedger({
        chapter: source,
        project: {
          title: project.title,
          premise: premiseDraft.trim() || project.premise,
          goldenFinger: project.goldenFinger,
          styles: project.styles,
          writerSkillIds: project.writerSkillIds,
          writingWeights: project.writingWeights,
        },
        characters: baselineCharacters,
        // 原来在本章回收的线索，重记账时允许 AI 根据新版正文纠正。
        openForeshadows: baselineForeshadows
          .filter((f) => f.plantedChapter <= source.chapterNo && (f.status === 'open' || f.resolvedChapter === source.chapterNo))
          .map((f) => ({ ...f, status: 'open' as const, resolvedChapter: undefined })),
        currentLedger: getLiveLedger() ?? ledgerDraft,
      });
      let source = current;
      let res = await extract(source);
      if (!sameBook() || stopRequestedRef.current) return false;
      const latest = findChapter();
      if (!latest || latest.chapterNo !== current.chapterNo) throw new Error('目录已变化，请重新同步');
      if (latest.content !== storedContent && current.content === storedContent) {
        // 正文在记账期间被后台精修，旧结果绝不能套到新稿。最多重试一次。
        if (!latest.content.trim()) throw new Error('本章正文已清空，已停止同步');
        source = latest;
        res = await extract(source);
        if (!sameBook() || stopRequestedRef.current) return false;
      }
      if (!res.ok) throw new Error(res.error.message);
      const checkSource = (): void => {
        const live = findChapter();
        if (!live || live.chapterNo !== source.chapterNo || live.content !== source.content) {
          throw new Error('记账期间正文或目录已变化，已停止同步，请按最新内容重新记账');
        }
      };
      if (source === current && current.content !== storedContent) {
        // 先存作者主动提交的草稿并清掉旧摘要，再落新账。即使这次摘要文字相同也能正确标记。
        const saved = await persistChapterList((list) => list.map((ch) => {
          if (ch.id !== current.id || ch.chapterNo !== current.chapterNo) return ch;
          if (ch.content !== storedContent && ch.otherVersion?.content !== storedContent) return ch;
          return { ...ch, ...fields, content: current.content, chapterSummary: undefined, updatedAt: current.updatedAt };
        }), undefined, originProjectId);
        if (!saved || !sameBook() || stopRequestedRef.current) return false;
      }
      checkSource();
      const data = res.data;
      // 合并新出场具名人物 & 角色最新状态
      let addedCharsCount = 0;
      if (data.newCharacters.length > 0 || data.characterStateUpdates.length > 0) {
        const liveChars = getLiveCharacters();
        const originalStates = new Map(baselineCharacters.map((c) => [c.id, c.currentState]));
        const stateMap = new Map(
          data.characterStateUpdates.map((u) => [u.name.trim(), u.currentState]),
        );
        const existingNames = new Set(liveChars.map((c) => c.name.trim()));
        const updatedExisting = liveChars.map((c) => {
          const nextState = stateMap.get(c.name.trim());
          return nextState && originalStates.get(c.id) === c.currentState ? { ...c, currentState: nextState } : c;
        });
        const uniqueNew = data.newCharacters.filter((nc) => !existingNames.has(nc.name.trim()));
        addedCharsCount = uniqueNew.length;
        const mergedChars = [...updatedExisting, ...uniqueNew];
        const charRes = await api.saveCharacters(mergedChars, originProjectId);
        if (!sameBook() || stopRequestedRef.current) return false;
        if (!charRes.ok) throw new Error(`角色卡保存失败，${charRes.error.message}`);
        charactersRef.current = charRes.data;
        onCharactersSaved(charRes.data);
        checkSource();
      }

      // 合并伏笔变动
      if (data.resolvedForeshadowIds.length > 0 || data.newForeshadows.length > 0) {
        const resolvedSet = new Set(data.resolvedForeshadowIds);
        const baselineFs = new Map(baselineForeshadows.map((f) => [f.id, f]));
        const revisions = new Map(data.newForeshadows.map((f) => [f.id, f]));
        const updatedFs = getLiveForeshadows().map((f) => {
          const before = baselineFs.get(f.id);
          if (!before || before.status !== f.status || before.detail !== f.detail || before.title !== f.title) return f;
          if (resolvedSet.has(f.id)) return { ...f, status: 'resolved' as const, resolvedChapter: current.chapterNo };
          const revision = revisions.get(f.id);
          return revision ? { ...f, detail: revision.detail, status: 'open' as const, resolvedChapter: undefined } : f;
        });
        const existingTitles = new Set(updatedFs.map((f) => f.title.trim()));
        const freshFs = data.newForeshadows.filter((nf) => !baselineFs.has(nf.id) && !existingTitles.has(nf.title.trim()));
        const fsRes = await api.saveForeshadows([...freshFs, ...updatedFs], originProjectId);
        if (!sameBook() || stopRequestedRef.current) return false;
        if (!fsRes.ok) throw new Error(`伏笔保存失败，${fsRes.error.message}`);
        foreshadowsRef.current = fsRes.data;
        onForeshadowsSaved(fsRes.data);
        checkSource();
      }

      // 只替换本章事件，保留记账期间其它章节的改动，以及作者手改的规则、道具、文风和铁账。
      const liveLedger = getLiveLedger() ?? baselineLedger;
      const liveIrreversible = liveLedger?.irreversibleFacts ?? [];
      const changes = (data.updatedLedger.irreversibleFacts ?? []).filter((f) => !baselineIrreversible.includes(f));
      const facts = JSON.stringify(liveIrreversible) === JSON.stringify(baselineIrreversible)
        ? data.updatedLedger.irreversibleFacts
        : Array.from(new Set([...liveIrreversible, ...changes])).slice(-60);
      const updated = data.updatedLedger;
      const chapterEvents = [
        ...(liveLedger?.chapterEvents ?? []).filter((ev) => ev.chapterNo !== current.chapterNo),
        ...(updated.chapterEvents ?? []).filter((ev) => ev.chapterNo === current.chapterNo),
      ].sort((a, b) => a.chapterNo - b.chapterNo).slice(-24);
      const ledgerToSave: StoryLedger = { ...updated, chapterEvents, irreversibleFacts: facts };
      if (liveLedger && baselineLedger) {
        if (JSON.stringify(liveLedger.worldRules) !== JSON.stringify(baselineLedger.worldRules)) ledgerToSave.worldRules = liveLedger.worldRules;
        if (liveLedger.styleSample !== baselineLedger.styleSample) ledgerToSave.styleSample = liveLedger.styleSample;
        if (JSON.stringify(liveLedger.inventory) !== JSON.stringify(baselineLedger.inventory)) ledgerToSave.inventory = liveLedger.inventory;
        if (liveLedger.protagonistState !== baselineLedger.protagonistState) ledgerToSave.protagonistState = liveLedger.protagonistState;
        if (liveLedger.currentTimeLocation !== baselineLedger.currentTimeLocation) ledgerToSave.currentTimeLocation = liveLedger.currentTimeLocation;
      }
      if (typeof ledgerSaveTimerRef.current === 'number') {
        window.clearTimeout(ledgerSaveTimerRef.current);
        ledgerSaveTimerRef.current = null;
        setSavingLedger(false);
      }
      const savedLedgerRes = await api.saveStoryLedger(ledgerToSave, originProjectId);
      if (!sameBook() || stopRequestedRef.current) return false;
      if (!savedLedgerRes.ok) throw new Error(`账本保存失败，${savedLedgerRes.error.message}`);
      checkSource();
      if (typeof ledgerSaveTimerRef.current !== 'number') {
        if (storyLedgerRef && typeof storyLedgerRef === 'object') storyLedgerRef.current = savedLedgerRes.data;
        setLedgerDraft(savedLedgerRes.data);
      }
      onStoryLedgerSaved(savedLedgerRes.data);

      // 所有记忆数据都存好才打上已同步标记。写回时以最新章节对象为准，保留精修和发布状态。
      const chaptersSaved = await persistChapterList(
        (list) => list.map((ch) => {
          if (ch.id !== current.id || ch.content !== source.content || ch.chapterNo !== source.chapterNo) return ch;
          return { ...ch, ...fields, chapterSummary: data.chapterSummary, updatedAt: new Date().toISOString() };
        }),
        undefined,
        originProjectId,
      );
      if (!chaptersSaved || !sameBook() || stopRequestedRef.current) return false;
      checkSource();
      if (findChapter()?.chapterSummary !== data.chapterSummary) throw new Error('章节摘要没有保存，请重新记账');
      if (activeChapterIdRef.current === current.id) setBibleTab('ledger');
      onNotify(
        `记忆账本已同步（第 ${current.chapterNo} 章摘要已记账${addedCharsCount > 0 ? ` · 自动沉淀 ${addedCharsCount} 位新人物入角色卡` : ''}）`,
        'success',
      );
      return true;
    } catch (err: unknown) {
      if (sameBook() && !stopRequestedRef.current) {
        const reason = err instanceof Error ? err.message : '同步记忆账本异常';
        setGenWarning(`没记成账（第 ${current.chapterNo} 章）：${reason}`);
        onNotify(reason, 'error');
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
    handleExtractLedger,
  };
}
