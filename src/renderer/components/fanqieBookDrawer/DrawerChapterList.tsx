import { AlertCircle, RefreshCw, BookOpen, Lock } from 'lucide-react';
import { formatShortDate } from './drawerHelpers';
import type { ReactElement, Dispatch, SetStateAction } from 'react';
import type { FanqieAuthSessionStatus, FanqieBookDirectoryResponse, FanqieChapterMeta } from '@shared/types';

export interface DrawerChapterListProps {
  loading: boolean;
  errorMsg: string | null;
  loadDirectory: (forceRefresh: boolean) => Promise<void>;
  officialBookUrl: string;
  handleOpenBookHomeInApp: () => void;
  chapterQuery: string;
  setChapterQuery: Dispatch<SetStateAction<string>>;
  freeOnly: boolean;
  setFreeOnly: Dispatch<SetStateAction<boolean>>;
  selectedVolume: string;
  setSelectedVolume: Dispatch<SetStateAction<string>>;
  setRenderLimit: Dispatch<SetStateAction<number>>;
  directory: FanqieBookDirectoryResponse | null;
  filteredChapters: FanqieChapterMeta[];
  displayedChapters: FanqieChapterMeta[];
  isOfflineBook: boolean;
  handleSelectChapter: (chapter: FanqieChapterMeta) => void;
  allChaptersUnlocked: boolean;
  authStatus: FanqieAuthSessionStatus | null;
}

/** 抽屉章节列表区（加载骨架、错误、空态与章节按钮） */
export function DrawerChapterList({
  loading,
  errorMsg,
  loadDirectory,
  officialBookUrl,
  handleOpenBookHomeInApp,
  chapterQuery,
  setChapterQuery,
  freeOnly,
  setFreeOnly,
  selectedVolume,
  setSelectedVolume,
  setRenderLimit,
  directory,
  filteredChapters,
  displayedChapters,
  isOfflineBook,
  allChaptersUnlocked,
  authStatus,
  handleSelectChapter,
}: DrawerChapterListProps): ReactElement {
  return (
          <div className="flex-1 min-h-0 overflow-y-auto px-5 py-3 bg-canvas/60">
            {loading ? (
              <div className="space-y-2 py-2">
                {Array.from({ length: 10 }, (_, idx) => (
                  <div
                    key={idx}
                    className="h-10 rounded-xl bg-surface border border-border animate-pulse px-3 flex items-center justify-between"
                  >
                    <div className="h-3.5 w-2/3 rounded bg-panel" />
                    <div className="h-4 w-16 rounded bg-panel" />
                  </div>
                ))}
              </div>
            ) : errorMsg ? (
              <div className="py-12 text-center space-y-3">
                <div className="w-11 h-11 rounded-2xl bg-rose-500/15 border border-rose-500/30 mx-auto flex items-center justify-center">
                  <AlertCircle className="w-5 h-5 text-rose-400" />
                </div>
                <div className="space-y-1 max-w-md mx-auto">
                  <p className="text-sm font-semibold text-slate-100">加载公开章节目录失败</p>
                  <p className="text-xs text-slate-400 leading-relaxed">{errorMsg}</p>
                </div>
                <div className="flex items-center justify-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => void loadDirectory(true)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-accent hover:bg-orange-500 text-white"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    重试加载目录
                  </button>
                  {officialBookUrl && (
                    <button
                      type="button"
                      onClick={handleOpenBookHomeInApp}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-panel hover:bg-surface text-cyber border border-cyber/40"
                    >
                      <BookOpen className="w-3.5 h-3.5" />
                      应用内打开书籍主页
                    </button>
                  )}
                </div>
              </div>
            ) : filteredChapters.length === 0 ? (
              <div className="py-12 text-center space-y-2">
                <p className="text-sm font-medium text-slate-200">未匹配到符合条件的章节</p>
                <p className="text-xs text-slate-400">
                  {chapterQuery || freeOnly || selectedVolume !== 'ALL'
                    ? '可以清空搜索关键词或关闭筛选条件重新查看。'
                    : '暂未返回公开章节条目。'}
                </p>
                {(chapterQuery || freeOnly || selectedVolume !== 'ALL') && (
                  <button
                    type="button"
                    onClick={() => {
                      setChapterQuery('');
                      setFreeOnly(false);
                      setSelectedVolume('ALL');
                    }}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold bg-panel text-accent border border-border mt-1"
                  >
                    重置筛选
                  </button>
                )}
              </div>
            ) : (
              <div className="space-y-1.5">
                {displayedChapters.map((chapter) => {
                  const dateLabel = formatShortDate(chapter.publishedAt);
                  const showVol = directory && directory.volumes.length > 1;
                  return (
                    <button
                      key={chapter.itemId}
                      type="button"
                      onClick={() => handleSelectChapter(chapter)}
                      title="点击直接在应用内阅读此章"
                      className="group w-full px-3.5 py-2.5 rounded-xl bg-surface hover:bg-panel border border-border hover:border-accent/50 flex items-center justify-between gap-3 text-left transition-all"
                    >
                      <div className="flex items-center gap-2.5 min-w-0 flex-1">
                        <span className="w-10 text-right font-mono tabular-nums text-[11px] text-slate-500 shrink-0">
                          #{chapter.order}
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-medium text-slate-100 group-hover:text-accent truncate transition-colors">
                            {chapter.title}
                          </div>
                          {(showVol || dateLabel) && (
                            <div className="flex items-center gap-2 text-[10px] text-slate-500 mt-0.5">
                              {showVol && <span className="truncate">{chapter.volumeName}</span>}
                              {dateLabel && (
                                <span className="font-mono tabular-nums shrink-0">{dateLabel}</span>
                              )}
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {isOfflineBook ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-medium bg-cyber/10 text-cyber border border-cyber/30">
                            <BookOpen className="w-3 h-3" />
                            应用内试读
                          </span>
                        ) : chapter.isFreeWebPreview ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-medium bg-emerald-500/12 text-emerald-300 border border-emerald-500/30 group-hover:bg-emerald-500/20">
                            <BookOpen className="w-3 h-3" />
                            {allChaptersUnlocked && authStatus?.loggedIn ? 'VIP 畅读' : '应用内阅读'}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-medium bg-panel text-slate-400 border border-border group-hover:border-accent/40 group-hover:text-accent">
                            <Lock className="w-2.5 h-2.5" />
                            应用内查看
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}

                {filteredChapters.length > displayedChapters.length && (
                  <div className="pt-2 pb-1 flex items-center justify-center gap-2">
                    <button
                      type="button"
                      onClick={() => setRenderLimit((prev) => prev + 200)}
                      className="px-4 py-2 rounded-xl text-xs font-semibold bg-surface hover:bg-panel text-cyber border border-cyber/35 transition-colors"
                    >
                      再展开 200 章（剩余 {filteredChapters.length - displayedChapters.length} 章）
                    </button>
                    <button
                      type="button"
                      onClick={() => setRenderLimit(filteredChapters.length)}
                      className="px-3.5 py-2 rounded-xl text-xs font-medium bg-panel hover:bg-surface text-slate-300 border border-border transition-colors"
                    >
                      显示全部 {filteredChapters.length} 章
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
  );
}
