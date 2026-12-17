import type { FusionBlueprint } from '@shared/types';

export function formatBlueprintTime(iso: string): string {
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

export function formatBlueprintMarkdown(bp: FusionBlueprint, projectTitle: string): string {
  const titlesSection = bp.recommendedTitles
    .map(
      (item, idx) =>
        `${idx + 1}. **${item.title}**（吸睛度 ${item.hookScore}/100 · ${item.angle}）— ${item.reason}`
    )
    .join('\n');

  const chaptersSection = bp.goldenThreeChapters
    .map(
      (ch) =>
        [
          `### 第 ${ch.chapterNo} 章：${ch.title}${ch.volumeName ? `（${ch.volumeName}）` : ''}`,
          ...(ch.referenceHint ? [`- **节奏参考**：${ch.referenceHint}`] : []),
          `- **开篇钩子**：${ch.hook}`,
          `- **核心冲突**：${ch.conflict}`,
          `- **章节爽点**：${ch.payoff}`,
          `- **爆梗台词**：${ch.memeLine}`,
        ].join('\n')
    )
    .join('\n\n');

  const dialogueSection = bp.dialogueStyleGuide.map((line) => `- ${line}`).join('\n');

  const matrixSection =
    bp.fusionMatrix && bp.fusionMatrix.length > 0
      ? [
          '## 四维融书基因映射矩阵',
          ...bp.fusionMatrix.map(
            (row) => `- **${row.dimension}**（权重 ${row.weight}%）← ${row.sourceTitle}：${row.extractedTrait}`,
          ),
        ].join('\n')
      : '';

  return [
    `# 融书创作蓝图 · ${projectTitle}`,
    '',
    `- **生成模式**：${bp.mode === 'llm' ? 'LLM 深度融书' : '本地融书引擎'}`,
    ...(bp.genreApplied ? [`- **应用题材**：${bp.genreApplied}`] : []),
    `- **融合源书**：${bp.sourceBookTitles.join(' + ')}`,
    `- **生成时间**：${bp.createdAt}`,
    '',
    ...(matrixSection ? [matrixSection, ''] : []),
    '## 一句话核心卖点 (Logline)',
    bp.logline,
    '',
    '## 推荐爆款书名',
    titlesSection,
    '',
    '## 世界观规则',
    bp.worldRule,
    '',
    '## 硬核金手指设计',
    bp.goldenFinger,
    '',
    '## 主角人设卡',
    bp.protagonistCard,
    '',
    '## 对话玩梗与节奏指南',
    dialogueSection,
    '',
    `## 分章细纲（共 ${bp.goldenThreeChapters.length} 章）`,
    chaptersSection,
    '',
    '## 试写开篇',
    bp.openingSample,
    '',
  ].join('\n');
}
