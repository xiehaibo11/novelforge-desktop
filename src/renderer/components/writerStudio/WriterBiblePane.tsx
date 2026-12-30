// 写作工坊右侧设定集侧边栏（纯展示组件，不直接接收或调用 desktopApi）。
import type { ReactElement } from 'react';
import { Database, GraduationCap, Layers, PanelRightClose, UserCheck } from 'lucide-react';
import { StoryLedgerSidebar } from './StoryLedgerSidebar';
import { WriterCharacterTab } from './WriterCharacterTab';
import { WriterForeshadowTab } from './WriterForeshadowTab';
import { WriterSkillTab } from './WriterSkillTab';
import type { WriterStudioAll } from './writerStudioTypes';

export type WriterBiblePaneProps = Pick<
  WriterStudioAll,
  | 'project'
  | 'skillSettings'
  | 'onJumpToSkillSettings'
  | 'savingWriterSkills'
  | 'handleSaveWriterSkills'
  | 'handleOpenExternalUrl'
  | 'characters'
  | 'foreshadows'
  | 'bibleTab'
  | 'setBibleTab'
  | 'setShowBibleRail'
  | 'showAddCharForm'
  | 'setShowAddCharForm'
  | 'showAddFsForm'
  | 'setShowAddFsForm'
  | 'activeChapter'
  | 'draftContent'
  | 'autoDiscoverCast'
  | 'setAutoDiscoverCast'
  | 'extractingLedger'
  | 'savingLedger'
  | 'ledgerDraft'
  | 'editingCharId'
  | 'setEditingCharId'
  | 'editingCharName'
  | 'setEditingCharName'
  | 'newCharName'
  | 'setNewCharName'
  | 'newCharRole'
  | 'setNewCharRole'
  | 'newCharArchetype'
  | 'setNewCharArchetype'
  | 'newCharCatchphrase'
  | 'setNewCharCatchphrase'
  | 'newFsTitle'
  | 'setNewFsTitle'
  | 'newFsDetail'
  | 'setNewFsDetail'
  | 'generatingMode'
  | 'openForeshadowCount'
  | 'handleLedgerDraftChange'
  | 'handleExtractLedger'
  | 'handleAddCharacter'
  | 'handleRenameCharacter'
  | 'handleDeleteCharacter'
  | 'handleAddForeshadow'
  | 'handleToggleForeshadowStatus'
  | 'handleDeleteForeshadow'
>;

export function WriterBiblePane({
  project,
  skillSettings,
  onJumpToSkillSettings,
  savingWriterSkills,
  handleSaveWriterSkills,
  handleOpenExternalUrl,
  characters,
  foreshadows,
  bibleTab,
  setBibleTab,
  setShowBibleRail,
  showAddCharForm,
  setShowAddCharForm,
  showAddFsForm,
  setShowAddFsForm,
  activeChapter,
  draftContent,
  autoDiscoverCast,
  setAutoDiscoverCast,
  extractingLedger,
  savingLedger,
  ledgerDraft,
  editingCharId,
  setEditingCharId,
  editingCharName,
  setEditingCharName,
  newCharName,
  setNewCharName,
  newCharRole,
  setNewCharRole,
  newCharArchetype,
  setNewCharArchetype,
  newCharCatchphrase,
  setNewCharCatchphrase,
  newFsTitle,
  setNewFsTitle,
  newFsDetail,
  setNewFsDetail,
  generatingMode,
  openForeshadowCount,
  handleLedgerDraftChange,
  handleExtractLedger,
  handleAddCharacter,
  handleRenameCharacter,
  handleDeleteCharacter,
  handleAddForeshadow,
  handleToggleForeshadowStatus,
  handleDeleteForeshadow,
}: WriterBiblePaneProps): ReactElement {
  return (
    <aside className="w-full lg:w-[276px] shrink-0 lg:h-full bg-surface border border-border rounded-2xl p-3 flex flex-col gap-2.5 min-h-0">
      <div className="flex items-center gap-1.5 shrink-0">
        <div className="flex-1 grid grid-cols-4 gap-0.5 p-0.5 rounded-xl bg-panel border border-border">
          <button
            type="button"
            onClick={() => setBibleTab('characters')}
            className={`inline-flex items-center justify-center gap-1 px-1.5 py-1.5 rounded-lg text-[11px] font-semibold whitespace-nowrap transition-colors ${
              bibleTab === 'characters' ? 'bg-surface text-cyber shadow-sm' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <UserCheck className="w-3 h-3 shrink-0" />
            <span>角色</span>
          </button>
          <button
            type="button"
            onClick={() => setBibleTab('foreshadows')}
            className={`inline-flex items-center justify-center gap-1 px-1.5 py-1.5 rounded-lg text-[11px] font-semibold whitespace-nowrap transition-colors ${
              bibleTab === 'foreshadows' ? 'bg-surface text-accent shadow-sm' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Layers className="w-3 h-3 shrink-0" />
            <span>伏笔</span>
          </button>
          <button
            type="button"
            onClick={() => setBibleTab('ledger')}
            className={`inline-flex items-center justify-center gap-1 px-1.5 py-1.5 rounded-lg text-[11px] font-semibold whitespace-nowrap transition-colors ${
              bibleTab === 'ledger' ? 'bg-surface text-emerald-300 shadow-sm' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Database className="w-3 h-3 shrink-0" />
            <span>账本</span>
          </button>
          <button
            type="button"
            onClick={() => setBibleTab('skills')}
            title="番茄作家课堂与自定义写作技能"
            className={`inline-flex items-center justify-center gap-1 px-1.5 py-1.5 rounded-lg text-[11px] font-semibold whitespace-nowrap transition-colors ${
              bibleTab === 'skills' ? 'bg-surface text-cyber shadow-sm' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <GraduationCap className="w-3 h-3 shrink-0" />
            <span>技能</span>
          </button>
        </div>
        <button
          type="button"
          onClick={() => setShowBibleRail(false)}
          title="收起设定集面板，扩大写作区视野"
          className="p-1.5 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-panel transition-colors shrink-0"
        >
          <PanelRightClose className="w-3.5 h-3.5" />
        </button>
      </div>
      {bibleTab === 'skills' ? (
        <WriterSkillTab
          chapterNo={activeChapter?.chapterNo ?? 1}
          chapterSkillIds={activeChapter?.skillIds}
          project={project}
          skillSettings={skillSettings}
          savingSkills={savingWriterSkills}
          onSaveWriterSkills={handleSaveWriterSkills}
          onOpenExternalUrl={handleOpenExternalUrl}
          onJumpToSkillSettings={onJumpToSkillSettings}
        />
      ) : bibleTab === 'ledger' ? (
        <div className="flex-1 min-h-0 overflow-y-auto pr-0.5">
          <StoryLedgerSidebar
            ledger={ledgerDraft}
            extracting={extractingLedger}
            saving={savingLedger}
            canExtract={Boolean(draftContent.trim()) && generatingMode === null}
            onExtractFromChapter={() => void handleExtractLedger()}
            onSaveLedger={handleLedgerDraftChange}
          />
        </div>
      ) : bibleTab === 'characters' ? (
        <WriterCharacterTab
          characters={characters}
          showAddCharForm={showAddCharForm}
          setShowAddCharForm={setShowAddCharForm}
          draftContent={draftContent}
          autoDiscoverCast={autoDiscoverCast}
          setAutoDiscoverCast={setAutoDiscoverCast}
          extractingLedger={extractingLedger}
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
          generatingMode={generatingMode}
          handleExtractLedger={handleExtractLedger}
          handleAddCharacter={handleAddCharacter}
          handleRenameCharacter={handleRenameCharacter}
          handleDeleteCharacter={handleDeleteCharacter}
        />
      ) : (
        <WriterForeshadowTab
          foreshadows={foreshadows}
          showAddFsForm={showAddFsForm}
          setShowAddFsForm={setShowAddFsForm}
          activeChapter={activeChapter}
          newFsTitle={newFsTitle}
          setNewFsTitle={setNewFsTitle}
          newFsDetail={newFsDetail}
          setNewFsDetail={setNewFsDetail}
          handleAddForeshadow={handleAddForeshadow}
          handleToggleForeshadowStatus={handleToggleForeshadowStatus}
          handleDeleteForeshadow={handleDeleteForeshadow}
        />
      )}
      <div className="pt-2 border-t border-border/70 flex items-center justify-between text-[11px] text-slate-400 shrink-0 font-mono tabular-nums">
        <span>
          角色 {characters.length} · 伏笔 {openForeshadowCount}/{foreshadows.length}
        </span>
        <span className="text-slate-300">账本 {ledgerDraft.chapterEvents.length} 条</span>
      </div>
    </aside>
  );
}
