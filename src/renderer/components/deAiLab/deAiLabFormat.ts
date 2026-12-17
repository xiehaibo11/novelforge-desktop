import type { AiDetectionReport, AiMetricsBreakdown, DeAiIntensity, DeAiResult, RiskLevel } from '@shared/types';

export type ResultTab = 'heatmap' | 'diff' | 'result';

export const INTENSITY_OPTIONS: ReadonlyArray<{ value: DeAiIntensity; label: string; hint: string }> = [
  { value: 'light', label: '轻度', hint: '清除高频套话与冗余连接词' },
  { value: 'medium', label: '标准', hint: '平衡节奏变化、网文口语化与原意保留' },
  { value: 'hardcore', label: '硬核', hint: '深度重塑句式、加动作穿插与强网感' },
];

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
        `- **#${s.index + 1}（${Math.round(s.riskScore)} 分）**：${s.text}\n  - 命中：${s.matchedCliches.join('、') || '句式节奏问题'}\n  - 建议：${s.suggestion}`,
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
    ...(typeof report.repetitionScore === 'number'
      ? [`- 句首/短语结构重复度：${Math.round(report.repetitionScore)}`]
      : []),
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

export function getRiskMeta(level: RiskLevel): {
  label: string;
  badgeClass: string;
  scoreClass: string;
} {
  if (level === 'low') {
    return {
      label: '低风险',
      badgeClass: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35',
      scoreClass: 'text-emerald-400',
    };
  }
  if (level === 'medium') {
    return {
      label: '中风险',
      badgeClass: 'bg-amber-500/15 text-amber-300 border-amber-500/35',
      scoreClass: 'text-amber-400',
    };
  }
  return {
    label: '高AI味风险',
    badgeClass: 'bg-rose-500/15 text-rose-300 border-rose-500/35',
    scoreClass: 'text-rose-400',
  };
}

export function getSentenceCardClass(level: RiskLevel): string {
  if (level === 'high') {
    return 'border-rose-500/45 bg-rose-500/10';
  }
  if (level === 'medium') {
    return 'border-amber-500/40 bg-amber-500/10';
  }
  return 'border-emerald-500/25 bg-emerald-500/5';
}

export interface MetricCardItem {
  key: keyof AiMetricsBreakdown;
  label: string;
  value: number;
  unit: string;
  barClass: string;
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
      barClass: 'bg-cyber',
      subLabel: '句长起伏节奏',
    },
    {
      key: 'clicheDensity',
      label: '套话密度',
      value: Math.round(metrics.clicheDensity),
      unit: '',
      barClass: clicheHigh ? 'bg-rose-400' : 'bg-emerald-400',
      subLabel: '越低越自然',
    },
    {
      key: 'preachyScore',
      label: '说教指数',
      value: Math.round(metrics.preachyScore),
      unit: '',
      barClass: preachyHigh ? 'bg-amber-400' : 'bg-emerald-400',
      subLabel: '总结升华倾向',
    },
    {
      key: 'dialogueRatio',
      label: '对话占比',
      value: Math.round(metrics.dialogueRatio),
      unit: '%',
      barClass: 'bg-sky-400',
      subLabel: '网文互动密度',
    },
    {
      key: 'actionWeaveScore',
      label: '动作穿插',
      value: Math.round(metrics.actionWeaveScore),
      unit: '',
      barClass: 'bg-emerald-400',
      subLabel: '画面与微动作',
    },
    {
      key: 'colloquialScore',
      label: '口语玩梗',
      value: Math.round(metrics.colloquialScore),
      unit: '',
      barClass: 'bg-accent',
      subLabel: '网感与吐槽感',
    },
  ];
}
