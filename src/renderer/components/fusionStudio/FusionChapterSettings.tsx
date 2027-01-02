import type { ReactElement } from 'react';
import type { FusionConfigState } from './useFusionConfig';
import type { FusionSelectionState } from './useFusionSelection';
import { FUSION_GENRE_OPTIONS } from '@shared/constants';
import { BookMarked } from 'lucide-react';
import { cn } from '../ui/cn';
import { Input, inputVariants } from '../ui/Input';
import { SegmentedControl } from '../ui/SegmentedControl';
import { ToggleChip } from '../ui/ToggleChip';

export interface FusionChapterSettingsProps {
  readonly config: FusionConfigState;
  readonly selection: FusionSelectionState;
}

const PRESET_CLASS = 'font-mono tabular-nums font-medium';
const PRESET_OPTIONS = [
  { value: '3', label: '黄金3章', className: PRESET_CLASS },
  { value: '5', label: '前5章', className: PRESET_CLASS },
  { value: '10', label: '前10章', className: PRESET_CLASS },
  { value: '30', label: '前30章', className: PRESET_CLASS },
  { value: '100', label: '前100章', className: PRESET_CLASS },
] as const;

/** 细纲规模（章数或整书全章）与题材方向 */
export function FusionChapterSettings({ config, selection }: FusionChapterSettingsProps): ReactElement {
  const { genreFocus, setGenreFocus, chapterCount, setChapterCount, fullBookReference, setFullBookReference, setReferenceBookId, customChapterInput, setCustomChapterInput } = config;
  const { selectedBooks, resolvedReferenceBook, refBookChapterCount } = selection;

  const handleScaleChange = (next: string): void => {
    setCustomChapterInput('');
    if (next !== 'full') {
      setFullBookReference(false);
      setChapterCount(Number(next));
      return;
    }
    setFullBookReference(true);
    if (resolvedReferenceBook) {
      setReferenceBookId(resolvedReferenceBook.id);
    }
    if (refBookChapterCount >= 3) {
      setChapterCount(Math.min(2000, refBookChapterCount));
    }
  };

  return (
    <>
      <div className="space-y-2 pt-2 border-t border-border/70">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-semibold text-slate-200">细纲规模</span>
          <div className="flex flex-wrap items-center gap-1.5">
            <SegmentedControl<string>
              aria-label="细纲规模"
              size="xs"
              value={fullBookReference ? 'full' : String(chapterCount)}
              onValueChange={handleScaleChange}
              className="flex-wrap rounded-lg bg-surface"
              options={[
                ...PRESET_OPTIONS,
                {
                  value: 'full',
                  label: refBookChapterCount > 0 ? `整书全章 (${refBookChapterCount}章)` : '整书全章 (自动拉取目录)',
                  hint: '直接按所选主参考书的全部章节数与分卷结构生成整书创作细纲',
                  className:
                    'px-2.5 text-cyber-ink data-[state=unchecked]:hover:text-cyber-ink data-[state=unchecked]:hover:bg-cyber/10 data-[state=checked]:bg-cyber dark:data-[state=checked]:text-canvas',
                },
              ]}
            />

            <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-surface border border-border text-[11px]">
              <span className="text-slate-400">自定义</span>
              <Input
                type="number"
                size="xs"
                aria-label="自定义章数"
                min={3}
                max={2000}
                value={customChapterInput}
                onChange={(e) => {
                  const raw = e.target.value;
                  setCustomChapterInput(raw);
                  const parsed = Number(raw);
                  if (Number.isFinite(parsed) && parsed >= 3) {
                    setFullBookReference(false);
                    setChapterCount(Math.min(2000, Math.floor(parsed)));
                  }
                }}
                placeholder={String(chapterCount)}
                className="w-14 px-1.5 py-0.5 rounded border-border/70 text-xs font-mono tabular-nums"
              />
              <span className="text-slate-400">章</span>
            </div>
          </div>
        </div>

        {fullBookReference && resolvedReferenceBook && (
          <div className="p-2.5 rounded-lg bg-cyber/10 border border-cyber/30 flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <div className="flex items-center gap-1.5 text-cyber-ink min-w-0 flex-1">
              <BookMarked className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">
                整书全章参考模式：将以《{resolvedReferenceBook.title.replace(/^《|》$/g, '')}》
                {refBookChapterCount > 0 ? `全书 ${refBookChapterCount} 章` : '全书完整目录（生成时自动拉取）'}
                的分卷边界与每章节拍生成 100% 原创长篇细纲（LLM 深度精写前 12 章 + 全书各卷节拍自动排布）
              </span>
            </div>
            {selectedBooks.length >= 2 && (
              <label className="inline-flex items-center gap-1.5 shrink-0 text-slate-300">
                <span>主参考整书：</span>
                <select
                  value={resolvedReferenceBook.id}
                  onChange={(e) => {
                    const nextId = e.target.value;
                    setReferenceBookId(nextId);
                    const picked = selectedBooks.find((b) => b.id === nextId);
                    const cnt = picked?.sourceChapterCount ?? picked?.sourceChapters?.length ?? 0;
                    if (cnt >= 3) {
                      setChapterCount(Math.min(2000, cnt));
                    }
                  }}
                  className={cn(inputVariants({ size: 'xs' }), 'w-auto max-w-[180px] px-2 py-0.5 rounded bg-surface text-xs')}
                >
                  {selectedBooks.map((b) => {
                    const cnt = b.sourceChapterCount ?? b.sourceChapters?.length ?? 0;
                    return (
                      <option key={b.id} value={b.id}>
                        {b.title}
                        {cnt > 0 ? ` (${cnt}章)` : ''}
                      </option>
                    );
                  })}
                </select>
              </label>
            )}
          </div>
        )}
      </div>

      <div className="space-y-1.5 pt-2 border-t border-border/70">
        <span className="block text-xs font-semibold text-slate-200">题材方向</span>
        <div className="flex flex-wrap gap-1.5">
          {FUSION_GENRE_OPTIONS.map((opt) => {
            const active = genreFocus === opt.value;
            return (
              <ToggleChip
                key={opt.value}
                selected={active}
                title={opt.desc}
                onClick={() => setGenreFocus(opt.value)}
                className={cn('text-xs', !active && 'bg-surface text-slate-400 font-normal hover:text-slate-200')}
              >
                {opt.label}
              </ToggleChip>
            );
          })}
        </div>
      </div>
    </>
  );
}
