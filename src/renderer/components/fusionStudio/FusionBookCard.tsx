import type { ReactElement, Dispatch, SetStateAction } from 'react';
import type { FusionNotify } from './constants';
import type { FusionConfigState } from './useFusionConfig';
import type { FusionSelectionState } from './useFusionSelection';
import type { DeconstructedBook } from '@shared/types';
import { BookMarked, CheckSquare, GitMerge, Square, Trash2 } from 'lucide-react';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { cn, FOCUS_RING } from '../ui/cn';
import { IconButton } from '../ui/IconButton';
import { isEnterKey } from '../ui/keyboard';
import { Spinner } from '../ui/Spinner';

export interface FusionBookCardProps {
  readonly book: DeconstructedBook;
  readonly selection: FusionSelectionState;
  readonly config: FusionConfigState;
  readonly setCompanionSeedDecon: Dispatch<SetStateAction<DeconstructedBook | null>>;
  readonly onNotify: FusionNotify;
}

/** 拆书资产库里的一本书，整张可点选参与融书 */
export function FusionBookCard({ book, selection, config, setCompanionSeedDecon, onNotify }: FusionBookCardProps): ReactElement {
  const { setChapterCount, setFullBookReference, setReferenceBookId } = config;
  const { selectedIds, setSelectedIds, removingId, handleToggleSelect, handleDeleteBook } = selection;
  const selected = selectedIds.includes(book.id);
  const isRemoving = removingId === book.id;
  const totalCh = book.sourceChapterCount ?? book.sourceChapters?.length ?? 0;

  return (
    <div
      onClick={() => handleToggleSelect(book.id)}
      role="button"
      tabIndex={0}
      aria-pressed={selected}
      onKeyDown={(e) => {
        // 焦点在卡片里的按钮上时，回车和空格归那个按钮
        if (e.target !== e.currentTarget) return;
        if (isEnterKey(e) || e.key === ' ') {
          e.preventDefault();
          handleToggleSelect(book.id);
        }
      }}
      className={cn(
        'p-4 rounded-xl border cursor-pointer transition-all space-y-3',
        selected ? 'bg-accent/10 border-accent/60 shadow-sm shadow-accent/10' : 'bg-panel/75 border-border hover:border-slate-600',
        // 列表会滚动，外扩的焦点环会被裁掉，改画在里面
        FOCUS_RING,
        'focus-visible:ring-inset focus-visible:ring-offset-0',
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-start gap-2.5 min-w-0">
          <div className="mt-0.5 shrink-0">
            {selected ? <CheckSquare className="w-4 h-4 text-accent-ink" /> : <Square className="w-4 h-4 text-slate-500" />}
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <h3 className="text-sm font-semibold text-slate-100 truncate">{book.title}</h3>
              <Badge tone={book.mode === 'llm' ? 'cyber' : 'neutral'}>{book.mode === 'llm' ? 'AI 拆书' : '旧版拆书 · 非 AI'}</Badge>
              {totalCh > 0 && (
                <Badge tone="success" className="font-mono tabular-nums">
                  全书 {totalCh} 章
                </Badge>
              )}
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              {book.author} · <span className="text-cyber-ink">{book.category}</span>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <Button
            variant="tinted"
            size="xs"
            onClick={(e) => {
              e.stopPropagation();
              setSelectedIds([book.id]);
              setReferenceBookId(book.id);
              setFullBookReference(true);
              if (totalCh >= 3) {
                setChapterCount(Math.min(2000, totalCh));
              }
              onNotify(
                `已切换为「单书整书参考」：《${book.title.replace(/^《|》$/g, '')}》${totalCh > 0 ? `（全书 ${totalCh} 章）` : '（生成时自动拉取全书目录）'}，直接点击「一键融书生成蓝图」即可！`,
                'success',
              );
            }}
            title="只选这一整本书作为完整章节结构参考，生成同体量原创长篇蓝图"
            className="gap-1 px-2 bg-transparent border-cyber/30 hover:bg-cyber/15"
          >
            <BookMarked className="w-3 h-3" />
            <span>整书参考</span>
          </Button>
          <Button
            variant="ghost"
            size="xs"
            onClick={(e) => {
              e.stopPropagation();
              setCompanionSeedDecon(book);
            }}
            title="以此书为主书，智能推荐相近高分融书搭档"
            className="gap-1 px-2 text-accent-ink hover:text-accent-ink hover:bg-accent/15"
          >
            <GitMerge className="w-3.5 h-3.5" />
            <span>找搭档</span>
          </Button>
          <IconButton
            aria-label="移出拆书库"
            tone="danger"
            onClick={(e) => {
              e.stopPropagation();
              void handleDeleteBook(book.id);
            }}
            disabled={isRemoving}
          >
            {isRemoving ? <Spinner /> : <Trash2 className="w-3.5 h-3.5" />}
          </IconButton>
        </div>
      </div>

      <div className="space-y-1.5 text-xs">
        <div className="p-2.5 rounded-lg bg-canvas/70 border border-border/80">
          <span className="text-accent-ink font-medium">核心钩子：</span>
          <span className="text-slate-200 line-clamp-3" title={book.coreHook}>{book.coreHook}</span>
        </div>
        <p className="text-slate-300 leading-relaxed line-clamp-3" title={book.goldenFingerPattern}>
          <span className="text-cyber-ink font-medium">金手指模式：</span>
          {book.goldenFingerPattern}
        </p>
      </div>

      <div className="grid grid-cols-2 gap-2 text-xs font-mono tabular-nums">
        <div className="px-2.5 py-1.5 rounded-lg bg-surface border border-border/80 flex items-center justify-between">
          <span className="text-slate-400 font-sans">对话占比</span>
          <span className="text-cyber-ink font-semibold">{Math.round(book.dialogueRatio)}%</span>
        </div>
        <div className="px-2.5 py-1.5 rounded-lg bg-surface border border-border/80 flex items-center justify-between">
          <span className="text-slate-400 font-sans">冲突密度</span>
          <span className="text-accent-ink font-semibold">{Math.round(book.conflictDensity)}</span>
        </div>
      </div>

      {book.comedyAndMemeTechniques.length > 0 && (
        <details
          onClick={(e) => e.stopPropagation()}
          className="rounded-lg bg-canvas/55 border border-border/75 px-2.5 py-2 text-[11px]"
        >
          <summary className="cursor-pointer text-cyber-ink font-medium select-none flex items-center justify-between gap-2">
            <span>节奏与风格技法（{book.comedyAndMemeTechniques.length} 条）</span>
            <span className="text-[10px] text-slate-400 font-normal">点击展开详情</span>
          </summary>
          <ul className="mt-2 pt-2 border-t border-border/60 space-y-1.5 text-slate-300 leading-relaxed">
            {book.comedyAndMemeTechniques.map((tech, idx) => (
              <li key={`${book.id}-${tech}`} className="flex items-start gap-1.5">
                <span className="font-mono text-[10px] text-accent-ink shrink-0 mt-0.5">
                  0{idx + 1}
                </span>
                <span>{tech}</span>
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
