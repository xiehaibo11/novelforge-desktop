import type { ReactElement } from 'react';
import { ChevronDown, ChevronUp, Loader2, PanelLeftOpen, PanelRightOpen, Save } from 'lucide-react';
import type { ChapterStatus } from '@shared/types';
import { CHAPTER_TARGET_OPTIONS } from './constants';
import type { WriterStudioAll } from './writerStudioTypes';

export type WriterChapterEditorHeaderProps = Pick<WriterStudioAll, 'showChapterRail' | 'setShowChapterRail' | 'showBibleRail' | 'setShowBibleRail' | 'showOutlineCard' | 'setShowOutlineCard' | 'targetChapterWords' | 'setTargetChapterWords' | 'draftTitle' | 'setDraftTitle' | 'draftStatus' | 'setDraftStatus' | 'savingChapter' | 'isDirty' | 'currentChapterWords' | 'targetPct' | 'chapterGoalReached' | 'chapterBloated' | 'previousChapter' | 'handleSaveCurrentChapter'>;

export function WriterChapterEditorHeader({ showChapterRail, setShowChapterRail, showBibleRail, setShowBibleRail, showOutlineCard, setShowOutlineCard, targetChapterWords, setTargetChapterWords, draftTitle, setDraftTitle, draftStatus, setDraftStatus, savingChapter, isDirty, currentChapterWords, targetPct, chapterGoalReached, chapterBloated, previousChapter, handleSaveCurrentChapter }: WriterChapterEditorHeaderProps): ReactElement {
  return (
    <div className="space-y-2 pb-2.5 border-b border-border/80 shrink-0">
      <div className="flex flex-wrap items-center gap-2">
        {!showChapterRail && (
          <button
            type="button"
            onClick={() => setShowChapterRail(true)}
            title="展开左侧章节目录"
            className="inline-flex items-center gap-1 px-2 py-1.5 rounded-xl bg-panel hover:bg-canvas text-slate-300 border border-border text-xs shrink-0 transition-colors"
          >
            <PanelLeftOpen className="w-3.5 h-3.5 text-accent" />
            <span className="hidden sm:inline">目录</span>
          </button>
        )}
        <input
          type="text"
          value={draftTitle}
          onChange={(e) => setDraftTitle(e.target.value)}
          placeholder="输入本章标题…"
          className="flex-1 min-w-[180px] px-3 py-1.5 rounded-xl bg-panel border border-border text-sm font-semibold text-slate-100 focus:outline-none focus:border-accent/70"
        />
        <select
          value={draftStatus}
          onChange={(e) => setDraftStatus(e.target.value as ChapterStatus)}
          className="px-2.5 py-1.5 rounded-xl bg-panel border border-border text-xs text-slate-200 focus:outline-none focus:border-cyber/70 shrink-0"
        >
          <option value="outline">状态：细纲</option>
          <option value="draft">状态：草稿</option>
          <option value="polished">状态：已精修</option>
        </select>
        <button
          type="button"
          onClick={() => void handleSaveCurrentChapter()}
          disabled={savingChapter || !isDirty}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-accent hover:bg-orange-500 text-white transition-colors disabled:opacity-45 shrink-0 whitespace-nowrap"
        >
          {savingChapter ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <Save className="w-3.5 h-3.5" />
          )}
          {isDirty ? '保存本章' : '已保存'}
        </button>
        {!showBibleRail && (
          <button
            type="button"
            onClick={() => setShowBibleRail(true)}
            title="展开右侧角色/伏笔/账本面板"
            className="inline-flex items-center gap-1 px-2 py-1.5 rounded-xl bg-panel hover:bg-canvas text-slate-300 border border-border text-xs shrink-0 transition-colors"
          >
            <PanelRightOpen className="w-3.5 h-3.5 text-cyber" />
            <span className="hidden sm:inline">设定</span>
          </button>
        )}
      </div>

      {/* Chapter Target Word Progress (Default 4000 Words) */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 text-xs">
        <div className="flex items-center gap-2 flex-1 min-w-[200px]">
          <span className="text-[11px] text-slate-400 shrink-0">字数进度</span>
          {previousChapter && (
            <span
              title={`写本章时会自动读取第${previousChapter.chapterNo}章末尾剧情`}
              className="hidden xl:inline-flex px-1.5 py-0.5 rounded bg-panel border border-border text-[10px] text-slate-400 shrink-0 whitespace-nowrap"
            >
              衔接第{previousChapter.chapterNo}章
            </span>
          )}
          <div className="flex-1 h-2 rounded-full bg-canvas border border-border/70 overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-300 ${
                chapterGoalReached
                  ? 'bg-emerald-400'
                  : 'bg-gradient-to-r from-accent to-cyber'
              }`}
              style={{ width: `${targetPct}%` }}
            />
          </div>
          <span
            className={`font-mono tabular-nums shrink-0 text-[11px] font-semibold ${
              chapterBloated
                ? 'text-amber-300'
                : chapterGoalReached
                  ? 'text-emerald-400'
                  : 'text-slate-200'
            }`}
          >
            {currentChapterWords.toLocaleString()}/{targetChapterWords.toLocaleString()}字
            {chapterBloated ? ' · 偏长' : chapterGoalReached ? ' ✓' : ` (${targetPct}%)`}
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <div className="inline-flex items-center p-0.5 rounded-lg bg-panel border border-border text-[11px]">
            {CHAPTER_TARGET_OPTIONS.map((opt) => (
              <button
                key={opt}
                type="button"
                onClick={() => setTargetChapterWords(opt)}
                className={`px-1.5 py-0.5 rounded-md font-mono transition-colors ${
                  targetChapterWords === opt
                    ? 'bg-accent text-white font-bold'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {opt === 4000 ? '4000★' : opt}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => setShowOutlineCard((prev) => !prev)}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-panel hover:bg-canvas border border-border text-[11px] text-cyber font-medium shrink-0 whitespace-nowrap"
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
          </button>
        </div>
      </div>
    </div>
  );
}
