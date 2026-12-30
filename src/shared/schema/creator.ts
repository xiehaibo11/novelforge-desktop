// 创作者门户契约：平台元信息、门户登录态与打开请求。
import type { ReaderBounds } from './fanqie';

export type CreatorPlatformId =
  | 'fanqie'
  | 'qidian'
  | 'qimao'
  | 'zongheng'
  | 'faloo'
  | 'jjwxc'
  | 'shuqi'
  | '17k';
export type PublishApiConnectorId = 'fanqie' | 'webhook' | 'wordpress' | 'github';
export type PublishActionMode = 'publish' | 'draft' | 'schedule';

export interface CreatorPlatformMeta {
  readonly id: CreatorPlatformId;
  readonly label: string;
  readonly shortLabel: string;
  readonly url: string;
  readonly loginUrl: string;
  readonly qrMethods: readonly string[];
  readonly loginHint: string;
  readonly allowedDomains: readonly string[];
  readonly authCookieDomains: readonly string[];
}

export interface CreatorPortalAuthStatus {
  readonly platform: CreatorPlatformId;
  readonly loggedIn: boolean;
  readonly cookieCount: number;
  readonly currentUrl?: string;
  readonly checkedAt: string;
  readonly summary: string;
}

export interface OpenCreatorPortalRequest {
  readonly platform: CreatorPlatformId;
  readonly url?: string;
  readonly bounds: ReaderBounds;
}
