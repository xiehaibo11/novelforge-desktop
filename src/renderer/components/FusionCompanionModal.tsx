import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactElement } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  CheckSquare,
  Flame,
  GitMerge,
  Loader2,
  RefreshCw,
  Sparkles,
  Square,
  Star,
  X,
} from 'lucide-react';
import type { DesktopApi } from '@shared/ipc';
import type {
  DeconstructedBook,
  FanqieBook,
  FusionMatchKind,
  FusionRecommendRequest,
  FusionRecommendResponse,
} from '@shared/types';

export interface FusionCompanionModalProps {
  api: DesktopApi;
  seedBook: FusionRecommendRequest['seedBook'];
  candidatePool?: readonly FanqieBook[];
  deconstructedBooks: readonly DeconstructedBook[];
  useLlmDeconstruct?: boolean;
  confirmLabel?: string;
  onBookDeconstructed: (book: DeconstructedBook) => void;
  onConfirmFusionSelection: (deconstructedIds: string[]) => void;
  onClose: () => void;
  onNotify: (message: string, level?: 'success' | 'info' | 'error') => void;
}

type KindFilter = 'all' | FusionMatchKind;

function getKindBadgeStyle(kind: FusionMatchKind): string {
  if (kind === 'same-genre') {
    return 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35';
  }
  if (kind === 'tag-synergy') {
    return 'bg-cyber/15 text-cyber border-cyber/35';
  }
  return 'bg-amber-500/15 text-amber-300 border-amber-500/35';
}

export function FusionCompanionModal({
  api,
  seedBook,
  candidatePool,
  deconstructedBooks,
  useLlmDeconstruct = false,
  confirmLabel = '一键拆书并去融书台',
  onBookDeconstructed,
  onConfirmFusionSelection,
  onClose,
  onNotify,
}: FusionCompanionModalProps): ReactElement {
  const isMountedRef = useRef<boolean>(true);
  const [response, setResponse] = useState<FusionRecommendResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [kindFilter, setKindFilter] = useState<KindFilter>('all');
  const [selectedBookIds, setSelectedBookIds] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [submitProgress, setSubmitProgress] = useState<string>('');

  const loadRecommendations = useCallback(async (): Promise<void> => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await api.recommendFusionCompanions({
        seedBook,
        candidatePool,
        limit: 8,
      });
      if (!isMountedRef.current) {
        return;
      }
      if (res.ok) {
        setResponse(res.data);
        // 默认自动勾选契合度最高的前 2 本，方便用户直接一键融书或自由增减
        setSelectedBookIds(res.data.recommendations.slice(0, 2).map((item) => item.book.bookId));
      } else {
        setErrorMsg(res.error.message);
      }
    } catch (err: unknown) {
      if (!isMountedRef.current) {
        return;
      }
      setErrorMsg(err instanceof Error ? err.message : '智能推荐相近书目失败');
    } finally {
      if (isMountedRef.current) {
        setLoading(false);
      }
    }
  }, [api, candidatePool, seedBook]);

  useEffect(() => {
    isMountedRef.current = true;
    void loadRecommendations();
    return () => {
      isMountedRef.current = false;
    };
  }, [loadRecommendations]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape' && !submitting) {
        onClose();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [onClose, submitting]);

  const deconstructedByBookId = useMemo(() => {
    const map = new Map<string, DeconstructedBook>();
    for (const d of deconstructedBooks) {
      map.set(d.bookId, d);
    }
    return map;
  }, [deconstructedBooks]);

  const visibleRecommendations = useMemo(() => {
    if (!response) return [];
    if (kindFilter === 'all') return response.recommendations;
    return response.recommendations.filter((item) => item.matchKind === kindFilter);
  }, [kindFilter, response]);

  const kindCounts = useMemo(() => {
    const recs = response?.recommendations ?? [];
    return {
      all: recs.length,
      'same-genre': recs.filter((r) => r.matchKind === 'same-genre').length,
      'tag-synergy': recs.filter((r) => r.matchKind === 'tag-synergy').length,
      'cross-genre': recs.filter((r) => r.matchKind === 'cross-genre').length,
    };
  }, [response]);

  function toggleBook(bookId: string): void {
    setSelectedBookIds((prev) =>
      prev.includes(bookId) ? prev.filter((id) => id !== bookId) : [...prev, bookId],
    );
  }

  async function handleConfirm(): Promise<void> {
    if (!response || selectedBookIds.length === 0) {
      onNotify('请至少勾选 1 本相近推荐书目作为融书搭档', 'error');
      return;
    }

    setSubmitting(true);
    try {
      const selectedItems = response.recommendations.filter((r) =>
        selectedBookIds.includes(r.book.bookId),
      );
      const resultDeconstructedIds: string[] = [];

      // 1. 确保主书已拆书入库
      const existingSeed = deconstructedByBookId.get(seedBook.bookId);
      if (existingSeed) {
        resultDeconstructedIds.push(existingSeed.id);
      } else {
        setSubmitProgress(`正在拆解主书《${seedBook.title.replace(/^《|》$/g, '')}》…`);
        const seedRes = await api.deconstructBook({
          book: {
            bookId: seedBook.bookId,
            title: seedBook.title,
            author: seedBook.author,
            category: seedBook.category,
            tags: seedBook.tags,
            abstract: seedBook.abstract,
          },
          useLlm: useLlmDeconstruct,
        });
        if (!isMountedRef.current) return;
        if (seedRes.ok) {
          onBookDeconstructed(seedRes.data);
          resultDeconstructedIds.push(seedRes.data.id);
        } else {
          onNotify(`拆解主书失败：${seedRes.error.message}`, 'error');
        }
      }

      // 2. 批量拆解所选推荐搭档书
      for (let i = 0; i < selectedItems.length; i += 1) {
        const companion = selectedItems[i].book;
        const existing = deconstructedByBookId.get(companion.bookId);
        if (existing) {
          resultDeconstructedIds.push(existing.id);
          continue;
        }
        setSubmitProgress(
          `正在拆解推荐搭档 (${i + 1}/${selectedItems.length})：《${companion.title.replace(/^《|》$/g, '')}》…`,
        );
        const res = await api.deconstructBook({
          book: {
            bookId: companion.bookId,
            title: companion.title,
            author: companion.author,
            category: companion.category,
            tags: companion.tags,
            abstract: companion.abstract,
            sampleText: companion.sampleText,
          },
          useLlm: useLlmDeconstruct,
        });
        if (!isMountedRef.current) return;
        if (res.ok) {
          onBookDeconstructed(res.data);
          resultDeconstructedIds.push(res.data.id);
        }
      }

      if (!isMountedRef.current) return;
      onNotify(
        `已选定主书 + ${selectedItems.length} 本相近搭档（共 ${resultDeconstructedIds.length} 本），已就绪融书！`,
        'success',
      );
      onConfirmFusionSelection(resultDeconstructedIds);
      onClose();
    } catch (err: unknown) {
      if (!isMountedRef.current) return;
      onNotify(err instanceof Error ? err.message : '批量拆书准备融书时异常', 'error');
    } finally {
      if (isMountedRef.current) {
        setSubmitting(false);
        setSubmitProgress('');
      }
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 p-4 pt-12 flex items-center justify-center bg-black/45 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="智能推荐相近融书搭档"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !submitting) {
          onClose();
        }
      }}
    >
      <div className="w-full max-w-[960px] max-h-[86vh] rounded-2xl bg-surface border border-border shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-border bg-surface flex items-start justify-between gap-4 shrink-0">
          <div className="space-y-1.5 min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <div className="w-8 h-8 rounded-xl bg-accent/15 border border-accent/35 flex items-center justify-center shrink-0">
                <GitMerge className="w-4 h-4 text-accent" />
              </div>
              <h2 className="text-base font-bold text-slate-100">智能推荐相近融书搭档</h2>
              <span className="px-2 py-0.5 rounded-full text-[11px] font-medium bg-cyber/15 text-cyber border border-cyber/30">
                主书：《{seedBook.title.replace(/^《|》$/g, '')}》
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
              <span>{seedBook.author}</span>
              <span>·</span>
              <span className="text-cyber font-medium">{seedBook.category}</span>
              {response && response.matchedCategoryNames.length > 0 && (
                <>
                  <span>·</span>
                  <span>已检索相似赛道：{response.matchedCategoryNames.join(' / ')}</span>
                </>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            aria-label="关闭推荐窗口"
            className="p-1.5 rounded-lg bg-panel hover:bg-canvas text-slate-400 hover:text-slate-100 border border-border shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Filter & Extracted Traits Toolbar */}
        <div className="px-5 py-3 border-b border-border bg-panel/60 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'all', label: `全部推荐 (${kindCounts.all})` },
                { id: 'same-genre', label: `同类强强 (${kindCounts['same-genre']})` },
                { id: 'tag-synergy', label: `卖点互补 (${kindCounts['tag-synergy']})` },
                { id: 'cross-genre', label: `跨界破圈 (${kindCounts['cross-genre']})` },
              ] as const
            ).map((tab) => {
              const active = kindFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setKindFilter(tab.id)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-medium border transition-colors ${
                    active
                      ? 'bg-accent text-white border-accent'
                      : 'bg-surface text-slate-300 border-border hover:border-slate-500'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2">
            {response && response.extractedKeywords.length > 0 && (
              <div className="hidden md:flex items-center gap-1 text-[11px] text-slate-400">
                <span>匹配基因：</span>
                {response.extractedKeywords.slice(0, 4).map((kw) => (
                  <span
                    key={kw}
                    className="px-1.5 py-0.5 rounded bg-surface border border-border text-slate-300"
                  >
                    {kw}
                  </span>
                ))}
              </div>
            )}
            <button
              type="button"
              onClick={() => void loadRecommendations()}
              disabled={loading || submitting}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium bg-surface hover:bg-canvas text-slate-300 border border-border transition-colors disabled:opacity-45"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-accent' : ''}`} />
              重新匹配
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 min-h-0 overflow-y-auto p-5 bg-canvas/50 space-y-3">
          {response?.warning && (
            <div className="flex items-center gap-2 p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-300">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{response.warning}</span>
            </div>
          )}

          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {[1, 2, 3, 4, 5, 6].map((idx) => (
                <div
                  key={idx}
                  className="p-4 rounded-xl bg-surface border border-border animate-pulse space-y-2.5"
                >
                  <div className="h-4 w-3/4 rounded bg-panel" />
                  <div className="h-3 w-1/2 rounded bg-panel" />
                  <div className="h-10 w-full rounded bg-panel/70" />
                </div>
              ))}
            </div>
          ) : errorMsg ? (
            <div className="py-12 text-center space-y-3">
              <div className="w-11 h-11 rounded-2xl bg-rose-500/15 border border-rose-500/30 mx-auto flex items-center justify-center">
                <AlertCircle className="w-5 h-5 text-rose-400" />
              </div>
              <p className="text-sm font-semibold text-slate-100">智能推荐拉取失败</p>
              <p className="text-xs text-slate-400">{errorMsg}</p>
              <button
                type="button"
                onClick={() => void loadRecommendations()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-accent hover:bg-orange-500 text-white"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                重试推荐
              </button>
            </div>
          ) : visibleRecommendations.length === 0 ? (
            <div className="py-12 text-center space-y-2">
              <p className="text-sm font-medium text-slate-200">该分类下暂无推荐书目</p>
              <button
                type="button"
                onClick={() => setKindFilter('all')}
                className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-panel text-accent border border-border"
              >
                查看全部推荐
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {visibleRecommendations.map((item) => {
                const selected = selectedBookIds.includes(item.book.bookId);
                const alreadyInLib =
                  item.alreadyDeconstructed || deconstructedByBookId.has(item.book.bookId);
                return (
                  <div
                    key={item.book.bookId}
                    role="button"
                    tabIndex={0}
                    onClick={() => !submitting && toggleBook(item.book.bookId)}
                    onKeyDown={(e) => {
                      if ((e.key === 'Enter' || e.key === ' ') && !submitting) {
                        e.preventDefault();
                        toggleBook(item.book.bookId);
                      }
                    }}
                    className={`p-4 rounded-xl border text-left cursor-pointer transition-all space-y-2.5 ${
                      selected
                        ? 'bg-accent/10 border-accent shadow-sm ring-1 ring-accent/25'
                        : 'bg-surface border-border hover:border-slate-500'
                    }`}
                  >
                    {/* Card Header */}
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-start gap-2.5 min-w-0 flex-1">
                        <div className="mt-0.5 shrink-0">
                          {selected ? (
                            <CheckSquare className="w-4 h-4 text-accent" />
                          ) : (
                            <Square className="w-4 h-4 text-slate-500" />
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <h3 className="text-sm font-semibold text-slate-100 truncate">
                              {item.book.title}
                            </h3>
                            {alreadyInLib && (
                              <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[10px] bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 shrink-0">
                                <CheckCircle2 className="w-2.5 h-2.5" />
                                已入库
                              </span>
                            )}
                          </div>
                          <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-400 mt-0.5">
                            <span>{item.book.author}</span>
                            <span>·</span>
                            <span className="text-cyber">{item.book.category}</span>
                            <span className="inline-flex items-center gap-0.5 font-mono tabular-nums text-amber-300">
                              <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                              {item.book.score.toFixed(1)}
                            </span>
                            <span className="inline-flex items-center gap-0.5 font-mono tabular-nums text-orange-200">
                              <Flame className="w-3 h-3 text-accent" />
                              {item.book.readCountText}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-col items-end gap-1 shrink-0">
                        <span className="px-2 py-0.5 rounded-md text-[11px] font-mono tabular-nums font-bold bg-accent/15 text-accent border border-accent/35">
                          契合 {item.matchScore}%
                        </span>
                        <span
                          className={`px-1.5 py-0.5 rounded text-[10px] font-medium border ${getKindBadgeStyle(item.matchKind)}`}
                        >
                          {item.matchLabel}
                        </span>
                      </div>
                    </div>

                    {/* Fusion Reason */}
                    <p className="text-xs leading-relaxed text-slate-200 bg-panel/75 border border-border/80 rounded-lg px-2.5 py-2">
                      <span className="text-accent font-semibold">融书理由：</span>
                      {item.reason}
                    </p>

                    {/* Shared Traits + Abstract */}
                    {item.sharedTraits.length > 0 && (
                      <div className="flex flex-wrap gap-1">
                        {item.sharedTraits.map((trait) => (
                          <span
                            key={`${item.book.bookId}-${trait}`}
                            className="px-1.5 py-0.5 rounded text-[10px] bg-cyber/10 text-cyber border border-cyber/25"
                          >
                            共鸣：{trait}
                          </span>
                        ))}
                      </div>
                    )}

                    <p className="text-[11px] text-slate-400 line-clamp-2 leading-relaxed">
                      {item.book.abstract}
                    </p>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer CTA */}
        <div className="px-5 py-3.5 border-t border-border bg-surface flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="text-xs text-slate-400">
            {submitting && submitProgress ? (
              <span className="inline-flex items-center gap-1.5 text-accent font-medium">
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                {submitProgress}
              </span>
            ) : (
              <span>
                已选择：主书 +{' '}
                <strong className="font-mono tabular-nums text-accent">
                  {selectedBookIds.length}
                </strong>{' '}
                本相近搭档（共{' '}
                <strong className="font-mono tabular-nums text-slate-100">
                  {selectedBookIds.length + 1}
                </strong>{' '}
                本参与融书）
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="px-3.5 py-2 rounded-xl text-xs font-medium bg-panel hover:bg-canvas text-slate-300 border border-border transition-colors disabled:opacity-45"
            >
              取消
            </button>
            <button
              type="button"
              onClick={() => void handleConfirm()}
              disabled={submitting || loading || selectedBookIds.length === 0}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-accent hover:bg-orange-500 text-white shadow-sm shadow-accent/25 transition-colors disabled:opacity-50"
            >
              {submitting ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Sparkles className="w-3.5 h-3.5" />
              )}
              {submitting ? '正在拆书准备融书…' : confirmLabel}
              {!submitting && <ArrowRight className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
