import type { CharacterCard, ChapterItem, ForeshadowItem, NovelProject } from '@shared/types';
import { ROLE_LABELS, STATUS_META } from './constants';

export function countWords(text: string): number {
  return text.replace(/\s+/g, '').length;
}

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
