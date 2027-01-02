import type { CharacterCard, ChapterItem, DraftOutline, ForeshadowItem, NextChapterOutlineRequest, NovelProject, StoryLedger, WriterProgressEvent } from '@shared/types';
import { formatChapterTitle, isDuplicateChapterTitle, isPlaceholderChapterTitle, PLACEHOLDER_CHAPTER_TITLE } from '@shared/chapterTitle';
import { ROLE_LABELS, STATUS_META } from './constants';

import { countWords } from '../../app/chapterMetrics';
export { countWords };

export function compileBookTxt(project: NovelProject, chapters: readonly ChapterItem[]): string {
  const header = [
    `《${project.title.replace(/^《|》$/g, '').trim() || project.title}》`,
    project.subtitle ? `简介定位：${project.subtitle}` : '',
    '',
    '========================================',
    '',
  ]
    .filter((line) => line !== undefined)
    .join('\n');

  const body = chapters
    .map((ch) => {
      const heading = ch.title.startsWith('第') ? ch.title : `第${ch.chapterNo}章 ${ch.title}`;
      const content = ch.content.trim() || `【待扩写细纲】\n钩子：${ch.outlineHook}\n冲突：${ch.outlineConflict}\n爽点：${ch.outlinePayoff}`;
      return `${heading}\n\n${content}`;
    })
    .join('\n\n\n');

  return `${header}${body}\n`;
}

export function compileBookMarkdown(
  project: NovelProject,
  chapters: readonly ChapterItem[],
  characters: readonly CharacterCard[],
  foreshadows: readonly ForeshadowItem[],
): string {
  const charLines =
    characters.length > 0
      ? characters.map(
          (c) =>
            `- **${c.name}**（${ROLE_LABELS[c.role]}｜${c.archetype}）：${c.traits.join('、') || '无标签'}｜口癖：${c.catchphrase || '无'}｜状态：${c.currentState || '正常'}`,
        )
      : ['- 暂无角色设定卡'];

  const fsLines =
    foreshadows.length > 0
      ? foreshadows.map(
          (f) =>
            `- [${f.status === 'resolved' ? `已于第${f.resolvedChapter ?? '?'}章回收` : '待回收'}] **${f.title}**（第${f.plantedChapter}章埋设）：${f.detail}`,
        )
      : ['- 暂无伏笔条目'];

  const chLines = chapters.map((ch) =>
    [
      `## ${ch.title}`,
      `- 状态：${STATUS_META[ch.status].label} ｜ 字数：${countWords(ch.content)}`,
      ch.outlineHook ? `- 细纲钩子：${ch.outlineHook}` : '',
      ch.outlinePayoff ? `- 章节爽点：${ch.outlinePayoff}` : '',
      '',
      ch.content.trim() || '（本章正文尚未扩写）',
    ]
      .filter((line) => line !== '')
      .join('\n'),
  );

  return [
    `# ${project.title}`,
    '',
    `> ${project.subtitle}`,
    '',
    '## 核心梗概',
    project.premise || '未填写',
    '',
    '## 核心金手指',
    project.goldenFinger || '未填写',
    '',
    '## 角色设定圣经',
    ...charLines,
    '',
    '## 伏笔与爽点回收台账',
    ...fsLines,
    '',
    '---',
    '',
    ...chLines,
    '',
  ].join('\n');
}

/** AI 写作途中编辑器该显示的正文：续写时接在原文后面 */
export function liveChapterText(progress: WriterProgressEvent, baseText: string): string {
  return progress.mode === 'continue' && baseText.trim() ? `${baseText.trimEnd()}\n\n${progress.partialText}` : progress.partialText;
}

/** 只替换这一章，其余章节保持最新 */
export function replaceWith(updated: ChapterItem): (latest: ChapterItem[]) => ChapterItem[] {
  return (latest) => latest.map((ch) => (ch.id === updated.id ? updated : ch));
}

/** 打开一本书时先看哪一章：写到哪就从哪接着，还没动笔就是第 1 章 */
export function resumeChapterId(chapters: readonly ChapterItem[]): string | null {
  return ([...chapters].reverse().find((ch) => ch.content.trim().length > 0) ?? chapters[0])?.id ?? null;
}

/** 待规划的空白章：标题是占位，四幕开写前会先按前文规划标题与细纲 */
export function createPlaceholderChapter(chapterNo: number, volumeName?: string): ChapterItem {
  return {
    id: `ch-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    chapterNo,
    title: `第${chapterNo}章：${PLACEHOLDER_CHAPTER_TITLE}`,
    ...(volumeName?.trim() ? { volumeName: volumeName.trim() } : {}),
    outlineHook: '',
    outlineConflict: '',
    outlinePayoff: '',
    memeLine: '',
    content: '',
    status: 'outline',
    updatedAt: new Date().toISOString(),
  };
}

/** 规划第 chapterNo 章细纲的请求：衔接它之前最近两章的细纲与正文结尾 */
export function buildNextOutlineRequest(input: {
  readonly chapterNo: number;
  readonly priorChapters: readonly ChapterItem[];
  readonly project: NovelProject;
  readonly premise: string;
  readonly characters: readonly CharacterCard[];
  readonly foreshadows: readonly ForeshadowItem[];
  readonly storyLedger: StoryLedger;
  readonly draftOutline?: DraftOutline;
}): NextChapterOutlineRequest {
  const { project } = input;
  return {
    nextChapterNo: input.chapterNo,
    project: {
      title: project.title,
      premise: input.premise.trim() || project.premise,
      goldenFinger: project.goldenFinger,
      styles: project.styles,
      writerSkillIds: project.writerSkillIds,
      writingWeights: project.writingWeights,
    },
    recentChapters: input.priorChapters.slice(-3).map((ch, idx, arr) => ({
      chapterNo: ch.chapterNo,
      title: ch.title,
      outlineHook: ch.outlineHook,
      outlineConflict: ch.outlineConflict,
      outlinePayoff: ch.outlinePayoff,
      // 保留前两章细纲做近三章防套路撞车比对，正文末尾节选只带最近一章控制提示词体积
      content: idx === arr.length - 1 ? ch.content.slice(-1000) : '',
    })),
    characters: [...input.characters],
    openForeshadows: input.foreshadows.filter((f) => f.status === 'open'),
    storyLedger: input.storyLedger,
    ...(input.draftOutline
      ? {
          draftOutline: {
            outlineHook: input.draftOutline.outlineHook,
            outlineConflict: input.draftOutline.outlineConflict,
            outlinePayoff: input.draftOutline.outlinePayoff,
          },
        }
      : {}),
  };
}

/** 把 AI 规划的标题与细纲填进空白章；作者已经写了的细纲和正文原样保留 */
export function mergePlannedOutline(chapter: ChapterItem, planned: ChapterItem): ChapterItem {
  const keep = (mine: string, theirs: string): string => mine.trim() || theirs.trim();
  return {
    ...chapter,
    title: formatChapterTitle(chapter.chapterNo, planned.title),
    outlineHook: keep(chapter.outlineHook, planned.outlineHook),
    outlineConflict: keep(chapter.outlineConflict, planned.outlineConflict),
    outlinePayoff: keep(chapter.outlinePayoff, planned.outlinePayoff),
    memeLine: keep(chapter.memeLine, planned.memeLine),
    updatedAt: new Date().toISOString(),
  };
}

/** 前后两章的真实情况：上一章写成了什么样、下一章已经定了什么，让本章两头都对得上 */
export function buildNeighborContext(
  chapters: readonly ChapterItem[],
  chapterId: string,
): { readonly previousChapterSummary?: string; readonly nextChapterOutline?: string } {
  const idx = chapters.findIndex((c) => c.id === chapterId);
  const prev = idx > 0 ? chapters[idx - 1] : undefined;
  const next = idx >= 0 ? chapters[idx + 1] : undefined;
  // 还空着的套路章开写前会重新规划，现在的细纲不作数，别让本章结尾往那边靠
  const nextIsTemplate = next !== undefined && !next.content.trim() && isDuplicateChapterTitle(next, chapters);
  const join = (lines: readonly string[]): string => lines.filter((line) => line.length > 0).join('\n');
  return {
    ...(prev
      ? {
          previousChapterSummary: join([
            formatChapterTitle(prev.chapterNo, prev.title),
            prev.chapterSummary ? `上章实际剧情：${prev.chapterSummary}` : '',
            prev.outlinePayoff ? `上章爽点：${prev.outlinePayoff}` : '',
            prev.content.trim() ? `上章结尾：${prev.content.trim().slice(-650)}` : '',
          ]),
        }
      : {}),
    ...(next && !nextIsTemplate && !isPlaceholderChapterTitle(next.title)
      ? {
          nextChapterOutline: join([
            formatChapterTitle(next.chapterNo, next.title),
            next.outlineHook ? `开篇：${next.outlineHook}` : '',
            next.outlineConflict ? `冲突：${next.outlineConflict}` : '',
          ]),
        }
      : {}),
  };
}
