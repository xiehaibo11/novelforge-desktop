// 白名单与允许值集合：文件扩展名、平台、供应商、枚举值。

import type { AccentColorId, AppThemeId, ChapterPublishStatus, ChapterStatus, CharacterRole, CliAuthProvider, ComfyUiWorkflowPresetId, ContinuationDirection, CreatorPlatformId, DeAiGenreProfile, DeAiIntensity, DramaAspectRatio, DramaRenderEngine, DramaVisualStyle, ExportFileRequest, FanqieApiMode, FanqieChannel, FanqieRankType, ForeshadowStatus, FusionGenreFocus, LlmProviderPreset, PublishActionMode, PublishApiConnectorId, TargetPlatform } from '../../shared/types';

export const MAX_TEXT_FILE_BYTES = 10 * 1024 * 1024;
export const ALLOWED_IMPORT_EXTENSIONS = new Set<string>(['.txt', '.md', '.json']);
export const ALLOWED_EXPORT_EXTENSIONS = new Set<string>(['.txt', '.md', '.json', '.csv', '.srt']);
export const TARGET_PLATFORMS = new Set<TargetPlatform>(['fanqie', 'qidian', 'feilu', 'custom']);
export const FANQIE_CHANNELS = new Set<FanqieChannel>(['male', 'female', 'featured']);
export const FANQIE_RANK_TYPES = new Set<FanqieRankType>([
  'read',
  'new',
  'hot',
  'complete',
  'rising',
  'curated',
]);
export const FANQIE_API_MODES = new Set<FanqieApiMode>(['ranking', 'category', 'search']);
export const FUSION_GENRES = new Set<FusionGenreFocus>([
  'auto',
  'free-mix',
  'coder-isekai',
  'xuanhuan',
  'urban',
  'suspense',
  'history',
  'scifi',
  'romance',
]);
export const DEAI_INTENSITIES = new Set<DeAiIntensity>(['light', 'medium', 'hardcore']);
export const DEAI_GENRE_PROFILES = new Set<DeAiGenreProfile>([
  'general',
  'comedy',
  'xuanhuan',
  'urban',
  'suspense',
  'romance',
]);
export const LLM_PRESETS = new Set<LlmProviderPreset>([
  'openai-oauth',
  'claude-code',
  'gemini-oauth',
  'gemini',
  'anthropic',
  'deepseek',
  'openai',
  'siliconflow',
  'ollama',
  'custom',
]);
export const CLI_AUTH_PROVIDERS = new Set<CliAuthProvider>([
  'openai-oauth',
  'claude-code',
  'gemini-oauth',
]);
export const EXPORT_EXTENSIONS = new Set<ExportFileRequest['extension']>([
  'md',
  'txt',
  'json',
  'csv',
  'srt',
]);
export const CHAPTER_STATUSES = new Set<ChapterStatus>(['outline', 'draft', 'polished']);
export const CHARACTER_ROLES = new Set<CharacterRole>(['protagonist', 'antagonist', 'ally', 'mentor', 'other']);
export const FORESHADOW_STATUSES = new Set<ForeshadowStatus>(['open', 'resolved']);
export const CONTINUATION_DIRECTIONS = new Set<ContinuationDirection>([
  'fusion-auto',
  'conflict',
  'comedy',
  'cliffhanger',
  'twist',
]);
export const APP_THEMES = new Set<AppThemeId>([
  'daylight',
  'warm-paper',
  'mint-eye',
  'sakura-rose',
  'twilight',
  'obsidian',
]);
export const ACCENT_COLORS = new Set<AccentColorId>([
  'theme-default',
  'orange',
  'sky',
  'emerald',
  'rose',
  'violet',
  'amber',
]);
export const CHAPTER_PUBLISH_STATUSES = new Set<ChapterPublishStatus>([
  'unpublished',
  'scheduled',
  'published',
  'failed',
]);
export const CREATOR_PLATFORM_IDS = new Set<CreatorPlatformId>([
  'fanqie',
  'qidian',
  'qimao',
  'zongheng',
  'faloo',
  'jjwxc',
  'shuqi',
  '17k',
]);
export const PUBLISH_CONNECTORS = new Set<PublishApiConnectorId>(['fanqie', 'webhook', 'wordpress', 'github']);
export const PUBLISH_MODES = new Set<PublishActionMode>(['publish', 'draft', 'schedule']);
export const COMFY_PRESETS = new Set<ComfyUiWorkflowPresetId>([
  'flux-storyboard-i2v',
  'sdxl-anime-drama',
  'wan22-t2v',
  'wan21-i2v',
  'custom-json',
]);
export const DRAMA_ASPECTS = new Set<DramaAspectRatio>(['9:16', '16:9', '3:4']);
export const DRAMA_STYLES = new Set<DramaVisualStyle>([
  'cinematic-live',
  'guofeng-anime',
  'cyberpunk-3d',
  'dark-suspense',
  'urban-romance',
]);
export const DRAMA_ENGINES = new Set<DramaRenderEngine>(['comfyui', 'local-storyboard']);
