import type { ReactElement } from 'react';
import { ChevronDown, ChevronUp, PanelLeftOpen, PanelRightOpen, Save } from 'lucide-react';
import type { ChapterStatus } from '@shared/types';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { cn } from '../ui/cn';
import { Input, inputVariants } from '../ui/Input';
import { Progress } from '../ui/Progress';
import { SegmentedControl } from '../ui/SegmentedControl';
import { Spinner } from '../ui/Spinner';
import { CHAPTER_TARGET_OPTIONS } from './constants';
import type { WriterStudioAll } from './writerStudioTypes';

export type WriterChapterEditorHeaderProps = Pick<WriterStudioAll, 'showChapterRail' | 'setShowChapterRail' | 'showBibleRail' | 'setShowBibleRail' | 'showOutlineCard' | 'setShowOutlineCard' | 'targetChapterWords' | 'setTargetChapterWords' | 'draftTitle' | 'setDraftTitle' | 'draftStatus' | 'setDraftStatus' | 'savingChapter' | 'isDirty' | 'currentChapterWords' | 'targetPct' | 'chapterGoalReached' | 'chapterBloated' | 'previousChapter' | 'handleSaveCurrentChapter'>;

export function WriterChapterEditorHeader({ showChapterRail, setShowChapterRail, showBibleRail, setShowBibleRail, showOutlineCard, setShowOutlineCard, targetChapterWords, setTargetChapterWords, draftTitle, setDraftTitle, draftStatus, setDraftStatus, savingChapter, isDirty, currentChapterWords, targetPct, chapterGoalReached, chapterBloated, previousChapter, handleSaveCurrentChapter }: WriterChapterEditorHeaderProps): ReactElement {
  return (
    <div className="space-y-2 pb-2.5 border-b border-border/80 shrink-0">
      <div className="flex flex-wrap items-center gap-2">
        {!showChapterRail && (
          <Button
            onClick={() => setShowChapterRail(true)}
            title="展开左侧章节目录"
            className="px-2 gap-1 rounded-xl font-normal text-slate-300 shrink-0"
          >
            <PanelLeftOpen className="w-3.5 h-3.5 text-accent-ink" />
            <span className="hidden sm:inline">目录</span>
          </Button>
        )}
        <Input
          size="sm"
          value={draftTitle}
          onChange={(e) => setDraftTitle(e.target.value)}
          placeholder="输入本章标题…"
          className="flex-1 w-auto min-w-[180px] rounded-xl text-sm font-semibold"
        />
        <select
          value={draftStatus}
          onChange={(e) => setDraftStatus(e.target.value as ChapterStatus)}
          className={cn(inputVariants({ size: 'sm' }), 'w-auto px-2.5 rounded-xl text-slate-200 shrink-0')}
        >
          <option value="outline">状态：细纲</option>
          <option value="draft">状态：草稿</option>
          <option value="polished">状态：已精修</option>
        </select>
        <Button
          variant="primary"
          onClick={() => void handleSaveCurrentChapter()}
          disabled={savingChapter || !isDirty}
          className="rounded-xl shrink-0 whitespace-nowrap"
        >
          {savingChapter ? <Spinner /> : <Save className="w-3.5 h-3.5" />}
          {isDirty ? '保存本章' : '已保存'}
        </Button>
        {!showBibleRail && (
          <Button
            onClick={() => setShowBibleRail(true)}
            title="展开右侧角色/伏笔/账本面板"
            className="px-2 gap-1 rounded-xl font-normal text-slate-300 shrink-0"
          >
            <PanelRightOpen className="w-3.5 h-3.5 text-cyber-ink" />
            <span className="hidden sm:inline">设定</span>
          </Button>
        )}
      </div>

      {/* 本章字数进度（默认目标 4000 字） */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 text-xs">
        <div className="flex items-center gap-2 flex-1 min-w-[200px]">
          <span className="text-[11px] text-slate-400 shrink-0">字数进度</span>
          {previousChapter && (
            <Badge
              title={`写本章时会自动读取第${previousChapter.chapterNo}章末尾剧情`}
              className="hidden xl:inline-flex bg-panel text-slate-400 font-normal whitespace-nowrap"
            >
              衔接第{previousChapter.chapterNo}章
            </Badge>
          )}
          <Progress
            label="本章字数进度"
            value={targetPct}
            tone={chapterGoalReached ? 'success' : 'accent'}
            className={cn(
              'flex-1 h-2 border border-border/70',
              !chapterGoalReached && '[&>div]:bg-gradient-to-r [&>div]:from-accent [&>div]:to-cyber',
            )}
          />
          <span
            className={`font-mono tabular-nums shrink-0 text-[11px] font-semibold ${
              chapterBloated ? 'text-warning' : chapterGoalReached ? 'text-success' : 'text-slate-200'
            }`}
          >
            {currentChapterWords.toLocaleString()}/{targetChapterWords.toLocaleString()}字
            {chapterBloated ? ' · 偏长' : chapterGoalReached ? ' ✓' : ` (${targetPct}%)`}
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <SegmentedControl
            aria-label="本章目标字数"
            size="xs"
            value={String(targetChapterWords)}
            onValueChange={(next) => setTargetChapterWords(Number(next))}
            className="rounded-lg"
            options={CHAPTER_TARGET_OPTIONS.map((opt) => ({
              value: String(opt),
              label: opt === 4000 ? '4000★' : opt,
              className: 'px-1.5 py-0.5 font-mono font-normal data-[state=checked]:font-bold data-[state=checked]:shadow-none',
            }))}
          />
          <Button
            size="xs"
            onClick={() => setShowOutlineCard((prev) => !prev)}
            className="px-2 gap-1 text-cyber-ink shrink-0 whitespace-nowrap"
          >
            {showOutlineCard ? (
              <>
                <ChevronUp className="w-3 h-3" />
                收起细纲
              </>
            ) : (
              <>
                <ChevronDown className="w-3 h-3" />
                展开细纲与分场
              </>
            )}
          </Button>
        </div>
      </div>
    </div>
  );
}
