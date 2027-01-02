import { useCallback, useEffect, useRef, useState, type ReactElement } from 'react';
import { BookMarked, PanelLeftClose, Plus, Search, Sparkles, Trash2 } from 'lucide-react';
import type { ChapterItem } from '@shared/types';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { cn } from '../ui/cn';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import { IconButton } from '../ui/IconButton';
import { Input, inputVariants } from '../ui/Input';
import { Spinner } from '../ui/Spinner';
import { chapterMetrics, savedWordCount } from '../../app/chapterMetrics';
import { RAIL_STRIDE } from './railWindow';
import { useRailFollow } from './useRailFollow';
import { WriterChapterRailCard } from './WriterChapterRailCard';
import type { WriterStudioAll } from './writerStudioTypes';

export type WriterChapterRailProps = Pick<WriterStudioAll, 'chapters' | 'setShowChapterRail' | 'chapterRailQuery' | 'setChapterRailQuery' | 'chapterRailVolume' | 'setChapterRailVolume' | 'chapterRailLimit' | 'setChapterRailLimit' | 'targetChapterWords' | 'generatingNextOutline' | 'activeChapter' | 'draftTitle' | 'draftStatus' | 'savingChapter' | 'isWriting' | 'writingChapterId' | 'chapterVolumes' | 'filteredRailChapters' | 'visibleRailChapters' | 'totalBookWords' | 'currentChapterWords' | 'handleSwitchChapter' | 'handleAddChapter' | 'handleDeleteChapter' | 'handleGenerateNextOutline'>;

export function WriterChapterRail({ chapters, setShowChapterRail, chapterRailQuery, setChapterRailQuery, chapterRailVolume, setChapterRailVolume, chapterRailLimit, setChapterRailLimit, targetChapterWords, generatingNextOutline, activeChapter, draftTitle, draftStatus, savingChapter, isWriting, writingChapterId, chapterVolumes, filteredRailChapters, visibleRailChapters, totalBookWords, currentChapterWords, handleSwitchChapter, handleAddChapter, handleDeleteChapter, handleGenerateNextOutline }: WriterChapterRailProps): ReactElement {
  const { listRef, range, handleRailScroll, handleRailKey } = useRailFollow({ chapterRailQuery, chapterRailVolume, filteredRailChapters, chapterRailLimit, setChapterRailLimit, activeChapter, writingChapterId });
  // 一键删除两步确认：第一次点亮出确认态，4 秒内再点才真删
  const [confirmBulkDelete, setConfirmBulkDelete] = useState(false);
  useEffect(() => {
    if (!confirmBulkDelete) return undefined;
    const timer = window.setTimeout(() => setConfirmBulkDelete(false), 4000);
    return () => window.clearTimeout(timer);
  }, [confirmBulkDelete]);
  const bulkScope = filteredRailChapters.length < chapters.length ? '筛选出的' : '全部';

  // 删单章：有正文的先弹确认。只记章节 id，这一章被别处删掉或换了书，确认框自己消失
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const pendingDelete = pendingDeleteId === null ? undefined : chapters.find((ch) => ch.id === pendingDeleteId);
  // 确认框挂在目录栏里：写作页被切走时是隐藏而不是卸载，挂到页面最外层会盖住别的页签
  const [railEl, setRailEl] = useState<HTMLElement | null>(null);
  useEffect(() => {
    // AI 开写后删除按钮是禁用的，开着的确认框也一起收掉
    if (isWriting) setPendingDeleteId(null);
  }, [isWriting]);

  // 各章已保存正文的字数只在 chapters 变化时算一次；打字时其余章节不重跑正则、不重绘卡片
  const savedWordsById = chapterMetrics(chapters).words;
  /** 删掉这一章会丢多少字：正在编辑的章，没保存的字也算 */
  function wordsAtStake(ch: ChapterItem): number {
    const saved = savedWordsById.get(ch.id) ?? savedWordCount(ch);
    return Math.max(saved, ch.id === activeChapter?.id ? currentChapterWords : 0);
  }

  const cardActionsRef = useRef({
    open: (id: string): void => {
      void handleSwitchChapter(id);
    },
    remove: (id: string): void => {
      const target = chapters.find((ch) => ch.id === id);
      if (target && wordsAtStake(target) > 0) setPendingDeleteId(id);
      else void handleDeleteChapter([id]);
    },
  });
  cardActionsRef.current = {
    open: (id: string): void => {
      void handleSwitchChapter(id);
    },
    remove: (id: string): void => {
      const target = chapters.find((ch) => ch.id === id);
      if (target && wordsAtStake(target) > 0) setPendingDeleteId(id);
      else void handleDeleteChapter([id]);
    },
  };
  const handleCardOpen = useCallback((id: string): void => cardActionsRef.current.open(id), []);
  const handleCardDelete = useCallback((id: string): void => cardActionsRef.current.remove(id), []);

  return (
    <aside ref={setRailEl} className="w-full lg:w-[228px] shrink-0 lg:h-full bg-surface border border-border rounded-2xl p-3 flex flex-col gap-2.5 min-h-0">
      {/* 第一行：标题、章数、收起 */}
      <div className="flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-1.5 min-w-0">
          <BookMarked className="w-4 h-4 text-accent-ink shrink-0" />
          <h2 className="text-xs font-bold text-slate-100 whitespace-nowrap">章节目录</h2>
          <Badge className="rounded-md font-mono tabular-nums bg-panel text-slate-400">{chapters.length}</Badge>
        </div>
        <IconButton
          size="sm"
          onClick={() => setShowChapterRail(false)}
          aria-label="收起章节目录"
          title="收起章节目录，扩大写作区视野"
          className="shrink-0"
        >
          <PanelLeftClose className="w-3.5 h-3.5" />
        </IconButton>
      </div>

      {/* 第二行：两个并排的操作按钮，文字不换行 */}
      <div className="grid grid-cols-2 gap-1.5 pb-2.5 border-b border-border/80 shrink-0">
        <Button
          variant="tinted"
          size="xs"
          onClick={() => void handleGenerateNextOutline()}
          disabled={savingChapter || generatingNextOutline}
          title="根据前文剧情、角色卡与待回收伏笔，AI 自动规划下一章四拍细纲"
          className="px-2 py-1.5 gap-1 whitespace-nowrap"
        >
          {generatingNextOutline ? <Spinner className="w-3 h-3" /> : <Sparkles className="w-3 h-3 shrink-0" />}
          续推下章
        </Button>
        <Button
          variant="tinted"
          tone="accent"
          size="xs"
          onClick={() => void handleAddChapter()}
          disabled={savingChapter}
          className="px-2 py-1.5 gap-1 whitespace-nowrap"
        >
          <Plus className="w-3 h-3 shrink-0" />
          空白章
        </Button>
      </div>

      {chapters.length > 15 && (
        <div className="space-y-1.5 shrink-0">
          <div className="relative">
            <Search className="w-3 h-3 text-slate-400 absolute left-2 top-1/2 -translate-y-1/2 pointer-events-none" />
            <Input
              size="xs"
              value={chapterRailQuery}
              onChange={(e) => {
                setChapterRailQuery(e.target.value);
                setChapterRailLimit(80);
              }}
              placeholder="搜章号/章节名…"
              className="pl-6 pr-2"
            />
          </div>
          {chapterVolumes.length > 1 && (
            <select
              value={chapterRailVolume}
              onChange={(e) => {
                setChapterRailVolume(e.target.value);
                setChapterRailLimit(80);
              }}
              className={cn(inputVariants({ size: 'xs' }), 'px-2 text-slate-200')}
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

      <div data-nf-rail ref={listRef} onScroll={handleRailScroll} onKeyDown={handleRailKey} className="flex-1 min-h-0 overflow-y-auto pr-0.5 space-y-2">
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
            <Button
              variant="link"
              onClick={() => {
                setChapterRailQuery('');
                setChapterRailVolume('ALL');
              }}
              className="text-[11px] font-normal text-cyber-ink hover:text-cyber-ink hover:underline"
            >
              重置筛选
            </Button>
          </div>
        ) : (
          <>
            <div className="relative" style={{ height: visibleRailChapters.length * RAIL_STRIDE }}>
              <div className="absolute inset-x-0 top-0 flex flex-col gap-[8px]"
                style={{ transform: `translate3d(0, ${range.start * RAIL_STRIDE}px, 0)` }}>
                {visibleRailChapters.slice(range.start, range.end).map((ch) => {
                  const selected = ch.id === activeChapter?.id;
                  return (
                    <WriterChapterRailCard
                      key={ch.id}
                      chapter={ch}
                      selected={selected}
                      title={selected ? draftTitle || ch.title : ch.title}
                      status={selected ? draftStatus : ch.status}
                      words={selected ? currentChapterWords : (savedWordsById.get(ch.id) ?? 0)}
                      targetWords={targetChapterWords}
                      deleteDisabled={savingChapter || isWriting}
                      onOpen={handleCardOpen}
                      onDelete={handleCardDelete}
                    />
                  );
                })}
              </div>
            </div>
            {filteredRailChapters.length > chapterRailLimit && (
              <Button
                size="xs"
                onClick={() => setChapterRailLimit((prev) => prev + 100)}
                className="w-full py-1.5 font-semibold text-cyber-ink border-cyber/30"
              >
                加载更多章节（剩余 {filteredRailChapters.length - chapterRailLimit} 章）
              </Button>
            )}
          </>
        )}
      </div>

      {/* 底部统计 */}
      <div className="pt-2 border-t border-border/70 flex items-center justify-between text-[11px] text-slate-400 shrink-0 font-mono tabular-nums">
        <span>已建 {chapters.length} 章</span>
        {filteredRailChapters.length > 0 && (
          <Button
            variant={confirmBulkDelete ? 'danger' : 'ghost'}
            size="xs"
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
            className={cn(
              'px-1.5 py-0.5 gap-1 rounded font-sans font-normal',
              !confirmBulkDelete && 'text-slate-500 hover:text-danger hover:bg-danger/10',
            )}
          >
            <Trash2 className="w-3 h-3" />
            {confirmBulkDelete ? `确认删 ${filteredRailChapters.length} 章` : '一键删除'}
          </Button>
        )}
        <span className="text-slate-200">{totalBookWords.toLocaleString()} 字</span>
      </div>

      {pendingDelete && (
        <ConfirmDialog
          open
          onOpenChange={(open) => {
            if (!open) setPendingDeleteId(null);
          }}
          tone="danger"
          title={`删除「${(pendingDelete.id === activeChapter?.id && draftTitle) || pendingDelete.title}」？`}
          description={`第 ${pendingDelete.chapterNo} 章已经写了 ${wordsAtStake(pendingDelete).toLocaleString()} 字，删除后不可恢复。`}
          confirmLabel="删除这一章"
          cancelLabel="先不删"
          busy={savingChapter}
          container={railEl}
          onConfirm={() => {
            setPendingDeleteId(null);
            void handleDeleteChapter([pendingDelete.id]);
          }}
        />
      )}
    </aside>
  );
}
