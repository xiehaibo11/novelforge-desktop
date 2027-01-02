// 作品级分阶段动态写作权重调盘：供「作品设定」与「写作工坊」共用，随写随调、下一章即刻生效。
import { useEffect, useState } from 'react';
import type { ReactElement } from 'react';
import { RotateCcw, SlidersHorizontal, Sparkles } from 'lucide-react';
import type { FusionWeights, WritingWeightConfig } from '@shared/types';
import {
  resolveEffectiveWritingWeights,
  WRITING_STAGE_CURVE,
  WRITING_WEIGHT_PRESETS,
} from '@shared/writingWeights';
import { Badge } from './ui/Badge';
import { Button } from './ui/Button';
import { ToggleChip } from './ui/ToggleChip';

export interface WritingWeightControlProps {
  readonly chapterNo: number;
  readonly value?: WritingWeightConfig;
  readonly saving?: boolean;
  readonly compact?: boolean;
  readonly onSave: (next: WritingWeightConfig | undefined, message: string) => void;
}

const AXES: ReadonlyArray<{
  readonly key: keyof FusionWeights;
  readonly label: string;
  readonly short: string;
  readonly accentClass: string;
}> = [
  { key: 'worldBuilding', label: '世界观与主线纵深', short: '世界观', accentClass: 'studio-slider studio-slider-cyber' },
  { key: 'goldenFinger', label: '金手指占比', short: '外挂', accentClass: 'studio-slider' },
  { key: 'pacingAndCoolPoints', label: '节奏与爽点密度', short: '爽点', accentClass: 'studio-slider' },
  { key: 'comedyAndMemes', label: '风格与对话密度', short: '对话', accentClass: 'studio-slider studio-slider-cyber' },
];

export function WritingWeightControl({
  chapterNo,
  value,
  saving = false,
  compact = false,
  onSave,
}: WritingWeightControlProps): ReactElement {
  const resolved = resolveEffectiveWritingWeights(chapterNo, value);
  const [draft, setDraft] = useState<FusionWeights>(resolved.weights);
  const isManual = resolved.mode === 'manual';

  useEffect(() => {
    setDraft(resolved.weights);
    // 仅在生效权重数值变化时同步滑块，避免拖动时抖动
  }, [
    resolved.weights.worldBuilding,
    resolved.weights.goldenFinger,
    resolved.weights.pacingAndCoolPoints,
    resolved.weights.comedyAndMemes,
  ]);

  function commitManual(nextWeights: FusionWeights, msg: string): void {
    setDraft(nextWeights);
    onSave({ mode: 'manual', weights: nextWeights }, msg);
  }

  function handleRestoreAuto(): void {
    const nextConfig: WritingWeightConfig | undefined = value?.weights
      ? { mode: 'auto-stage', weights: value.weights }
      : undefined;
    onSave(
      nextConfig,
      `已切换为「按章自动演进」（当前第 ${resolved.chapterNo} 章：${resolved.stage.label}）`,
    );
  }

  return (
    <details
      className={
        compact
          ? 'p-3 rounded-xl bg-panel/70 border border-border'
          : 'p-3.5 rounded-xl bg-panel/60 border border-border'
      }
    >
      <summary className="cursor-pointer list-none space-y-1.5 select-none">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-200">
            <SlidersHorizontal className="w-3.5 h-3.5 text-accent-ink shrink-0" />
            <span>分阶段写作权重</span>
          </span>
          <Badge tone={isManual ? 'warning' : 'cyber'} size="xs" className="font-normal">
            {isManual ? '手动锁定' : `自动 · ${resolved.stage.label}`}
          </Badge>
        </div>
        <div className="text-[11px] font-mono tabular-nums text-slate-400">
          第{resolved.chapterNo}章：世界观 {draft.worldBuilding}% · 外挂 {draft.goldenFinger}% · 爽点{' '}
          {draft.pacingAndCoolPoints}% · 对话 {draft.comedyAndMemes}%
        </div>
      </summary>

      <div className="mt-3 pt-2.5 border-t border-border/70 space-y-2.5 text-[11px]">
        <div className="flex flex-wrap items-center justify-between gap-1.5">
          <div className="flex items-center gap-1.5">
            <ToggleChip
              tone="cyber"
              selected={!isManual}
              disabled={saving}
              onClick={handleRestoreAuto}
              className="px-2 py-0.5 text-[11px]"
            >
              <Sparkles className="w-3 h-3" />
              按章自动演进
            </ToggleChip>
            <ToggleChip
              tone="accent"
              selected={isManual}
              disabled={saving}
              onClick={() => commitManual(draft, '已锁定当前四维权重，后续章节将按此配比写作')}
              className="px-2 py-0.5 text-[11px]"
            >
              手动锁定
            </ToggleChip>
          </div>
          {isManual && (
            <Button
              variant="link"
              size="xs"
              disabled={saving}
              onClick={handleRestoreAuto}
              className="text-[11px] text-cyber-ink gap-1"
            >
              <RotateCcw className="w-3 h-3" />
              恢复自动曲线
            </Button>
          )}
        </div>

        <p className="text-slate-400 leading-relaxed">
          {isManual
            ? '当前已手动锁定配比（下一章细纲、分场、正文与审稿立即生效）。切回「按章自动演进」可按卷进度自动提世界观、降外挂防后期通胀。'
            : `第 ${resolved.chapterNo} 章处于「${resolved.stage.label}（${resolved.stage.rangeLabel}）」：${resolved.stage.summary}。拖动任意滑块或点预设即可临时改写配比。`}
        </p>

        {!compact && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
            {WRITING_STAGE_CURVE.map((st) => {
              const active = !isManual && resolved.stage.id === st.id;
              return (
                <div
                  key={st.id}
                  className={`p-2 rounded-lg border text-[10px] space-y-0.5 ${
                    active ? 'bg-cyber/10 border-cyber/40 text-slate-200' : 'bg-surface/60 border-border text-slate-400'
                  }`}
                >
                  <div className="font-semibold">
                    {st.label} · {st.rangeLabel}
                  </div>
                  <div className="font-mono tabular-nums">
                    世{st.weights.worldBuilding} / 挂{st.weights.goldenFinger} / 爽{st.weights.pacingAndCoolPoints} / 话{st.weights.comedyAndMemes}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-1">
          {WRITING_WEIGHT_PRESETS.map((preset) => {
            const matched =
              isManual &&
              draft.worldBuilding === preset.weights.worldBuilding &&
              draft.goldenFinger === preset.weights.goldenFinger &&
              draft.pacingAndCoolPoints === preset.weights.pacingAndCoolPoints &&
              draft.comedyAndMemes === preset.weights.comedyAndMemes;
            return (
              <ToggleChip
                key={preset.id}
                tone="accent"
                selected={matched}
                disabled={saving}
                title={preset.summary}
                onClick={() =>
                  commitManual({ ...preset.weights }, `已切至「${preset.shortLabel}」权重，下一章生效`)
                }
                className="px-2 py-0.5 text-[10px]"
              >
                {preset.shortLabel}
              </ToggleChip>
            );
          })}
        </div>

        <div className={compact ? 'space-y-2' : 'grid grid-cols-1 sm:grid-cols-2 gap-2.5'}>
          {AXES.map((axis) => (
            <div key={axis.key} className="space-y-1">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-slate-300">{compact ? axis.short : axis.label}</span>
                <span className="font-mono tabular-nums font-semibold text-accent-ink">
                  {draft[axis.key]}%
                </span>
              </div>
              <input
                type="range"
                min={10}
                max={100}
                step={5}
                disabled={saving}
                aria-label={axis.label}
                value={draft[axis.key]}
                onChange={(e) => {
                  const next = { ...draft, [axis.key]: Number(e.target.value) };
                  setDraft(next);
                }}
                onPointerUp={(e) => {
                  const val = Number(e.currentTarget.value);
                  commitManual({ ...draft, [axis.key]: val }, `已更新「${axis.short}」为 ${val}%，下一章生效`);
                }}
                onKeyUp={(e) => {
                  const val = Number(e.currentTarget.value);
                  commitManual({ ...draft, [axis.key]: val }, `已更新「${axis.short}」为 ${val}%，下一章生效`);
                }}
                className={`w-full ${axis.accentClass}`}
              />
            </div>
          ))}
        </div>
      </div>
    </details>
  );
}
