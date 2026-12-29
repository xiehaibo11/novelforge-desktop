// LLM 供应商预设元信息。
import type { LlmProviderPreset } from '../types';

export interface LlmProviderPresetMeta {
  readonly label: string;
  readonly shortLabel: string;
  readonly authMode: 'cli-oauth' | 'api-key' | 'local';
  readonly protocol:
    | 'codex-cli'
    | 'claude-cli'
    | 'gemini-cli'
    | 'gemini-native'
    | 'anthropic-native'
    | 'openai-compat';
  readonly baseUrl: string;
  readonly defaultModel: string;
  readonly suggestedModels: readonly string[];
  readonly keyPlaceholder: string;
  readonly hint: string;
}

export const LLM_PROVIDER_PRESETS: Record<LlmProviderPreset, LlmProviderPresetMeta> = {
  'openai-oauth': {
    label: 'OpenAI 会员登录（Codex CLI · ChatGPT Plus/Pro）',
    shortLabel: 'OpenAI 会员',
    authMode: 'cli-oauth',
    protocol: 'codex-cli',
    baseUrl: 'https://chatgpt.com',
    defaultModel: 'auto',
    suggestedModels: ['auto', 'gpt-5.4', 'gpt-5.3-codex', 'o3'],
    keyPlaceholder: '使用 ChatGPT 会员登录，无需填写 API Key',
    hint: '通过本机官方 Codex CLI 复用 ChatGPT Plus/Pro 会员账号登录，免 API Key 直接调用。',
  },
  'claude-code': {
    label: 'Claude Code 会员登录（Anthropic Pro/Max）',
    shortLabel: 'Claude Code 会员',
    authMode: 'cli-oauth',
    protocol: 'claude-cli',
    baseUrl: 'https://claude.ai',
    defaultModel: 'sonnet',
    suggestedModels: ['sonnet', 'opus', 'haiku', 'default'],
    keyPlaceholder: '使用 Claude Pro/Max 会员登录，无需填写 API Key',
    hint: '通过本机官方 Claude Code CLI 复用 claude.ai Pro/Max 会员订阅，免 API Key 直接调用。',
  },
  'gemini-oauth': {
    label: 'Google / Gemini 会员登录（Antigravity CLI · Google 账号免 Key）',
    shortLabel: 'Google 会员',
    authMode: 'cli-oauth',
    protocol: 'gemini-cli',
    baseUrl: 'https://antigravity.google',
    // auto = 官方当前默认型号 + 极速档位；型号会被官方下架，默认值不写死具体型号
    defaultModel: 'auto',
    suggestedModels: [
      'auto',
      'gemini-helium-low',
      'gemini-4-hydrogen-low',
      'gemini-helium-medium',
      'gemini-4-hydrogen-medium',
      'gemini-helium-high',
    ],
    keyPlaceholder: '使用 Google 个人/会员账号浏览器授权登录，无需填写 API Key',
    hint: '通过本机官方 Google Antigravity CLI (agy) 复用 Google 账号 OAuth 授权免 Key 调用。4000 字长章写作推荐选 auto 或 -low 结尾的极速档位；-high 深度思考档位超时会自动降级至 -low 重试。选中的型号若被 Google 下架，会自动改用官方默认型号。',
  },
  gemini: {
    label: 'Google Gemini 官方 API（已配好接口 · 只需填密钥）',
    shortLabel: 'Gemini API',
    authMode: 'api-key',
    protocol: 'gemini-native',
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta',
    defaultModel: 'gemini-2.5-flash',
    suggestedModels: ['gemini-2.5-flash', 'gemini-2.5-pro', 'gemini-2.0-flash'],
    keyPlaceholder: 'AIzaSyxxxxxxxxxxxxxxxxxxxxxxxx（粘贴 Gemini API Key）',
    hint: '官方原生 Gemini 接口已预配置完成，仅需填写 Google AI Studio 密钥即可使用。',
  },
  anthropic: {
    label: 'Claude 官方 API（Anthropic · 已配好接口 · 只需填密钥）',
    shortLabel: 'Claude API',
    authMode: 'api-key',
    protocol: 'anthropic-native',
    baseUrl: 'https://api.anthropic.com/v1',
    defaultModel: 'claude-sonnet-4-5',
    suggestedModels: ['claude-sonnet-4-5', 'claude-opus-4-1', 'claude-3-7-sonnet-latest'],
    keyPlaceholder: 'sk-ant-xxxxxxxxxxxxxxxx（粘贴 Anthropic API Key）',
    hint: '官方 Anthropic Messages 接口已预配置完成，仅需填写 Claude API Key 即可使用。',
  },
  openai: {
    label: 'OpenAI 官方 API（已配好接口 · 只需填密钥）',
    shortLabel: 'OpenAI API',
    authMode: 'api-key',
    protocol: 'openai-compat',
    baseUrl: 'https://api.openai.com/v1',
    defaultModel: 'gpt-4o-mini',
    suggestedModels: ['gpt-4o-mini', 'gpt-4.1', 'gpt-4o', 'o4-mini'],
    keyPlaceholder: 'sk-proj-xxxxxxxxxxxxxxxx（粘贴 OpenAI API Key）',
    hint: '官方 OpenAI 接口已预配置完成，仅需填写 API Key 即可使用。',
  },
  deepseek: {
    label: 'DeepSeek 官方 API（推荐中文网文 · 只需填密钥）',
    shortLabel: 'DeepSeek API',
    authMode: 'api-key',
    protocol: 'openai-compat',
    baseUrl: 'https://api.deepseek.com/v1',
    defaultModel: 'deepseek-chat',
    suggestedModels: ['deepseek-chat', 'deepseek-reasoner'],
    keyPlaceholder: 'sk-xxxxxxxxxxxxxxxx（粘贴 DeepSeek API Key）',
    hint: 'DeepSeek 中文网文性价比极高，官方接口已预配置完成，仅需填写 API Key。',
  },
  siliconflow: {
    label: '硅基流动 SiliconFlow（已配好接口 · 只需填密钥）',
    shortLabel: '硅基流动',
    authMode: 'api-key',
    protocol: 'openai-compat',
    baseUrl: 'https://api.siliconflow.cn/v1',
    defaultModel: 'deepseek-ai/DeepSeek-V3',
    suggestedModels: ['deepseek-ai/DeepSeek-V3', 'Qwen/Qwen2.5-72B-Instruct'],
    keyPlaceholder: 'sk-xxxxxxxxxxxxxxxx（粘贴 SiliconFlow API Key）',
    hint: '国内高速聚合接口已预配置完成，仅需填写 API Key。',
  },
  ollama: {
    label: 'Ollama 本地大模型（免密钥）',
    shortLabel: 'Ollama 本地',
    authMode: 'local',
    protocol: 'openai-compat',
    baseUrl: 'http://127.0.0.1:11434/v1',
    defaultModel: 'qwen2.5:14b',
    suggestedModels: ['qwen2.5:14b', 'deepseek-r1:14b', 'llama3.1:8b'],
    keyPlaceholder: 'Ollama 本地模型无需填写 API Key',
    hint: '本机离线推理，默认连接 http://127.0.0.1:11434/v1。',
  },
  custom: {
    label: '自定义 OpenAI 兼容端点 / 中转代理',
    shortLabel: '自定义兼容',
    authMode: 'api-key',
    protocol: 'openai-compat',
    baseUrl: '',
    defaultModel: '',
    suggestedModels: [],
    keyPlaceholder: 'sk-xxxxxxxxxxxxxxxx',
    hint: '可接入任意第三方中转站或自建 OpenAI 兼容网关。',
  },
};
