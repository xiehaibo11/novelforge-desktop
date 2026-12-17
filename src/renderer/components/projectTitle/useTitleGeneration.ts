import { useState } from 'react';
import type { Dispatch, KeyboardEvent, RefObject, SetStateAction } from 'react';
import type { DesktopApi } from '@shared/ipc';
import type { NovelProject, TitleIdea } from '@shared/types';
import { DEFAULT_KEYWORDS } from './constants';
import type { TitleChecks } from './useTitleChecks';
import type { ProjectDraft } from './useProjectDraft';

export interface TitleGeneration {
  readonly keywords: string[];
  readonly setKeywords: Dispatch<SetStateAction<string[]>>;
  readonly keywordInput: string;
  readonly setKeywordInput: Dispatch<SetStateAction<string>>;
  readonly useLlm: boolean;
  readonly setUseLlm: Dispatch<SetStateAction<boolean>>;
  readonly generating: boolean;
  readonly generateError: string | null;
  readonly setGenerateError: Dispatch<SetStateAction<string | null>>;
  readonly applyingTitleId: string | null;
  readonly copiedId: string | null;
  readonly handleAddKeyword: (rawValue?: string) => void;
  readonly handleKeywordKeyDown: (event: KeyboardEvent<HTMLInputElement>) => void;
  readonly handleRemoveKeyword: (target: string) => void;
  readonly handleGenerateTitles: () => Promise<void>;
  readonly handleSelectTitle: (idea: TitleIdea) => Promise<void>;
  readonly handleCopyTitle: (idea: TitleIdea) => Promise<void>;
}

interface UseTitleGenerationParams {
  readonly api: DesktopApi;
  readonly project: NovelProject;
  readonly draft: ProjectDraft;
  readonly isMountedRef: RefObject<boolean>;
  /** 当前作品 id（渲染时同步），生成期间切书则丢弃候选 */
  readonly projectIdRef: RefObject<string>;
  readonly onApplyTitle: (title: string) => Promise<void>;
  readonly onTitleIdeasChange: (ideas: TitleIdea[], generated: boolean) => void;
  readonly onNotify: (message: string, level?: 'success' | 'info' | 'error') => void;
  readonly runBatchCheckOnIdeas: TitleChecks['runBatchCheckOnIdeas'];
}

export function useTitleGeneration({
  api,
  project,
  draft,
  isMountedRef,
  projectIdRef,
  onApplyTitle,
  onTitleIdeasChange,
  onNotify,
  runBatchCheckOnIdeas,
}: UseTitleGenerationParams): TitleGeneration {
  const { premise, styles } = draft;
  const [keywords, setKeywords] = useState<string[]>([...DEFAULT_KEYWORDS]);
  const [keywordInput, setKeywordInput] = useState<string>('');
  const [useLlm, setUseLlm] = useState<boolean>(false);
  const [generating, setGenerating] = useState<boolean>(false);
  const [generateError, setGenerateError] = useState<string | null>(null);
  const [applyingTitleId, setApplyingTitleId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  function handleAddKeyword(rawValue?: string): void {
    const value = (rawValue ?? keywordInput).trim();
    if (!value) {
      return;
    }
    if (!keywords.includes(value)) {
      setKeywords((prev) => [...prev, value]);
    }
    if (rawValue === undefined) {
      setKeywordInput('');
    }
  }

  function handleKeywordKeyDown(event: KeyboardEvent<HTMLInputElement>): void {
    if (event.key === 'Enter') {
      event.preventDefault();
      handleAddKeyword();
    }
  }

  function handleRemoveKeyword(target: string): void {
    setKeywords((prev) => prev.filter((item) => item !== target));
  }

  async function handleGenerateTitles(): Promise<void> {
    const originProjectId = project.id;
    setGenerating(true);
    setGenerateError(null);
    try {
      const res = await api.generateTitles({
        premise: premise.trim() || project.premise,
        styles: styles.length > 0 ? styles : project.styles,
        keywords,
        count: 6,
        useLlm,
      });
      if (!isMountedRef.current) {
        return;
      }
      if (projectIdRef.current !== originProjectId) {
        // 候选书名属于发起时的作品，切书后不能写进当前作品
        onNotify('已切换作品，本次生成的书名候选已丢弃', 'info');
        return;
      }
      if (res.ok) {
        onTitleIdeasChange(res.data, true);
        onNotify(`已生成 ${res.data.length} 个候选书名，正在自动执行全网查重…`, 'success');
        void runBatchCheckOnIdeas(res.data, false, false);
      } else {
        setGenerateError(res.error.message);
        onNotify(`生成标题失败：${res.error.message}`, 'error');
      }
    } catch (err: unknown) {
      if (!isMountedRef.current || projectIdRef.current !== originProjectId) {
        return;
      }
      const message = err instanceof Error ? err.message : '生成标题时发生网络或服务异常';
      setGenerateError(message);
      onNotify(message, 'error');
    } finally {
      if (isMountedRef.current) {
        setGenerating(false);
      }
    }
  }

  async function handleSelectTitle(idea: TitleIdea): Promise<void> {
    setApplyingTitleId(idea.id);
    try {
      await onApplyTitle(idea.title);
    } finally {
      if (isMountedRef.current) {
        setApplyingTitleId(null);
      }
    }
  }

  async function handleCopyTitle(idea: TitleIdea): Promise<void> {
    try {
      await navigator.clipboard.writeText(idea.title);
      if (!isMountedRef.current) {
        return;
      }
      setCopiedId(idea.id);
      onNotify(`已复制书名：${idea.title}`, 'info');
      window.setTimeout(() => {
        if (isMountedRef.current) {
          setCopiedId((prev) => (prev === idea.id ? null : prev));
        }
      }, 1500);
    } catch {
      onNotify('无法访问剪贴板', 'error');
    }
  }

  return {
    keywords,
    setKeywords,
    keywordInput,
    setKeywordInput,
    useLlm,
    setUseLlm,
    generating,
    generateError,
    setGenerateError,
    applyingTitleId,
    copiedId,
    handleAddKeyword,
    handleKeywordKeyDown,
    handleRemoveKeyword,
    handleGenerateTitles,
    handleSelectTitle,
    handleCopyTitle,
  };
}
