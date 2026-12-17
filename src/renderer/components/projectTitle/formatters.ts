import type { NovelProject, TitleIdea } from '@shared/types';
import { PLATFORM_OPTIONS } from './constants';

export function formatProjectMarkdown(project: NovelProject, titleIdeas: TitleIdea[]): string {
  const platformLabel =
    PLATFORM_OPTIONS.find((item) => item.value === project.targetPlatform)?.label ?? project.targetPlatform;
  const candidateLines =
    titleIdeas.length > 0
      ? titleIdeas
          .map(
            (idea, index) =>
              `${index + 1}. **${idea.title}**（吸睛度 ${idea.hookScore}/100 · ${idea.angle}）\n   - 推荐理由：${idea.reason}`
          )
          .join('\n')
      : '暂无候选书名';

  return [
    `# ${project.title}`,
    '',
    `> ${project.subtitle}`,
    '',
    `- **目标平台**：${platformLabel}`,
    `- **风格标签**：${project.styles.join(' / ') || '未设置'}`,
    `- **最后更新**：${project.updatedAt}`,
    '',
    '## 核心脑洞 / 故事梗概',
    project.premise,
    '',
    '## 核心金手指',
    project.goldenFinger,
    '',
    '## 爆款候选书名',
    candidateLines,
    '',
  ].join('\n');
}

export function formatUpdatedAt(iso: string): string {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) {
    return iso;
  }
  return parsed.toLocaleString('zh-CN', {
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}
