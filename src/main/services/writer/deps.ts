import type { LlmConfig } from '../../../shared/types';
import type { DeAiService } from '../deAiService';
import { resolveFasterAgyFallbackModel } from '../llmClient';

/** 写作服务子模块共用的显式依赖（由 WriterService 组装，避免子模块反向依赖类） */
export interface WriterDeps {
  readonly getLlmConfig: () => Promise<LlmConfig>;
  readonly deAi: DeAiService;
}

export function preferFastCliJsonConfig(llmConfig: LlmConfig): LlmConfig {
  if (
    llmConfig.providerPreset === 'gemini-oauth' &&
    /-(?:xhigh|high)$/i.test(llmConfig.model.trim())
  ) {
    return {
      ...llmConfig,
      model: resolveFasterAgyFallbackModel(llmConfig.model) ?? llmConfig.model,
    };
  }
  return llmConfig;
}
