import type { ReactElement } from 'react';
import { LaunchNovelModal } from './LaunchNovelModal';
import { useWriterStudioState } from './writerStudio/useWriterStudioState';
import { useWriterFusionContext } from './writerStudio/useWriterFusionContext';
import { useWriterStudioDerived } from './writerStudio/useWriterStudioDerived';
import { useWriterSyncEffects } from './writerStudio/useWriterSyncEffects';
import { useChapterListActions } from './writerStudio/useChapterListActions';
import { useLedgerActions } from './writerStudio/useLedgerActions';
import { useChapterQualityActions } from './writerStudio/useChapterQualityActions';
import { useChapterGenerateActions } from './writerStudio/useChapterGenerateActions';
import { useWriterProjectActions } from './writerStudio/useWriterProjectActions';
import { useStoryBibleActions } from './writerStudio/useStoryBibleActions';
import { WriterStudioHeader } from './writerStudio/WriterStudioHeader';
import { WriterFusionBanner } from './writerStudio/WriterFusionBanner';
import { WriterChapterRail } from './writerStudio/WriterChapterRail';
import { WriterChapterEditorPane } from './writerStudio/WriterChapterEditorPane';
import { WriterBiblePane } from './writerStudio/WriterBiblePane';
import type { WriterStudioShared, WriterStudioViewProps } from './writerStudio/writerStudioTypes';

export type { WriterStudioViewProps } from './writerStudio/writerStudioTypes';

export function WriterStudioView(props: WriterStudioViewProps): ReactElement {
  const resetVersion = props.resetVersion ?? 0;
  const deconstructedBooks = props.deconstructedBooks ?? [];
  const base = useWriterStudioState(props);
  const fusion = useWriterFusionContext({ ...props, deconstructedBooks });
  const derived = useWriterStudioDerived({ ...props, ...base });
  const shared: WriterStudioShared = { ...props, resetVersion, deconstructedBooks, ...base, ...fusion, ...derived };
  useWriterSyncEffects(shared);
  const listActions = useChapterListActions(shared);
  const ledgerActions = useLedgerActions({ ...shared, ...listActions });
  const qualityActions = useChapterQualityActions({ ...shared, ...listActions });
  const generateActions = useChapterGenerateActions({ ...shared, ...listActions, ...ledgerActions });
  const projectActions = useWriterProjectActions({ ...shared, ...listActions });
  const bibleActions = useStoryBibleActions(shared);
  const {
    project, chapters, characters, foreshadows, fusionHistory, hasLlmConfigured, onLaunchFromBlueprint, onResetProjectMemory, onClearFusionHistory, onJumpToVideoDrama, onJumpToPublish, userToggledLlmRef,
    bibleTab, setBibleTab, showChapterRail, setShowChapterRail, showBibleRail, setShowBibleRail, chapterRailQuery, setChapterRailQuery, chapterRailVolume, setChapterRailVolume, chapterRailLimit, setChapterRailLimit,
    showOutlineCard, setShowOutlineCard, showFusionOptions, setShowFusionOptions, showAddCharForm, setShowAddCharForm, showAddFsForm, setShowAddFsForm, useLlm, setUseLlm, direction, setDirection,
    customContinuePrompt, setCustomContinuePrompt, injectFusionDna, setInjectFusionDna, targetChapterWords, setTargetChapterWords, setSelectedImportBpId, showLaunchModal, setShowLaunchModal, launchModalInitialMode, setLaunchModalInitialMode, launchingBp,
    generatingNextOutline, writerProgress, activeChapter, draftTitle, setDraftTitle, draftStatus, setDraftStatus, draftHook, setDraftHook, draftConflict, setDraftConflict, draftPayoff,
    setDraftPayoff, draftMeme, setDraftMeme, draftSceneBeats, setDraftSceneBeats, draftContent, setDraftContent, premiseDraft, setPremiseDraft, savingPremise, autoDiscoverCast, setAutoDiscoverCast,
    autoPlanBeats, setAutoPlanBeats, planningBeats, reviewingChapter, revisingChapter, reviewReport, setReviewReport, extractingLedger, savingLedger, ledgerDraft, editingCharId, setEditingCharId,
    editingCharName, setEditingCharName, newCharName, setNewCharName, newCharRole, setNewCharRole, newCharArchetype, setNewCharArchetype, newCharCatchphrase, setNewCharCatchphrase, newFsTitle, setNewFsTitle,
    newFsDetail, setNewFsDetail, savingChapter, generatingMode, genElapsedSec, exportingType, genWarning, confirmingResetMemory, resettingMemory, chapterVolumes, filteredRailChapters, visibleRailChapters,
    hasResidualMemory, activeFusionDna, dynamicFusionChips, isDirty, totalBookWords, currentChapterWords, targetPct, chapterGoalReached, chapterBloated, remainingWordsToTarget, openForeshadowCount, selectedImportBlueprint,
    previousChapter, nextChapter,
  } = shared;
  const {
    handleSaveCurrentChapter, handleSwitchChapter, handleAddChapter, handleDeleteChapter, handleImportFromBlueprint, handleExportBook, handleSendToDeAi,
  } = listActions;
  const {
    handleLedgerDraftChange, handleExtractLedger,
  } = ledgerActions;
  const {
    handlePlanSceneBeats, handleReviewChapter, handleReviseByReview,
  } = qualityActions;
  const {
    handleGenerate,
  } = generateActions;
  const {
    handleTriggerResetMemory, handleGenerateNextOutline, handleConfirmBlueprintLaunch,
  } = projectActions;
  const {
    handleAddCharacter, handleSaveOpeningPremise, handleRenameCharacter, handleDeleteCharacter, handleAddForeshadow, handleToggleForeshadowStatus, handleDeleteForeshadow,
  } = bibleActions;

  return (
    <div className="p-3.5 xl:p-4 max-w-[1720px] mx-auto lg:h-[calc(100vh-56px)] flex flex-col gap-3">
      {/* Compact Single-Row Studio Header */}
      <WriterStudioHeader
        chapters={chapters}
        fusionHistory={fusionHistory}
        onLaunchFromBlueprint={onLaunchFromBlueprint}
        onResetProjectMemory={onResetProjectMemory}
        showChapterRail={showChapterRail}
        setShowChapterRail={setShowChapterRail}
        showBibleRail={showBibleRail}
        setShowBibleRail={setShowBibleRail}
        setShowLaunchModal={setShowLaunchModal}
        setLaunchModalInitialMode={setLaunchModalInitialMode}
        savingChapter={savingChapter}
        generatingMode={generatingMode}
        exportingType={exportingType}
        confirmingResetMemory={confirmingResetMemory}
        resettingMemory={resettingMemory}
        hasResidualMemory={hasResidualMemory}
        totalBookWords={totalBookWords}
        openForeshadowCount={openForeshadowCount}
        handleImportFromBlueprint={handleImportFromBlueprint}
        handleExportBook={handleExportBook}
        handleTriggerResetMemory={handleTriggerResetMemory}
      />
      {/* Quick Blueprint-to-Writing Banner whenever a newer fusion blueprint hasn't been loaded into the current project */}
      {fusionHistory.length > 0 &&
        selectedImportBlueprint &&
        project.sourceBlueprintId !== fusionHistory[0].id && (
        <WriterFusionBanner
          fusionHistory={fusionHistory}
          onLaunchFromBlueprint={onLaunchFromBlueprint}
          onClearFusionHistory={onClearFusionHistory}
          setSelectedImportBpId={setSelectedImportBpId}
          setShowLaunchModal={setShowLaunchModal}
          setLaunchModalInitialMode={setLaunchModalInitialMode}
          selectedImportBlueprint={selectedImportBlueprint}
          handleImportFromBlueprint={handleImportFromBlueprint}
        />
      )}

      {/* 3-Pane Flush Full-Viewport Writer IDE Layout (All 3 Columns Even Bottom Edge) */}
      <div className="flex-1 min-h-0 flex flex-col lg:flex-row gap-3 items-stretch">
        {showChapterRail && (
          <WriterChapterRail
            chapters={chapters}
            setShowChapterRail={setShowChapterRail}
            chapterRailQuery={chapterRailQuery}
            setChapterRailQuery={setChapterRailQuery}
            chapterRailVolume={chapterRailVolume}
            setChapterRailVolume={setChapterRailVolume}
            chapterRailLimit={chapterRailLimit}
            setChapterRailLimit={setChapterRailLimit}
            targetChapterWords={targetChapterWords}
            generatingNextOutline={generatingNextOutline}
            activeChapter={activeChapter}
            draftTitle={draftTitle}
            draftStatus={draftStatus}
            savingChapter={savingChapter}
            generatingMode={generatingMode}
            chapterVolumes={chapterVolumes}
            filteredRailChapters={filteredRailChapters}
            visibleRailChapters={visibleRailChapters}
            totalBookWords={totalBookWords}
            currentChapterWords={currentChapterWords}
            handleSwitchChapter={handleSwitchChapter}
            handleAddChapter={handleAddChapter}
            handleDeleteChapter={handleDeleteChapter}
            handleGenerateNextOutline={handleGenerateNextOutline}
          />
        )}
        <WriterChapterEditorPane
          project={project}
          characters={characters}
          foreshadows={foreshadows}
          fusionHistory={fusionHistory}
          hasLlmConfigured={hasLlmConfigured}
          onLaunchFromBlueprint={onLaunchFromBlueprint}
          onResetProjectMemory={onResetProjectMemory}
          onJumpToVideoDrama={onJumpToVideoDrama}
          onJumpToPublish={onJumpToPublish}
          userToggledLlmRef={userToggledLlmRef}
          showChapterRail={showChapterRail}
          setShowChapterRail={setShowChapterRail}
          showBibleRail={showBibleRail}
          setShowBibleRail={setShowBibleRail}
          showOutlineCard={showOutlineCard}
          setShowOutlineCard={setShowOutlineCard}
          showFusionOptions={showFusionOptions}
          setShowFusionOptions={setShowFusionOptions}
          useLlm={useLlm}
          setUseLlm={setUseLlm}
          direction={direction}
          setDirection={setDirection}
          customContinuePrompt={customContinuePrompt}
          setCustomContinuePrompt={setCustomContinuePrompt}
          injectFusionDna={injectFusionDna}
          setInjectFusionDna={setInjectFusionDna}
          targetChapterWords={targetChapterWords}
          setTargetChapterWords={setTargetChapterWords}
          setShowLaunchModal={setShowLaunchModal}
          writerProgress={writerProgress}
          activeChapter={activeChapter}
          draftTitle={draftTitle}
          setDraftTitle={setDraftTitle}
          draftStatus={draftStatus}
          setDraftStatus={setDraftStatus}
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
          draftContent={draftContent}
          setDraftContent={setDraftContent}
          premiseDraft={premiseDraft}
          setPremiseDraft={setPremiseDraft}
          savingPremise={savingPremise}
          autoPlanBeats={autoPlanBeats}
          setAutoPlanBeats={setAutoPlanBeats}
          planningBeats={planningBeats}
          reviewingChapter={reviewingChapter}
          revisingChapter={revisingChapter}
          reviewReport={reviewReport}
          setReviewReport={setReviewReport}
          extractingLedger={extractingLedger}
          savingChapter={savingChapter}
          generatingMode={generatingMode}
          genElapsedSec={genElapsedSec}
          genWarning={genWarning}
          resettingMemory={resettingMemory}
          hasResidualMemory={hasResidualMemory}
          activeFusionDna={activeFusionDna}
          dynamicFusionChips={dynamicFusionChips}
          isDirty={isDirty}
          currentChapterWords={currentChapterWords}
          targetPct={targetPct}
          chapterGoalReached={chapterGoalReached}
          chapterBloated={chapterBloated}
          remainingWordsToTarget={remainingWordsToTarget}
          previousChapter={previousChapter}
          nextChapter={nextChapter}
          handleSaveCurrentChapter={handleSaveCurrentChapter}
          handleSwitchChapter={handleSwitchChapter}
          handleAddChapter={handleAddChapter}
          handleImportFromBlueprint={handleImportFromBlueprint}
          handleSendToDeAi={handleSendToDeAi}
          handleExtractLedger={handleExtractLedger}
          handlePlanSceneBeats={handlePlanSceneBeats}
          handleReviewChapter={handleReviewChapter}
          handleReviseByReview={handleReviseByReview}
          handleGenerate={handleGenerate}
          handleTriggerResetMemory={handleTriggerResetMemory}
          handleSaveOpeningPremise={handleSaveOpeningPremise}
        />
        {showBibleRail && (
          <WriterBiblePane
            api={props.api}
            project={props.project}
            onProjectUpdated={props.onProjectUpdated}
            onNotify={props.onNotify}
            characters={characters}
            foreshadows={foreshadows}
            bibleTab={bibleTab}
            setBibleTab={setBibleTab}
            setShowBibleRail={setShowBibleRail}
            showAddCharForm={showAddCharForm}
            setShowAddCharForm={setShowAddCharForm}
            showAddFsForm={showAddFsForm}
            setShowAddFsForm={setShowAddFsForm}
            activeChapter={activeChapter}
            draftContent={draftContent}
            autoDiscoverCast={autoDiscoverCast}
            setAutoDiscoverCast={setAutoDiscoverCast}
            extractingLedger={extractingLedger}
            savingLedger={savingLedger}
            ledgerDraft={ledgerDraft}
            editingCharId={editingCharId}
            setEditingCharId={setEditingCharId}
            editingCharName={editingCharName}
            setEditingCharName={setEditingCharName}
            newCharName={newCharName}
            setNewCharName={setNewCharName}
            newCharRole={newCharRole}
            setNewCharRole={setNewCharRole}
            newCharArchetype={newCharArchetype}
            setNewCharArchetype={setNewCharArchetype}
            newCharCatchphrase={newCharCatchphrase}
            setNewCharCatchphrase={setNewCharCatchphrase}
            newFsTitle={newFsTitle}
            setNewFsTitle={setNewFsTitle}
            newFsDetail={newFsDetail}
            setNewFsDetail={setNewFsDetail}
            generatingMode={generatingMode}
            openForeshadowCount={openForeshadowCount}
            handleLedgerDraftChange={handleLedgerDraftChange}
            handleExtractLedger={handleExtractLedger}
            handleAddCharacter={handleAddCharacter}
            handleRenameCharacter={handleRenameCharacter}
            handleDeleteCharacter={handleDeleteCharacter}
            handleAddForeshadow={handleAddForeshadow}
            handleToggleForeshadowStatus={handleToggleForeshadowStatus}
            handleDeleteForeshadow={handleDeleteForeshadow}
          />
        )}
      </div>

      {/* Full Blueprint Launch Modal inside Writer Studio */}
      {showLaunchModal && selectedImportBlueprint && (
        <LaunchNovelModal
          blueprint={selectedImportBlueprint}
          currentProjectTitle={project.title}
          defaultTargetWords={targetChapterWords}
          initialMode={launchModalInitialMode}
          launching={launchingBp}
          hasWrittenChapters={chapters.some((ch) => ch.content.trim().length > 0)}
          onConfirm={handleConfirmBlueprintLaunch}
          onClose={() => setShowLaunchModal(false)}
        />
      )}
    </div>
  );
}
