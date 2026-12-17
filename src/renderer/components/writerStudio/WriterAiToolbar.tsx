import { useEffect, useState, type ReactElement } from 'react';
import { ArrowRight, ChevronDown, ChevronUp, Clapperboard, ClipboardCheck, Cpu, Database, FastForward, Loader2, Plus, Rocket, Sparkles, Wand2, X, Zap } from 'lucide-react';
import { CONTINUE_DIRECTIONS } from './constants';
import type { WriterStudioAll } from './writerStudioTypes';

export type WriterAiToolbarProps = Pick<WriterStudioAll, 'hasLlmConfigured' | 'onJumpToVideoDrama' | 'onJumpToPublish' | 'userToggledLlmRef' | 'showFusionOptions' | 'setShowFusionOptions' | 'useLlm' | 'setUseLlm' | 'direction' | 'setDirection' | 'customContinuePrompt' | 'setCustomContinuePrompt' | 'injectFusionDna' | 'setInjectFusionDna' | 'targetChapterWords' | 'activeChapter' | 'draftContent' | 'reviewingChapter' | 'extractingLedger' | 'generatingMode' | 'activeFusionDna' | 'dynamicFusionChips' | 'currentChapterWords' | 'remainingWordsToTarget' | 'nextChapter' | 'handleSwitchChapter' | 'handleSendToDeAi' | 'handleExtractLedger' | 'handleReviewChapter' | 'handleGenerate'>;

export function WriterAiToolbar({ hasLlmConfigured, onJumpToVideoDrama, onJumpToPublish, userToggledLlmRef, showFusionOptions, setShowFusionOptions, useLlm, setUseLlm, direction, setDirection, customContinuePrompt, setCustomContinuePrompt, injectFusionDna, setInjectFusionDna, targetChapterWords, activeChapter, draftContent, reviewingChapter, extractingLedger, generatingMode, activeFusionDna, dynamicFusionChips, currentChapterWords, remainingWordsToTarget, nextChapter, handleSwitchChapter, handleSendToDeAi, handleExtractLedger, handleReviewChapter, handleGenerate }: WriterAiToolbarProps): ReactElement {
  // 已有正文时「四幕写满 / 按细纲扩写」先二次确认，避免整章覆盖
  const [confirmingExpand, setConfirmingExpand] = useState<boolean>(false);
  useEffect(() => {
    setConfirmingExpand(false);
  }, [activeChapter?.id]);
  function handleExpandClick(): void {
    if (draftContent.trim().length > 0 && !confirmingExpand) {
      setConfirmingExpand(true);
      return;
    }
    setConfirmingExpand(false);
    void handleGenerate('expand');
  }
  return (
    <div className="p-2.5 rounded-xl bg-panel/75 border border-border space-y-2 shrink-0">
      {/* Row 1: Engine Switch + Core Writing CTAs + Next Chapter */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {/* Local / LLM toggle */}
          <div className="inline-flex items-center p-0.5 rounded-lg bg-surface border border-border text-[11px]">
            <button
              type="button"
              onClick={() => {
                userToggledLlmRef.current = true;
                setUseLlm(false);
              }}
              className={`inline-flex items-center gap-1 px-2 py-1 rounded-md font-medium whitespace-nowrap ${
                !useLlm ? 'bg-panel text-slate-100' : 'text-slate-400'
              }`}
            >
              <Zap className="w-3 h-3 text-accent" />
              本地
            </button>
            <button
              type="button"
              onClick={() => {
                userToggledLlmRef.current = true;
                setUseLlm(true);
              }}
              title={!hasLlmConfigured ? '未配置 LLM 密钥时自动回退本地引擎' : '使用已配置大模型四幕接力写作'}
              className={`inline-flex items-center gap-1 px-2 py-1 rounded-md font-medium whitespace-nowrap ${
                useLlm ? 'bg-panel text-cyber font-semibold' : 'text-slate-400'
              }`}
            >
              <Cpu className="w-3 h-3" />
              LLM
            </button>
          </div>

          <button
            type="button"
            onClick={handleExpandClick}
            disabled={generatingMode !== null}
            title="按照开篇钩子→核心冲突→高燃爽点→章末断章钩四幕结构，一气呵成写满整章"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap bg-accent hover:bg-orange-500 text-white shadow-sm transition-colors disabled:opacity-50"
          >
            {generatingMode === 'expand' ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Sparkles className="w-3.5 h-3.5" />
            )}
            {confirmingExpand
              ? '确认覆盖本章正文'
              : targetChapterWords >= 3000
                ? `四幕写满 ${targetChapterWords} 字`
                : `按细纲扩写 ${targetChapterWords} 字`}
          </button>

          {currentChapterWords > 0 && remainingWordsToTarget >= 300 && (
            <button
              type="button"
              onClick={() => void handleGenerate('fill')}
              disabled={generatingMode !== null}
              title={`保留已写的 ${currentChapterWords} 字，多段无缝续写补足剩余约 ${remainingWordsToTarget} 字`}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap bg-cyber hover:bg-sky-500 text-white shadow-sm transition-colors disabled:opacity-50"
            >
              {generatingMode === 'fill' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <FastForward className="w-3.5 h-3.5" />
              )}
              一键补满 (+{remainingWordsToTarget}字)
            </button>
          )}
        </div>

        {nextChapter && (
          <button
            type="button"
            onClick={() => void handleSwitchChapter(nextChapter.id)}
            disabled={generatingMode !== null}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-medium whitespace-nowrap bg-surface hover:bg-canvas text-slate-200 border border-border transition-colors disabled:opacity-45 shrink-0"
          >
            写下一章
            <ArrowRight className="w-3 h-3" />
          </button>
        )}
      </div>

      {/* Row 2: Compact Single-Row Post-Writing Pipeline Tools */}
      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={() => void handleReviewChapter()}
          disabled={!draftContent.trim() || generatingMode !== null || reviewingChapter}
          title="对照标题、分场剧本、角色卡与记忆账本检查是否跑偏、吃设定或缺少感官细节"
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-500/35 transition-colors disabled:opacity-45"
        >
          {reviewingChapter ? (
            <Loader2 className="w-3 h-3 animate-spin" />
          ) : (
            <ClipboardCheck className="w-3 h-3" />
          )}
          主编审稿
        </button>
        <button
          type="button"
          onClick={() => void handleExtractLedger()}
          disabled={!draftContent.trim() || generatingMode !== null || extractingLedger}
          title="写完一章后自动抽取摘要、地点、新道具与新出场人物写入记忆账本，防下章吃设定"
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap bg-surface hover:bg-canvas text-slate-200 border border-border transition-colors disabled:opacity-45"
        >
          {extractingLedger ? (
            <Loader2 className="w-3 h-3 animate-spin text-cyber" />
          ) : (
            <Database className="w-3 h-3 text-cyber" />
          )}
          同步账本
        </button>
        <button
          type="button"
          onClick={() => void handleSendToDeAi()}
          disabled={!draftContent.trim() || generatingMode !== null}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/35 transition-colors disabled:opacity-45"
        >
          <Wand2 className="w-3 h-3" />
          去AI味精修
        </button>
        {onJumpToVideoDrama && activeChapter && (
          <button
            type="button"
            onClick={() => onJumpToVideoDrama(activeChapter.id)}
            disabled={generatingMode !== null}
            title="把本章一键转为 ComfyUI AI 短剧分镜与视频成片"
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap bg-accent/15 hover:bg-accent/25 text-accent border border-accent/40 transition-colors disabled:opacity-45"
          >
            <Clapperboard className="w-3 h-3" />
            转AI短剧
          </button>
        )}
        {onJumpToPublish && (
          <button
            type="button"
            onClick={onJumpToPublish}
            disabled={generatingMode !== null}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap bg-cyber/15 hover:bg-cyber/25 text-cyber border border-cyber/40 transition-colors disabled:opacity-45"
          >
            <Rocket className="w-3 h-3" />
            连载发布
          </button>
        )}
      </div>

      {/* Second Row: Compact Smart Fusion Continuation (+1200 Words) */}
      <div className="pt-2 border-t border-border/60 space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex-1 min-w-[200px] relative">
            <input
              type="text"
              value={customContinuePrompt}
              onChange={(e) => setCustomContinuePrompt(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && generatingMode === null) {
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
            disabled={generatingMode !== null}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap bg-cyber/15 hover:bg-cyber/25 text-cyber border border-cyber/40 transition-colors disabled:opacity-50 shrink-0"
          >
            {generatingMode === 'continue' ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Plus className="w-3.5 h-3.5" />
            )}
            {customContinuePrompt.trim() ? '按指令续写 +1200字' : 'AI 融合续写 +1200字'}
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
            {showFusionOptions ? (
              <ChevronUp className="w-3 h-3" />
            ) : (
              <ChevronDown className="w-3 h-3" />
            )}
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
                  {activeFusionDna
                    ? `融入本书专属融书基因（${activeFusionDna.sourceTitles.length}本源书）`
                    : '当前为纯原创模式（仅按本书设定推进）'}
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
    </div>
  );
}
