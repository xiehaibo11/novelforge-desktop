import { MapPin, Sparkles } from 'lucide-react';
import { useState } from 'react';
import type { ReactElement } from 'react';
import type { ChapterSceneBeat } from '@shared/types';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { Spinner } from '../ui/Spinner';

// 分场卡里的小输入框：比标准 xs 再紧一点，四张卡才排得下
const BEAT_INPUT = 'px-2 rounded-md';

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
          <MapPin className="w-3.5 h-3.5 text-cyber-ink shrink-0" />
          <span className="text-[11px] font-semibold text-slate-200">
            写前 4 幕分场剧本卡（防跑偏 · 锁地点与五感细节）
          </span>
          {beats.length > 0 ? (
            <Badge tone="success" className="font-semibold">已锁 {beats.length} 幕</Badge>
          ) : (
            <Badge className="font-normal text-slate-400">未拆场</Badge>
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
          <Button
            variant="tinted"
            size="xs"
            onClick={() => {
              setExpanded(true);
              onPlanBeats();
            }}
            disabled={disabled || planning}
            className="gap-1"
          >
            {planning ? <Spinner className="w-3 h-3" /> : <Sparkles className="w-3 h-3" />}
            {beats.length > 0 ? '重拆 4 幕剧本' : 'AI 拆场锁定细节'}
          </Button>
          {beats.length > 0 && (
            <>
              <Button
                variant="link"
                onClick={() => setExpanded((prev) => !prev)}
                className="text-[11px] font-normal hover:text-slate-200"
              >
                {expanded ? '收起剧本' : '查看/编辑'}
              </Button>
              <Button
                variant="link"
                onClick={onClearBeats}
                title="清空本章分场剧本"
                className="text-[11px] font-normal text-slate-500 hover:text-danger"
              >
                清空
              </Button>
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
                <Badge tone="accent" className="text-[11px] font-mono font-bold">第{beat.actNo}幕</Badge>
                <Input
                  size="xs"
                  value={beat.location}
                  onChange={(e) => updateBeat(idx, { location: e.target.value })}
                  placeholder="精确地点（如：废丹房炉灶旁）"
                  className={`flex-1 min-w-0 font-semibold ${BEAT_INPUT}`}
                />
              </div>
              <Input
                size="xs"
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
                className={`text-slate-300 ${BEAT_INPUT}`}
              />
              <Input
                size="xs"
                value={beat.goal}
                onChange={(e) => updateBeat(idx, { goal: e.target.value })}
                placeholder="本幕核心动作与博弈节拍…"
                className={`text-slate-200 ${BEAT_INPUT}`}
              />
              <Input
                size="xs"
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
                className={`text-warning ${BEAT_INPUT}`}
              />
              <div className="grid grid-cols-2 gap-1.5">
                <Input
                  size="xs"
                  value={beat.startState}
                  onChange={(e) => updateBeat(idx, { startState: e.target.value })}
                  placeholder="起点状态"
                  className={`text-slate-400 ${BEAT_INPUT}`}
                />
                <Input
                  size="xs"
                  value={beat.endState}
                  onChange={(e) => updateBeat(idx, { endState: e.target.value })}
                  placeholder="终点红线（禁越界）"
                  className={`text-slate-400 ${BEAT_INPUT}`}
                />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
