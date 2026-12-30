import type { Dispatch, MutableRefObject, SetStateAction } from 'react';
import type { DesktopApi } from '@shared/ipc';
import type { BatchPolish } from '../../app/useBatchPolish';
import type {
  AppSettings,
  ChapterItem,
  ChapterQualityGateResult,
  CreatorPlatformId,
  CreatorPortalAuthStatus,
  NovelProject,
  PublishActionMode,
  PublishApiConfig,
  PublishChapterItemResult,
} from '@shared/types';

export type PublishSubTab = 'schedule' | 'portal' | 'connectors';

export interface PublishCenterViewProps {
  api: DesktopApi;
  project: NovelProject;
  chapters: ChapterItem[];
  polish: BatchPolish;
  settings: AppSettings;
  suppressNativeView?: boolean;
  resetVersion?: number;
  initialSubTab?: PublishSubTab | null;
  onInitialSubTabConsumed?: () => void;
  onChaptersSaved: (chapters: ChapterItem[], projectId?: string) => void;
  onSettingsSaved: (settings: AppSettings) => void;
  onJumpToWriter: (chapterId: string) => void;
  onSendChapterToDeAi: (chapter: ChapterItem) => void;
  onNotify: (message: string, level?: 'success' | 'info' | 'error') => void;
}

export interface PublishStats {
  readonly totalWords: number;
  readonly readyCount: number;
  readonly scheduledCount: number;
  readonly publishedCount: number;
}

export interface PublishFormState {
  readonly isMountedRef: MutableRefObject<boolean>;
  readonly portalHostRef: MutableRefObject<HTMLDivElement | null>;
  readonly portalOpenRef: MutableRefObject<boolean>;
  readonly portalReqSeqRef: MutableRefObject<number>;
  readonly subTab: PublishSubTab;
  readonly setSubTab: Dispatch<SetStateAction<PublishSubTab>>;
  readonly subTabRef: MutableRefObject<PublishSubTab>;
  readonly suppressNativeViewRef: MutableRefObject<boolean>;
  readonly selectedIds: string[];
  readonly setSelectedIds: Dispatch<SetStateAction<string[]>>;
  readonly scheduleStartDate: string;
  readonly setScheduleStartDate: Dispatch<SetStateAction<string>>;
  readonly chaptersPerDay: number;
  readonly setChaptersPerDay: Dispatch<SetStateAction<number>>;
  readonly slotTime1: string;
  readonly setSlotTime1: Dispatch<SetStateAction<string>>;
  readonly slotTime2: string;
  readonly setSlotTime2: Dispatch<SetStateAction<string>>;
  readonly defaultVolumeName: string;
  readonly setDefaultVolumeName: Dispatch<SetStateAction<string>>;
  readonly savingSchedule: boolean;
  readonly setSavingSchedule: Dispatch<SetStateAction<boolean>>;
  readonly qualityResults: Record<string, ChapterQualityGateResult>;
  readonly setQualityResults: Dispatch<SetStateAction<Record<string, ChapterQualityGateResult>>>;
  readonly checkingQuality: boolean;
  readonly setCheckingQuality: Dispatch<SetStateAction<boolean>>;
  readonly publishMode: PublishActionMode;
  readonly setPublishMode: Dispatch<SetStateAction<PublishActionMode>>;
  readonly bypassGate: boolean;
  readonly setBypassGate: Dispatch<SetStateAction<boolean>>;
  readonly usedAi: boolean;
  readonly setUsedAi: Dispatch<SetStateAction<boolean>>;
  readonly publishingBatch: boolean;
  readonly setPublishingBatch: Dispatch<SetStateAction<boolean>>;
  readonly lastPublishResults: PublishChapterItemResult[];
  readonly setLastPublishResults: Dispatch<SetStateAction<PublishChapterItemResult[]>>;
  readonly exportingBundle: string | null;
  readonly setExportingBundle: Dispatch<SetStateAction<string | null>>;
  readonly activePlatform: CreatorPlatformId;
  readonly setActivePlatform: Dispatch<SetStateAction<CreatorPlatformId>>;
  readonly portalAuthMap: Partial<Record<CreatorPlatformId, CreatorPortalAuthStatus>>;
  readonly setPortalAuthMap: Dispatch<
    SetStateAction<Partial<Record<CreatorPlatformId, CreatorPortalAuthStatus>>>
  >;
  readonly portalLoading: boolean;
  readonly setPortalLoading: Dispatch<SetStateAction<boolean>>;
  readonly portalError: string | null;
  readonly setPortalError: Dispatch<SetStateAction<string | null>>;
  readonly portalChapterId: string;
  readonly setPortalChapterId: Dispatch<SetStateAction<string>>;
  readonly copiedKey: string | null;
  readonly setCopiedKey: Dispatch<SetStateAction<string | null>>;
  readonly aiDisclosureChecked: boolean;
  readonly setAiDisclosureChecked: Dispatch<SetStateAction<boolean>>;
  readonly portalAuth: CreatorPortalAuthStatus | null;
  readonly loggedInPlatformCount: number;
  readonly pubConfig: PublishApiConfig;
  readonly setPubConfig: Dispatch<SetStateAction<PublishApiConfig>>;
  readonly showSecret: boolean;
  readonly setShowSecret: Dispatch<SetStateAction<boolean>>;
  readonly savingConfig: boolean;
  readonly setSavingConfig: Dispatch<SetStateAction<boolean>>;
  readonly testingConnector: boolean;
  readonly setTestingConnector: Dispatch<SetStateAction<boolean>>;
  readonly testConnectorResult: { ok: boolean; message: string; latencyMs?: number } | null;
  readonly setTestConnectorResult: Dispatch<
    SetStateAction<{ ok: boolean; message: string; latencyMs?: number } | null>
  >;
}

export interface PortalSync {
  readonly refreshAllPortalAuth: () => Promise<void>;
  readonly refreshPortalAuth: (platform: CreatorPlatformId, notifyOnLogin?: boolean) => Promise<void>;
  readonly computeVisiblePortalBounds: () => { x: number; y: number; width: number; height: number } | null;
  readonly openOrSyncPortalView: (platform: CreatorPlatformId, customUrl?: string) => Promise<void>;
}
