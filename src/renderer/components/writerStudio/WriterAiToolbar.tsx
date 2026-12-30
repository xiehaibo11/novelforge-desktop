import { useEffect, useState, type ReactElement } from 'react';
import { ArrowRight, Clapperboard, ClipboardCheck, Cpu, Database, FastForward, Loader2, Rocket, Sparkles, Square, Wand2, Zap } from 'lucide-react';
import { WriterContinuationPanel } from './WriterContinuationPanel';
import type { WriterStudioAll } from './writerStudioTypes';

export type WriterAiToolbarProps = Pick<WriterStudioAll, 'hasLlmConfigured' | 'onJumpToVideoDrama' | 'onJumpToPublish' | 'userToggledLlmRef' | 'showFusionOptions' | 'setShowFusionOptions' | 'useLlm' | 'setUseLlm' | 'direction' | 'setDirection' | 'customContinuePrompt' | 'setCustomContinuePrompt' | 'injectFusionDna' | 'setInjectFusionDna' | 'targetChapterWords' | 'activeChapter' | 'draftContent' | 'reviewingChapter' | 'extractingLedger' | 'generatingMode' | 'activeFusionDna' | 'dynamicFusionChips' | 'currentChapterWords' | 'remainingWordsToTarget' | 'nextChapter' | 'handleWriteNextChapter' | 'isWriting' | 'handleStopWriting' | 'autoNextChapter' | 'handleToggleAutoNext' | 'handleSendToDeAi' | 'handleExtractLedger' | 'handleReviewChapter' | 'handleGenerate'>;

export function WriterAiToolbar({ hasLlmConfigured, onJumpToVideoDrama, onJumpToPublish, userToggledLlmRef, showFusionOptions, setShowFusionOptions, useLlm, setUseLlm, direction, setDirection, customContinuePrompt, setCustomContinuePrompt, injectFusionDna, setInjectFusionDna, targetChapterWords, activeChapter, draftContent, reviewingChapter, extractingLedger, generatingMode, activeFusionDna, dynamicFusionChips, currentChapterWords, remainingWordsToTarget, nextChapter, handleWriteNextChapter, isWriting, handleStopWriting, autoNextChapter, handleToggleAutoNext, handleSendToDeAi, handleExtractLedger, handleReviewChapter, handleGenerate }: WriterAiToolbarProps): ReactElement {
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
            disabled={isWriting}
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
              disabled={isWriting}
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

        <div className="flex items-center gap-2 shrink-0">
          {useLlm && hasLlmConfigured && (
            <label
              title="大模型写完一章后，自动记账、规划并接着写下一章，直到你点「停止」。写的过程中取消勾选，会写完当前这章再停"
              className="inline-flex items-center gap-1 text-[11px] text-slate-400 whitespace-nowrap cursor-pointer select-none"
            >
              <input
                type="checkbox"
                checked={autoNextChapter}
                onChange={(e) => handleToggleAutoNext(e.target.checked)}
                className="rounded border-border accent-cyber"
              />
              写完自动下一章
            </label>
          )}
          {isWriting ? (
            <button
              type="button"
              onClick={() => void handleStopWriting()}
              title="立刻停下。空白章会保留已写完的几幕；重写旧章时停下，原来的正文不变"
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold whitespace-nowrap bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 border border-rose-500/45 transition-colors"
            >
              <Square className="w-3 h-3 fill-current" />
              停止
            </button>
          ) : (
            (nextChapter || currentChapterWords > 0) && (
              <button
                type="button"
                onClick={() => void handleWriteNextChapter()}
                disabled={extractingLedger}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-medium whitespace-nowrap bg-surface hover:bg-canvas text-slate-200 border border-border transition-colors disabled:opacity-45"
              >
                {extractingLedger ? '正在记账…' : '写下一章'}
                <ArrowRight className="w-3 h-3" />
              </button>
            )
          )}
        </div>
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
      <WriterContinuationPanel
        showFusionOptions={showFusionOptions}
        setShowFusionOptions={setShowFusionOptions}
        direction={direction}
        setDirection={setDirection}
        customContinuePrompt={customContinuePrompt}
        setCustomContinuePrompt={setCustomContinuePrompt}
        injectFusionDna={injectFusionDna}
        setInjectFusionDna={setInjectFusionDna}
        generatingMode={generatingMode}
        isWriting={isWriting}
        activeFusionDna={activeFusionDna}
        dynamicFusionChips={dynamicFusionChips}
        handleGenerate={handleGenerate}
      />
    </div>
  );
}
