// 发布中心默认值：发布 API 配置。
import type { PublishApiConfig } from '../types';

export const DEFAULT_PUBLISH_CONFIG: PublishApiConfig = {
  activeConnector: 'webhook',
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
