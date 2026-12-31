import { DEFAULT_SETTINGS } from '@shared/constants';
import type { DeconstructedBook, DeconstructRequest, FusionBlueprint, FusionRequest, LlmConfig } from '@shared/types';
import { buildLocalDeconstruction } from '../../src/main/services/fusion/localDeconstruction';
import { buildLocalFusion } from '../../src/main/services/fusion/localFusion';

/**
 * 骨架测试用：本地拆书和本地融书在软件里只当骨架（书目信息、权重矩阵、章数、分卷、书名规则），
 * 故事内容一律由大模型写。这里直接测骨架本身，调用方式和 FusionService 一样。
 */
export const localScaffold = {
  deconstructBook: async (req: DeconstructRequest): Promise<DeconstructedBook> => buildLocalDeconstruction(req),
  generateFusion: async (req: FusionRequest, sources: DeconstructedBook[]): Promise<FusionBlueprint> => buildLocalFusion(req, sources),
};

export function createUnconfiguredLlm(): LlmConfig {
  return {
    ...DEFAULT_SETTINGS.llm,
    apiKey: '',
  };
}

export function createConfiguredLlm(): LlmConfig {
  return {
    ...DEFAULT_SETTINGS.llm,
    apiKey: 'sk-test-secret-key-9999',
    baseUrl: 'https://api.example.com/v1',
    model: 'deepseek-chat',
    timeoutMs: 5000,
  };
}
