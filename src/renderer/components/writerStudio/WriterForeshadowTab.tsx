import type { ReactElement } from 'react';
import { Check, CheckCircle2, ChevronUp, Plus, Trash2 } from 'lucide-react';
import { Button } from '../ui/Button';
import { IconButton } from '../ui/IconButton';
import { Input } from '../ui/Input';
import { Textarea } from '../ui/Textarea';
import type { WriterStudioAll } from './writerStudioTypes';

export type WriterForeshadowTabProps = Pick<WriterStudioAll, 'foreshadows' | 'showAddFsForm' | 'setShowAddFsForm' | 'activeChapter' | 'newFsTitle' | 'setNewFsTitle' | 'newFsDetail' | 'setNewFsDetail' | 'handleAddForeshadow' | 'handleToggleForeshadowStatus' | 'handleDeleteForeshadow'>;

export function WriterForeshadowTab({ foreshadows, showAddFsForm, setShowAddFsForm, activeChapter, newFsTitle, setNewFsTitle, newFsDetail, setNewFsDetail, handleAddForeshadow, handleToggleForeshadowStatus, handleDeleteForeshadow }: WriterForeshadowTabProps): ReactElement {
  return (
    <div className="flex-1 min-h-0 flex flex-col gap-2.5">
      <Button
        variant="tinted"
        tone="accent"
        onClick={() => setShowAddFsForm((prev) => !prev)}
        className="w-full shrink-0 rounded-xl"
      >
        {showAddFsForm ? (
          <>
            <ChevronUp className="w-3.5 h-3.5" />
            收起登记伏笔表单
          </>
        ) : (
          <>
            <Plus className="w-3.5 h-3.5" />
            登记第 {activeChapter?.chapterNo ?? 1} 章伏笔
          </>
        )}
      </Button>

      {showAddFsForm && (
        <div className="p-2.5 rounded-xl bg-panel/70 border border-border space-y-2 text-xs">
          <Input
            size="sm"
            value={newFsTitle}
            onChange={(e) => setNewFsTitle(e.target.value)}
            placeholder="伏笔/暗线标题"
            className="px-2.5 bg-surface"
          />
          <Textarea
            size="sm"
            rows={2}
            value={newFsDetail}
            onChange={(e) => setNewFsDetail(e.target.value)}
            placeholder="埋设细节与预计回收爽点…"
            className="px-2.5 bg-surface leading-4 resize-none"
          />
          <Button
            variant="primary"
            onClick={() => {
              void handleAddForeshadow();
              setShowAddFsForm(false);
            }}
            className="w-full gap-1"
          >
            <Check className="w-3.5 h-3.5" />
            确认登记伏笔
          </Button>
        </div>
      )}

      <div className="flex-1 min-h-0 overflow-y-auto pr-0.5 space-y-2">
      {foreshadows.length === 0 ? (
        <p className="text-xs text-slate-500 text-center py-8">
          暂无伏笔台账，登记伏笔防止长篇吃书
        </p>
      ) : (
        foreshadows.map((f) => {
          const resolved = f.status === 'resolved';
          return (
            <div
              key={f.id}
              className={`p-3 rounded-xl border space-y-2 text-xs ${
                resolved
                  ? 'bg-success/5 border-success/25 opacity-80'
                  : 'bg-panel/60 border-warning/30'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <span className="font-mono text-[10px] text-slate-400">
                    第 {f.plantedChapter} 章埋设
                    {resolved && f.resolvedChapter ? ` → 第 ${f.resolvedChapter} 章回收` : ''}
                  </span>
                  <h4
                    className={`font-semibold mt-0.5 ${
                      resolved ? 'line-through text-slate-400' : 'text-slate-100'
                    }`}
                  >
                    {f.title}
                  </h4>
                </div>
                <IconButton
                  size="sm"
                  tone="danger"
                  onClick={() => void handleDeleteForeshadow(f.id)}
                  aria-label={`删除伏笔 ${f.title}`}
                  className="text-slate-500 shrink-0"
                >
                  <Trash2 className="w-3 h-3" />
                </IconButton>
              </div>

              {f.detail && (
                <p className="text-[11px] text-slate-400 leading-relaxed">{f.detail}</p>
              )}

              <Button
                variant={resolved ? 'secondary' : 'tinted'}
                tone="success"
                size="xs"
                onClick={() => void handleToggleForeshadowStatus(f)}
                className={`px-2 gap-1 rounded-md font-medium ${resolved ? 'bg-surface text-slate-300' : ''}`}
              >
                <CheckCircle2 className="w-3 h-3" />
                {resolved ? '重新标记待回收' : `标记在第 ${activeChapter?.chapterNo ?? 1} 章回收`}
              </Button>
            </div>
          );
        })
      )}
    </div>
    </div>
  );
}
