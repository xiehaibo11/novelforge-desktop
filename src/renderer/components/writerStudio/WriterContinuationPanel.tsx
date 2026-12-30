// 章节写作工坊底部 AI 融合续写（+1200 字）与拆书灵感微调折叠子面板（从 WriterAiToolbar 拆出以保持 < 200 行）。
import type { ReactElement } from 'react';
import { ChevronDown, ChevronUp, Loader2, Plus, X } from 'lucide-react';
import { CONTINUE_DIRECTIONS } from './constants';
import type { WriterStudioAll } from './writerStudioTypes';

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
          <input
            type="text"
            value={customContinuePrompt}
            onChange={(e) => setCustomContinuePrompt(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !isWriting) {
                e.preventDefault();
                void handleGenerate('continue');
              }
            }}
            placeholder={
              activeFusionDna
                ? `AI 融合续写（已绑定本书专属融书基因 · ${activeFusionDna.sourceTitles.length} 本源书，留空自动推进，或输入剧情指令…）`
                : 'AI 融合续写（按当前本书设定自动推进，或输入本段想加的剧情…）'
            }
            className="w-full px-3 py-1.5 pr-7 rounded-lg bg-surface border border-border text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-accent/60"
          />
          {customContinuePrompt && (
            <button
              type="button"
              onClick={() => setCustomContinuePrompt('')}
              aria-label="清空续写指令"
              className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-100"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={() => void handleGenerate('continue')}
          disabled={isWriting}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap bg-cyber/15 hover:bg-cyber/25 text-cyber border border-cyber/40 transition-colors disabled:opacity-50 shrink-0"
        >
          {generatingMode === 'continue' ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <Plus className="w-3.5 h-3.5" />
          )}
          <span>
            {customContinuePrompt.trim() ? '按指令续写 ' : 'AI 融合续写 '}
            <span className="font-mono tabular-nums">+1200</span>字
          </span>
        </button>

        <button
          type="button"
          onClick={() => setShowFusionOptions((prev) => !prev)}
          className={`inline-flex items-center gap-1 px-2 py-1.5 rounded-lg text-[11px] font-medium border whitespace-nowrap transition-colors shrink-0 ${
            showFusionOptions
              ? 'bg-accent/15 text-accent border-accent/40'
              : 'bg-surface text-slate-400 border-border hover:text-slate-200'
          }`}
        >
          <span>{showFusionOptions ? '收起灵感' : '融书灵感/微调'}</span>
          {showFusionOptions ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
        </button>
      </div>

      {showFusionOptions && (
        <div className="space-y-2 pt-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex flex-wrap items-center gap-1 bg-surface border border-border rounded-lg p-0.5">
              {CONTINUE_DIRECTIONS.map((dir) => (
                <button
                  key={dir.value}
                  type="button"
                  onClick={() => setDirection(dir.value)}
                  className={`px-2 py-1 rounded text-[11px] whitespace-nowrap transition-colors ${
                    direction === dir.value
                      ? dir.value === 'fusion-auto'
                        ? 'bg-accent/20 text-accent font-semibold'
                        : 'bg-cyber/20 text-cyber font-semibold'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {dir.value === 'fusion-auto' ? '✨ ' : ''}
                  {dir.label}
                </button>
              ))}
            </div>

            <label className="inline-flex items-center gap-1.5 text-[11px] text-emerald-300 cursor-pointer select-none px-2 py-1 rounded-lg bg-emerald-500/10 border border-emerald-500/30">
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
                <button
                  key={chip.label}
                  type="button"
                  onClick={() => {
                    setDirection('fusion-auto');
                    setCustomContinuePrompt(chip.instruction);
                  }}
                  title={chip.instruction}
                  className="px-2 py-0.5 rounded-md bg-surface hover:bg-canvas text-slate-300 hover:text-accent border border-border hover:border-accent/40 transition-colors"
                >
                  + {chip.label}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
