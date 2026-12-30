import { DEFAULT_PUBLISH_CONFIG } from '../../../shared/constants';
import type { PublishApiConfig } from '../../../shared/types';
import type { StorageService } from '../storageService';
import type { FanqiePage } from './fanqieSession';

/** 发布服务的共享依赖（存储、打开番茄后台窗口）。 */
export interface PublishContext {
  readonly storage: StorageService;
  readonly openFanqiePage: () => FanqiePage;
}

export async function getPublishConfig(ctx: PublishContext): Promise<PublishApiConfig> {
  const settings = await ctx.storage.getSettings();
  return settings.publishing ?? { ...DEFAULT_PUBLISH_CONFIG };
}
