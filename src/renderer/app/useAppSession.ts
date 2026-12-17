import { useEffect, useRef, useState } from 'react';
import type { Dispatch, RefObject, SetStateAction } from 'react';
import type { FanqieBatchResponse, FanqieFetchResponse, TitleIdea, WorkspaceState } from '@shared/types';
import type { BackgroundStatus, NavTab, PublishSubTab } from './appTypes';

type Setter<T> = Dispatch<SetStateAction<T>>;

/** 外壳级共享状态（原 App 的 useState/useRef 集中于此，子 Hook 通过 session 读写） */
export interface AppSession {
  readonly isMountedRef: RefObject<boolean>;
  /** 当前作品 id（渲染时同步），异步回调用来判断发起时的作品是否仍是当前书 */
  readonly projectIdRef: RefObject<string | null>;
  readonly workspace: WorkspaceState | null;
  readonly setWorkspace: Setter<WorkspaceState | null>;
  readonly loadingWorkspace: boolean;
  readonly setLoadingWorkspace: Setter<boolean>;
  readonly loadError: string | null;
  readonly setLoadError: Setter<string | null>;
  readonly activeTab: NavTab;
  readonly setActiveTab: Setter<NavTab>;
  readonly visitedTabs: NavTab[];
  readonly setVisitedTabs: Setter<NavTab[]>;
  readonly writerBgStatus: BackgroundStatus | null;
  readonly setWriterBgStatus: Setter<BackgroundStatus | null>;
  readonly videoBgStatus: BackgroundStatus | null;
  readonly setVideoBgStatus: Setter<BackgroundStatus | null>;
  readonly isEditingTitle: boolean;
  readonly setIsEditingTitle: Setter<boolean>;
  readonly titleDraft: string;
  readonly setTitleDraft: Setter<string>;
  readonly publishInitialSubTab: PublishSubTab;
  readonly setPublishInitialSubTab: Setter<PublishSubTab>;
  readonly videoInitialChapterId: string | null;
  readonly setVideoInitialChapterId: Setter<string | null>;
  readonly workspaceResetVersion: number;
  readonly setWorkspaceResetVersion: Setter<number>;
  readonly titleIdeas: TitleIdea[];
  readonly setTitleIdeas: Setter<TitleIdea[]>;
  readonly hasGeneratedTitles: boolean;
  readonly setHasGeneratedTitles: Setter<boolean>;
  readonly fanqieResponse: FanqieFetchResponse | null;
  readonly setFanqieResponse: Setter<FanqieFetchResponse | null>;
  readonly fanqieBatchResponse: FanqieBatchResponse | null;
  readonly setFanqieBatchResponse: Setter<FanqieBatchResponse | null>;
  readonly deAiEditorText: string;
  readonly setDeAiEditorText: Setter<string>;
  readonly activeChapterId: string | null;
  readonly setActiveChapterId: Setter<string | null>;
  readonly linkedDeAiChapterId: string | null;
  readonly setLinkedDeAiChapterId: Setter<string | null>;
  readonly preselectedFusionIds: string[] | null;
  readonly setPreselectedFusionIds: Setter<string[] | null>;
  readonly preferredTargetWords: number;
  readonly setPreferredTargetWords: Setter<number>;
  readonly autoWriteChapterId: string | null;
  readonly setAutoWriteChapterId: Setter<string | null>;
  readonly projectMenuOpen: boolean;
  readonly setProjectMenuOpen: Setter<boolean>;
  readonly themeMenuOpen: boolean;
  readonly setThemeMenuOpen: Setter<boolean>;
}

export function useAppSession(): AppSession {
  const isMountedRef = useRef<boolean>(true);
  const [workspace, setWorkspace] = useState<WorkspaceState | null>(null);
  const projectIdRef = useRef<string | null>(null);
  projectIdRef.current = workspace?.project.id ?? null;
  const [loadingWorkspace, setLoadingWorkspace] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<NavTab>('project');
  const [visitedTabs, setVisitedTabs] = useState<NavTab[]>(['project']);
  const [writerBgStatus, setWriterBgStatus] = useState<BackgroundStatus | null>(null);
  const [videoBgStatus, setVideoBgStatus] = useState<BackgroundStatus | null>(null);

  useEffect(() => {
    setVisitedTabs((prev) => (prev.includes(activeTab) ? prev : [...prev, activeTab]));
  }, [activeTab]);

  // Inline editable global project title
  const [isEditingTitle, setIsEditingTitle] = useState<boolean>(false);
  const [titleDraft, setTitleDraft] = useState<string>('');
  const [publishInitialSubTab, setPublishInitialSubTab] = useState<PublishSubTab>(null);
  const [videoInitialChapterId, setVideoInitialChapterId] = useState<string | null>(null);

  // Cross-tab session buffers so switching views feels fluid & instant
  const [workspaceResetVersion, setWorkspaceResetVersion] = useState<number>(0);
  const [titleIdeas, setTitleIdeas] = useState<TitleIdea[]>([]);
  const [hasGeneratedTitles, setHasGeneratedTitles] = useState<boolean>(false);
  const [fanqieResponse, setFanqieResponse] = useState<FanqieFetchResponse | null>(null);
  const [fanqieBatchResponse, setFanqieBatchResponse] = useState<FanqieBatchResponse | null>(null);
  const [deAiEditorText, setDeAiEditorText] = useState<string>('');
  const [activeChapterId, setActiveChapterId] = useState<string | null>(null);
  const [linkedDeAiChapterId, setLinkedDeAiChapterId] = useState<string | null>(null);
  const [preselectedFusionIds, setPreselectedFusionIds] = useState<string[] | null>(null);
  const [preferredTargetWords, setPreferredTargetWords] = useState<number>(4000);
  const [autoWriteChapterId, setAutoWriteChapterId] = useState<string | null>(null);

  // Multi-project switcher & Theme picker popovers
  const [projectMenuOpen, setProjectMenuOpen] = useState<boolean>(false);
  const [themeMenuOpen, setThemeMenuOpen] = useState<boolean>(false);

  return {
    isMountedRef,
    projectIdRef,
    workspace,
    setWorkspace,
    loadingWorkspace,
    setLoadingWorkspace,
    loadError,
    setLoadError,
    activeTab,
    setActiveTab,
    visitedTabs,
    setVisitedTabs,
    writerBgStatus,
    setWriterBgStatus,
    videoBgStatus,
    setVideoBgStatus,
    isEditingTitle,
    setIsEditingTitle,
    titleDraft,
    setTitleDraft,
    publishInitialSubTab,
    setPublishInitialSubTab,
    videoInitialChapterId,
    setVideoInitialChapterId,
    workspaceResetVersion,
    setWorkspaceResetVersion,
    titleIdeas,
    setTitleIdeas,
    hasGeneratedTitles,
    setHasGeneratedTitles,
    fanqieResponse,
    setFanqieResponse,
    fanqieBatchResponse,
    setFanqieBatchResponse,
    deAiEditorText,
    setDeAiEditorText,
    activeChapterId,
    setActiveChapterId,
    linkedDeAiChapterId,
    setLinkedDeAiChapterId,
    preselectedFusionIds,
    setPreselectedFusionIds,
    preferredTargetWords,
    setPreferredTargetWords,
    autoWriteChapterId,
    setAutoWriteChapterId,
    projectMenuOpen,
    setProjectMenuOpen,
    themeMenuOpen,
    setThemeMenuOpen,
  };
}
