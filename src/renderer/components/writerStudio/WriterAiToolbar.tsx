import { useEffect, useState, type ReactElement } from 'react';
import { ArrowRight, Clapperboard, ClipboardCheck, Database, FastForward, Rocket, Sparkles, Square, Wand2 } from 'lucide-react';
import { Button } from '../ui/Button';
import { Spinner } from '../ui/Spinner';
import { SOLID_CYBER } from './constants';
import { WriterContinuationPanel } from './WriterContinuationPanel';
import type { WriterStudioAll } from './writerStudioTypes';

export type WriterAiToolbarProps = Pick<WriterStudioAll, 'hasLlmConfigured' | 'onJumpToVideoDrama' | 'onJumpToPublish' | 'showFusionOptions' | 'setShowFusionOptions' | 'direction' | 'setDirection' | 'customContinuePrompt' | 'setCustomContinuePrompt' | 'injectFusionDna' | 'setInjectFusionDna' | 'targetChapterWords' | 'activeChapter' | 'draftContent' | 'reviewingChapter' | 'extractingLedger' | 'generatingMode' | 'activeFusionDna' | 'dynamicFusionChips' | 'currentChapterWords' | 'remainingWordsToTarget' | 'nextChapter' | 'handleWriteNextChapter' | 'isWriting' | 'handleStopWriting' | 'autoNextChapter' | 'handleToggleAutoNext' | 'handleSendToDeAi' | 'handleExtractLedger' | 'handleReviewChapter' | 'handleGenerate'>;

// 第二行的流水线小按钮
const PIPELINE_BUTTON = 'gap-1 whitespace-nowrap';

export function WriterAiToolbar({ hasLlmConfigured, onJumpToVideoDrama, onJumpToPublish, showFusionOptions, setShowFusionOptions, direction, setDirection, customContinuePrompt, setCustomContinuePrompt, injectFusionDna, setInjectFusionDna, targetChapterWords, activeChapter, draftContent, reviewingChapter, extractingLedger, generatingMode, activeFusionDna, dynamicFusionChips, currentChapterWords, remainingWordsToTarget, nextChapter, handleWriteNextChapter, isWriting, handleStopWriting, autoNextChapter, handleToggleAutoNext, handleSendToDeAi, handleExtractLedger, handleReviewChapter, handleGenerate }: WriterAiToolbarProps): ReactElement {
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
      {/* 第一行：写作主按钮、写下一章 */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <Button
            variant="primary"
            onClick={handleExpandClick}
            disabled={isWriting}
            title="按照开篇钩子→核心冲突→高燃爽点→章末断章钩四幕结构，一气呵成写满整章"
            className="whitespace-nowrap shadow-sm"
          >
            {generatingMode === 'expand' ? <Spinner /> : <Sparkles className="w-3.5 h-3.5" />}
            {confirmingExpand
              ? '确认覆盖本章正文'
              : targetChapterWords >= 3000
                ? `四幕写满 ${targetChapterWords} 字`
                : `按细纲扩写 ${targetChapterWords} 字`}
          </Button>

          {currentChapterWords > 0 && remainingWordsToTarget >= 300 && (
            <Button
              variant="primary"
              onClick={() => void handleGenerate('fill')}
              disabled={isWriting}
              title={`保留已写的 ${currentChapterWords} 字，多段无缝续写补足剩余约 ${remainingWordsToTarget} 字`}
              className={`whitespace-nowrap shadow-sm ${SOLID_CYBER}`}
            >
              {generatingMode === 'fill' ? <Spinner /> : <FastForward className="w-3.5 h-3.5" />}
              一键补满 (+{remainingWordsToTarget}字)
            </Button>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {hasLlmConfigured && (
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
            <Button
              variant="danger"
              size="xs"
              onClick={() => void handleStopWriting()}
              title="立刻停下。空白章会保留已写完的几幕；重写旧章时停下，原来的正文不变"
              className="py-1.5 gap-1 whitespace-nowrap"
            >
              <Square className="w-3 h-3 fill-current" />
              停止
            </Button>
          ) : (
            (nextChapter || currentChapterWords > 0) && (
              <Button
                size="xs"
                onClick={() => void handleWriteNextChapter()}
                disabled={extractingLedger}
                className="py-1.5 gap-1 whitespace-nowrap bg-surface"
              >
                {extractingLedger ? '正在记账…' : '写下一章'}
                <ArrowRight className="w-3 h-3" />
              </Button>
            )
          )}
        </div>
      </div>

      {/* 第二行：写完之后的流水线工具 */}
      <div className="flex flex-wrap items-center gap-1.5">
        <Button
          variant="tinted"
          tone="warning"
          size="xs"
          onClick={() => void handleReviewChapter()}
          disabled={!draftContent.trim() || generatingMode !== null || reviewingChapter}
          title="对照标题、分场剧本、角色卡与记忆账本检查是否跑偏、吃设定或描写堆砌"
          className={PIPELINE_BUTTON}
        >
          {reviewingChapter ? <Spinner className="w-3 h-3" /> : <ClipboardCheck className="w-3 h-3" />}
          主编审稿
        </Button>
        <Button
          size="xs"
          onClick={() => void handleExtractLedger()}
          disabled={!draftContent.trim() || generatingMode !== null || extractingLedger}
          title="写完一章后自动抽取摘要、地点、新道具与新出场人物写入记忆账本，防下章吃设定"
          className={`${PIPELINE_BUTTON} font-semibold bg-surface`}
        >
          {extractingLedger ? (
            <Spinner className="w-3 h-3 text-cyber-ink" />
          ) : (
            <Database className="w-3 h-3 text-cyber-ink" />
          )}
          同步账本
        </Button>
        <Button
          variant="tinted"
          tone="success"
          size="xs"
          onClick={() => void handleSendToDeAi()}
          disabled={!draftContent.trim() || generatingMode !== null}
          className={PIPELINE_BUTTON}
        >
          <Wand2 className="w-3 h-3" />
          去AI味精修
        </Button>
        {onJumpToVideoDrama && activeChapter && (
          <Button
            variant="tinted"
            tone="accent"
            size="xs"
            onClick={() => onJumpToVideoDrama(activeChapter.id)}
            disabled={generatingMode !== null}
            title="把本章一键转为 ComfyUI AI 短剧分镜与视频成片"
            className={PIPELINE_BUTTON}
          >
            <Clapperboard className="w-3 h-3" />
            转AI短剧
          </Button>
        )}
        {onJumpToPublish && (
          <Button
            variant="tinted"
            size="xs"
            onClick={onJumpToPublish}
            disabled={generatingMode !== null}
            className={PIPELINE_BUTTON}
          >
            <Rocket className="w-3 h-3" />
            连载发布
          </Button>
        )}
      </div>

      {/* 第三行：AI 融合续写（+1200 字） */}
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
