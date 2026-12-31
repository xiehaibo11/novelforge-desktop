import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactElement } from 'react';
import type { DesktopApi } from '@shared/ipc';
import type {
  DeconstructedBook,
  FanqieBook,
  FusionRecommendRequest,
  FusionRecommendResponse,
} from '@shared/types';
import type { KindFilter } from './fusionCompanion/helpers';
import { FusionCompanionSubtitle, FusionCompanionTitle } from './fusionCompanion/FusionCompanionHeader';
import { FusionCompanionToolbar } from './fusionCompanion/FusionCompanionToolbar';
import { FusionCompanionBody } from './fusionCompanion/FusionCompanionBody';
import { FusionCompanionFooter } from './fusionCompanion/FusionCompanionFooter';
import { Dialog, DialogContent } from './ui/Dialog';

export interface FusionCompanionModalProps {
  readonly api: DesktopApi;
  readonly seedBook: FusionRecommendRequest['seedBook'];
  readonly candidatePool?: readonly FanqieBook[];
  readonly deconstructedBooks: readonly DeconstructedBook[];
  readonly confirmLabel?: string;
  readonly onBookDeconstructed: (book: DeconstructedBook) => void;
  readonly onConfirmFusionSelection: (deconstructedIds: string[]) => void;
  readonly onClose: () => void;
  readonly onNotify: (message: string, level?: 'success' | 'info' | 'error') => void;
}

/** 智能推荐相近融书搭档的弹窗 */
export function FusionCompanionModal({
  api,
  seedBook,
  candidatePool,
  deconstructedBooks,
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
  // 弹窗挂在自己所在的位置：页签被隐藏时跟着隐藏，不会盖到别的页签上
  const [anchor, setAnchor] = useState<HTMLDivElement | null>(null);

  // 推荐只随主书 ID 变化重新请求；候选池与主书对象经 ref 读取，避免父组件重渲染时清空用户勾选
  const seedBookRef = useRef(seedBook);
  const candidatePoolRef = useRef(candidatePool);
  seedBookRef.current = seedBook;
  candidatePoolRef.current = candidatePool;
  const seedBookId = seedBook.bookId;

  const loadRecommendations = useCallback(async (): Promise<void> => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await api.recommendFusionCompanions({
        seedBook: seedBookRef.current,
        candidatePool: candidatePoolRef.current,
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
  }, [api]);

  useEffect(() => {
    isMountedRef.current = true;
    void loadRecommendations();
    return () => {
      isMountedRef.current = false;
    };
  }, [loadRecommendations, seedBookId]);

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
      const failedTitles: string[] = [];
      let lastError = '';

      // 1. 确保主书已拆书入库
      const existingSeed = deconstructedByBookId.get(seedBook.bookId);
      if (existingSeed) {
        resultDeconstructedIds.push(existingSeed.id);
      } else {
        const cleanSeedTitle = seedBook.title.replace(/^《|》$/g, '');
        setSubmitProgress(`正在拆解主书《${cleanSeedTitle}》…`);
        const seedRes = await api.deconstructBook({
          book: {
            bookId: seedBook.bookId,
            title: seedBook.title,
            author: seedBook.author,
            category: seedBook.category,
            tags: seedBook.tags,
            abstract: seedBook.abstract,
          },
        });
        if (!isMountedRef.current) return;
        if (seedRes.ok) {
          onBookDeconstructed(seedRes.data);
          resultDeconstructedIds.push(seedRes.data.id);
        } else {
          failedTitles.push(cleanSeedTitle);
          lastError = seedRes.error.message;
        }
      }

      // 2. 批量拆解所选推荐搭档书（若 AI 调用已失败，仅收集库里已拆过的书，不再逐本干等超时）
      for (let i = 0; i < selectedItems.length; i += 1) {
        const companion = selectedItems[i].book;
        const existing = deconstructedByBookId.get(companion.bookId);
        if (existing) {
          resultDeconstructedIds.push(existing.id);
          continue;
        }
        const cleanCompTitle = companion.title.replace(/^《|》$/g, '');
        if (lastError) {
          failedTitles.push(cleanCompTitle);
          continue;
        }
        setSubmitProgress(
          `正在拆解推荐搭档 (${i + 1}/${selectedItems.length})：《${cleanCompTitle}》…`,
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
        });
        if (!isMountedRef.current) return;
        if (res.ok) {
          onBookDeconstructed(res.data);
          resultDeconstructedIds.push(res.data.id);
        } else {
          failedTitles.push(cleanCompTitle);
          lastError = res.error.message;
        }
      }

      if (!isMountedRef.current) return;
      // 一本都没拆成时只报原因，保留弹窗与勾选，不往融书台带空列表
      if (resultDeconstructedIds.length === 0) {
        onNotify(`拆书失败：${lastError || '所选书目均未拆解成功'}`, 'error');
        return;
      }
      const failNote =
        failedTitles.length > 0
          ? `；${failedTitles.length} 本拆书失败未纳入（${failedTitles.map((t) => `《${t}》`).join('、')}：${lastError}）`
          : '';
      onNotify(
        `已就绪 ${resultDeconstructedIds.length} 本拆书样本进入融书台${failNote}`,
        failedTitles.length > 0 ? 'error' : 'success',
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
    <div ref={setAnchor} className="contents">
      <Dialog
        open={anchor !== null}
        onOpenChange={(open) => {
          if (!open) onClose();
        }}
      >
        <DialogContent
          title={<FusionCompanionTitle seedBook={seedBook} />}
          description={<FusionCompanionSubtitle seedBook={seedBook} response={response} />}
          locked={submitting}
          container={anchor}
          className="flex flex-col overflow-hidden max-w-[960px]"
        >
          <FusionCompanionToolbar
            kindFilter={kindFilter}
            kindCounts={kindCounts}
            response={response}
            loading={loading}
            submitting={submitting}
            onKindFilterChange={setKindFilter}
            onReload={() => void loadRecommendations()}
          />
          <FusionCompanionBody
            loading={loading}
            errorMsg={errorMsg}
            response={response}
            visibleRecommendations={visibleRecommendations}
            selectedBookIds={selectedBookIds}
            submitting={submitting}
            deconstructedByBookId={deconstructedByBookId}
            onToggle={toggleBook}
            onReload={() => void loadRecommendations()}
            onShowAll={() => setKindFilter('all')}
          />
          <FusionCompanionFooter
            submitting={submitting}
            submitProgress={submitProgress}
            loading={loading}
            selectedCount={selectedBookIds.length}
            confirmLabel={confirmLabel}
            onClose={onClose}
            onConfirm={() => void handleConfirm()}
          />
        </DialogContent>
      </Dialog>
    </div>
  );
}
