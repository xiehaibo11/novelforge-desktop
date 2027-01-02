import { useEffect, useRef, type ReactElement } from 'react';
import { WriterEditorEmptyState } from './WriterEditorEmptyState';
import { WriterChapterEditorHeader } from './WriterChapterEditorHeader';
import { WriterOutlineCard } from './WriterOutlineCard';
import { WriterAiToolbar } from './WriterAiToolbar';
import { DraftReviewNotice } from './DraftReviewNotice';
import { WriterGenerationStatus } from './WriterGenerationStatus';
import type { WriterStudioAll } from './writerStudioTypes';

export type WriterChapterEditorPaneProps = Pick<WriterStudioAll, 'persistChapterList' | 'setGenWarning' | 'chapters' | 'handleSwitchChapter' | 'writingChapterId' | 'project' | 'characters' | 'foreshadows' | 'fusionHistory' | 'hasLlmConfigured' | 'onLaunchFromBlueprint' | 'onResetProjectMemory' | 'onJumpToVideoDrama' | 'onJumpToPublish' | 'showChapterRail' | 'setShowChapterRail' | 'showBibleRail' | 'setShowBibleRail' | 'showOutlineCard' | 'setShowOutlineCard' | 'showFusionOptions' | 'setShowFusionOptions' | 'direction' | 'setDirection' | 'customContinuePrompt' | 'setCustomContinuePrompt' | 'injectFusionDna' | 'setInjectFusionDna' | 'targetChapterWords' | 'setTargetChapterWords' | 'setShowLaunchModal' | 'writerProgress' | 'activeChapter' | 'draftTitle' | 'setDraftTitle' | 'draftStatus' | 'setDraftStatus' | 'draftHook' | 'setDraftHook' | 'draftConflict' | 'setDraftConflict' | 'draftPayoff' | 'setDraftPayoff' | 'draftMeme' | 'setDraftMeme' | 'draftSceneBeats' | 'setDraftSceneBeats' | 'draftContent' | 'setDraftContent' | 'premiseDraft' | 'setPremiseDraft' | 'savingPremise' | 'autoPlanBeats' | 'setAutoPlanBeats' | 'planningBeats' | 'reviewingChapter' | 'revisingChapter' | 'reviewReport' | 'setReviewReport' | 'extractingLedger' | 'savingChapter' | 'generatingMode' | 'genElapsedSec' | 'genWarning' | 'resettingMemory' | 'hasResidualMemory' | 'activeFusionDna' | 'dynamicFusionChips' | 'isDirty' | 'currentChapterWords' | 'targetPct' | 'chapterGoalReached' | 'chapterBloated' | 'remainingWordsToTarget' | 'previousChapter' | 'nextChapter' | 'handleSaveCurrentChapter' | 'handleWriteNextChapter' | 'isWriting' | 'handleStopWriting' | 'autoNextChapter' | 'handleToggleAutoNext' | 'handleAddChapter' | 'handleImportFromBlueprint' | 'handleSendToDeAi' | 'handleExtractLedger' | 'handlePlanSceneBeats' | 'handleReviewChapter' | 'handleReviseByReview' | 'handleDismissFactDoubts' | 'handleGenerate' | 'handleTriggerResetMemory' | 'handleSaveOpeningPremise'>;

export function WriterChapterEditorPane({ persistChapterList, setGenWarning, chapters, handleSwitchChapter, writingChapterId, project, characters, foreshadows, fusionHistory, hasLlmConfigured, onLaunchFromBlueprint, onResetProjectMemory, onJumpToVideoDrama, onJumpToPublish, showChapterRail, setShowChapterRail, showBibleRail, setShowBibleRail, showOutlineCard, setShowOutlineCard, showFusionOptions, setShowFusionOptions, direction, setDirection, customContinuePrompt, setCustomContinuePrompt, injectFusionDna, setInjectFusionDna, targetChapterWords, setTargetChapterWords, setShowLaunchModal, writerProgress, activeChapter, draftTitle, setDraftTitle, draftStatus, setDraftStatus, draftHook, setDraftHook, draftConflict, setDraftConflict, draftPayoff, setDraftPayoff, draftMeme, setDraftMeme, draftSceneBeats, setDraftSceneBeats, draftContent, setDraftContent, premiseDraft, setPremiseDraft, savingPremise, autoPlanBeats, setAutoPlanBeats, planningBeats, reviewingChapter, revisingChapter, reviewReport, setReviewReport, extractingLedger, savingChapter, generatingMode, genElapsedSec, genWarning, resettingMemory, hasResidualMemory, activeFusionDna, dynamicFusionChips, isDirty, currentChapterWords, targetPct, chapterGoalReached, chapterBloated, remainingWordsToTarget, previousChapter, nextChapter, handleSaveCurrentChapter, handleWriteNextChapter, isWriting, handleStopWriting, autoNextChapter, handleToggleAutoNext, handleAddChapter, handleImportFromBlueprint, handleSendToDeAi, handleExtractLedger, handlePlanSceneBeats, handleReviewChapter, handleReviseByReview, handleDismissFactDoubts, handleGenerate, handleTriggerResetMemory, handleSaveOpeningPremise }: WriterChapterEditorPaneProps): ReactElement {
  const editorRef = useRef<HTMLTextAreaElement | null>(null);
  const stickBottomRef = useRef(true);
  const isStreamingHere = Boolean(activeChapter && writingChapterId === activeChapter.id);

  useEffect(() => {
    if (!isStreamingHere) {
      stickBottomRef.current = true;
      return;
    }
    const el = editorRef.current;
    if (!el || !stickBottomRef.current) return;
    const frame = requestAnimationFrame(() => {
      if (stickBottomRef.current && el.clientHeight > 0) el.scrollTop = el.scrollHeight;
    });
    return () => cancelAnimationFrame(frame);
  }, [draftContent, isStreamingHere]);

  return (
    <section className="flex-1 min-w-0 w-full lg:h-full bg-surface border border-border rounded-2xl p-3.5 flex flex-col gap-2.5 min-h-0 overflow-y-auto">
      {!activeChapter ? (
        <WriterEditorEmptyState
          characters={characters}
          foreshadows={foreshadows}
          fusionHistory={fusionHistory}
          onLaunchFromBlueprint={onLaunchFromBlueprint}
          onResetProjectMemory={onResetProjectMemory}
          setShowLaunchModal={setShowLaunchModal}
          savingChapter={savingChapter}
          resettingMemory={resettingMemory}
          hasResidualMemory={hasResidualMemory}
          handleAddChapter={handleAddChapter}
          handleImportFromBlueprint={handleImportFromBlueprint}
          handleTriggerResetMemory={handleTriggerResetMemory}
        />
      ) : (
        <>
          <WriterChapterEditorHeader
            showChapterRail={showChapterRail}
            setShowChapterRail={setShowChapterRail}
            showBibleRail={showBibleRail}
            setShowBibleRail={setShowBibleRail}
            showOutlineCard={showOutlineCard}
            setShowOutlineCard={setShowOutlineCard}
            targetChapterWords={targetChapterWords}
            setTargetChapterWords={setTargetChapterWords}
            draftTitle={draftTitle}
            setDraftTitle={setDraftTitle}
            draftStatus={draftStatus}
            setDraftStatus={setDraftStatus}
            savingChapter={savingChapter}
            isDirty={isDirty}
            currentChapterWords={currentChapterWords}
            targetPct={targetPct}
            chapterGoalReached={chapterGoalReached}
            chapterBloated={chapterBloated}
            previousChapter={previousChapter}
            handleSaveCurrentChapter={handleSaveCurrentChapter}
          />
          {showOutlineCard && (
            <WriterOutlineCard
              project={project}
              draftHook={draftHook}
              setDraftHook={setDraftHook}
              draftConflict={draftConflict}
              setDraftConflict={setDraftConflict}
              draftPayoff={draftPayoff}
              setDraftPayoff={setDraftPayoff}
              draftMeme={draftMeme}
              setDraftMeme={setDraftMeme}
              draftSceneBeats={draftSceneBeats}
              setDraftSceneBeats={setDraftSceneBeats}
              premiseDraft={premiseDraft}
              setPremiseDraft={setPremiseDraft}
              savingPremise={savingPremise}
              autoPlanBeats={autoPlanBeats}
              setAutoPlanBeats={setAutoPlanBeats}
              planningBeats={planningBeats}
              savingChapter={savingChapter}
              generatingMode={generatingMode}
              handlePlanSceneBeats={handlePlanSceneBeats}
              handleSaveOpeningPremise={handleSaveOpeningPremise}
            />
          )}
          <WriterAiToolbar
            hasLlmConfigured={hasLlmConfigured}
            onJumpToVideoDrama={onJumpToVideoDrama}
            onJumpToPublish={onJumpToPublish}
            showFusionOptions={showFusionOptions}
            setShowFusionOptions={setShowFusionOptions}
            direction={direction}
            setDirection={setDirection}
            customContinuePrompt={customContinuePrompt}
            setCustomContinuePrompt={setCustomContinuePrompt}
            injectFusionDna={injectFusionDna}
            setInjectFusionDna={setInjectFusionDna}
            targetChapterWords={targetChapterWords}
            activeChapter={activeChapter}
            draftContent={draftContent}
            reviewingChapter={reviewingChapter}
            extractingLedger={extractingLedger}
            generatingMode={generatingMode}
            activeFusionDna={activeFusionDna}
            dynamicFusionChips={dynamicFusionChips}
            currentChapterWords={currentChapterWords}
            remainingWordsToTarget={remainingWordsToTarget}
            nextChapter={nextChapter}
            handleWriteNextChapter={handleWriteNextChapter}
            isWriting={isWriting}
            handleStopWriting={handleStopWriting}
            autoNextChapter={autoNextChapter}
            handleToggleAutoNext={handleToggleAutoNext}
            handleSendToDeAi={handleSendToDeAi}
            handleExtractLedger={handleExtractLedger}
            handleReviewChapter={handleReviewChapter}
            handleGenerate={handleGenerate}
          />
          <DraftReviewNotice
            chapter={activeChapter}
            blocked={isDirty || savingChapter || isWriting || extractingLedger || revisingChapter}
            onConfirm={async () => {
              const ok = await persistChapterList(
                (items) => items.map((ch) => ch.id === activeChapter.id && ch.content === activeChapter.content
                  ? { ...ch, incompleteReason: undefined, reviewReason: undefined }
                  : ch),
                undefined,
                project.id,
              );
              if (ok) setGenWarning(null);
            }}
          />
          <WriterGenerationStatus
            writerProgress={writerProgress}
            chapters={chapters}
            activeChapter={activeChapter}
            handleSwitchChapter={handleSwitchChapter}
            revisingChapter={revisingChapter}
            reviewReport={reviewReport}
            setReviewReport={setReviewReport}
            generatingMode={generatingMode}
            genElapsedSec={genElapsedSec}
            genWarning={genWarning}
            handleReviseByReview={handleReviseByReview}
            handleDismissFactDoubts={handleDismissFactDoubts}
          />
          {/* Main Novel Prose Textarea (Fills Remaining Full Height) */}
          <textarea
            ref={editorRef}
            data-nf-streaming={isStreamingHere}
            value={draftContent}
            onChange={(e) => setDraftContent(e.target.value)}
            onScroll={(e) => {
              if (!isStreamingHere) return;
              const el = e.currentTarget;
              stickBottomRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < 64;
            }}
            // 只锁 AI 正在写或记账的这一章：这两个流程结束时会用开始时的正文快照回填，期间打的字会被冲掉
            readOnly={writingChapterId === activeChapter.id || (extractingLedger && writingChapterId === null)}
            placeholder={`在此撰写本章正文，或点击上方「四幕写满 ${targetChapterWords} 字」按四幕起承转合结构直接成章；若已有试写开篇，可点「一键补满至 ${targetChapterWords} 字」无缝续足全章…`}
            className="flex-1 min-h-[280px] w-full p-4 rounded-xl bg-canvas border border-border text-[15px] leading-8 text-slate-100 placeholder:text-slate-500 outline-none transition-colors focus-visible:border-cyber/70 focus-visible:ring-2 focus-visible:ring-cyber/30 resize-none font-sans overflow-y-auto read-only:cursor-wait read-only:opacity-80"
          />
        </>
      )}
    </section>
  );
}
