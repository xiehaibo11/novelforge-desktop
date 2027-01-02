import { Rocket } from 'lucide-react';
import type { Dispatch, ReactElement, SetStateAction } from 'react';
import type { PublishActionMode, PublishApiConfig, PublishApiConnectorId } from '@shared/types';
import { UsedAiSelect } from './FanqiePublishBox';
import type { UsedAiSelectProps } from './FanqiePublishBox';
import type { PublishSubTab } from './types';
import { cn } from '../ui/cn';
import { inputVariants } from '../ui/Input';
import { Button } from '../ui/Button';
import { Spinner } from '../ui/Spinner';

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
        className={cn(inputVariants({ size: 'xs' }), 'w-auto')}
      >
        <option value="fanqie">番茄小说</option>
        <option value="webhook">开放 Webhook / REST API</option>
        <option value="wordpress">WordPress REST API</option>
        <option value="github">GitHub 开源连载仓库</option>
      </select>

      <select
        value={publishMode}
        onChange={(e) => setPublishMode(e.target.value as PublishActionMode)}
        className={cn(inputVariants({ size: 'xs' }), 'w-auto')}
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
          className="accent-accent"
        />
        跳过字数、AI 味和标题检查（待核稿仍拦截）
      </label>

      {!connectorConfigured && (
        <Button
          variant="link"
          size="xs"
          onClick={() => setSubTab(toFanqie ? 'portal' : 'connectors')}
          className="text-warning hover:underline font-medium"
        >
          {toFanqie ? '番茄还没登录 → 去扫码登录' : '尚未填写接口密钥 → 去配置'}
        </Button>
      )}
    </div>

    <Button
      variant="primary"
      size="md"
      onClick={() => void handleApiBatchPublish()}
      disabled={publishingBatch || selectedIds.length === 0 || !connectorConfigured}
      className="font-bold shadow-md shadow-accent/20"
    >
      {publishingBatch ? <Spinner className="w-4 h-4" /> : <Rocket className="w-4 h-4" />}
      {publishingBatch
        ? toFanqie
          ? '正在发布，请看弹出的番茄窗口…'
          : '正在调用开放接口批量发布…'
        : toFanqie
          ? `一键发布到番茄（${selectedIds.length} 章）`
          : `一键 API 发布已选 ${selectedIds.length} 章`}
    </Button>
  </div>
  );
}
