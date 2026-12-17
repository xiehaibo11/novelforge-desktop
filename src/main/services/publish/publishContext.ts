import { DEFAULT_PUBLISH_CONFIG } from '../../../shared/constants';
import type { PublishApiConfig } from '../../../shared/types';
import type { DeAiService } from '../deAiService';
import type { StorageService } from '../storageService';

/** 发布服务的共享依赖（存储与去 AI 味检测）。 */
export interface PublishContext {
  readonly storage: StorageService;
  readonly deAi: DeAiService;
}

export async function getPublishConfig(ctx: PublishContext): Promise<PublishApiConfig> {
  const settings = await ctx.storage.getSettings();
  return settings.publishing ?? { ...DEFAULT_PUBLISH_CONFIG };
}
