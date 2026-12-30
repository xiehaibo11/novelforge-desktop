import type { ChapterItem, LlmConfig } from '../../../shared/types';
import { resolveFasterAgyFallbackModel } from '../llmClient';

/** 写作服务子模块共用的显式依赖（由 WriterService 组装，避免子模块反向依赖类） */
export interface WriterDeps {
  readonly getLlmConfig: () => Promise<LlmConfig>;
  /** 作者点「停止」时触发 */
  readonly signal?: AbortSignal;
  /** 本书已写的章节：动笔前翻旧事，写完后拿来核对；不给就都不做 */
  readonly bookChapters?: readonly ChapterItem[];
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
