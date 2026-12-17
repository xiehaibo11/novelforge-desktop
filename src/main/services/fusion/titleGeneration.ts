import type { LlmConfig, TitleGenerateRequest, TitleIdea } from '../../../shared/types';
import { callLlmChat, extractJsonFromLlmResponse, isLlmConfigured } from '../llmClient';
import { parseLlmTitleIdeas } from './localFusion';
import { buildLocalTitles } from './titleIdeas';
import { clamp } from './utils';

export async function generateTitlesFlow(getLlmConfig: () => Promise<LlmConfig>, req: TitleGenerateRequest): Promise<TitleIdea[]> {
  const fallback = buildLocalTitles(req);
  if (!req.useLlm) {
    return fallback;
  }

  try {
    const llmConfig = await getLlmConfig();
    if (!isLlmConfigured(llmConfig)) {
      return fallback;
    }

    const count = clamp(req.count ?? 8, 4, 12);
    const response = await callLlmChat(
      llmConfig,
      [
        {
          role: 'system',
          content:
            '你是全题材中文网文爆款书名策划师，擅长根据任意题材与任意自由风格创作辨识度极高、全网不撞名的原创书名。严禁强行套用无关的程序员或单一固定模板。请只输出纯 JSON 数组，不要多余解释。',
        },
        {
          role: 'user',
          content: [
            `请根据以下创作设定，生成 ${count} 个极具辨识度、风格丰富且避免全网撞名的中文网文原创书名：`,
            `核心内容：${req.premise}`,
            `风格倾向：${req.styles.length > 0 ? req.styles.join('、') : '不限风格，按题材内容自由发挥多种气质'}`,
            `核心元素关键词：${req.keywords.length > 0 ? req.keywords.join('、') : '按核心内容自主提炼'}`,
            '返回 JSON 数组，每项包含字段：title（带书名号）, angle（风格/切入点）, hookScore（80-99整数）, reason（一句话推荐理由）。',
          ].join('\n'),
        },
      ],
      1200,
    );

    const parsed = parseLlmTitleIdeas(extractJsonFromLlmResponse(response));
    if (parsed && parsed.length > 0) {
      return parsed.slice(0, count);
    }
    return fallback;
  } catch {
    return fallback;
  }
}
