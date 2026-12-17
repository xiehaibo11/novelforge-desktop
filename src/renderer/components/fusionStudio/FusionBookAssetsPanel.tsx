import type { ReactElement, Dispatch, SetStateAction } from 'react';
import type { FusionNotify } from './constants';
import type { FusionConfigState } from './useFusionConfig';
import type { FusionSelectionState } from './useFusionSelection';
import type { ImportOwnTextState } from './useImportOwnText';
import type { DeconstructedBook } from '@shared/types';
import { BookMarked, CheckSquare, FileUp, GitMerge, Layers, Loader2, Radar, Square, Trash2 } from 'lucide-react';

export interface FusionBookAssetsPanelProps {
  readonly deconstructedBooks: DeconstructedBook[];
  readonly selection: FusionSelectionState;
  readonly config: FusionConfigState;
  readonly importOwn: ImportOwnTextState;
  readonly onClearBooks?: () => Promise<void>;
  readonly onNavigateToFanqie: () => void;
  readonly setCompanionSeedDecon: Dispatch<SetStateAction<DeconstructedBook | null>>;
  readonly onNotify: FusionNotify;
}

export function FusionBookAssetsPanel({
  deconstructedBooks,
  selection,
  config,
  importOwn,
  onClearBooks,
  onNavigateToFanqie,
  setCompanionSeedDecon,
  onNotify,
}: FusionBookAssetsPanelProps): ReactElement {
  const { setChapterCount, setFullBookReference, setReferenceBookId } = config;
  const { selectedIds, setSelectedIds, removingId, handleToggleSelect, handleToggleSelectAll, handleDeleteBook } = selection;
  const { importingOwnText, handleImportOwnTextForDeconstruct } = importOwn;
  return (
    <>
      {/* Left Column (42%): Deconstructed Assets */}
      <section className="w-full lg:w-[42%] bg-surface border border-border rounded-2xl p-4 space-y-4">
        <div className="flex items-center justify-between gap-2 pb-3 border-b border-border/80">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-accent/15 border border-accent/30 flex items-center justify-center">
              <Layers className="w-4 h-4 text-accent" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-slate-100">拆书资产库</h2>
              <p className="text-xs font-mono tabular-nums text-slate-400">
                已选 {selectedIds.length} / {deconstructedBooks.length} 本参与融书
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => void handleImportOwnTextForDeconstruct()}
              disabled={importingOwnText}
              title="导入你自己的 .txt / .md 小说草稿或拆书笔记直接拆解入库"
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium bg-cyber/10 hover:bg-cyber/20 text-cyber border border-cyber/35 transition-colors disabled:opacity-50"
            >
              {importingOwnText ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <FileUp className="w-3.5 h-3.5" />
              )}
              导入自有文本
            </button>

            {deconstructedBooks.length > 0 && (
              <>
                <button
                  type="button"
                  onClick={handleToggleSelectAll}
                  className="px-2.5 py-1 rounded-lg text-xs font-medium bg-panel hover:bg-canvas text-slate-300 border border-border transition-colors"
                >
                  {selectedIds.length === deconstructedBooks.length ? '全部取消' : '全选'}
                </button>
                {onClearBooks && (
                  <button
                    type="button"
                    onClick={() => void onClearBooks()}
                    title="清空拆书资产库中的全部旧拆书记录"
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-medium bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 border border-rose-500/35 transition-colors"
                  >
                    <Trash2 className="w-3 h-3" />
                    清空
                  </button>
                )}
              </>
            )}
          </div>
        </div>

        {deconstructedBooks.length === 0 ? (
          <div className="py-14 px-4 text-center rounded-xl border border-dashed border-border bg-panel/30 space-y-3">
            <div className="w-11 h-11 rounded-2xl bg-panel border border-border mx-auto flex items-center justify-center">
              <BookMarked className="w-5 h-5 text-slate-500" />
            </div>
            <div className="space-y-1">
              <p className="text-sm font-medium text-slate-200">拆书资产库为空</p>
              <p className="text-xs text-slate-400 leading-relaxed">
                先前往「番茄热门雷达」抓取榜单并一键全书目录拆书，或导入你自己的 TXT / MD 样章与拆书笔记，即可在此勾选融书。
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={onNavigateToFanqie}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-accent hover:bg-orange-500 text-white"
              >
                <Radar className="w-3.5 h-3.5" />
                去番茄雷达抓书
              </button>
              <button
                type="button"
                onClick={() => void handleImportOwnTextForDeconstruct()}
                disabled={importingOwnText}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-cyber/15 hover:bg-cyber/25 text-cyber border border-cyber/35 disabled:opacity-50"
              >
                {importingOwnText ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <FileUp className="w-3.5 h-3.5" />
                )}
                导入自有文本拆书
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-3 max-h-[calc(100vh-250px)] overflow-y-auto pr-1">
            {deconstructedBooks.map((book) => {
              const selected = selectedIds.includes(book.id);
              const isRemoving = removingId === book.id;
              return (
                <div
                  key={book.id}
                  onClick={() => handleToggleSelect(book.id)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      handleToggleSelect(book.id);
                    }
                  }}
                  className={`p-4 rounded-xl border cursor-pointer transition-all space-y-3 ${
                    selected
                      ? 'bg-accent/10 border-accent/60 shadow-sm shadow-accent/10'
                      : 'bg-panel/75 border-border hover:border-slate-600'
                  }`}
                >
                  {/* Header */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-start gap-2.5 min-w-0">
                      <div className="mt-0.5 shrink-0">
                        {selected ? (
                          <CheckSquare className="w-4 h-4 text-accent" />
                        ) : (
                          <Square className="w-4 h-4 text-slate-500" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <h3 className="text-sm font-semibold text-slate-100 truncate">
                            {book.title}
                          </h3>
                          <span
                            className={`px-1.5 py-0.5 rounded text-[10px] font-medium border ${
                              book.mode === 'llm'
                                ? 'bg-cyber/15 text-cyber border-cyber/30'
                                : 'bg-surface text-slate-400 border-border'
                            }`}
                          >
                            {book.mode === 'llm' ? 'LLM' : '本地'}
                          </span>
                          {(book.sourceChapterCount ?? book.sourceChapters?.length ?? 0) > 0 && (
                            <span className="px-1.5 py-0.5 rounded text-[10px] font-mono tabular-nums bg-emerald-500/12 text-emerald-300 border border-emerald-500/30">
                              全书 {book.sourceChapterCount ?? book.sourceChapters?.length} 章
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-400 mt-0.5">
                          {book.author} · <span className="text-cyber">{book.category}</span>
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedIds([book.id]);
                          setReferenceBookId(book.id);
                          setFullBookReference(true);
                          const totalCh = book.sourceChapterCount ?? book.sourceChapters?.length ?? 0;
                          if (totalCh >= 3) {
                            setChapterCount(Math.min(2000, totalCh));
                          }
                          onNotify(
                            `已切换为「单书整书参考」：《${book.title.replace(/^《|》$/g, '')}》${totalCh > 0 ? `（全书 ${totalCh} 章）` : '（生成时自动拉取全书目录）'}，直接点击「一键融书生成蓝图」即可！`,
                            'success',
                          );
                        }}
                        title="只选这一整本书作为完整章节结构参考，生成同体量原创长篇蓝图"
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold text-cyber hover:bg-cyber/15 border border-cyber/30 transition-colors"
                      >
                        <BookMarked className="w-3 h-3" />
                        <span>整书参考</span>
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setCompanionSeedDecon(book);
                        }}
                        title="以此书为主书，智能推荐相近高分融书搭档"
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-medium text-accent hover:bg-accent/15 border border-transparent hover:border-accent/35 transition-colors"
                      >
                        <GitMerge className="w-3.5 h-3.5" />
                        <span>找搭档</span>
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          void handleDeleteBook(book.id);
                        }}
                        disabled={isRemoving}
                        title="移出拆书库"
                        className="p-1.5 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 transition-colors"
                      >
                        {isRemoving ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Trash2 className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Core Hook & Golden Finger */}
                  <div className="space-y-1.5 text-xs">
                    <div className="p-2.5 rounded-lg bg-canvas/70 border border-border/80">
                      <span className="text-accent font-medium">核心钩子：</span>
                      <span className="text-slate-200">{book.coreHook}</span>
                    </div>
                    <p className="text-slate-300 leading-relaxed">
                      <span className="text-cyber font-medium">金手指模式：</span>
                      {book.goldenFingerPattern}
                    </p>
                  </div>

                  {/* Metrics Strip */}
                  <div className="grid grid-cols-2 gap-2 text-xs font-mono tabular-nums">
                    <div className="px-2.5 py-1.5 rounded-lg bg-surface border border-border/80 flex items-center justify-between">
                      <span className="text-slate-400 font-sans">对话占比</span>
                      <span className="text-cyber font-semibold">{Math.round(book.dialogueRatio)}%</span>
                    </div>
                    <div className="px-2.5 py-1.5 rounded-lg bg-surface border border-border/80 flex items-center justify-between">
                      <span className="text-slate-400 font-sans">冲突密度</span>
                      <span className="text-accent font-semibold">{Math.round(book.conflictDensity)}</span>
                    </div>
                  </div>

                  {/* Comedy & Meme Techniques */}
                  {book.comedyAndMemeTechniques.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {book.comedyAndMemeTechniques.map((tech) => (
                        <span
                          key={`${book.id}-${tech}`}
                          className="px-2 py-0.5 rounded-md text-[11px] bg-cyber/10 text-sky-200 border border-cyber/25"
                        >
                          {tech}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>
    </>
  );
}
