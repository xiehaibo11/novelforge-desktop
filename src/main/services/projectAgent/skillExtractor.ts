// 自定义技能提炼器：支持从用户粘贴的写作心得、拆书笔记或 SKILL.md 中提炼标准 CustomWriterSkill（LLM + 本地双路径）。
import type {
  CustomWriterSkill,
  ExtractCustomSkillRequest,
  LlmConfig,
  WriterSkillStage,
} from '../../../shared/types';
import { isWriterSkillStage, isWriterSkillTab } from '../../../shared/writerSkills';
import { callLlmChat, extractJsonFromLlmResponse, isLlmConfigured } from '../llmClient';
import { isRecord } from '../llm/utils';

export async function extractCustomSkillFromNotes(
  getLlmConfig: () => Promise<LlmConfig>,
  req: ExtractCustomSkillRequest,
): Promise<CustomWriterSkill> {
  const rawNotes = req.rawNotes.trim();
  if (rawNotes.length < 6) {
    throw new Error('请输入至少 6 个字的写作规则、拆书笔记或 SKILL.md 内容');
  }

  const defaultStages: readonly WriterSkillStage[] =
    req.preferredStages && req.preferredStages.length > 0
      ? req.preferredStages
      : ['ideation', 'outline', 'chapter'];

  const llmConfig = await getLlmConfig();
  if (isLlmConfigured(llmConfig)) {
    try {
      const reply = await callLlmChat(
        llmConfig,
        [
          {
            role: 'system',
            content:
              '你是网文写作技能结构化提炼器。请将用户提供的写作心得、拆书总结或 SKILL.md 提炼为严格 JSON 对象：{"title":"4-12字技能标题","summary":"28字内一句话摘要","genres":["适用题材标签，通用则空数组"],"stages":["ideation","outline","chapter","review"],"triggerKeywords":["触发词1","触发词2"],"rules":["可直接注入提示词的祈使句规则（3-6条）"],"checklist":["审稿自检问句（2-4条）"]}。只输出 JSON。',
          },
          {
            role: 'user',
            content: `${req.preferredTitle ? `期望技能标题：${req.preferredTitle}\n` : ''}原始素材：\n${rawNotes.slice(0, 4000)}`,
          },
        ],
        900,
      );
      const parsed = extractJsonFromLlmResponse(reply);
      if (isRecord(parsed)) {
        return buildNormalizedCustomSkill(parsed, rawNotes, req.preferredTitle, defaultStages);
      }
    } catch {
      // 平滑回退至本地 Markdown / 规则句提取器
    }
  }

  return extractCustomSkillLocally(rawNotes, req.preferredTitle, defaultStages);
}

function cleanStringItems(raw: unknown, maxLen: number, maxItems: number): string[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((x): x is string => typeof x === 'string' && x.trim().length > 0)
    .map((x) => x.trim().slice(0, maxLen))
    .slice(0, maxItems);
}

export function buildNormalizedCustomSkill(
  raw: Readonly<Record<string, unknown>>,
  fallbackNotes: string,
  preferredTitle?: string,
  defaultStages: readonly WriterSkillStage[] = ['ideation', 'outline', 'chapter'],
): CustomWriterSkill {
  const now = new Date().toISOString();
  const local = extractCustomSkillLocally(fallbackNotes, preferredTitle, defaultStages);
  const title = (
    preferredTitle?.trim() ||
    (typeof raw.title === 'string' ? raw.title.trim() : '') ||
    local.title
  ).slice(0, 32);
  const summary = (
    typeof raw.summary === 'string' && raw.summary.trim().length > 0
      ? raw.summary.trim()
      : local.summary
  ).slice(0, 80);
  const stages = Array.isArray(raw.stages) ? raw.stages.filter(isWriterSkillStage) : [];
  const genres = cleanStringItems(raw.genres, 16, 8);
  const triggerKeywords = cleanStringItems(raw.triggerKeywords, 16, 10);
  const rules = cleanStringItems(raw.rules, 180, 8);
  const checklist = cleanStringItems(raw.checklist, 160, 6);

  return {
    id:
      typeof raw.id === 'string' && raw.id.startsWith('custom-')
        ? raw.id
        : `custom-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    title,
    tab: isWriterSkillTab(raw.tab) ? raw.tab : '自定义技能',
    genres: genres.length > 0 ? genres : local.genres,
    stages: stages.length > 0 ? stages : defaultStages,
    defaultOn: typeof raw.defaultOn === 'boolean' ? raw.defaultOn : true,
    isCustom: true,
    triggerKeywords: triggerKeywords.length > 0 ? triggerKeywords : local.triggerKeywords ?? [title],
    summary,
    rules: rules.length > 0 ? rules : local.rules,
    checklist: checklist.length > 0 ? checklist : local.checklist,
    sources: [
      {
        title: '作者自定义创作技能',
        link: 'https://fanqienovel.com/writer/zone/',
        material: '自定义规则',
      },
    ],
    createdAt: typeof raw.createdAt === 'string' ? raw.createdAt : now,
    updatedAt: now,
  };
}

export function extractCustomSkillLocally(
  rawNotes: string,
  preferredTitle?: string,
  defaultStages: readonly WriterSkillStage[] = ['ideation', 'outline', 'chapter'],
): CustomWriterSkill {
  const now = new Date().toISOString();
  const fmNameMatch = /^---\s*[\s\S]*?^name:\s*(.+)$/m.exec(rawNotes);
  const fmDescMatch = /^---\s*[\s\S]*?^description:\s*(.+)$/m.exec(rawNotes);
  const h1Match = /^#\s+(.+)$/m.exec(rawNotes);

  const body = rawNotes.replace(/^---[\s\S]*?---\s*/, '').trim();
  const rawLines = body
    .split(/\r?\n/)
    .map((line) => line.replace(/^[-*•\d.)#>\s]+/, '').trim())
    .filter((line) => line.length >= 6);

  const derivedTitle = (
    preferredTitle?.trim() ||
    h1Match?.[1]?.trim() ||
    fmNameMatch?.[1]?.replace(/['"]/g, '').trim() ||
    rawLines[0]?.slice(0, 14) ||
    '自定义写作技能'
  ).slice(0, 32);

  const summary = (
    fmDescMatch?.[1]?.replace(/['"]/g, '').trim() ||
    rawLines[0]?.slice(0, 46) ||
    `${derivedTitle}（自定义技法规则）`
  ).slice(0, 80);

  const sentenceChunks =
    rawLines.length >= 2
      ? rawLines
      : body
          .split(/[。！？；\n]+/)
          .map((s) => s.trim())
          .filter((s) => s.length >= 6);

  const rules = sentenceChunks.slice(0, 6).map((s) => (/[。！？]$/.test(s) ? s : `${s}。`));
  const ensuredRules =
    rules.length > 0 ? rules : [`写作与立项时严格贯彻「${derivedTitle}」的核心节奏与表达要求。`];
  const checklist = ensuredRules.slice(0, 3).map((r) => `是否已落实：${r.replace(/[。！？]+$/, '')}？`);

  return {
    id: `custom-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    title: derivedTitle,
    tab: '自定义技能',
    genres: [],
    stages: [...defaultStages],
    defaultOn: true,
    isCustom: true,
    triggerKeywords: [derivedTitle.slice(0, 8)],
    summary,
    rules: ensuredRules,
    checklist,
    sources: [
      {
        title: '作者自定义创作技能',
        link: 'https://fanqienovel.com/writer/zone/',
        material: '自定义规则',
      },
    ],
    createdAt: now,
    updatedAt: now,
  };
}
