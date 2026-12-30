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

/** 厂商当前在用的型号名单 */
export interface ProviderModelList {
  readonly models: readonly string[];
  /** 选 auto 时实际会用的型号；会员命令行由官方决定，不返回 */
  readonly autoModel?: string;
}

export interface LlmConfig {
  providerPreset: LlmProviderPreset;
  baseUrl: string;
  apiKey: string;
  model: string;
  temperature: number;
  timeoutMs: number;
  /** 只在单次调用时临时带上，不存设置：Claude 会员命令行降低思考深度，快些返回 */
  cliEffort?: 'low' | 'medium';
}
