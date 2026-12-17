export interface ConnectionTestResult {
  ok: boolean;
  latencyMs?: number;
  model?: string;
  preview?: string;
  errorMessage?: string;
}

export type SettingsNotify = (message: string, level?: 'success' | 'info' | 'error') => void;
