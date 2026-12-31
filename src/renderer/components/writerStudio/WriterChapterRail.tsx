import { useEffect, useState, type ReactElement } from 'react';
import { BookMarked, Loader2, PanelLeftClose, Plus, Search, Sparkles, Trash2 } from 'lucide-react';
import { STATUS_META } from './constants';
import { countWords } from './writerStudioHelpers';
import { useRailFollow } from './useRailFollow';
import type { WriterStudioAll } from './writerStudioTypes';

export type WriterChapterRailProps = Pick<WriterStudioAll, 'chapters' | 'setShowChapterRail' | 'chapterRailQuery' | 'setChapterRailQuery' | 'chapterRailVolume' | 'setChapterRailVolume' | 'chapterRailLimit' | 'setChapterRailLimit' | 'targetChapterWords' | 'generatingNextOutline' | 'activeChapter' | 'draftTitle' | 'draftStatus' | 'savingChapter' | 'isWriting' | 'writingChapterId' | 'chapterVolumes' | 'filteredRailChapters' | 'visibleRailChapters' | 'totalBookWords' | 'currentChapterWords' | 'handleSwitchChapter' | 'handleAddChapter' | 'handleDeleteChapter' | 'handleGenerateNextOutline'>;

export function WriterChapterRail({ chapters, setShowChapterRail, chapterRailQuery, setChapterRailQuery, chapterRailVolume, setChapterRailVolume, chapterRailLimit, setChapterRailLimit, targetChapterWords, generatingNextOutline, activeChapter, draftTitle, draftStatus, savingChapter, isWriting, writingChapterId, chapterVolumes, filteredRailChapters, visibleRailChapters, totalBookWords, currentChapterWords, handleSwitchChapter, handleAddChapter, handleDeleteChapter, handleGenerateNextOutline }: WriterChapterRailProps): ReactElement {
  const { listRef, handleRailScroll } = useRailFollow({ filteredRailChapters, chapterRailLimit, setChapterRailLimit, activeChapter, writingChapterId });
  // 一键删除两步确认：第一次点亮出确认态，4 秒内再点才真删
  const [confirmBulkDelete, setConfirmBulkDelete] = useState(false);
  useEffect(() => {
    if (!confirmBulkDelete) return undefined;
    const timer = window.setTimeout(() => setConfirmBulkDelete(false), 4000);
    return () => window.clearTimeout(timer);
  }, [confirmBulkDelete]);
  const bulkScope = filteredRailChapters.length < chapters.length ? '筛选出的' : '全部';
  return (
    <aside className="w-full lg:w-[228px] shrink-0 lg:h-full bg-surface border border-border rounded-2xl p-3 flex flex-col gap-2.5 min-h-0">
      {/* Row 1: Single-line Title + Count + Collapse */}
      <div className="flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-1.5 min-w-0">
          <BookMarked className="w-4 h-4 text-accent shrink-0" />
          <h2 className="text-xs font-bold text-slate-100 whitespace-nowrap">章节目录</h2>
          <span className="px-1.5 py-0.5 rounded-md text-[10px] font-mono tabular-nums bg-panel text-slate-400 border border-border shrink-0">
            {chapters.length}
          </span>
        </div>
        <button
          type="button"
          onClick={() => setShowChapterRail(false)}
          title="收起章节目录，扩大写作区视野"
          className="p-1 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-panel transition-colors shrink-0"
        >
          <PanelLeftClose className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Row 2: Crisp 2-Column Action Buttons (Zero Line-Wrap) */}
      <div className="grid grid-cols-2 gap-1.5 pb-2.5 border-b border-border/80 shrink-0">
        <button
          type="button"
          onClick={() => void handleGenerateNextOutline()}
          disabled={savingChapter || generatingNextOutline}
          title="根据前文剧情、角色卡与待回收伏笔，AI 自动规划下一章四拍细纲"
          className="inline-flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg text-[11px] font-semibold whitespace-nowrap bg-cyber/15 hover:bg-cyber/25 text-cyber border border-cyber/35 transition-colors disabled:opacity-50"
        >
          {generatingNextOutline ? (
            <Loader2 className="w-3 h-3 animate-spin shrink-0" />
          ) : (
            <Sparkles className="w-3 h-3 shrink-0" />
          )}
          续推下章
        </button>
        <button
          type="button"
          onClick={() => void handleAddChapter()}
          disabled={savingChapter}
          className="inline-flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg text-[11px] font-semibold whitespace-nowrap bg-accent/15 hover:bg-accent/25 text-accent border border-accent/35 transition-colors disabled:opacity-50"
        >
          <Plus className="w-3 h-3 shrink-0" />
          空白章
        </button>
      </div>

      {chapters.length > 15 && (
        <div className="space-y-1.5 shrink-0">
          <div className="relative">
            <Search className="w-3 h-3 text-slate-400 absolute left-2 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={chapterRailQuery}
              onChange={(e) => {
                setChapterRailQuery(e.target.value);
                setChapterRailLimit(80);
              }}
              placeholder="搜章号/章节名…"
              className="w-full pl-6 pr-2 py-1 rounded-lg bg-panel border border-border text-[11px] text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyber/60"
            />
          </div>
          {chapterVolumes.length > 1 && (
            <select
              value={chapterRailVolume}
              onChange={(e) => {
                setChapterRailVolume(e.target.value);
                setChapterRailLimit(80);
              }}
              className="w-full px-2 py-1 rounded-lg bg-panel border border-border text-[11px] text-slate-200 focus:outline-none focus:border-cyber/60"
            >
              <option value="ALL">全部分卷（{chapters.length} 章）</option>
              {chapterVolumes.map((vol) => (
                <option key={vol} value={vol}>
                  {vol}
                </option>
              ))}
            </select>
          )}
        </div>
      )}

      <div ref={listRef} onScroll={handleRailScroll} className="flex-1 min-h-0 overflow-y-auto pr-0.5 space-y-2">
        {chapters.length === 0 ? (
          <div className="py-10 px-3 text-center rounded-xl border border-dashed border-border bg-panel/40 space-y-2">
            <p className="text-xs text-slate-400">当前目录暂无章节</p>
            <p className="text-[11px] text-slate-500">
              点击上方「空白章」「续推下章」或从融书蓝图一键导入章节
            </p>
          </div>
        ) : filteredRailChapters.length === 0 ? (
          <div className="py-8 px-3 text-center rounded-xl border border-dashed border-border bg-panel/40 space-y-1.5">
            <p className="text-xs text-slate-400">未匹配到相关章节</p>
            <button
              type="button"
              onClick={() => {
                setChapterRailQuery('');
                setChapterRailVolume('ALL');
              }}
              className="text-[11px] text-cyber hover:underline"
            >
              重置筛选
            </button>
          </div>
        ) : (
          <>
            {visibleRailChapters.map((ch) => {
              const selected = ch.id === activeChapter?.id;
              const wc = selected ? currentChapterWords : countWords(ch.content);
              const meta = STATUS_META[selected ? draftStatus : ch.status];
              return (
                <div
                  key={ch.id}
                  data-chapter-id={ch.id}
                  onClick={() => void handleSwitchChapter(ch.id)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      void handleSwitchChapter(ch.id);
                    }
                  }}
                  className={`p-2.5 rounded-xl border cursor-pointer transition-all space-y-1.5 ${
                    selected
                      ? 'bg-accent/12 border-accent/60 shadow-sm'
                      : 'bg-panel/55 border-border hover:border-slate-500'
                  }`}
                >
                  <div className="flex items-start justify-between gap-1.5">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-[10px] font-mono tabular-nums text-cyber font-semibold shrink-0">
                          CH.{String(ch.chapterNo).padStart(2, '0')}
                        </span>
                        {ch.volumeName && (
                          <span className="text-[9px] text-slate-400 truncate">
                            {ch.volumeName}
                          </span>
                        )}
                      </div>
                      <h3 className="text-xs font-semibold text-slate-100 line-clamp-2 mt-0.5 leading-snug">
                        {selected ? draftTitle || ch.title : ch.title}
                      </h3>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        void handleDeleteChapter([ch.id]);
                      }}
                      disabled={savingChapter || isWriting}
                      title="删除该章节"
                      className="p-1 rounded text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 shrink-0 disabled:opacity-40"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>

                  <div className="flex items-center justify-between gap-1.5 text-[10px]">
                    <span className={`px-1.5 py-0.5 rounded border whitespace-nowrap ${meta.cls}`}>
                      {meta.label}
                    </span>
                    <div className="flex items-center gap-1.5 font-mono tabular-nums text-slate-400">
                      {typeof ch.aiScore === 'number' && (
                        <span
                          className={
                            ch.aiScore >= 65
                              ? 'text-rose-400'
                              : ch.aiScore >= 35
                                ? 'text-amber-300'
                                : 'text-emerald-300'
                          }
                        >
                          AI:{ch.aiScore}
                        </span>
                      )}
                      <span
                        className={
                          wc >= Math.round(targetChapterWords * 0.9)
                            ? 'text-emerald-400 font-semibold'
                            : ''
                        }
                      >
                        {wc.toLocaleString()}/{targetChapterWords}
                      </span>
                    </div>
                  </div>
                  <div className="h-1 rounded-full bg-canvas/80 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${
                        wc >= Math.round(targetChapterWords * 0.9)
                          ? 'bg-emerald-400'
                          : 'bg-accent/70'
                      }`}
                      style={{
                        width: `${Math.min(100, Math.round((wc / targetChapterWords) * 100))}%`,
                      }}
                    />
                  </div>
                </div>
              );
            })}
            {filteredRailChapters.length > chapterRailLimit && (
              <button
                type="button"
                onClick={() => setChapterRailLimit((prev) => prev + 100)}
                className="w-full py-1.5 rounded-lg text-[11px] font-semibold bg-panel hover:bg-canvas text-cyber border border-cyber/30 transition-colors"
              >
                加载更多章节（剩余 {filteredRailChapters.length - chapterRailLimit} 章）
              </button>
            )}
          </>
        )}
      </div>

      {/* Flush Bottom Stats Footer */}
      <div className="pt-2 border-t border-border/70 flex items-center justify-between text-[11px] text-slate-400 shrink-0 font-mono tabular-nums">
        <span>已建 {chapters.length} 章</span>
        {filteredRailChapters.length > 0 && (
          <button
            type="button"
            onClick={() => {
              if (!confirmBulkDelete) {
                setConfirmBulkDelete(true);
                return;
              }
              setConfirmBulkDelete(false);
              void handleDeleteChapter(filteredRailChapters.map((ch) => ch.id));
            }}
            disabled={savingChapter || isWriting}
            title={`一键删除${bulkScope} ${filteredRailChapters.length} 章（删除后不可恢复）`}
            className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded font-sans transition-colors disabled:opacity-40 ${
              confirmBulkDelete
                ? 'bg-rose-500/15 text-rose-400 border border-rose-500/40'
                : 'text-slate-500 hover:text-rose-400 hover:bg-rose-500/10'
            }`}
          >
            <Trash2 className="w-3 h-3" />
            {confirmBulkDelete ? `确认删 ${filteredRailChapters.length} 章` : '一键删除'}
          </button>
        )}
        <span className="text-slate-200">{totalBookWords.toLocaleString()} 字</span>
      </div>
    </aside>
  );
}
