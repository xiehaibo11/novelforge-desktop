import type {
  AppSettings,
  ChapterItem,
  CharacterCard,
  ComfyUiConfig,
  DramaEpisode,
  ForeshadowItem,
  NovelProject,
  PublishApiConfig,
  StoryLedger,
} from '../../../shared/types';

export const SCHEMA_VERSION = 1;

export const MAX_FUSION_HISTORY = 30;

export interface SecretCipher {
  readonly isAvailable: () => boolean;
  readonly encrypt: (plain: string) => string;
  readonly decrypt: (cipherText: string) => string;
}

export interface PersistedLlmSettings {
  providerPreset: AppSettings['llm']['providerPreset'];
  baseUrl: string;
  apiKey: string;
  apiKeyEncrypted?: string;
  model: string;
  temperature: number;
  timeoutMs: number;
}

export interface PersistedPublishConfig extends PublishApiConfig {
  webhookTokenEncrypted?: string;
  wpAppPasswordEncrypted?: string;
  githubTokenEncrypted?: string;
}

export interface PersistedComfyUiConfig extends ComfyUiConfig {
  authTokenEncrypted?: string;
}

export interface PersistedAppSettings {
  llm: PersistedLlmSettings;
  fanqie: AppSettings['fanqie'];
  appearance?: AppSettings['appearance'];
  publishing?: PersistedPublishConfig;
  comfyui?: PersistedComfyUiConfig;
}

export interface VersionedEnvelope<T> {
  schemaVersion: number;
  updatedAt: string;
  seeded?: boolean;
  data: T;
}

export interface ProjectRegistryData {
  activeProjectId: string;
  projects: NovelProject[];
}

export interface ProjectAssetsData {
  chapters: ChapterItem[];
  characters: CharacterCard[];
  foreshadows: ForeshadowItem[];
  storyLedger: StoryLedger;
  dramaEpisodes?: DramaEpisode[];
}

export interface StorageContext {
  readonly dataDir: string;
  readonly secretCipher?: SecretCipher;
}
