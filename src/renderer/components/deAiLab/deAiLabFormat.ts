import type { AiDetectionReport, AiMetricsBreakdown, DeAiDiffLine, DeAiIntensity, DeAiResult, RiskLevel } from '@shared/types';

export type ResultTab = 'heatmap' | 'diff' | 'result';

export const INTENSITY_OPTIONS: ReadonlyArray<{ value: DeAiIntensity; label: string; hint: string }> = [
  { value: 'light', label: '轻度', hint: '只改问题最重的句子' },
  { value: 'medium', label: '标准', hint: 'AI 点名的句子都改，其余不动' },
  { value: 'hardcore', label: '硬核', hint: 'AI 点名的段落整段重写，其余不动' },
];

/** 全书体检里的一行 */
export interface ChapterScanRow {
  readonly chapterId: string;
  readonly title: string;
  readonly report: AiDetectionReport;
}

/** 一句话说清楚改了多少、留了多少 */
export function describeRewrite(result: DeAiResult): string {
  if (result.changedCount + result.keptCount === 0) return 'AI 看完全文，没有需要改的地方，原文没动。';
  const kept = result.keptCount > 0 ? `，${result.keptCount} 段改了没变好，已自动留用原文` : '';
  return `AI 点名 ${result.changedCount + result.keptCount} 段，改好 ${result.changedCount} 段${kept}。没点名的段落一字未动。`;
}

/** 段落一一对应的两版正文逐段对照；段落数不一样就对不上，返回 null */
export function diffByLine(before: string, after: string): DeAiDiffLine[] | null {
  const next = after.split('\n');
  const lines = before.split('\n');
  if (lines.length !== next.length) return null;
  return lines.flatMap((line, i): DeAiDiffLine[] => {
    if (line === next[i]) return line.trim() ? [{ type: 'same', text: line }] : [];
    return [{ type: 'removed', text: line }, { type: 'added', text: next[i] }];
  });
}

/** 连着没改的段落折成一行，只看改过的地方 */
export function foldSameLines(diff: readonly DeAiDiffLine[]): DeAiDiffLine[] {
  const rows: DeAiDiffLine[] = [];
  let same = 0;
  const flush = (): void => {
    if (same > 0) rows.push({ type: 'same', text: `${same} 段原文没动` });
    same = 0;
  };
  for (const line of diff) {
    if (line.type === 'same') {
      same += 1;
    } else {
      flush();
      rows.push(line);
    }
  }
  flush();
  return rows;
}

export const LARGE_TEXT_THRESHOLD = 10000;
export const PRESET_CUSTOM_CLICHES: readonly string[] = [
  '不禁',
  '嘴唇微张',
  '目光深沉',
  '轻叹一声',
  '沉默片刻',
  '嘴角微勾',
];

export function formatDetectionReportMarkdown(
  report: AiDetectionReport,
  projectTitle: string,
  rewriteResult: DeAiResult | null,
): string {
  const m = report.metrics;
  const issueLines = report.sentences
    .filter((s) => s.riskScore >= 20 || s.matchedCliches.length > 0)
    .map(
      (s) =>
        `- **#${s.index + 1}（${Math.round(s.riskScore)} 分）**：${s.text}\n  - 命中：${s.matchedCliches.join('、') || s.reasons.join('、')}\n  - 建议：${s.suggestion}`,
    );

  return [
    `# 小说 AI 味体检与去味报告 · ${projectTitle}`,
    '',
    `- **分析时间**：${report.analyzedAt}`,
    `- **字数 / 句数**：${report.charCount} 字 / ${report.sentenceCount} 句`,
    `- **综合 AI 味评分**：${Math.round(report.overallScore)} / 100（风险等级：${report.riskLevel}）`,
    ...(rewriteResult
      ? [
          `- **去 AI 味降分幅度**：${Math.round(rewriteResult.beforeReport.overallScore)} → ${Math.round(rewriteResult.afterReport.overallScore)}（${rewriteResult.scoreDelta > 0 ? `+${Math.round(rewriteResult.scoreDelta)}` : Math.round(rewriteResult.scoreDelta)} 分）`,
        ]
      : []),
    '',
    '## 六维核心指标',
    `- 突发性（句长起伏）：${Math.round(m.burstinessScore)}`,
    `- 套话密度：${Math.round(m.clicheDensity)}`,
    `- 说教指数：${Math.round(m.preachyScore)}`,
    `- 对话占比：${Math.round(m.dialogueRatio)}%`,
    `- 动作穿插：${Math.round(m.actionWeaveScore)}`,
    `- 口语网感：${Math.round(m.colloquialScore)}`,
    '',
    '## 主要风险标记',
    ...(report.topFlags.length > 0 ? report.topFlags.map((f) => `- ${f}`) : ['- 未发现高风险 AI 特征']),
    '',
    '## 问题句逐条定位与改写建议',
    ...(issueLines.length > 0 ? issueLines : ['- 全文句式自然，无明显高风险套话句']),
    '',
  ].join('\n');
}

export function estimateSentenceCount(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) {
    return 0;
  }
  const chunks = trimmed.split(/[。！？!?…\n]+/).filter((part) => part.trim().length > 0);
  return chunks.length;
}

/** 风险档对应的状态色，直接传给组件库的 tone */
export type RiskTone = 'success' | 'warning' | 'danger';

export function getRiskMeta(level: RiskLevel): { label: string; tone: RiskTone } {
  if (level === 'low') return { label: '低风险', tone: 'success' };
  if (level === 'medium') return { label: '中风险', tone: 'warning' };
  return { label: '高AI味风险', tone: 'danger' };
}

export function getSentenceCardClass(level: RiskLevel): string {
  if (level === 'high') {
    return 'border-danger/45 bg-danger/10';
  }
  if (level === 'medium') {
    return 'border-warning/40 bg-warning/10';
  }
  return 'border-success/25 bg-success/5';
}

export interface MetricCardItem {
  key: keyof AiMetricsBreakdown;
  label: string;
  value: number;
  unit: string;
  tone: 'accent' | 'cyber' | RiskTone;
  subLabel: string;
}

export function buildMetricCards(metrics: AiMetricsBreakdown): MetricCardItem[] {
  const clicheHigh = metrics.clicheDensity >= 45;
  const preachyHigh = metrics.preachyScore >= 45;
  return [
    {
      key: 'burstinessScore',
      label: '突发性',
      value: Math.round(metrics.burstinessScore),
      unit: '',
      tone: 'cyber',
      subLabel: '句长起伏节奏',
    },
    {
      key: 'clicheDensity',
      label: '套话密度',
      value: Math.round(metrics.clicheDensity),
      unit: '',
      tone: clicheHigh ? 'danger' : 'success',
      subLabel: '越低越自然',
    },
    {
      key: 'preachyScore',
      label: '说教指数',
      value: Math.round(metrics.preachyScore),
      unit: '',
      tone: preachyHigh ? 'warning' : 'success',
      subLabel: '总结升华倾向',
    },
    {
      key: 'dialogueRatio',
      label: '对话占比',
      value: Math.round(metrics.dialogueRatio),
      unit: '%',
      tone: 'cyber',
      subLabel: '网文互动密度',
    },
    {
      key: 'actionWeaveScore',
      label: '动作穿插',
      value: Math.round(metrics.actionWeaveScore),
      unit: '',
      tone: 'success',
      subLabel: '画面与微动作',
    },
    {
      key: 'colloquialScore',
      label: '口语玩梗',
      value: Math.round(metrics.colloquialScore),
      unit: '',
      tone: 'accent',
      subLabel: '网感与吐槽感',
    },
  ];
}
