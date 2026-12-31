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

/** 宿主的钥匙串是异步的，所以三个方法都可以返回 Promise；调用处一律 await */
export interface SecretCipher {
  readonly isAvailable: () => boolean | Promise<boolean>;
  readonly encrypt: (plain: string) => string | Promise<string>;
  readonly decrypt: (cipherText: string) => string | Promise<string>;
}

export interface PersistedLlmSettings {
  readonly providerPreset: AppSettings['llm']['providerPreset'];
  readonly baseUrl: string;
  readonly apiKey: string;
  readonly apiKeyEncrypted?: string;
  readonly model: string;
  readonly deAiModel?: string;
  readonly temperature: number;
  readonly timeoutMs: number;
}

export interface PersistedPublishConfig extends PublishApiConfig {
  readonly webhookTokenEncrypted?: string;
  readonly wpAppPasswordEncrypted?: string;
  readonly githubTokenEncrypted?: string;
}

export interface PersistedComfyUiConfig extends ComfyUiConfig {
  readonly authTokenEncrypted?: string;
}

export interface PersistedAppSettings {
  readonly llm: PersistedLlmSettings;
  readonly fanqie: AppSettings['fanqie'];
  readonly appearance?: AppSettings['appearance'];
  readonly publishing?: PersistedPublishConfig;
  readonly comfyui?: PersistedComfyUiConfig;
  readonly skills?: AppSettings['skills'];
}

export interface VersionedEnvelope<T> {
  readonly schemaVersion: number;
  readonly updatedAt: string;
  readonly seeded?: boolean;
  readonly data: T;
}

export interface ProjectRegistryData {
  readonly activeProjectId: string;
  readonly projects: NovelProject[];
}

export interface ProjectAssetsData {
  readonly chapters: ChapterItem[];
  readonly characters: CharacterCard[];
  readonly foreshadows: ForeshadowItem[];
  readonly storyLedger: StoryLedger;
  readonly dramaEpisodes?: DramaEpisode[];
}

export interface StorageContext {
  readonly dataDir: string;
  readonly secretCipher?: SecretCipher;
}
