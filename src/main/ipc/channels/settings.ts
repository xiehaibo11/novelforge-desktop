// IPC 通道：设置保存、LLM 连通性与 CLI 会员登录。

import { IPC_CHANNELS } from '../../../shared/ipc';
import type { AppSettings, CliProviderAuthStatus, ProviderModelList } from '../../../shared/types';
import { getCliProviderAuthStatus, isCliAuthPreset, listProviderModels, loginCliProvider, logoutCliProvider, testLlmConfig } from '../../services/llmClient';
import { syncMainSkillSettings } from '../../services/writer/skillBlock';
import { CLI_AUTH_PROVIDERS } from '../allowlists';
import type { IpcHandlerDeps } from '../deps';
import { isOneOf } from '../guards';
import { registerChannel } from '../registerChannel';
import { toSafeResult, validationError } from '../safeResult';
import { isValidHttpUrl } from '../validators/desktop';
import { parseAppSettings } from '../validators/settings';

export function registerSettingsChannels(deps: IpcHandlerDeps): void {
  const { storage } = deps;
  registerChannel<AppSettings>(IPC_CHANNELS.SETTINGS_SAVE, async (_event, rawSettings) => {
    const settings = parseAppSettings(rawSettings);
    if (!settings) {
      return validationError('应用设置格式无效，请检查数值范围与字段完整性');
    }
    return toSafeResult(
      async () => {
        const saved = await storage.saveSettings(settings);
        syncMainSkillSettings(saved.skills);
        return saved;
      },
      'SETTINGS_SAVE_ERROR',
      [
        settings.llm.apiKey,
        settings.publishing?.webhookToken ?? '',
        settings.publishing?.wpAppPassword ?? '',
        settings.publishing?.githubToken ?? '',
      ],
    );
  });

  registerChannel<{ latencyMs: number; model: string; preview: string }>(
    IPC_CHANNELS.SETTINGS_TEST_LLM,
    async (_event, rawSettings) => {
      const settings = parseAppSettings(rawSettings);
      if (!settings) {
        return validationError('模型设置格式无效');
      }
      if (!isCliAuthPreset(settings.llm.providerPreset)) {
        if (!isValidHttpUrl(settings.llm.baseUrl)) {
          return validationError('模型 API Base URL 无效，仅支持 http:// 或 https:// 地址');
        }
        if (settings.llm.model.length === 0) {
          return validationError('请填写模型名称后再测试连通性');
        }
      }
      return toSafeResult(
        () => testLlmConfig(settings.llm),
        'LLM_TEST_ERROR',
        [settings.llm.apiKey],
      );
    },
  );

  registerChannel<ProviderModelList>(IPC_CHANNELS.LLM_LIST_MODELS, async (_event, rawSettings) => {
    const settings = parseAppSettings(rawSettings);
    if (!settings) {
      return validationError('模型设置格式无效');
    }
    if (!isCliAuthPreset(settings.llm.providerPreset) && !isValidHttpUrl(settings.llm.baseUrl)) {
      return validationError('模型 API Base URL 无效，仅支持 http:// 或 https:// 地址');
    }
    return toSafeResult(() => listProviderModels(settings.llm), 'LLM_LIST_MODELS_ERROR', [settings.llm.apiKey]);
  });

  registerChannel<CliProviderAuthStatus>(
    IPC_CHANNELS.LLM_CLI_AUTH_STATUS,
    async (_event, rawProvider) => {
      if (!isOneOf(rawProvider, CLI_AUTH_PROVIDERS)) {
        return validationError('不支持的会员登录提供方');
      }
      return toSafeResult(
        () => getCliProviderAuthStatus(rawProvider),
        'LLM_CLI_AUTH_STATUS_ERROR',
      );
    },
  );

  registerChannel<CliProviderAuthStatus>(
    IPC_CHANNELS.LLM_CLI_AUTH_LOGIN,
    async (_event, rawProvider) => {
      if (!isOneOf(rawProvider, CLI_AUTH_PROVIDERS)) {
        return validationError('不支持的会员登录提供方');
      }
      return toSafeResult(
        () => loginCliProvider(rawProvider),
        'LLM_CLI_AUTH_LOGIN_ERROR',
      );
    },
  );

  registerChannel<CliProviderAuthStatus>(
    IPC_CHANNELS.LLM_CLI_AUTH_LOGOUT,
    async (_event, rawProvider) => {
      if (!isOneOf(rawProvider, CLI_AUTH_PROVIDERS)) {
        return validationError('不支持的会员登录提供方');
      }
      return toSafeResult(
        () => logoutCliProvider(rawProvider),
        'LLM_CLI_AUTH_LOGOUT_ERROR',
      );
    },
  );
}
