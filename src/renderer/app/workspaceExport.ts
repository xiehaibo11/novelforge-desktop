import type { WorkspaceState } from '@shared/types';

export function formatWorkspaceExportMarkdown(workspace: WorkspaceState): string {
  const { project, deconstructedBooks, fusionHistory } = workspace;
  const linkedBlueprint = project.sourceBlueprintId
    ? fusionHistory.find((bp) => bp.id === project.sourceBlueprintId)
    : undefined;
  const linkedBookIds = new Set(linkedBlueprint?.sourceBookIds ?? project.sourceBookIds ?? []);
  const scopedBooks =
    linkedBookIds.size > 0
      ? deconstructedBooks.filter((b) => linkedBookIds.has(b.id) || linkedBookIds.has(b.bookId))
      : [];

  const bookLines =
    scopedBooks.length > 0
      ? scopedBooks
          .map(
            (book, idx) =>
              `${idx + 1}. **《${book.title.replace(/^《|》$/g, '').trim() || book.title}》**（${book.category}）\n   - 核心钩子：${book.coreHook}\n   - 金手指模式：${book.goldenFingerPattern}`
          )
          .join('\n')
      : '本书当前未绑定外部拆书参考源（纯原创设定）';

  const blueprintSection = linkedBlueprint
    ? [
        '## 本书所属融书蓝图摘要',
        `- **一句话卖点**：${linkedBlueprint.logline}`,
        `- **世界观规则**：${linkedBlueprint.worldRule}`,
        `- **金手指机制**：${linkedBlueprint.goldenFinger}`,
        `- **主角人设卡**：${linkedBlueprint.protagonistCard}`,
      ].join('\n')
    : '## 本书所属融书蓝图摘要\n本书当前未绑定融书蓝图';

  return [
    `# ${project.title}`,
    '',
    `> ${project.subtitle}`,
    '',
    `- **目标平台**：${project.targetPlatform}`,
    `- **风格标签**：${project.styles.join(' / ')}`,
    `- **更新时间**：${project.updatedAt}`,
    '',
    '## 核心脑洞',
    project.premise,
    '',
    '## 核心金手指',
    project.goldenFinger,
    '',
    `## 本书参考拆书源（共 ${scopedBooks.length} 本）`,
    bookLines,
    '',
    blueprintSection,
    '',
    '## 当前草稿正文',
    project.draftText,
    '',
  ].join('\n');
}
