// 发布中心默认值：发布 API 配置与批量上限。
import type { PublishApiConfig } from '../types';

/** 单次批量发布章节上限（长篇连载默认全选待发队列，覆盖数百章存稿场景） */
export const MAX_PUBLISH_BATCH = 500;

export const DEFAULT_PUBLISH_CONFIG: PublishApiConfig = {
  activeConnector: 'fanqie',
  webhookUrl: '',
  webhookAuthHeader: 'Authorization',
  webhookToken: '',
  wpSiteUrl: '',
  wpUsername: '',
  wpAppPassword: '',
  wpCategoryId: '',
  githubOwner: '',
  githubRepo: '',
  githubBranch: 'main',
  githubDir: 'chapters',
  githubToken: '',
  defaultMode: 'publish',
  minWordCountGate: 2000,
  maxAiScoreGate: 55,
  autoCleanFormat: true,
  indentParagraphs: false,
  defaultAuthorNote: '感谢各位大佬追读支持！求书架、求催更、求五星好评，明日继续爆更 4000 字！',
};
