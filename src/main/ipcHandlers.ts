// IPC 注册入口：装配各领域通道，保留原导出（registerIpcHandlers、toSafeResult、IpcHandlerDeps）。
import type { IpcHandlerDeps } from './ipc/deps';
import { registerWorkspaceChannels } from './ipc/channels/workspace';
import { registerWriterChannels } from './ipc/channels/writer';
import { registerTitleChannels } from './ipc/channels/title';
import { registerFanqieChannels } from './ipc/channels/fanqie';
import { registerFusionChannels } from './ipc/channels/fusion';
import { registerDeAiChannels } from './ipc/channels/deai';
import { registerSettingsChannels } from './ipc/channels/settings';
import { registerDesktopChannels } from './ipc/channels/desktop';
import { registerReaderChannels } from './ipc/channels/reader';
import { registerPublishChannels } from './ipc/channels/publish';
import { registerCreatorChannels } from './ipc/channels/creator';
import { registerVideoChannels } from './ipc/channels/video';
import { registerProjectChatChannels } from './ipc/channels/projectChat';

export type { IpcHandlerDeps } from './ipc/deps';
export { toSafeResult } from './ipc/safeResult';

export function registerIpcHandlers(deps: IpcHandlerDeps): void {
  registerWorkspaceChannels(deps);
  registerWriterChannels(deps);
  registerTitleChannels(deps);
  registerFanqieChannels(deps);
  registerFusionChannels(deps);
  registerDeAiChannels(deps);
  registerSettingsChannels(deps);
  registerDesktopChannels(deps);
  registerReaderChannels(deps);
  registerPublishChannels(deps);
  registerCreatorChannels(deps);
  registerVideoChannels(deps);
  registerProjectChatChannels(deps);
}
