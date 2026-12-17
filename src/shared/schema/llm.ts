// LLM 契约：供应商预设、CLI 会员登录状态与 LLM 配置。
export type LlmProviderPreset =
  | 'openai-oauth'
  | 'claude-code'
  | 'gemini-oauth'
  | 'gemini'
  | 'anthropic'
  | 'openai'
  | 'deepseek'
  | 'siliconflow'
  | 'ollama'
  | 'custom';

export type CliAuthProvider = 'openai-oauth' | 'claude-code' | 'gemini-oauth';

export interface CliProviderAuthStatus {
  readonly provider: CliAuthProvider;
  readonly installed: boolean;
  readonly loggedIn: boolean;
  readonly binaryPath?: string;
  readonly version?: string;
  readonly accountLabel?: string;
  readonly subscriptionType?: string;
  readonly summary: string;
  readonly checkedAt: string;
}

export interface LlmConfig {
  providerPreset: LlmProviderPreset;
  baseUrl: string;
  apiKey: string;
  model: string;
  temperature: number;
  timeoutMs: number;
}
