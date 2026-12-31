import type { Dispatch, ReactElement, SetStateAction } from 'react';
import type { PublishApiConfig } from '@shared/types';
import { Field } from '../ui/Field';
import { Input } from '../ui/Input';

export interface ConnectorFormFieldsProps {
  readonly pubConfig: PublishApiConfig;
  readonly setPubConfig: Dispatch<SetStateAction<PublishApiConfig>>;
  readonly showSecret: boolean;
}

/** 每个接口一组输入框；密码类字段随「显示密钥」切换明文 */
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
          <Field label="发布接收 Endpoint URL（HTTP / HTTPS POST）">
            <Input
              size="sm"
              type="url"
              className="py-2 rounded-xl font-mono"
              value={pubConfig.webhookUrl}
              onChange={(e) => setPubConfig((prev) => ({ ...prev, webhookUrl: e.target.value }))}
              placeholder="例如：https://your-novel-site.com/api/chapters 或 http://127.0.0.1:8787/publish"
            />
          </Field>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <Field label="鉴权 Header 名称">
              <Input
                size="sm"
                className="py-2 rounded-xl font-mono"
                value={pubConfig.webhookAuthHeader}
                onChange={(e) => setPubConfig((prev) => ({ ...prev, webhookAuthHeader: e.target.value }))}
                placeholder="Authorization"
              />
            </Field>
            <Field label="Bearer Token / API 密钥（选填）" className="sm:col-span-2">
              <Input
                size="sm"
                type={showSecret ? 'text' : 'password'}
                className="py-2 rounded-xl font-mono"
                value={pubConfig.webhookToken}
                onChange={(e) => setPubConfig((prev) => ({ ...prev, webhookToken: e.target.value }))}
                placeholder="填入服务端校验令牌，自动加密保存"
              />
            </Field>
          </div>
        </div>
      )}

      {pubConfig.activeConnector === 'wordpress' && (
        <div className="space-y-3 text-xs">
          <Field label="WordPress 站点地址">
            <Input
              size="sm"
              type="url"
              className="py-2 rounded-xl font-mono"
              value={pubConfig.wpSiteUrl}
              onChange={(e) => setPubConfig((prev) => ({ ...prev, wpSiteUrl: e.target.value }))}
              placeholder="https://my-novel.example.com"
            />
          </Field>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <Field label="创作者用户名">
              <Input
                size="sm"
                className="py-2 rounded-xl"
                value={pubConfig.wpUsername}
                onChange={(e) => setPubConfig((prev) => ({ ...prev, wpUsername: e.target.value }))}
                placeholder="admin"
              />
            </Field>
            <Field label="Application Password">
              <Input
                size="sm"
                type={showSecret ? 'text' : 'password'}
                className="py-2 rounded-xl font-mono"
                value={pubConfig.wpAppPassword}
                onChange={(e) => setPubConfig((prev) => ({ ...prev, wpAppPassword: e.target.value }))}
                placeholder="xxxx xxxx xxxx xxxx"
              />
            </Field>
            <Field label="小说分类 ID（选填）">
              <Input
                size="sm"
                className="py-2 rounded-xl font-mono"
                value={pubConfig.wpCategoryId}
                onChange={(e) => setPubConfig((prev) => ({ ...prev, wpCategoryId: e.target.value }))}
                placeholder="例如 3"
              />
            </Field>
          </div>
        </div>
      )}

      {pubConfig.activeConnector === 'github' && (
        <div className="space-y-3 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <Field label="GitHub Owner / 用户名">
              <Input
                size="sm"
                className="py-2 rounded-xl font-mono"
                value={pubConfig.githubOwner}
                onChange={(e) => setPubConfig((prev) => ({ ...prev, githubOwner: e.target.value }))}
                placeholder="your-github-id"
              />
            </Field>
            <Field label="连载仓库名 (Repo)">
              <Input
                size="sm"
                className="py-2 rounded-xl font-mono"
                value={pubConfig.githubRepo}
                onChange={(e) => setPubConfig((prev) => ({ ...prev, githubRepo: e.target.value }))}
                placeholder="my-web-novel"
              />
            </Field>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <Field label="分支">
              <Input
                size="sm"
                className="py-2 rounded-xl font-mono"
                value={pubConfig.githubBranch}
                onChange={(e) => setPubConfig((prev) => ({ ...prev, githubBranch: e.target.value }))}
                placeholder="main"
              />
            </Field>
            <Field label="章节目录">
              <Input
                size="sm"
                className="py-2 rounded-xl font-mono"
                value={pubConfig.githubDir}
                onChange={(e) => setPubConfig((prev) => ({ ...prev, githubDir: e.target.value }))}
                placeholder="chapters"
              />
            </Field>
            <Field label="Personal Access Token">
              <Input
                size="sm"
                type={showSecret ? 'text' : 'password'}
                className="py-2 rounded-xl font-mono"
                value={pubConfig.githubToken}
                onChange={(e) => setPubConfig((prev) => ({ ...prev, githubToken: e.target.value }))}
                placeholder="ghp_... 或 github_pat_..."
              />
            </Field>
          </div>
        </div>
      )}
    </>
  );
}
