import { useMemo, useRef, useState } from 'react';
import { PLATFORM_ORDER } from './constants';
import { DEFAULT_PUBLISH_CONFIG } from '@shared/constants';
import type { PublishCenterViewProps, PublishFormState, PublishSubTab } from './types';
import { formatDateInput, countWords } from './publishHelpers';
import type {
  ChapterQualityGateResult,
  CreatorPlatformId,
  CreatorPortalAuthStatus,
  PublishActionMode,
  PublishApiConfig,
  PublishChapterItemResult,
} from '@shared/types';

/** 发布中心的全部表单与标记状态；useState/useRef 顺序与原视图一致。 */
export function usePublishFormState(options: PublishCenterViewProps): PublishFormState {
  const { chapters, settings, initialSubTab = null, suppressNativeView = false } = options;
  const isMountedRef = useRef<boolean>(true);
  const portalHostRef = useRef<HTMLDivElement | null>(null);
  const portalOpenRef = useRef<boolean>(false);
  const portalReqSeqRef = useRef<number>(0);

  const [subTab, setSubTab] = useState<PublishSubTab>(initialSubTab ?? 'schedule');
  const subTabRef = useRef<PublishSubTab>(subTab);
  const suppressNativeViewRef = useRef<boolean>(suppressNativeView);
  subTabRef.current = subTab;
  suppressNativeViewRef.current = suppressNativeView;
  const [selectedIds, setSelectedIds] = useState<string[]>(() =>
    chapters.filter((c) => countWords(c.content) > 0 && c.publishStatus !== 'published').map((c) => c.id),
  );

  // Serialization Auto-Scheduler controls
  const [scheduleStartDate, setScheduleStartDate] = useState<string>(() => {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    return formatDateInput(tomorrow);
  });
  const [chaptersPerDay, setChaptersPerDay] = useState<number>(1);
  const [slotTime1, setSlotTime1] = useState<string>('08:00');
  const [slotTime2, setSlotTime2] = useState<string>('20:00');
  const [defaultVolumeName, setDefaultVolumeName] = useState<string>('第一卷');
  const [savingSchedule, setSavingSchedule] = useState<boolean>(false);

  // Quality gate & API publish states
  const [qualityResults, setQualityResults] = useState<Record<string, ChapterQualityGateResult>>({});
  const [checkingQuality, setCheckingQuality] = useState<boolean>(false);
  const [publishMode, setPublishMode] = useState<PublishActionMode>(
    settings.publishing?.defaultMode ?? 'publish',
  );
  const [bypassGate, setBypassGate] = useState<boolean>(false);
  const [usedAi, setUsedAi] = useState<boolean>(true);
  const [publishingBatch, setPublishingBatch] = useState<boolean>(false);
  const [lastPublishResults, setLastPublishResults] = useState<PublishChapterItemResult[]>([]);
  const [exportingBundle, setExportingBundle] = useState<string | null>(null);

  // Official Creator Portal Split-Screen states (8 major novel platforms QR login)
  const [activePlatform, setActivePlatform] = useState<CreatorPlatformId>('fanqie');
  const [portalAuthMap, setPortalAuthMap] = useState<
    Partial<Record<CreatorPlatformId, CreatorPortalAuthStatus>>
  >({});
  const [portalLoading, setPortalLoading] = useState<boolean>(false);
  const [portalError, setPortalError] = useState<string | null>(null);
  const [portalChapterId, setPortalChapterId] = useState<string>(chapters[0]?.id ?? '');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [aiDisclosureChecked, setAiDisclosureChecked] = useState<boolean>(false);
  const portalAuth = portalAuthMap[activePlatform] ?? null;
  const loggedInPlatformCount = useMemo(
    () => PLATFORM_ORDER.filter((pid) => portalAuthMap[pid]?.loggedIn).length,
    [portalAuthMap],
  );

  // Open API Connector Config draft
  const [pubConfig, setPubConfig] = useState<PublishApiConfig>(() => ({
    ...DEFAULT_PUBLISH_CONFIG,
    ...(settings.publishing ?? {}),
  }));
  const [showSecret, setShowSecret] = useState<boolean>(false);
  const [savingConfig, setSavingConfig] = useState<boolean>(false);
  const [testingConnector, setTestingConnector] = useState<boolean>(false);
  const [testConnectorResult, setTestConnectorResult] = useState<{
    ok: boolean;
    message: string;
    latencyMs?: number;
  } | null>(null);

  return {
    isMountedRef,
    portalHostRef,
    portalOpenRef,
    portalReqSeqRef,
    subTab,
    setSubTab,
    subTabRef,
    suppressNativeViewRef,
    selectedIds,
    setSelectedIds,
    scheduleStartDate,
    setScheduleStartDate,
    chaptersPerDay,
    setChaptersPerDay,
    slotTime1,
    setSlotTime1,
    slotTime2,
    setSlotTime2,
    defaultVolumeName,
    setDefaultVolumeName,
    savingSchedule,
    setSavingSchedule,
    qualityResults,
    setQualityResults,
    checkingQuality,
    setCheckingQuality,
    publishMode,
    setPublishMode,
    bypassGate,
    setBypassGate,
    usedAi,
    setUsedAi,
    publishingBatch,
    setPublishingBatch,
    lastPublishResults,
    setLastPublishResults,
    exportingBundle,
    setExportingBundle,
    activePlatform,
    setActivePlatform,
    portalAuthMap,
    setPortalAuthMap,
    portalLoading,
    setPortalLoading,
    portalError,
    setPortalError,
    portalChapterId,
    setPortalChapterId,
    copiedKey,
    setCopiedKey,
    aiDisclosureChecked,
    setAiDisclosureChecked,
    portalAuth,
    loggedInPlatformCount,
    pubConfig,
    setPubConfig,
    showSecret,
    setShowSecret,
    savingConfig,
    setSavingConfig,
    testingConnector,
    setTestingConnector,
    testConnectorResult,
    setTestConnectorResult,
  };
}
