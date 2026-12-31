// IPC 注册依赖：各领域服务，以及由宿主提供的窗口类功能。

import type { CreatorPortalHost, ReaderViewHost } from '../platform/hosts';
import type { DeAiService } from '../services/deAiService';
import type { FanqieService } from '../services/fanqieService';
import type { FusionService } from '../services/fusionService';
import type { ProjectAgentService } from '../services/projectAgentService';
import type { PublishService } from '../services/publishService';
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
  readonly readerView: ReaderViewHost;
  readonly creatorPortal: CreatorPortalHost;
  readonly publish: PublishService;
  readonly videoDrama: VideoDramaService;
  readonly titleCheck: TitleCheckService;
  readonly projectAgent: ProjectAgentService;
}
