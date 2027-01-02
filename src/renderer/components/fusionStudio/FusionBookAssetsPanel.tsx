import { useState, type ReactElement, type Dispatch, type SetStateAction } from 'react';
import { FusionBookCard } from './FusionBookCard';
import type { FusionNotify } from './constants';
import type { FusionConfigState } from './useFusionConfig';
import type { FusionSelectionState } from './useFusionSelection';
import type { ImportOwnTextState } from './useImportOwnText';
import type { DeconstructedBook } from '@shared/types';
import { BookMarked, FileUp, Layers, Radar, Trash2 } from 'lucide-react';
import { Button } from '../ui/Button';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import { Spinner } from '../ui/Spinner';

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

/** 左栏：拆书资产库，勾选参与融书的书 */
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
  const { selectedIds, handleToggleSelectAll } = selection;
  const { importingOwnText, handleImportOwnTextForDeconstruct } = importOwn;
  const [confirmClear, setConfirmClear] = useState<boolean>(false);
  // 确认框挂在本页签里：页签被隐藏时跟着隐藏
  const [anchor, setAnchor] = useState<HTMLSpanElement | null>(null);

  return (
    <section className="w-full bg-surface border border-border rounded-2xl p-4 flex flex-col gap-3.5 xl:absolute xl:inset-0">
      <div className="flex items-center justify-between gap-2 pb-3 border-b border-border/80 shrink-0">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-accent/15 border border-accent/30 flex items-center justify-center">
            <Layers className="w-4 h-4 text-accent-ink" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-slate-100">拆书资产库</h2>
            <p className="text-xs font-mono tabular-nums text-slate-400">
              已选 {selectedIds.length} / {deconstructedBooks.length} 本参与融书
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <Button
            variant="tinted"
            size="xs"
            onClick={() => void handleImportOwnTextForDeconstruct()}
            disabled={importingOwnText}
            title="导入你自己的 .txt / .md 小说草稿或拆书笔记直接拆解入库"
            className="gap-1 text-xs font-medium"
          >
            {importingOwnText ? <Spinner /> : <FileUp className="w-3.5 h-3.5" />}
            导入自有文本
          </Button>

          {deconstructedBooks.length > 0 && (
            <>
              <Button size="xs" onClick={handleToggleSelectAll} className="text-xs">
                {selectedIds.length === deconstructedBooks.length ? '全部取消' : '全选'}
              </Button>
              {onClearBooks && (
                <Button
                  variant="danger"
                  size="xs"
                  onClick={() => setConfirmClear(true)}
                  title="清空拆书资产库中的全部旧拆书记录"
                  className="gap-1 px-2 text-xs font-medium"
                >
                  <Trash2 className="w-3 h-3" />
                  清空
                </Button>
              )}
            </>
          )}
          <span ref={setAnchor} className="contents" />
        </div>
      </div>

      {deconstructedBooks.length === 0 ? (
        <div className="flex-1 flex flex-col items-center justify-center py-10 px-4 text-center rounded-xl border border-dashed border-border bg-panel/30 space-y-3">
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
            <Button variant="primary" size="md" onClick={onNavigateToFanqie} className="px-4">
              <Radar className="w-3.5 h-3.5" />
              去番茄雷达抓书
            </Button>
            <Button
              variant="tinted"
              size="md"
              onClick={() => void handleImportOwnTextForDeconstruct()}
              disabled={importingOwnText}
              className="px-4"
            >
              {importingOwnText ? <Spinner /> : <FileUp className="w-3.5 h-3.5" />}
              导入自有文本拆书
            </Button>
          </div>
        </div>
      ) : (
        <div className="flex-1 min-h-0 max-h-[620px] xl:max-h-none overflow-y-auto space-y-3 pr-1">
          {deconstructedBooks.map((book) => (
            <FusionBookCard
              key={book.id}
              book={book}
              selection={selection}
              config={config}
              setCompanionSeedDecon={setCompanionSeedDecon}
              onNotify={onNotify}
            />
          ))}
        </div>
      )}

      <ConfirmDialog
        open={confirmClear}
        onOpenChange={setConfirmClear}
        title="清空拆书资产库？"
        description={`库里的 ${deconstructedBooks.length} 本拆书记录会全部删除，删了找不回来，想再用只能重新抓书拆书。已经生成的融书蓝图和已经立项的书不受影响。`}
        confirmLabel="全部清空"
        tone="danger"
        onConfirm={() => {
          setConfirmClear(false);
          void onClearBooks?.();
        }}
        container={anchor}
      />
    </section>
  );
}
