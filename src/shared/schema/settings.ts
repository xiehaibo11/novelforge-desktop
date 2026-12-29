// 应用设置契约：主题、外观、LLM、抓取、发布、视频与创作技能库设置汇总。
import type { ComfyUiConfig } from './comfyui';
import type { FanqieApiConfig } from './fanqie';
import type { LlmConfig } from './llm';
import type { PublishApiConfig } from './publish';
import type { SkillSettingsConfig } from './writerSkill';

export type AppThemeId =
  | 'daylight'
  | 'warm-paper'
  | 'mint-eye'
  | 'sakura-rose'
  | 'twilight'
  | 'obsidian';

export type AccentColorId =
  | 'theme-default'
  | 'orange'
  | 'sky'
  | 'emerald'
  | 'rose'
  | 'violet'
  | 'amber';

export interface AppearanceConfig {
  theme: AppThemeId;
  accent: AccentColorId;
}

export interface AppSettings {
  llm: LlmConfig;
  fanqie: FanqieApiConfig;
  appearance?: AppearanceConfig;
  publishing?: PublishApiConfig;
  comfyui?: ComfyUiConfig;
  skills?: SkillSettingsConfig;
}
