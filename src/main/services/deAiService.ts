import type { AiDetectionReport, DeAiOptions, DeAiResult, LlmConfig } from '../../shared/types';
import { detectByAi, resolveDeAiLlmConfig } from './deAi/detectByAi';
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

  private async getDeAiLlmConfig(): Promise<LlmConfig> {
    return resolveDeAiLlmConfig(await this.getLlmConfig());
  }

  public async detectAiFlavor(text: string, customCliches?: readonly string[]): Promise<AiDetectionReport> {
    const cleaned = trimHalfWidthSpace(text.replace(/\r\n/g, '\n'));
    const words = normalizeCustomCliches(customCliches);
    const config = await this.getDeAiLlmConfig();
    const cached = this.reports.get(cacheKey(cleaned, words, config.model));
    if (cached) return cached;
    const report = await detectByAi(config, cleaned, words);
    this.remember(cleaned, words, config.model, report);
    return report;
  }

  public async rewriteDeAi(text: string, options: DeAiOptions): Promise<DeAiResult> {
    const config = await this.getDeAiLlmConfig();
    const result = await rewriteDeAiText(
      { getLlmConfig: () => this.getDeAiLlmConfig(), detect: (value, words) => this.detectAiFlavor(value, words) },
      text,
      options,
    );
    this.remember(result.rewrittenText, normalizeCustomCliches(options.customCliches), config.model, result.afterReport);
    return result;
  }

  private remember(text: string, words: readonly string[], model: string, report: AiDetectionReport): void {
    const oldest = this.reports.keys().next().value;
    if (this.reports.size >= MAX_CACHED_REPORTS && oldest !== undefined) this.reports.delete(oldest);
    this.reports.set(cacheKey(text, words, model), report);
  }
}

function cacheKey(text: string, words: readonly string[], model: string): string {
  return `${model.trim()}\n${words.join('、')}\n${text}`;
}
