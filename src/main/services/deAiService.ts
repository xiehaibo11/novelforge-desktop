import type { AiDetectionReport, DeAiOptions, DeAiResult, LlmConfig } from '../../shared/types';
import { detectByAi } from './deAi/detectByAi';
import { rewriteDeAiText } from './deAi/rewriteDeAi';
import { normalizeCustomCliches, trimHalfWidthSpace } from './deAi/textUtils';

const MAX_CACHED_REPORTS = 400;

/** 检测和去 AI 味全部由大模型完成；没连大模型就报错，没有本地规则兜底 */
export class DeAiService {
  private readonly getLlmConfig: () => Promise<LlmConfig>;
  /** 同一份正文不重复问 AI：省时间，也免得两次打分对不上 */
  private readonly reports = new Map<string, AiDetectionReport>();

  public constructor(getLlmConfig: () => Promise<LlmConfig>) {
    this.getLlmConfig = getLlmConfig;
  }

  public async detectAiFlavor(text: string, customCliches?: readonly string[]): Promise<AiDetectionReport> {
    const cleaned = trimHalfWidthSpace(text.replace(/\r\n/g, '\n'));
    const words = normalizeCustomCliches(customCliches);
    const cached = this.reports.get(cacheKey(cleaned, words));
    if (cached) return cached;
    const report = await detectByAi(await this.getLlmConfig(), cleaned, words);
    this.remember(cleaned, words, report);
    return report;
  }

  public async rewriteDeAi(text: string, options: DeAiOptions): Promise<DeAiResult> {
    const result = await rewriteDeAiText(
      { getLlmConfig: this.getLlmConfig, detect: (value, words) => this.detectAiFlavor(value, words) },
      text,
      options,
    );
    this.remember(result.rewrittenText, normalizeCustomCliches(options.customCliches), result.afterReport);
    return result;
  }

  private remember(text: string, words: readonly string[], report: AiDetectionReport): void {
    const oldest = this.reports.keys().next().value;
    if (this.reports.size >= MAX_CACHED_REPORTS && oldest !== undefined) this.reports.delete(oldest);
    this.reports.set(cacheKey(text, words), report);
  }
}

function cacheKey(text: string, words: readonly string[]): string {
  return `${words.join('、')}\n${text}`;
}
