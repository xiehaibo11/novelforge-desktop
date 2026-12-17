import type {
  AiDetectionReport,
  DeAiOptions,
  DeAiResult,
  LlmConfig,
} from '../../shared/types';
import { detectAiFlavor } from './deAi/detectAiFlavor';
import { rewriteLocally } from './deAi/rewriteLocally';
import { rewriteDeAiText } from './deAi/rewriteDeAi';

export class DeAiService {
  private readonly getLlmConfig: () => Promise<LlmConfig>;

  public constructor(getLlmConfig: () => Promise<LlmConfig>) {
    this.getLlmConfig = getLlmConfig;
  }

  public detectAiFlavor(text: string, customCliches?: readonly string[]): AiDetectionReport {
    return detectAiFlavor(text, customCliches);
  }

  private rewriteLocally(
    text: string,
    options: DeAiOptions,
  ): { rewrittenText: string; appliedRules: string[] } {
    return rewriteLocally(text, options);
  }

  public async rewriteDeAi(text: string, options: DeAiOptions): Promise<DeAiResult> {
    // 通过 this 间接调用，保证 spyOn 实例方法时拦截仍然有效
    return rewriteDeAiText(
      {
        getLlmConfig: () => this.getLlmConfig(),
        detectAiFlavor: (value, customCliches) => this.detectAiFlavor(value, customCliches),
        rewriteLocally: (value, options) => this.rewriteLocally(value, options),
      },
      text,
      options,
    );
  }
}
