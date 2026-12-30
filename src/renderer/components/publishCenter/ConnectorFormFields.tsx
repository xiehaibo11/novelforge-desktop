import type { Dispatch, ReactElement, SetStateAction } from 'react';
import type { PublishApiConfig } from '@shared/types';

export interface ConnectorFormFieldsProps {
  readonly pubConfig: PublishApiConfig;
  readonly setPubConfig: Dispatch<SetStateAction<PublishApiConfig>>;
  readonly showSecret: boolean;
}

export function ConnectorFormFields({
  pubConfig,
  setPubConfig,
  showSecret,
}: ConnectorFormFieldsProps): ReactElement {
  return (
    <>
      {pubConfig.activeConnector === 'fanqie' && (
        <p className="p-3 rounded-xl bg-panel/60 border border-border text-xs text-slate-300 leading-relaxed">
          先到「各大平台扫码登录」登录番茄作家，并在番茄建好同名的书。发布时会弹出番茄窗口，自动按章号顺序填稿、检测、提交；想停就关掉那个窗口。
        </p>
      )}

      {pubConfig.activeConnector === 'webhook' && (
        <div className="space-y-3 text-xs">
          <div>
            <label className="block text-slate-300 font-medium mb-1">
              发布接收 Endpoint URL（HTTP / HTTPS POST）
            </label>
            <input
              type="url"
              value={pubConfig.webhookUrl}
              onChange={(e) =>
                setPubConfig((prev) => ({ ...prev, webhookUrl: e.target.value }))
              }
              placeholder="例如：https://your-novel-site.com/api/chapters 或 http://127.0.0.1:8787/publish"
              className="w-full px-3 py-2 rounded-xl bg-panel border border-border text-slate-100 font-mono"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div>
              <label className="block text-slate-300 font-medium mb-1">鉴权 Header 名称</label>
              <input
                type="text"
                value={pubConfig.webhookAuthHeader}
                onChange={(e) =>
                  setPubConfig((prev) => ({ ...prev, webhookAuthHeader: e.target.value }))
                }
                placeholder="Authorization"
                className="w-full px-3 py-2 rounded-xl bg-panel border border-border text-slate-100 font-mono"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-slate-300 font-medium mb-1">
                Bearer Token / API 密钥（选填）
              </label>
              <input
                type={showSecret ? 'text' : 'password'}
                value={pubConfig.webhookToken}
                onChange={(e) =>
                  setPubConfig((prev) => ({ ...prev, webhookToken: e.target.value }))
                }
                placeholder="填入服务端校验令牌，自动加密保存"
                className="w-full px-3 py-2 rounded-xl bg-panel border border-border text-slate-100 font-mono"
              />
            </div>
          </div>
        </div>
      )}

      {pubConfig.activeConnector === 'wordpress' && (
        <div className="space-y-3 text-xs">
          <div>
            <label className="block text-slate-300 font-medium mb-1">WordPress 站点地址</label>
            <input
              type="url"
              value={pubConfig.wpSiteUrl}
              onChange={(e) =>
                setPubConfig((prev) => ({ ...prev, wpSiteUrl: e.target.value }))
              }
              placeholder="https://my-novel.example.com"
              className="w-full px-3 py-2 rounded-xl bg-panel border border-border text-slate-100 font-mono"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div>
              <label className="block text-slate-300 font-medium mb-1">创作者用户名</label>
              <input
                type="text"
                value={pubConfig.wpUsername}
                onChange={(e) =>
                  setPubConfig((prev) => ({ ...prev, wpUsername: e.target.value }))
                }
                placeholder="admin"
                className="w-full px-3 py-2 rounded-xl bg-panel border border-border text-slate-100"
              />
            </div>
            <div>
              <label className="block text-slate-300 font-medium mb-1">
                Application Password
              </label>
              <input
                type={showSecret ? 'text' : 'password'}
                value={pubConfig.wpAppPassword}
                onChange={(e) =>
                  setPubConfig((prev) => ({ ...prev, wpAppPassword: e.target.value }))
                }
                placeholder="xxxx xxxx xxxx xxxx"
                className="w-full px-3 py-2 rounded-xl bg-panel border border-border text-slate-100 font-mono"
              />
            </div>
            <div>
              <label className="block text-slate-300 font-medium mb-1">小说分类 ID（选填）</label>
              <input
                type="text"
                value={pubConfig.wpCategoryId}
                onChange={(e) =>
                  setPubConfig((prev) => ({ ...prev, wpCategoryId: e.target.value }))
                }
                placeholder="例如 3"
                className="w-full px-3 py-2 rounded-xl bg-panel border border-border text-slate-100 font-mono"
              />
            </div>
          </div>
        </div>
      )}

      {pubConfig.activeConnector === 'github' && (
        <div className="space-y-3 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div>
              <label className="block text-slate-300 font-medium mb-1">GitHub Owner / 用户名</label>
              <input
                type="text"
                value={pubConfig.githubOwner}
                onChange={(e) =>
                  setPubConfig((prev) => ({ ...prev, githubOwner: e.target.value }))
                }
                placeholder="your-github-id"
                className="w-full px-3 py-2 rounded-xl bg-panel border border-border text-slate-100 font-mono"
              />
            </div>
            <div>
              <label className="block text-slate-300 font-medium mb-1">连载仓库名 (Repo)</label>
              <input
                type="text"
                value={pubConfig.githubRepo}
                onChange={(e) =>
                  setPubConfig((prev) => ({ ...prev, githubRepo: e.target.value }))
                }
                placeholder="my-web-novel"
                className="w-full px-3 py-2 rounded-xl bg-panel border border-border text-slate-100 font-mono"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div>
              <label className="block text-slate-300 font-medium mb-1">分支</label>
              <input
                type="text"
                value={pubConfig.githubBranch}
                onChange={(e) =>
                  setPubConfig((prev) => ({ ...prev, githubBranch: e.target.value }))
                }
                placeholder="main"
                className="w-full px-3 py-2 rounded-xl bg-panel border border-border text-slate-100 font-mono"
              />
            </div>
            <div>
              <label className="block text-slate-300 font-medium mb-1">章节目录</label>
              <input
                type="text"
                value={pubConfig.githubDir}
                onChange={(e) =>
                  setPubConfig((prev) => ({ ...prev, githubDir: e.target.value }))
                }
                placeholder="chapters"
                className="w-full px-3 py-2 rounded-xl bg-panel border border-border text-slate-100 font-mono"
              />
            </div>
            <div>
              <label className="block text-slate-300 font-medium mb-1">
                Personal Access Token
              </label>
              <input
                type={showSecret ? 'text' : 'password'}
                value={pubConfig.githubToken}
                onChange={(e) =>
                  setPubConfig((prev) => ({ ...prev, githubToken: e.target.value }))
                }
                placeholder="ghp_... 或 github_pat_..."
                className="w-full px-3 py-2 rounded-xl bg-panel border border-border text-slate-100 font-mono"
              />
            </div>
          </div>
        </div>
      )}
    </>
  );
}
