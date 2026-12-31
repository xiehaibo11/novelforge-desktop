import { Eye, EyeOff, Webhook } from 'lucide-react';
import type { Dispatch, ReactElement, SetStateAction } from 'react';
import type { PublishApiConfig } from '@shared/types';
import { Button } from '../ui/Button';
import { FOCUS_RING } from '../ui/cn';

export interface ConnectorSelectorProps {
  readonly pubConfig: PublishApiConfig;
  readonly setPubConfig: Dispatch<SetStateAction<PublishApiConfig>>;
  readonly showSecret: boolean;
  readonly setShowSecret: Dispatch<SetStateAction<boolean>>;
}

export function ConnectorSelector({
  pubConfig,
  setPubConfig,
  showSecret,
  setShowSecret,
}: ConnectorSelectorProps): ReactElement {
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-border/80">
        <div className="flex items-center gap-2">
          <Webhook className="w-4 h-4 text-accent-ink" />
          <h2 className="text-sm font-semibold text-slate-100">
            一键发布到哪里（密钥系统级加密存储）
          </h2>
        </div>
        <Button variant="secondary" size="xs" onClick={() => setShowSecret((prev) => !prev)}>
          {showSecret ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
          {showSecret ? '隐藏密钥' : '显示密钥'}
        </Button>
      </div>

      {/* Connector Selector Pills */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        {(
          [
            {
              id: 'fanqie',
              title: '番茄小说',
              desc: '用扫码登录的番茄作家账号自动填稿、检测并提交，不用填密钥',
            },
            {
              id: 'webhook',
              title: '通用 Webhook / REST',
              desc: '对接自建书站、开源 CMS 或本地开源发布桥接服务',
            },
            {
              id: 'wordpress',
              title: 'WordPress REST API',
              desc: '全球通用开源内容站标准，支持立即/草稿/定时发布',
            },
            {
              id: 'github',
              title: 'GitHub 开源连载仓库',
              desc: '自动提交 Markdown 章节，驱动 GitBook/VitePress 书站',
            },
          ] as const
        ).map((item) => {
          const active = pubConfig.activeConnector === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() =>
                setPubConfig((prev) => ({ ...prev, activeConnector: item.id }))
              }
              aria-pressed={active}
              className={`p-3 rounded-xl border text-left transition-all ${
                active
                  ? 'bg-accent/15 border-accent/60 shadow-sm'
                  : 'bg-panel/60 border-border hover:border-slate-500'
              } ${FOCUS_RING}`}
            >
              <div className="text-xs font-bold text-slate-100">{item.title}</div>
              <div className="text-[11px] text-slate-400 mt-1 leading-relaxed">
                {item.desc}
              </div>
            </button>
          );
        })}
      </div>
    </>
  );
}
