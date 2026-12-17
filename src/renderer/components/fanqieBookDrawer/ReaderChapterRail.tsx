import { ArrowDownUp, ListOrdered, Lock, NotebookPen, Search, Unlock, X } from 'lucide-react';
import { INITIAL_RENDER_COUNT } from './drawerHelpers';
import { ReaderNotesPanel } from './ReaderNotesPanel';
import type { ReactElement, Dispatch, SetStateAction } from 'react';
import type { FanqieAuthSessionStatus, FanqieBookDirectoryResponse, FanqieChapterMeta } from '@shared/types';

export interface ReaderChapterRailProps {
  showReaderSidebar: boolean;
  chapterQuery: string;
  setChapterQuery: Dispatch<SetStateAction<string>>;
  setRenderLimit: Dispatch<SetStateAction<number>>;
  freeOnly: boolean;
  setFreeOnly: Dispatch<SetStateAction<boolean>>;
  directory: FanqieBookDirectoryResponse | null;
  descending: boolean;
  setDescending: Dispatch<SetStateAction<boolean>>;
  displayedChapters: FanqieChapterMeta[];
  filteredChapters: FanqieChapterMeta[];
  activeChapter: FanqieChapterMeta | null;
  handleSelectChapter: (chapter: FanqieChapterMeta) => void;
  allChaptersUnlocked: boolean;
  authStatus: FanqieAuthSessionStatus | null;
  readerSidebarTab: 'chapters' | 'notes';
  setReaderSidebarTab: Dispatch<SetStateAction<'chapters' | 'notes'>>;
  readerNotes: string;
  handleUpdateReaderNotes: (nextText: string) => void;
  handleAppendNoteSnippet: (snippet: string) => void;
  notesSyncedHint: string | null;
  isDeconstructing: boolean;
  isDeconstructed: boolean;
  handleDeconstructWithDirectory: () => Promise<void>;
  handleCloseDrawer: () => void;
  onJumpToFusion: () => void;
}

/** 阅读器左侧紧凑栏：目录（搜索、筛选、排序、章节列表）与边读边拆笔记 */
export function ReaderChapterRail({
  showReaderSidebar,
  chapterQuery,
  setChapterQuery,
  setRenderLimit,
  freeOnly,
  setFreeOnly,
  directory,
  descending,
  setDescending,
  displayedChapters,
  filteredChapters,
  activeChapter,
  handleSelectChapter,
  allChaptersUnlocked,
  authStatus,
  readerSidebarTab,
  setReaderSidebarTab,
  readerNotes,
  handleUpdateReaderNotes,
  handleAppendNoteSnippet,
  notesSyncedHint,
  isDeconstructing,
  isDeconstructed,
  handleDeconstructWithDirectory,
  handleCloseDrawer,
  onJumpToFusion,
}: ReaderChapterRailProps): ReactElement {
  return (
    <>
            {showReaderSidebar && (
              <aside className="w-[304px] shrink-0 border-r border-border bg-panel/50 flex flex-col min-h-0">
                {/* Sidebar Mode Switcher: Full Chapter Directory vs In-Reader Personal Notes */}
                <div className="p-2 border-b border-border bg-surface/70 grid grid-cols-2 gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => setReaderSidebarTab('chapters')}
                    className={`inline-flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg text-[11px] font-semibold border transition-colors ${
                      readerSidebarTab === 'chapters'
                        ? 'bg-accent/15 text-accent border-accent/45'
                        : 'bg-panel text-slate-400 border-border hover:text-slate-100'
                    }`}
                  >
                    <ListOrdered className="w-3.5 h-3.5" />
                    目录 ({directory?.totalChapters ?? 0})
                  </button>
                  <button
                    type="button"
                    onClick={() => setReaderSidebarTab('notes')}
                    className={`inline-flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg text-[11px] font-semibold border transition-colors ${
                      readerSidebarTab === 'notes'
                        ? 'bg-accent/15 text-accent border-accent/45'
                        : 'bg-panel text-slate-400 border-border hover:text-slate-100'
                    }`}
                  >
                    <NotebookPen className="w-3.5 h-3.5" />
                    拆书笔记
                    {readerNotes.trim().length > 0 && (
                      <span className="w-1.5 h-1.5 rounded-full bg-accent shrink-0" />
                    )}
                  </button>
                </div>

                {readerSidebarTab === 'chapters' ? (
                  <>
                    <div className="p-2.5 border-b border-border space-y-2 shrink-0">
                      <div className="relative">
                        <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          type="text"
                          value={chapterQuery}
                          onChange={(e) => {
                            setChapterQuery(e.target.value);
                            setRenderLimit(INITIAL_RENDER_COUNT);
                          }}
                          placeholder="快速搜章节…"
                          className="w-full pl-8 pr-7 py-1.5 rounded-lg bg-surface border border-border text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-accent/60"
                        />
                        {chapterQuery && (
                          <button
                            type="button"
                            onClick={() => setChapterQuery('')}
                            aria-label="清空搜索"
                            className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-100"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                      <div className="flex items-center justify-between gap-1.5 text-[11px]">
                        {allChaptersUnlocked ? (
                          <span className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-emerald-500/15 text-emerald-300 border border-emerald-500/35 font-medium">
                            <Unlock className="w-3 h-3 shrink-0" />
                            {authStatus?.loggedIn ? 'VIP 全本已解锁' : '全本已解锁'} ({directory?.totalChapters ?? 0})
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setFreeOnly((prev) => !prev)}
                            className={`px-2 py-1 rounded-md border transition-colors ${
                              freeOnly
                                ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40'
                                : 'bg-surface text-slate-400 border-border'
                            }`}
                          >
                            仅看已解锁 ({directory?.freePreviewCount ?? 0})
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setDescending((prev) => !prev)}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-surface text-slate-400 border border-border hover:text-slate-100"
                        >
                          <ArrowDownUp className="w-3 h-3" />
                          {descending ? '倒序' : '正序'}
                        </button>
                      </div>
                    </div>

                    <div className="flex-1 min-h-0 overflow-y-auto p-2 space-y-1">
                      {displayedChapters.map((ch) => {
                        const selected = activeChapter?.itemId === ch.itemId;
                        return (
                          <button
                            key={ch.itemId}
                            type="button"
                            onClick={() => handleSelectChapter(ch)}
                            className={`w-full px-2.5 py-2 rounded-lg text-left border transition-colors flex items-center justify-between gap-2 ${
                              selected
                                ? 'bg-accent/15 border-accent/55 text-accent font-semibold'
                                : 'bg-surface/80 hover:bg-surface border-transparent hover:border-border text-slate-200'
                            }`}
                          >
                            <span className="text-xs truncate">
                              <span className="font-mono text-[10px] opacity-65 mr-1.5">#{ch.order}</span>
                              {ch.title}
                            </span>
                            {ch.isFreeWebPreview ? (
                              <span
                                className="w-2 h-2 rounded-full bg-emerald-400 shrink-0"
                                title={allChaptersUnlocked ? '全本已解锁可畅读' : '当前已解锁可读'}
                              />
                            ) : (
                              <Lock className="w-3 h-3 text-slate-500 shrink-0" />
                            )}
                          </button>
                        );
                      })}
                      {filteredChapters.length > displayedChapters.length && (
                        <div className="space-y-1 pt-1">
                          <button
                            type="button"
                            onClick={() => setRenderLimit((prev) => prev + 300)}
                            className="w-full py-2 rounded-lg text-[11px] font-semibold bg-surface hover:bg-canvas text-cyber border border-border"
                          >
                            展开更多（余 {filteredChapters.length - displayedChapters.length} 章）
                          </button>
                          <button
                            type="button"
                            onClick={() => setRenderLimit(filteredChapters.length)}
                            className="w-full py-1.5 rounded-lg text-[11px] font-medium bg-panel hover:bg-surface text-slate-400 border border-border"
                          >
                            一次显示全部 {filteredChapters.length} 章
                          </button>
                        </div>
                      )}
                    </div>
                  </>
                ) : (
                  <ReaderNotesPanel
                    readerNotes={readerNotes}
                    handleUpdateReaderNotes={handleUpdateReaderNotes}
                    handleAppendNoteSnippet={handleAppendNoteSnippet}
                    activeChapter={activeChapter}
                    directory={directory}
                    notesSyncedHint={notesSyncedHint}
                    isDeconstructing={isDeconstructing}
                    isDeconstructed={isDeconstructed}
                    handleDeconstructWithDirectory={handleDeconstructWithDirectory}
                    handleCloseDrawer={handleCloseDrawer}
                    onJumpToFusion={onJumpToFusion}
                  />
                )}
              </aside>
            )}
    </>
  );
}
