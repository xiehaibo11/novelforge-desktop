import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { writeJsonAtomic } from '../storage/envelope';
import { isRecord } from './utils';

export function getGeminiConfigDir(): string {
  return path.join(os.homedir(), '.gemini');
}

export function isEnoentError(err: unknown): boolean {
  return err instanceof Error && 'code' in err && (err as NodeJS.ErrnoException).code === 'ENOENT';
}

export async function ensureGeminiOAuthPersonalSetting(): Promise<void> {
  const dir = getGeminiConfigDir();
  const settingsPath = path.join(dir, 'settings.json');
  await fs.mkdir(dir, { recursive: true });
  let existing: Record<string, unknown> = {};
  try {
    const raw = await fs.readFile(settingsPath, 'utf8');
    if (raw.trim().length > 0) {
      const parsed: unknown = JSON.parse(raw);
      if (!isRecord(parsed)) {
        throw new Error('~/.gemini/settings.json 顶层不是有效 JSON 对象，为保护你的原配置已中止自动修改');
      }
      existing = { ...parsed };
    }
  } catch (err: unknown) {
    if (!isEnoentError(err)) {
      throw new Error(
        err instanceof Error
          ? `读取 ~/.gemini/settings.json 失败（为避免覆盖原有配置已中止）：${err.message}`
          : '读取 ~/.gemini/settings.json 失败，请检查该文件格式后再试',
      );
    }
  }
  const existingSecurity = isRecord(existing.security) ? existing.security : {};
  const existingAuth = isRecord(existingSecurity.auth) ? existingSecurity.auth : {};
  if (existingAuth.selectedType === 'oauth-personal') {
    return;
  }
  const updated: Record<string, unknown> = {
    ...existing,
    security: {
      ...existingSecurity,
      auth: {
        ...existingAuth,
        selectedType: 'oauth-personal',
      },
    },
  };
  await writeJsonAtomic(settingsPath, updated);
}

export async function clearGeminiOAuthSelectedType(): Promise<void> {
  const settingsPath = path.join(getGeminiConfigDir(), 'settings.json');
  try {
    const raw = await fs.readFile(settingsPath, 'utf8');
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed) || !isRecord(parsed.security) || !isRecord(parsed.security.auth)) {
      return;
    }
    if (parsed.security.auth.selectedType !== 'oauth-personal') {
      return;
    }
    const nextAuth: Record<string, unknown> = { ...parsed.security.auth };
    delete nextAuth.selectedType;
    const updated: Record<string, unknown> = {
      ...parsed,
      security: {
        ...parsed.security,
        auth: nextAuth,
      },
    };
    await writeJsonAtomic(settingsPath, updated);
  } catch {
    // 若不存在或用户手写非标准 JSON，绝不强行覆盖
  }
}

export async function readGeminiOAuthSessionState(): Promise<{
  readonly hasAuthSetting: boolean;
  readonly hasCredFile: boolean;
  readonly activeEmail?: string;
}> {
  const dir = getGeminiConfigDir();
  let hasAuthSetting = false;
  let hasCredFile = false;
  let activeEmail: string | undefined;

  try {
    const raw = await fs.readFile(path.join(dir, 'settings.json'), 'utf8');
    const parsed: unknown = JSON.parse(raw);
    if (isRecord(parsed)) {
      const legacyType = parsed.selectedAuthType;
      const nestedType =
        isRecord(parsed.security) && isRecord(parsed.security.auth)
          ? parsed.security.auth.selectedType
          : undefined;
      hasAuthSetting = legacyType === 'oauth-personal' || nestedType === 'oauth-personal';
    }
  } catch {
    // ignore
  }

  try {
    await fs.access(path.join(dir, 'oauth_creds.json'));
    hasCredFile = true;
  } catch {
    hasCredFile = false;
  }

  try {
    const rawAcc = await fs.readFile(path.join(dir, 'google_accounts.json'), 'utf8');
    const parsedAcc: unknown = JSON.parse(rawAcc);
    if (
      isRecord(parsedAcc) &&
      typeof parsedAcc.active === 'string' &&
      parsedAcc.active.trim().length > 0
    ) {
      activeEmail = parsedAcc.active.trim();
    }
  } catch {
    // ignore
  }

  return {
    hasAuthSetting,
    hasCredFile,
    ...(activeEmail ? { activeEmail } : {}),
  };
}

export const LEGACY_GEMINI_INDIVIDUAL_RETIRED_HINT =
  'Google 已停止个人账号在旧版 gemini CLI（Gemini Code Assist for individuals）中的登录，并官方迁移至 Antigravity CLI（agy · https://antigravity.google）。请安装并登录官方 agy CLI 以免 Key 使用 Google 会员，或切换下方「Gemini API」填写密钥（企业/GCP 账号请配置 GOOGLE_CLOUD_PROJECT 环境变量）。';

export function isLegacyGeminiIndividualRetiredError(detail: string): boolean {
  return (
    /no longer supported for Gemini Code Assist for individuals/i.test(detail) ||
    /migrate\s+to\s+the\s+Antigravity\s+suite/i.test(detail)
  );
}
