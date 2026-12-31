// 依赖宿主窗口的几项功能（内嵌番茄阅读器、作家后台、番茄发布页、离屏出图）的接口。
// 核心只认这些接口；具体实现由宿主一侧提供并在 createCore 时传入。
import type {
  CreatorPlatformId,
  CreatorPortalAuthStatus,
  FanqieAuthSessionStatus,
  ReaderBounds,
} from '../../shared/types';
import type { FanqiePage } from '../services/publish/fanqieSession';
import type { HtmlToPngRenderer } from '../services/videoDrama/context';

export type { FanqiePage } from '../services/publish/fanqieSession';
export type { HtmlToPngRenderer } from '../services/videoDrama/context';

/** 番茄官网阅读视图，带持久登录态 */
export interface ReaderViewHost {
  /** 只加载番茄官网页面；返回实际加载的地址 */
  open(url: string, bounds: ReaderBounds): Promise<string>;
  resize(bounds: ReaderBounds): void | Promise<void>;
  reload(): void | Promise<void>;
  close(): void | Promise<void>;
  getAuthStatus(): Promise<FanqieAuthSessionStatus>;
  clearAuthSession(): Promise<FanqieAuthSessionStatus>;
  /** 带着阅读器登录态发请求，抓书籍目录用 */
  fetchWithSession(url: string, init?: RequestInit): Promise<Response>;
}

/** 各平台作家后台视图，登录态与阅读器分开保存 */
export interface CreatorPortalHost {
  /** 只加载该平台白名单域名；返回实际加载的地址 */
  open(platform: CreatorPlatformId, bounds: ReaderBounds, url?: string): Promise<string>;
  resize(bounds: ReaderBounds): void | Promise<void>;
  reload(): void | Promise<void>;
  close(): void | Promise<void>;
  getAuthStatus(platform: CreatorPlatformId): Promise<CreatorPortalAuthStatus>;
  getAllAuthStatuses(): Promise<CreatorPortalAuthStatus[]>;
  logout(platform: CreatorPlatformId): Promise<CreatorPortalAuthStatus>;
}

export interface CoreHosts {
  readonly readerView: ReaderViewHost;
  readonly creatorPortal: CreatorPortalHost;
  /** 打开一个用作家后台登录态的番茄发布窗口 */
  readonly openFanqiePage: () => FanqiePage;
  /** 不提供时，本地分镜画面退回 ffmpeg 纯色底图，字幕不烧录 */
  readonly htmlToPng?: HtmlToPngRenderer;
}
