import { useState } from 'react';
import type { Dispatch, RefObject, SetStateAction } from 'react';
import type { DesktopApi } from '@shared/ipc';
import type { AppSettings } from '@shared/types';
import { cloneSettings, isCliPreset, normalizeDraftSettings } from './settingsHelpers';
import type { ConnectionTestResult, SettingsNotify } from './settingsTypes';

export interface SettingsSaveController {
  readonly saving: boolean;
  readonly handleSaveSettings: () => Promise<void>;
}

export function useSettingsSave(
  api: DesktopApi,
  isMountedRef: RefObject<boolean>,
  draft: AppSettings,
  setDraft: Dispatch<SetStateAction<AppSettings>>,
  onSettingsSaved: (settings: AppSettings) => void,
  onNotify: SettingsNotify,
): SettingsSaveController {
  const [saving, setSaving] = useState<boolean>(false);
  async function handleSaveSettings(): Promise<void> {
    setSaving(true);
    try {
      const normalized = normalizeDraftSettings(draft);

      const res = await api.saveSettings(normalized);
      if (!isMountedRef.current) {
        return;
      }
      if (res.ok) {
        onSettingsSaved(res.data);
        setDraft(cloneSettings(res.data));
        onNotify('接口与模型配置已安全保存', 'success');
      } else {
        onNotify(`保存配置失败：${res.error.message}`, 'error');
      }
    } catch (err: unknown) {
      if (!isMountedRef.current) {
        return;
      }
      const message = err instanceof Error ? err.message : '保存设置时发生未知异常';
      onNotify(message, 'error');
    } finally {
      if (isMountedRef.current) {
        setSaving(false);
      }
    }
  }

  return { saving, handleSaveSettings };
}

export interface ConnectionTestController {
  readonly testing: boolean;
  readonly testResult: ConnectionTestResult | null;
  readonly setTestResult: Dispatch<SetStateAction<ConnectionTestResult | null>>;
  readonly handleTestConnection: () => Promise<void>;
}

export function useConnectionTest(
  api: DesktopApi,
  isMountedRef: RefObject<boolean>,
  draft: AppSettings,
  onNotify: SettingsNotify,
): ConnectionTestController {
  const [testing, setTesting] = useState<boolean>(false);
  const [testResult, setTestResult] = useState<ConnectionTestResult | null>(null);

  async function handleTestConnection(): Promise<void> {
    const normalized = normalizeDraftSettings(draft);
    const cliMode = isCliPreset(normalized.llm.providerPreset);
    if (!cliMode) {
      if (!normalized.llm.baseUrl || !normalized.llm.model) {
        onNotify('请先填写有效的接口地址与模型名称', 'error');
        return;
      }
      if (normalized.llm.providerPreset !== 'ollama' && !normalized.llm.apiKey) {
        onNotify('请先填写 API Key 密钥后再测试连接', 'error');
        return;
      }
    }

    setTesting(true);
    setTestResult(null);
    try {
      const res = await api.testLlmConnection(normalized);
      if (!isMountedRef.current) {
        return;
      }
      if (res.ok) {
        setTestResult({
          ok: true,
          latencyMs: res.data.latencyMs,
          model: res.data.model,
          preview: res.data.preview,
        });
        onNotify(`模型连接成功（耗时 ${res.data.latencyMs}ms）`, 'success');
      } else {
        setTestResult({
          ok: false,
          errorMessage: res.error.message,
        });
        onNotify(`连接测试失败：${res.error.message}`, 'error');
      }
    } catch (err: unknown) {
      if (!isMountedRef.current) {
        return;
      }
      const message = err instanceof Error ? err.message : '测试模型连接异常';
      setTestResult({
        ok: false,
        errorMessage: message,
      });
      onNotify(message, 'error');
    } finally {
      if (isMountedRef.current) {
        setTesting(false);
      }
    }
  }

  return { testing, testResult, setTestResult, handleTestConnection };
}
