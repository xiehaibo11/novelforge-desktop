import type { PublishApiConfig } from '../../../shared/types';
import type { FanqiePage } from './fanqieSession';
import { listFanqieBooks } from './fanqieSession';
import {
  buildGitHubHeaders,
  buildWebhookHeaders,
  buildWpHeaders,
  extractApiErrorDetail,
  fetchJsonWithTimeout,
  isRecord,
  isValidHttpUrl,
} from './publishHttp';

export async function testConnector(
  config: PublishApiConfig,
  openFanqiePage: () => FanqiePage,
): Promise<{ latencyMs: number; target: string; detail: string }> {
  const startedAt = Date.now();
  const connector = config.activeConnector;

  if (connector === 'fanqie') {
    const page = openFanqiePage();
    try {
      const books = await listFanqieBooks(page);
      return {
        latencyMs: Math.max(1, Date.now() - startedAt),
        target: '番茄作家后台',
        detail: `番茄已登录，账号里有 ${books.length} 本书：${books.map((b) => `《${b.name}》`).join('、')}`,
      };
    } finally {
      page.close();
    }
  }

  if (connector === 'webhook') {
    const endpoint = config.webhookUrl.trim();
    if (!isValidHttpUrl(endpoint)) {
      throw new Error('请填写有效的 Webhook 发布接口地址（远程地址必须使用 https://）');
    }
    const res = await fetchJsonWithTimeout(
      endpoint,
      {
        method: 'POST',
        headers: buildWebhookHeaders(config),
        body: JSON.stringify({
          event: 'publish.ping',
          source: 'NovelForge Desktop',
          timestamp: new Date().toISOString(),
        }),
      },
      [config.webhookToken],
    );
    if (!res.ok) {
      throw new Error(`Webhook 连通性测试失败：${extractApiErrorDetail(res.parsed, res.status, res.rawText)}`);
    }
    return {
      latencyMs: Math.max(1, Date.now() - startedAt),
      target: endpoint,
      detail: `HTTP ${res.status} 响应正常，可直接一键发布章节`,
    };
  }

  if (connector === 'wordpress') {
    const siteUrl = config.wpSiteUrl.trim().replace(/\/+$/, '');
    if (!isValidHttpUrl(siteUrl)) {
      throw new Error('请填写有效的 WordPress 站点地址（远程站点必须使用 https://，例如 https://novel.example.com）');
    }
    if (!config.wpUsername.trim() || !config.wpAppPassword.trim()) {
      throw new Error('请填写 WordPress 用户名和应用程序密码（Application Password）');
    }
    const endpoint = `${siteUrl}/wp-json/wp/v2/users/me`;
    const res = await fetchJsonWithTimeout(
      endpoint,
      {
        method: 'GET',
        headers: buildWpHeaders(config),
      },
      [config.wpAppPassword],
    );
    if (!res.ok) {
      throw new Error(`WordPress 认证失败：${extractApiErrorDetail(res.parsed, res.status, res.rawText)}`);
    }
    const displayName =
      isRecord(res.parsed) && typeof res.parsed.name === 'string'
        ? res.parsed.name
        : config.wpUsername;
    return {
      latencyMs: Math.max(1, Date.now() - startedAt),
      target: siteUrl,
      detail: `已认证 WordPress 创作者账号「${displayName}」，REST API 就绪`,
    };
  }

  // github
  const owner = config.githubOwner.trim();
  const repo = config.githubRepo.trim();
  if (!owner || !repo || !config.githubToken.trim()) {
    throw new Error('请完整填写 GitHub Owner、仓库名和 Personal Access Token');
  }
  const endpoint = `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`;
  const res = await fetchJsonWithTimeout(
    endpoint,
    {
      method: 'GET',
      headers: buildGitHubHeaders(config),
    },
    [config.githubToken],
  );
  if (!res.ok) {
    throw new Error(`GitHub 仓库访问失败：${extractApiErrorDetail(res.parsed, res.status, res.rawText)}`);
  }
  const fullName =
    isRecord(res.parsed) && typeof res.parsed.full_name === 'string'
      ? res.parsed.full_name
      : `${owner}/${repo}`;
  return {
    latencyMs: Math.max(1, Date.now() - startedAt),
    target: `https://github.com/${fullName}`,
    detail: `已连通 GitHub 仓库 ${fullName}（分支 ${config.githubBranch || 'main'}）`,
  };
}
