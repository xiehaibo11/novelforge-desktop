import { MapPin, Loader2, Sparkles } from 'lucide-react';
import { useState } from 'react';
import type { ReactElement } from 'react';
import type { ChapterSceneBeat } from '@shared/types';

export interface SceneBeatsPanelProps {
  beats: ChapterSceneBeat[];
  autoPlanBeats: boolean;
  planning: boolean;
  disabled: boolean;
  onToggleAutoPlan: (next: boolean) => void;
  onPlanBeats: () => void;
  onChangeBeats: (next: ChapterSceneBeat[]) => void;
  onClearBeats: () => void;
}

export function SceneBeatsPanel({
  beats,
  autoPlanBeats,
  planning,
  disabled,
  onToggleAutoPlan,
  onPlanBeats,
  onChangeBeats,
  onClearBeats,
}: SceneBeatsPanelProps): ReactElement {
  const [expanded, setExpanded] = useState<boolean>(beats.length > 0);

  function updateBeat(index: number, patch: Partial<ChapterSceneBeat>): void {
    const next = beats.map((b, i) => (i === index ? { ...b, ...patch } : b));
    onChangeBeats(next);
  }

  return (
    <div className="pt-2.5 mt-1 border-t border-border/70 md:col-span-2 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <MapPin className="w-3.5 h-3.5 text-cyber shrink-0" />
          <span className="text-[11px] font-semibold text-slate-200">
            写前 4 幕分场剧本卡（防跑偏 · 锁地点与五感细节）
          </span>
          {beats.length > 0 ? (
            <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-emerald-500/15 text-emerald-300 border border-emerald-500/35">
              已锁 {beats.length} 幕
            </span>
          ) : (
            <span className="px-1.5 py-0.5 rounded text-[10px] bg-surface text-slate-400 border border-border">
              未拆场
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="inline-flex items-center gap-1 text-[11px] text-slate-400 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={autoPlanBeats}
              onChange={(e) => onToggleAutoPlan(e.target.checked)}
              className="rounded border-border accent-cyber"
            />
            开写前自动拆场
          </label>
          <button
            type="button"
            onClick={() => {
              setExpanded(true);
              onPlanBeats();
            }}
            disabled={disabled || planning}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-cyber/15 hover:bg-cyber/25 text-cyber border border-cyber/40 transition-colors disabled:opacity-50"
          >
            {planning ? (
              <Loader2 className="w-3 h-3 animate-spin" />
            ) : (
              <Sparkles className="w-3 h-3" />
            )}
            {beats.length > 0 ? '重拆 4 幕剧本' : 'AI 拆场锁定细节'}
          </button>
          {beats.length > 0 && (
            <>
              <button
                type="button"
                onClick={() => setExpanded((prev) => !prev)}
                className="text-[11px] text-slate-400 hover:text-slate-200"
              >
                {expanded ? '收起剧本' : '查看/编辑'}
              </button>
              <button
                type="button"
                onClick={onClearBeats}
                title="清空本章分场剧本"
                className="text-[11px] text-slate-500 hover:text-rose-400"
              >
                清空
              </button>
            </>
          )}
        </div>
      </div>

      {expanded && beats.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
          {beats.map((beat, idx) => (
            <div
              key={beat.actNo}
              className="p-2.5 rounded-xl bg-surface/90 border border-border space-y-1.5 text-[11px]"
            >
              <div className="flex items-center gap-1.5">
                <span className="px-1.5 py-0.5 rounded font-mono font-bold bg-accent/15 text-accent border border-accent/35 shrink-0">
                  第{beat.actNo}幕
                </span>
                <input
                  type="text"
                  value={beat.location}
                  onChange={(e) => updateBeat(idx, { location: e.target.value })}
                  placeholder="精确地点（如：废丹房炉灶旁）"
                  className="flex-1 min-w-0 px-2 py-1 rounded-md bg-panel border border-border text-slate-100 font-semibold focus:outline-none focus:border-cyber/60"
                />
              </div>
              <input
                type="text"
                value={beat.charactersPresent.join('、')}
                onChange={(e) =>
                  updateBeat(idx, {
                    charactersPresent: e.target.value
                      .split(/[、,，\s]+/)
                      .map((s) => s.trim())
                      .filter((s) => s.length > 0),
                  })
                }
                placeholder="出场人物（顿号隔开）"
                className="w-full px-2 py-1 rounded-md bg-panel border border-border text-slate-300 focus:outline-none focus:border-cyber/60"
              />
              <input
                type="text"
                value={beat.goal}
                onChange={(e) => updateBeat(idx, { goal: e.target.value })}
                placeholder="本幕核心动作与博弈节拍…"
                className="w-full px-2 py-1 rounded-md bg-panel border border-border text-slate-200 focus:outline-none focus:border-cyber/60"
              />
              <input
                type="text"
                value={beat.sensoryAnchors.join('；')}
                onChange={(e) =>
                  updateBeat(idx, {
                    sensoryAnchors: e.target.value
                      .split(/[；;]+/)
                      .map((s) => s.trim())
                      .filter((s) => s.length > 0),
                  })
                }
                placeholder="感官/器物细节锚点（分号隔开）…"
                className="w-full px-2 py-1 rounded-md bg-panel border border-border text-amber-200/90 placeholder:text-slate-500 focus:outline-none focus:border-amber-500/50"
              />
              <div className="grid grid-cols-2 gap-1.5">
                <input
                  type="text"
                  value={beat.startState}
                  onChange={(e) => updateBeat(idx, { startState: e.target.value })}
                  placeholder="起点状态"
                  className="px-2 py-1 rounded-md bg-panel border border-border text-slate-400 focus:outline-none focus:border-cyber/60"
                />
                <input
                  type="text"
                  value={beat.endState}
                  onChange={(e) => updateBeat(idx, { endState: e.target.value })}
                  placeholder="终点红线（禁越界）"
                  className="px-2 py-1 rounded-md bg-panel border border-border text-slate-400 focus:outline-none focus:border-accent/60"
                />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
