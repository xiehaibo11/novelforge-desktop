import { useEffect, useMemo, useRef, useState } from 'react';
import type { Dispatch, RefObject, SetStateAction } from 'react';
import type {
  AiDetectionReport,
  ChapterAiSummary,
  ChapterItem,
  DeAiGenreProfile,
  DeAiIntensity,
  DeAiResult,
} from '@shared/types';
import { inferDeAiGenreProfile } from '@shared/deAiGenre';
import { estimateSentenceCount } from './deAiLabFormat';
import type { ResultTab } from './deAiLabFormat';

export type DeAiNotify = (message: string, level?: 'success' | 'info' | 'error') => void;

/** 改写结果的来源，采用写回前用来校验是否仍对应当前作品与关联章节 */
export interface DeAiRewriteSource {
  readonly projectId: string;
  readonly chapterId: string | null;
}

export interface DeAiLabState {
  readonly isMountedRef: RefObject<boolean>;
  readonly intensity: DeAiIntensity;
  readonly setIntensity: Dispatch<SetStateAction<DeAiIntensity>>;
  readonly mode: 'local' | 'llm';
  readonly setMode: Dispatch<SetStateAction<'local' | 'llm'>>;
  readonly genreProfile: DeAiGenreProfile;
  /** 按本书题材标签自动选出的语感，用于提示当前是否为自动选择 */
  readonly autoGenreProfile: DeAiGenreProfile;
  readonly setGenreProfile: Dispatch<SetStateAction<DeAiGenreProfile>>;
  readonly preserveDialogue: boolean;
  readonly setPreserveDialogue: Dispatch<SetStateAction<boolean>>;
  readonly chunkLongText: boolean;
  readonly setChunkLongText: Dispatch<SetStateAction<boolean>>;
  readonly customCliches: string[];
  readonly setCustomCliches: Dispatch<SetStateAction<string[]>>;
  readonly customClicheInput: string;
  readonly setCustomClicheInput: Dispatch<SetStateAction<string>>;
  readonly detecting: boolean;
  readonly setDetecting: Dispatch<SetStateAction<boolean>>;
  readonly rewriting: boolean;
  readonly setRewriting: Dispatch<SetStateAction<boolean>>;
  readonly syncingDraft: boolean;
  readonly setSyncingDraft: Dispatch<SetStateAction<boolean>>;
  readonly importingTxt: boolean;
  readonly setImportingTxt: Dispatch<SetStateAction<boolean>>;
  readonly exporting: boolean;
  readonly setExporting: Dispatch<SetStateAction<boolean>>;
  readonly errorMsg: string | null;
  readonly setErrorMsg: Dispatch<SetStateAction<string | null>>;
  readonly detectReport: AiDetectionReport | null;
  readonly setDetectReport: Dispatch<SetStateAction<AiDetectionReport | null>>;
  readonly rewriteResult: DeAiResult | null;
  readonly setRewriteResult: Dispatch<SetStateAction<DeAiResult | null>>;
  readonly editableRewritten: string;
  readonly setEditableRewritten: Dispatch<SetStateAction<string>>;
  readonly activeSubTab: ResultTab;
  readonly setActiveSubTab: Dispatch<SetStateAction<ResultTab>>;
  readonly heatmapSource: 'after' | 'before';
  readonly setHeatmapSource: Dispatch<SetStateAction<'after' | 'before'>>;
  readonly copiedRewritten: boolean;
  readonly setCopiedRewritten: Dispatch<SetStateAction<boolean>>;
  readonly scanningBook: boolean;
  readonly setScanningBook: Dispatch<SetStateAction<boolean>>;
  readonly bookScanList: ChapterAiSummary[] | null;
  readonly setBookScanList: Dispatch<SetStateAction<ChapterAiSummary[] | null>>;
  readonly writingBack: boolean;
  readonly setWritingBack: Dispatch<SetStateAction<boolean>>;
  readonly linkedChapter: ChapterItem | null;
  readonly charCount: number;
  readonly sentenceEstimate: number;
  readonly activeReport: AiDetectionReport | null;
  readonly rewriteSource: DeAiRewriteSource | null;
  readonly setRewriteSource: Dispatch<SetStateAction<DeAiRewriteSource | null>>;
  /** 异步结果回来时调用：作品已切换，或（传入 chapterId 时）关联章节已变化，则应丢弃结果 */
  readonly isStaleOrigin: (projectId: string, chapterId?: string | null) => boolean;
}

export function useDeAiLabState(
  chapters: ChapterItem[],
  linkedChapterId: string | null,
  editorText: string,
  projectId: string,
  resetVersion: number,
  styles: readonly string[],
): DeAiLabState {
  const isMountedRef = useRef<boolean>(true);
  const [intensity, setIntensity] = useState<DeAiIntensity>('medium');
  const [mode, setMode] = useState<'local' | 'llm'>('local');
  const autoGenreProfile = inferDeAiGenreProfile(styles);
  const [genreProfile, setGenreProfile] = useState<DeAiGenreProfile>(autoGenreProfile);
  const [preserveDialogue, setPreserveDialogue] = useState<boolean>(true);
  const [chunkLongText, setChunkLongText] = useState<boolean>(true);
  const [customCliches, setCustomCliches] = useState<string[]>([]);
  const [customClicheInput, setCustomClicheInput] = useState<string>('');

  const [detecting, setDetecting] = useState<boolean>(false);
  const [rewriting, setRewriting] = useState<boolean>(false);
  const [syncingDraft, setSyncingDraft] = useState<boolean>(false);
  const [importingTxt, setImportingTxt] = useState<boolean>(false);
  const [exporting, setExporting] = useState<boolean>(false);

  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [detectReport, setDetectReport] = useState<AiDetectionReport | null>(null);
  const [rewriteResult, setRewriteResult] = useState<DeAiResult | null>(null);
  const [editableRewritten, setEditableRewritten] = useState<string>('');
  const [activeSubTab, setActiveSubTab] = useState<ResultTab>('heatmap');
  const [heatmapSource, setHeatmapSource] = useState<'after' | 'before'>('after');
  const [copiedRewritten, setCopiedRewritten] = useState<boolean>(false);
  const [scanningBook, setScanningBook] = useState<boolean>(false);
  const [bookScanList, setBookScanList] = useState<ChapterAiSummary[] | null>(null);
  const [writingBack, setWritingBack] = useState<boolean>(false);
  const [rewriteSource, setRewriteSource] = useState<DeAiRewriteSource | null>(null);

  const projectIdRef = useRef<string>(projectId);
  projectIdRef.current = projectId;

  const linkedChapter = useMemo(
    () => chapters.find((ch) => ch.id === linkedChapterId) ?? null,
    [chapters, linkedChapterId],
  );
  const linkedChapterIdRef = useRef<string | null>(null);
  linkedChapterIdRef.current = linkedChapter?.id ?? null;
  const isStaleOrigin = (originProjectId: string, originChapterId?: string | null): boolean =>
    projectIdRef.current !== originProjectId ||
    (originChapterId !== undefined && linkedChapterIdRef.current !== originChapterId);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  // 切换作品或用新融书蓝图覆盖立项时，彻底清空旧书 AI 检测报告、改写稿与全书扫描缓存，防止把旧书正文写回新书
  useEffect(() => {
    setErrorMsg(null);
    setDetectReport(null);
    setRewriteResult(null);
    setEditableRewritten('');
    setBookScanList(null);
    setRewriteSource(null);
    setCustomCliches([]);
    setCustomClicheInput('');
    setActiveSubTab('heatmap');
  }, [projectId, resetVersion]);

  // 题材语感默认跟本书题材标签走；作者手动改了就以手动为准，直到换书、重新立项或改了题材标签
  useEffect(() => {
    setGenreProfile(autoGenreProfile);
  }, [projectId, resetVersion, autoGenreProfile]);

  // 切换关联章节时清空上一章的改写稿缓存，避免“采用并写回”覆盖错章
  useEffect(() => {
    setDetectReport(null);
    setRewriteResult(null);
    setEditableRewritten('');
    setRewriteSource(null);
  }, [linkedChapterId]);

  const charCount = editorText.length;
  const sentenceEstimate = useMemo(() => estimateSentenceCount(editorText), [editorText]);

  const activeReport: AiDetectionReport | null = useMemo(() => {
    if (rewriteResult) {
      return heatmapSource === 'before' ? rewriteResult.beforeReport : rewriteResult.afterReport;
    }
    return detectReport;
  }, [detectReport, heatmapSource, rewriteResult]);

  return {
    isMountedRef,
    intensity,
    setIntensity,
    mode,
    setMode,
    genreProfile,
    autoGenreProfile,
    setGenreProfile,
    preserveDialogue,
    setPreserveDialogue,
    chunkLongText,
    setChunkLongText,
    customCliches,
    setCustomCliches,
    customClicheInput,
    setCustomClicheInput,
    detecting,
    setDetecting,
    rewriting,
    setRewriting,
    syncingDraft,
    setSyncingDraft,
    importingTxt,
    setImportingTxt,
    exporting,
    setExporting,
    errorMsg,
    setErrorMsg,
    detectReport,
    setDetectReport,
    rewriteResult,
    setRewriteResult,
    editableRewritten,
    setEditableRewritten,
    activeSubTab,
    setActiveSubTab,
    heatmapSource,
    setHeatmapSource,
    copiedRewritten,
    setCopiedRewritten,
    scanningBook,
    setScanningBook,
    bookScanList,
    setBookScanList,
    writingBack,
    setWritingBack,
    linkedChapter,
    charCount,
    sentenceEstimate,
    activeReport,
    rewriteSource,
    setRewriteSource,
    isStaleOrigin,
  };
}
