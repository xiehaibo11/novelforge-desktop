// 章节写作工坊底部 AI 融合续写（+1200 字）与拆书灵感微调折叠子面板（从 WriterAiToolbar 拆出以保持 < 200 行）。
import type { ReactElement } from 'react';
import { ChevronDown, ChevronUp, Plus, X } from 'lucide-react';
import { CONTINUE_DIRECTIONS } from './constants';
import type { WriterStudioAll } from './writerStudioTypes';
import { Button } from '../ui/Button';
import { IconButton } from '../ui/IconButton';
import { Input } from '../ui/Input';
import { isEnterKey } from '@renderer/components/ui/keyboard';
import { SegmentedControl } from '../ui/SegmentedControl';
import { Spinner } from '../ui/Spinner';

export type WriterContinuationPanelProps = Pick<
  WriterStudioAll,
  | 'showFusionOptions'
  | 'setShowFusionOptions'
  | 'direction'
  | 'setDirection'
  | 'customContinuePrompt'
  | 'setCustomContinuePrompt'
  | 'injectFusionDna'
  | 'setInjectFusionDna'
  | 'generatingMode'
  | 'isWriting'
  | 'activeFusionDna'
  | 'dynamicFusionChips'
  | 'handleGenerate'
>;

export function WriterContinuationPanel({
  showFusionOptions,
  setShowFusionOptions,
  direction,
  setDirection,
  customContinuePrompt,
  setCustomContinuePrompt,
  injectFusionDna,
  setInjectFusionDna,
  generatingMode,
  isWriting,
  activeFusionDna,
  dynamicFusionChips,
  handleGenerate,
}: WriterContinuationPanelProps): ReactElement {
  return (
    <div className="pt-2 border-t border-border/60 space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex-1 min-w-[200px] relative">
          <Input
            size="sm"
            value={customContinuePrompt}
            onChange={(e) => setCustomContinuePrompt(e.target.value)}
            onKeyDown={(e) => {
              if (isEnterKey(e) && !isWriting) {
                e.preventDefault();
                void handleGenerate('continue');
              }
            }}
            placeholder={
              activeFusionDna
                ? `AI 融合续写（已绑定本书专属融书基因 · ${activeFusionDna.sourceTitles.length} 本源书，留空自动推进，或输入剧情指令…）`
                : 'AI 融合续写（按当前本书设定自动推进，或输入本段想加的剧情…）'
            }
            className="pr-7 bg-surface"
          />
          {customContinuePrompt && (
            <IconButton
              size="sm"
              onClick={() => setCustomContinuePrompt('')}
              aria-label="清空续写指令"
              className="absolute right-1 top-1/2 -translate-y-1/2"
            >
              <X className="w-3.5 h-3.5" />
            </IconButton>
          )}
        </div>

        <Button
          variant="tinted"
          onClick={() => void handleGenerate('continue')}
          disabled={isWriting}
          className="whitespace-nowrap shrink-0"
        >
          {generatingMode === 'continue' ? <Spinner /> : <Plus className="w-3.5 h-3.5" />}
          <span>
            {customContinuePrompt.trim() ? '按指令续写 ' : 'AI 融合续写 '}
            <span className="font-mono tabular-nums">+1200</span>字
          </span>
        </Button>

        <Button
          variant={showFusionOptions ? 'tinted' : 'secondary'}
          tone="accent"
          size="xs"
          onClick={() => setShowFusionOptions((prev) => !prev)}
          className={`px-2 py-1.5 gap-1 font-medium whitespace-nowrap shrink-0 ${
            showFusionOptions ? '' : 'bg-surface text-slate-400 hover:text-slate-200'
          }`}
        >
          <span>{showFusionOptions ? '收起灵感' : '融书灵感/微调'}</span>
          {showFusionOptions ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
        </Button>
      </div>

      {showFusionOptions && (
        <div className="space-y-2 pt-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <SegmentedControl
              aria-label="续写方向"
              variant="soft"
              size="xs"
              value={direction}
              onValueChange={setDirection}
              className="flex-wrap gap-1 rounded-lg bg-surface"
              options={CONTINUE_DIRECTIONS.map((dir) => ({
                value: dir.value,
                label: `${dir.value === 'fusion-auto' ? '✨ ' : ''}${dir.label}`,
                // 选中是浅色底加同色字：自动推进用品牌色，其余用青色
                className: `rounded font-normal whitespace-nowrap data-[state=checked]:font-semibold data-[state=checked]:shadow-none ${
                  dir.value === 'fusion-auto'
                    ? 'data-[state=checked]:bg-accent/20 data-[state=checked]:text-accent-ink'
                    : 'data-[state=checked]:bg-cyber/20 data-[state=checked]:text-cyber-ink'
                }`,
              }))}
            />

            <label className="inline-flex items-center gap-1.5 text-[11px] text-success cursor-pointer select-none px-2 py-1 rounded-lg bg-success/10 border border-success/30">
              <input
                type="checkbox"
                checked={injectFusionDna && Boolean(activeFusionDna)}
                disabled={!activeFusionDna}
                onChange={(e) => setInjectFusionDna(e.target.checked)}
                className="rounded border-border accent-accent"
              />
              <span>
                {activeFusionDna ? (
                  <>
                    融入本书专属融书基因（
                    <span className="font-mono tabular-nums">{activeFusionDna.sourceTitles.length}</span>
                    本源书）
                  </>
                ) : (
                  '当前为纯原创模式（仅按本书设定推进）'
                )}
              </span>
            </label>
          </div>

          {dynamicFusionChips.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
              <span className="text-slate-500">拆书灵感：</span>
              {dynamicFusionChips.map((chip) => (
                <Button
                  key={chip.label}
                  size="xs"
                  onClick={() => {
                    setDirection('fusion-auto');
                    setCustomContinuePrompt(chip.instruction);
                  }}
                  title={chip.instruction}
                  className="px-2 py-0.5 rounded-md font-normal bg-surface text-slate-300 hover:text-accent-ink hover:border-accent/40"
                >
                  + {chip.label}
                </Button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
