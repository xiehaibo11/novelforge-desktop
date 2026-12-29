// IPC 注册依赖：服务实例与窗口获取函数。

import { BrowserWindow } from 'electron';
import type { CreatorPortalService } from '../services/creatorPortalService';
import type { DeAiService } from '../services/deAiService';
import type { FanqieService } from '../services/fanqieService';
import type { FusionService } from '../services/fusionService';
import type { ProjectAgentService } from '../services/projectAgentService';
import type { PublishService } from '../services/publishService';
import type { ReaderViewService } from '../services/readerViewService';
import type { StorageService } from '../services/storageService';
import type { TitleCheckService } from '../services/titleCheckService';
import type { VideoDramaService } from '../services/videoDramaService';
import type { WriterService } from '../services/writerService';

export interface IpcHandlerDeps {
  readonly storage: StorageService;
  readonly fanqie: FanqieService;
  readonly fusion: FusionService;
  readonly deAi: DeAiService;
  readonly writer: WriterService;
  readonly readerView: ReaderViewService;
  readonly creatorPortal: CreatorPortalService;
  readonly publish: PublishService;
  readonly videoDrama: VideoDramaService;
  readonly titleCheck: TitleCheckService;
  readonly projectAgent: ProjectAgentService;
  readonly getMainWindow: () => BrowserWindow | null;
}
