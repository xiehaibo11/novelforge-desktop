import type { CliAuthProvider, CliProviderAuthStatus } from '../../../shared/types';
import { isRecord } from './utils';
import { resolveCliBinary, runCliProcess } from './cliProcess';
import { LEGACY_GEMINI_INDIVIDUAL_RETIRED_HINT, readGeminiOAuthSessionState } from './geminiOAuth';
import { hasGoogleCloudProjectEnv, parseAgyLoginStatus } from './agyCli';

export async function getCliProviderAuthStatus(
  provider: CliAuthProvider,
): Promise<CliProviderAuthStatus> {
  const checkedAt = new Date().toISOString();

  if (provider === 'gemini-oauth') {
    const agyPath = await resolveCliBinary('agy');
    if (agyPath) {
      let agyVersion: string | undefined;
      try {
        const verRes = await runCliProcess(agyPath, ['--version'], { timeoutMs: 5000 });
        const firstLine = (verRes.stdout || verRes.stderr).trim().split('\n')[0]?.trim();
        if (firstLine) {
          agyVersion = `agy ${firstLine.slice(0, 40)}`;
        }
      } catch {
        // ignore version failure
      }

      try {
        const statusRes = await runCliProcess(agyPath, ['login', '--status'], {
          timeoutMs: 8000,
          stripEnvKeys: ['GEMINI_API_KEY', 'GOOGLE_API_KEY'],
        });
        const combined = `${statusRes.stdout}\n${statusRes.stderr}`.trim();
        const parsed = parseAgyLoginStatus(combined);
        if (statusRes.code === 0 && parsed.signedIn) {
          const accountLabel = parsed.accountLabel || 'Google 个人账号';
          return {
            provider,
            installed: true,
            loggedIn: true,
            binaryPath: agyPath,
            ...(agyVersion ? { version: agyVersion } : {}),
            accountLabel,
            subscriptionType: 'Google 账号 (Antigravity)',
            summary: `已登录 Google 会员账号（${accountLabel} · Antigravity CLI），免 API Key 直接可用`,
            checkedAt,
          };
        }
      } catch {
        // fall through to not logged in
      }

      return {
        provider,
        installed: true,
        loggedIn: false,
        binaryPath: agyPath,
        ...(agyVersion ? { version: agyVersion } : {}),
        summary:
          '已检测到本机 Google Antigravity CLI (agy)，尚未登录谷歌账号，点击右侧「一键浏览器登录会员」即可授权',
        checkedAt,
      };
    }

    const legacyGeminiPath = await resolveCliBinary('gemini');
    if (legacyGeminiPath && hasGoogleCloudProjectEnv()) {
      let legacyVersion: string | undefined;
      try {
        const verRes = await runCliProcess(legacyGeminiPath, ['--version'], { timeoutMs: 5000 });
        const firstLine = (verRes.stdout || verRes.stderr).trim().split('\n')[0]?.trim();
        if (firstLine) {
          legacyVersion = `gemini ${firstLine.slice(0, 40)}`;
        }
      } catch {
        // ignore
      }
      const state = await readGeminiOAuthSessionState();
      const loggedIn = Boolean(state.activeEmail || (state.hasCredFile && state.hasAuthSetting));
      if (loggedIn) {
        const accountLabel = state.activeEmail || 'Google Cloud 企业账号';
        return {
          provider,
          installed: true,
          loggedIn: true,
          binaryPath: legacyGeminiPath,
          ...(legacyVersion ? { version: legacyVersion } : {}),
          accountLabel,
          subscriptionType: 'Google Cloud 企业账号',
          summary: `已登录 Google Cloud 企业账号（${accountLabel}），免 API Key 直接可用`,
          checkedAt,
        };
      }
      return {
        provider,
        installed: true,
        loggedIn: false,
        binaryPath: legacyGeminiPath,
        ...(legacyVersion ? { version: legacyVersion } : {}),
        summary:
          '已检测到 Google Cloud 企业版 Gemini CLI，点击右侧「一键浏览器登录会员」完成授权',
        checkedAt,
      };
    }

    return {
      provider,
      installed: false,
      loggedIn: false,
      summary: LEGACY_GEMINI_INDIVIDUAL_RETIRED_HINT,
      checkedAt,
    };
  }

  const binaryName = provider === 'claude-code' ? 'claude' : 'codex';
  const binaryPath = await resolveCliBinary(binaryName);

  if (!binaryPath) {
    return {
      provider,
      installed: false,
      loggedIn: false,
      summary:
        provider === 'claude-code'
          ? '未检测到本机 Claude Code CLI（请先运行 npm i -g @anthropic-ai/claude-code）'
          : '未检测到本机 OpenAI Codex CLI（请先运行 npm i -g @openai/codex）',
      checkedAt,
    };
  }

  let version: string | undefined;
  try {
    const verRes = await runCliProcess(binaryPath, ['--version'], { timeoutMs: 5000 });
    const firstLine = (verRes.stdout || verRes.stderr).trim().split('\n')[0]?.trim();
    if (firstLine) {
      version = firstLine.slice(0, 48);
    }
  } catch {
    // ignore version failure
  }

  if (provider === 'claude-code') {
    try {
      const statusRes = await runCliProcess(binaryPath, ['auth', 'status'], {
        timeoutMs: 8000,
        stripEnvKeys: ['ANTHROPIC_API_KEY'],
      });
      const raw = statusRes.stdout.trim();
      const parsed = raw ? (JSON.parse(raw) as unknown) : null;
      if (isRecord(parsed) && parsed.loggedIn === true) {
        const sub =
          typeof parsed.subscriptionType === 'string' && parsed.subscriptionType.trim().length > 0
            ? parsed.subscriptionType.trim().toUpperCase()
            : '会员';
        const authMethod = typeof parsed.authMethod === 'string' ? parsed.authMethod : 'claude.ai';
        const accountLabel =
          typeof parsed.email === 'string' && parsed.email.trim().length > 0
            ? parsed.email.trim()
            : authMethod;
        return {
          provider,
          installed: true,
          loggedIn: true,
          binaryPath,
          ...(version ? { version } : {}),
          accountLabel,
          subscriptionType: sub,
          summary: `已登录 Claude ${sub} 会员（${accountLabel}），免 API Key 直接可用`,
          checkedAt,
        };
      }
    } catch {
      // fall through to not logged in
    }
    return {
      provider,
      installed: true,
      loggedIn: false,
      binaryPath,
      ...(version ? { version } : {}),
      summary: '已检测到 Claude Code CLI，但尚未登录会员账号，点击下方按钮一键授权登录',
      checkedAt,
    };
  }

  // OpenAI Codex CLI
  try {
    const statusRes = await runCliProcess(binaryPath, ['login', 'status'], {
      timeoutMs: 8000,
      stripEnvKeys: ['OPENAI_API_KEY'],
    });
    const combined = `${statusRes.stdout}\n${statusRes.stderr}`.trim();
    // 先排除 "Not logged in"，否则会被 /logged in/ 误判为已登录
    const loggedIn = statusRes.code === 0 && /logged in/i.test(combined) && !/not\s+logged in/i.test(combined);
    if (loggedIn) {
      const isChatGpt = /chatgpt/i.test(combined);
      const subLabel = isChatGpt ? 'ChatGPT 会员' : 'OpenAI 账号';
      return {
        provider,
        installed: true,
        loggedIn: true,
        binaryPath,
        ...(version ? { version } : {}),
        accountLabel: combined.split('\n')[0]?.trim() || subLabel,
        subscriptionType: subLabel,
        summary: `已登录 ${subLabel}（${combined.split('\n')[0]?.trim() || 'Codex'}），免 API Key 直接可用`,
        checkedAt,
      };
    }
  } catch {
    // fall through
  }

  return {
    provider,
    installed: true,
    loggedIn: false,
    binaryPath,
    ...(version ? { version } : {}),
    summary: '已检测到 OpenAI Codex CLI，但尚未登录 ChatGPT 会员，点击下方按钮一键授权登录',
    checkedAt,
  };
}
