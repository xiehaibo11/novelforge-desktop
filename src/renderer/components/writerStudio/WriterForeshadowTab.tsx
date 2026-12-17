import type { ReactElement } from 'react';
import { Check, CheckCircle2, ChevronUp, Plus, Trash2 } from 'lucide-react';
import type { WriterStudioAll } from './writerStudioTypes';

export type WriterForeshadowTabProps = Pick<WriterStudioAll, 'foreshadows' | 'showAddFsForm' | 'setShowAddFsForm' | 'activeChapter' | 'newFsTitle' | 'setNewFsTitle' | 'newFsDetail' | 'setNewFsDetail' | 'handleAddForeshadow' | 'handleToggleForeshadowStatus' | 'handleDeleteForeshadow'>;

export function WriterForeshadowTab({ foreshadows, showAddFsForm, setShowAddFsForm, activeChapter, newFsTitle, setNewFsTitle, newFsDetail, setNewFsDetail, handleAddForeshadow, handleToggleForeshadowStatus, handleDeleteForeshadow }: WriterForeshadowTabProps): ReactElement {
  return (
    <div className="flex-1 min-h-0 flex flex-col gap-2.5">
      <button
        type="button"
        onClick={() => setShowAddFsForm((prev) => !prev)}
        className="w-full shrink-0 inline-flex items-center justify-center gap-1.5 py-1.5 rounded-xl text-xs font-semibold bg-accent/12 hover:bg-accent/20 text-accent border border-accent/35 transition-colors"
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
      </button>

      {showAddFsForm && (
        <div className="p-2.5 rounded-xl bg-panel/70 border border-border space-y-2 text-xs">
          <input
            type="text"
            value={newFsTitle}
            onChange={(e) => setNewFsTitle(e.target.value)}
            placeholder="伏笔/暗线标题"
            className="w-full px-2.5 py-1.5 rounded-lg bg-surface border border-border text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-accent/60"
          />
          <textarea
            rows={2}
            value={newFsDetail}
            onChange={(e) => setNewFsDetail(e.target.value)}
            placeholder="埋设细节与预计回收爽点…"
            className="w-full px-2.5 py-1.5 rounded-lg bg-surface border border-border text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-accent/60 resize-none"
          />
          <button
            type="button"
            onClick={() => {
              void handleAddForeshadow();
              setShowAddFsForm(false);
            }}
            className="w-full inline-flex items-center justify-center gap-1 py-1.5 rounded-lg bg-accent text-white font-semibold hover:opacity-95"
          >
            <Check className="w-3.5 h-3.5" />
            确认登记伏笔
          </button>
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
                  ? 'bg-emerald-500/5 border-emerald-500/25 opacity-80'
                  : 'bg-panel/60 border-amber-500/30'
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
                <button
                  type="button"
                  onClick={() => void handleDeleteForeshadow(f.id)}
                  className="p-1 text-slate-500 hover:text-rose-400 shrink-0"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>

              {f.detail && (
                <p className="text-[11px] text-slate-400 leading-relaxed">{f.detail}</p>
              )}

              <button
                type="button"
                onClick={() => void handleToggleForeshadowStatus(f)}
                className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium border ${
                  resolved
                    ? 'bg-surface text-slate-300 border-border hover:text-white'
                    : 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35 hover:bg-emerald-500/25'
                }`}
              >
                <CheckCircle2 className="w-3 h-3" />
                {resolved ? '重新标记待回收' : `标记在第 ${activeChapter?.chapterNo ?? 1} 章回收`}
              </button>
            </div>
          );
        })
      )}
    </div>
    </div>
  );
}
