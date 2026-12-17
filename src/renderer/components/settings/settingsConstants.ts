import type { CliAuthProvider, LlmProviderPreset } from '@shared/types';

export const MEMBERSHIP_PRESETS: ReadonlyArray<{ id: CliAuthProvider; shortLabel: string; badge: string }> = [
  { id: 'openai-oauth', shortLabel: 'OpenAI 会员 (Codex)', badge: 'ChatGPT 会员免 Key' },
  { id: 'claude-code', shortLabel: 'Claude Code 会员', badge: 'Claude Pro/Max 免 Key' },
  { id: 'gemini-oauth', shortLabel: 'Google 会员 (Antigravity)', badge: 'Google 账号免 Key' },
];

export const API_KEY_PRESETS: ReadonlyArray<{ id: LlmProviderPreset; shortLabel: string; badge?: string }> = [
  { id: 'gemini', shortLabel: 'Gemini API', badge: '只需填密钥' },
  { id: 'anthropic', shortLabel: 'Claude API', badge: '只需填密钥' },
  { id: 'openai', shortLabel: 'OpenAI API', badge: '只需填密钥' },
  { id: 'deepseek', shortLabel: 'DeepSeek', badge: '只需填密钥' },
  { id: 'siliconflow', shortLabel: '硅基流动' },
  { id: 'ollama', shortLabel: 'Ollama 本地' },
  { id: 'custom', shortLabel: '自定义接口' },
];

export const URL_PLACEHOLDERS: ReadonlyArray<{ token: string; desc: string }> = [
  { token: '{limit}', desc: '单页条数' },
  { token: '{offset}', desc: '分页偏移' },
  { token: '{rankType}', desc: '榜单（10阅读/15新书/17热榜/11完结/12飙升/13口碑）' },
  { token: '{channelType}', desc: '频道（1男频/0女频/3精选）' },
];
