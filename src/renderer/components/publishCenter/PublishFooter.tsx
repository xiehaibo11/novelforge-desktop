import { Loader2, Rocket } from 'lucide-react';
import type { Dispatch, ReactElement, SetStateAction } from 'react';
import type { PublishActionMode, PublishApiConfig, PublishApiConnectorId } from '@shared/types';
import { UsedAiSelect } from './FanqiePublishBox';
import type { UsedAiSelectProps } from './FanqiePublishBox';
import type { PublishSubTab } from './types';

export interface PublishFooterProps extends UsedAiSelectProps {
  readonly bypassGate: boolean;
  readonly setBypassGate: Dispatch<SetStateAction<boolean>>;
  readonly connectorConfigured: boolean;
  readonly handleApiBatchPublish: () => Promise<void>;
  readonly pubConfig: PublishApiConfig;
  readonly setPubConfig: Dispatch<SetStateAction<PublishApiConfig>>;
  readonly publishMode: PublishActionMode;
  readonly setPublishMode: Dispatch<SetStateAction<PublishActionMode>>;
  readonly publishingBatch: boolean;
  readonly selectedIds: string[];
  readonly setSubTab: Dispatch<SetStateAction<PublishSubTab>>;
}

export function PublishFooter({
  bypassGate,
  setBypassGate,
  connectorConfigured,
  handleApiBatchPublish,
  pubConfig,
  setPubConfig,
  publishMode,
  setPublishMode,
  publishingBatch,
  selectedIds,
  setSubTab,
  usedAi,
  setUsedAi,
}: PublishFooterProps): ReactElement {
  const toFanqie = pubConfig.activeConnector === 'fanqie';
  return (
  <div className="pt-3 border-t border-border/80 flex flex-wrap items-center justify-between gap-3">
    <div className="flex flex-wrap items-center gap-2.5 text-xs">
      <span className="text-slate-400">发到：</span>
      <select
        value={pubConfig.activeConnector}
        onChange={(e) =>
          setPubConfig((prev) => ({
            ...prev,
            activeConnector: e.target.value as PublishApiConnectorId,
          }))
        }
        className="px-2.5 py-1.5 rounded-lg bg-panel border border-border text-slate-100"
      >
        <option value="fanqie">番茄小说</option>
        <option value="webhook">开放 Webhook / REST API</option>
        <option value="wordpress">WordPress REST API</option>
        <option value="github">GitHub 开源连载仓库</option>
      </select>

      <select
        value={publishMode}
        onChange={(e) => setPublishMode(e.target.value as PublishActionMode)}
        className="px-2.5 py-1.5 rounded-lg bg-panel border border-border text-slate-100"
      >
        <option value="publish">立即发布</option>
        <option value="schedule" disabled={toFanqie}>
          {toFanqie ? '定时发（番茄暂不支持）' : '按章节排期定时发'}
        </option>
        <option value="draft">先推送到草稿箱</option>
      </select>

      {toFanqie && <UsedAiSelect usedAi={usedAi} setUsedAi={setUsedAi} />}

      <label className="inline-flex items-center gap-1.5 text-slate-400 cursor-pointer">
        <input
          type="checkbox"
          checked={bypassGate}
          onChange={(e) => setBypassGate(e.target.checked)}
          className="accent-orange-500"
        />
        跳过字数门禁
      </label>

      {!connectorConfigured && (
        <button
          type="button"
          onClick={() => setSubTab(toFanqie ? 'portal' : 'connectors')}
          className="text-amber-300 hover:underline font-medium"
        >
          {toFanqie ? '番茄还没登录 → 去扫码登录' : '尚未填写接口密钥 → 去配置'}
        </button>
      )}
    </div>

    <button
      type="button"
      onClick={() => void handleApiBatchPublish()}
      disabled={publishingBatch || selectedIds.length === 0 || !connectorConfigured}
      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-accent hover:bg-orange-500 text-white shadow-md shadow-accent/20 transition-all disabled:opacity-45"
    >
      {publishingBatch ? (
        <Loader2 className="w-4 h-4 animate-spin" />
      ) : (
        <Rocket className="w-4 h-4" />
      )}
      {publishingBatch
        ? toFanqie
          ? '正在发布，请看弹出的番茄窗口…'
          : '正在调用开放接口批量发布…'
        : toFanqie
          ? `一键发布到番茄（${selectedIds.length} 章）`
          : `一键 API 发布已选 ${selectedIds.length} 章`}
    </button>
  </div>
  );
}
