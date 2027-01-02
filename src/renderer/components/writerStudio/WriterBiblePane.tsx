// 写作工坊右侧设定集侧边栏（纯展示组件，不直接接收或调用 desktopApi）。
import type { ReactElement } from 'react';
import { Database, GraduationCap, Layers, PanelRightClose, UserCheck } from 'lucide-react';
import { IconButton } from '../ui/IconButton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../ui/Tabs';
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
  | 'savingWritingWeights'
  | 'handleSaveWritingWeights'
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

// 四个页签挤在 276px 宽的侧栏里，比标准分段标签再紧一点
const BIBLE_TAB = 'inline-flex items-center justify-center gap-1 px-1.5 text-[11px] whitespace-nowrap';
// 页签内容区：占满侧栏剩下的高度，里面各自滚动。没选中的页签只是空壳加 hidden 属性，
// 直接写 flex 会盖掉 hidden 把空壳撑出来，所以只在选中时才排版
const BIBLE_PANEL = 'flex-1 min-h-0 data-[state=active]:flex data-[state=active]:flex-col';

export function WriterBiblePane({
  project,
  skillSettings,
  onJumpToSkillSettings,
  savingWriterSkills,
  handleSaveWriterSkills,
  savingWritingWeights,
  handleSaveWritingWeights,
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
      <Tabs value={bibleTab} onValueChange={setBibleTab} className="flex-1 min-h-0 flex flex-col gap-2.5">
        <div className="flex items-center gap-1.5 shrink-0">
          <TabsList variant="segmented" aria-label="设定集" className="flex-1 grid grid-cols-4 gap-0.5">
            <TabsTrigger value="characters" className={`${BIBLE_TAB} data-[state=active]:text-cyber-ink`}>
              <UserCheck className="w-3 h-3 shrink-0" />
              <span>角色</span>
            </TabsTrigger>
            <TabsTrigger value="foreshadows" className={BIBLE_TAB}>
              <Layers className="w-3 h-3 shrink-0" />
              <span>伏笔</span>
            </TabsTrigger>
            <TabsTrigger value="ledger" className={`${BIBLE_TAB} data-[state=active]:text-success`}>
              <Database className="w-3 h-3 shrink-0" />
              <span>账本</span>
            </TabsTrigger>
            <TabsTrigger value="skills" className={`${BIBLE_TAB} data-[state=active]:text-cyber-ink`}>
              <span title="番茄作家课堂与自定义写作技能" className="inline-flex items-center gap-1">
                <GraduationCap className="w-3 h-3 shrink-0" />
                <span>技能</span>
              </span>
            </TabsTrigger>
          </TabsList>
          <IconButton
            onClick={() => setShowBibleRail(false)}
            aria-label="收起设定集面板"
            title="收起设定集面板，扩大写作区视野"
            className="shrink-0"
          >
            <PanelRightClose className="w-3.5 h-3.5" />
          </IconButton>
        </div>
        <TabsContent value="skills" className={BIBLE_PANEL}>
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
        </TabsContent>
        <TabsContent value="ledger" className="flex-1 min-h-0 overflow-y-auto pr-0.5">
          <StoryLedgerSidebar
            chapterNo={activeChapter?.chapterNo ?? 1}
            writingWeights={project.writingWeights}
            savingWritingWeights={savingWritingWeights}
            onSaveWritingWeights={(next, msg) => void handleSaveWritingWeights(next, msg)}
            ledger={ledgerDraft}
            extracting={extractingLedger}
            saving={savingLedger}
            canExtract={Boolean(draftContent.trim()) && generatingMode === null}
            onExtractFromChapter={() => void handleExtractLedger()}
            onSaveLedger={handleLedgerDraftChange}
          />
        </TabsContent>
        <TabsContent value="characters" className={BIBLE_PANEL}>
          <WriterCharacterTab
            projectId={project.id}
            characters={characters}
            showAddCharForm={showAddCharForm}
            setShowAddCharForm={setShowAddCharForm}
            hasDraftContent={Boolean(draftContent.trim())}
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
        </TabsContent>
        <TabsContent value="foreshadows" className={BIBLE_PANEL}>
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
        </TabsContent>
      </Tabs>
      <div className="pt-2 border-t border-border/70 flex items-center justify-between text-[11px] text-slate-400 shrink-0 font-mono tabular-nums">
        <span>
          角色 {characters.length} · 伏笔 {openForeshadowCount}/{foreshadows.length}
        </span>
        <span className="text-slate-300">账本 {ledgerDraft.chapterEvents.length} 条</span>
      </div>
    </aside>
  );
}
