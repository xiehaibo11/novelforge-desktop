import fs from 'node:fs/promises';
import path from 'node:path';
import type { CliAuthProvider, CliProviderAuthStatus } from '../../../shared/types';
import { isRecord } from './utils';
import { resolveCliBinary, runCliProcess } from './cliProcess';
import {
  LEGACY_GEMINI_INDIVIDUAL_RETIRED_HINT,
  clearGeminiOAuthSelectedType,
  ensureGeminiOAuthPersonalSetting,
  getGeminiConfigDir,
  isLegacyGeminiIndividualRetiredError,
} from './geminiOAuth';
import { hasGoogleCloudProjectEnv } from './agyCli';
import { getCliProviderAuthStatus } from './cliAuthStatus';

export async function loginCliProvider(provider: CliAuthProvider): Promise<CliProviderAuthStatus> {
  if (provider === 'gemini-oauth') {
    let fallbackBrowserOpened = false;
    let collectedOut = '';

    const tryFallbackOpenGoogleAuth = async (url: string): Promise<void> => {
      if (fallbackBrowserOpened) return;
      try {
        const parsed = new URL(url);
        if (parsed.protocol !== 'https:' || parsed.hostname !== 'accounts.google.com') {
          return;
        }
        fallbackBrowserOpened = true;
        if (typeof process !== 'undefined' && typeof process.versions?.electron === 'string') {
          const mod: unknown = await import('electron');
          if (isRecord(mod) && isRecord(mod.shell) && typeof mod.shell.openExternal === 'function') {
            await (mod.shell.openExternal as (target: string) => Promise<void>)(parsed.toString());
          }
        }
      } catch {
        // Ignore fallback open errors
      }
    };

    const agyPath = await resolveCliBinary('agy');
    if (agyPath) {
      const result = await runCliProcess(agyPath, ['login'], {
        timeoutMs: 120000,
        stripEnvKeys: ['CI', 'NO_BROWSER', 'GEMINI_API_KEY', 'GOOGLE_API_KEY'],
        onOutputChunk: (chunk: string) => {
          collectedOut += chunk;
          if (/Failed to open browser|open.*browser/i.test(collectedOut)) {
            const urlMatch = /https:\/\/accounts\.google\.com\/o\/oauth2\/[^\s]+/i.exec(collectedOut);
            if (urlMatch && urlMatch[0]) {
              void tryFallbackOpenGoogleAuth(urlMatch[0]);
            }
          }
        },
      });
      if (result.timedOut) {
        throw new Error('等待 Google 浏览器授权登录超时（>120秒），请在浏览器完成登录后点击「刷新状态」');
      }
      const status = await getCliProviderAuthStatus(provider);
      if (!status.loggedIn && result.code !== 0) {
        const detail = (result.stderr || result.stdout).trim().slice(0, 240);
        if (detail.length > 0) {
          throw new Error(`Google / Antigravity 会员登录未完成：${detail}`);
        }
      }
      return status;
    }

    const legacyGeminiPath = await resolveCliBinary('gemini');
    if (!legacyGeminiPath || !hasGoogleCloudProjectEnv()) {
      throw new Error(LEGACY_GEMINI_INDIVIDUAL_RETIRED_HINT);
    }

    await ensureGeminiOAuthPersonalSetting();
    const result = await runCliProcess(
      legacyGeminiPath,
      ['--skip-trust', '-o', 'text', '--approval-mode', 'plan', '-p', '只回复OK两个字母'],
      {
        timeoutMs: 120000,
        stripEnvKeys: [
          'CI',
          'NO_BROWSER',
          'GEMINI_API_KEY',
          'GOOGLE_API_KEY',
          'GOOGLE_GENAI_USE_VERTEXAI',
        ],
        autoConfirmPrompts: [{ match: /Do you want to continue\?|\[Y\/n\]/i, reply: 'y\n' }],
        onOutputChunk: (chunk: string) => {
          collectedOut += chunk;
          if (/Failed to open browser/i.test(collectedOut)) {
            const urlMatch = /https:\/\/accounts\.google\.com\/o\/oauth2\/[^\s]+/i.exec(collectedOut);
            if (urlMatch && urlMatch[0]) {
              void tryFallbackOpenGoogleAuth(urlMatch[0]);
            }
          }
        },
      },
    );
    if (result.timedOut) {
      throw new Error('等待 Google 浏览器授权登录超时（>120秒），请在浏览器完成登录后点击「刷新状态」');
    }
    const status = await getCliProviderAuthStatus(provider);
    if (!status.loggedIn && result.code !== 0) {
      const rawDetail = (result.stderr || result.stdout).trim();
      if (isLegacyGeminiIndividualRetiredError(rawDetail)) {
        throw new Error(LEGACY_GEMINI_INDIVIDUAL_RETIRED_HINT);
      }
      const detail = rawDetail.slice(0, 240);
      if (detail.length > 0) {
        throw new Error(`Google 会员登录未完成：${detail}`);
      }
    }
    return status;
  }

  const binaryName = provider === 'claude-code' ? 'claude' : 'codex';
  const binaryPath = await resolveCliBinary(binaryName);
  if (!binaryPath) {
    return getCliProviderAuthStatus(provider);
  }

  const args = provider === 'claude-code' ? ['auth', 'login'] : ['login'];
  const result = await runCliProcess(binaryPath, args, {
    timeoutMs: 120000,
    stripEnvKeys: provider === 'claude-code' ? ['ANTHROPIC_API_KEY'] : ['OPENAI_API_KEY'],
  });
  if (result.timedOut) {
    throw new Error('等待浏览器会员登录超时（>120秒），请在浏览器完成授权后点击「刷新状态」');
  }
  return getCliProviderAuthStatus(provider);
}

export async function logoutCliProvider(provider: CliAuthProvider): Promise<CliProviderAuthStatus> {
  if (provider === 'gemini-oauth') {
    const agyPath = await resolveCliBinary('agy');
    if (agyPath) {
      await runCliProcess(agyPath, ['logout'], { timeoutMs: 15000 }).catch(() => undefined);
      return getCliProviderAuthStatus(provider);
    }

    const dir = getGeminiConfigDir();
    await Promise.all([
      fs.rm(path.join(dir, 'oauth_creds.json'), { force: true }).catch(() => undefined),
      fs.rm(path.join(dir, 'google_accounts.json'), { force: true }).catch(() => undefined),
      clearGeminiOAuthSelectedType(),
    ]);
    return getCliProviderAuthStatus(provider);
  }

  const binaryName = provider === 'claude-code' ? 'claude' : 'codex';
  const binaryPath = await resolveCliBinary(binaryName);
  if (binaryPath) {
    const args = provider === 'claude-code' ? ['auth', 'logout'] : ['logout'];
    await runCliProcess(binaryPath, args, { timeoutMs: 15000 }).catch(() => undefined);
  }
  return getCliProviderAuthStatus(provider);
}
