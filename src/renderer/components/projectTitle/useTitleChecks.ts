import { useState } from 'react';
import type { Dispatch, RefObject, SetStateAction } from 'react';
import type { DesktopApi } from '@shared/ipc';
import type { TitleIdea, TitleUniquenessReport } from '@shared/types';
import type { ProjectDraft } from './useProjectDraft';

export interface TitleChecks {
  readonly checkingProjectTitle: boolean;
  readonly projectTitleReport: TitleUniquenessReport | null;
  readonly setProjectTitleReport: Dispatch<SetStateAction<TitleUniquenessReport | null>>;
  readonly checkingBatch: boolean;
  readonly titleReports: Record<string, TitleUniquenessReport>;
  readonly setTitleReports: Dispatch<SetStateAction<Record<string, TitleUniquenessReport>>>;
  readonly replacingId: string | null;
  readonly handleCheckProjectTitle: () => Promise<void>;
  readonly runBatchCheckOnIdeas: (
    ideas: readonly TitleIdea[],
    forceRefresh: boolean,
    silent?: boolean,
  ) => Promise<void>;
  readonly handleReplaceTitleIdea: (idea: TitleIdea) => Promise<void>;
}

interface UseTitleChecksParams {
  readonly api: DesktopApi;
  readonly draft: ProjectDraft;
  readonly titleIdeas: TitleIdea[];
  readonly hasGeneratedTitles: boolean;
  readonly isMountedRef: RefObject<boolean>;
  readonly onTitleIdeasChange: (ideas: TitleIdea[], generated: boolean) => void;
  readonly onNotify: (message: string, level?: 'success' | 'info' | 'error') => void;
}

export function useTitleChecks({
  api,
  draft,
  titleIdeas,
  hasGeneratedTitles,
  isMountedRef,
  onTitleIdeasChange,
  onNotify,
}: UseTitleChecksParams): TitleChecks {
  const { title, premise, styles } = draft;
  // Full-web title uniqueness checker state
  const [checkingProjectTitle, setCheckingProjectTitle] = useState<boolean>(false);
  const [projectTitleReport, setProjectTitleReport] = useState<TitleUniquenessReport | null>(null);
  const [checkingBatch, setCheckingBatch] = useState<boolean>(false);
  const [titleReports, setTitleReports] = useState<Record<string, TitleUniquenessReport>>({});
  const [replacingId, setReplacingId] = useState<string | null>(null);

  async function handleCheckProjectTitle(): Promise<void> {
    const clean = title.trim();
    if (!clean) {
      onNotify('请先填写作品书名后再执行全网查重', 'error');
      return;
    }
    setCheckingProjectTitle(true);
    try {
      const res = await api.checkTitlesUniqueness([clean], true);
      if (!isMountedRef.current) {
        return;
      }
      if (res.ok && res.data[0]) {
        setProjectTitleReport(res.data[0]);
        if (res.data[0].status === 'duplicate') {
          onNotify(`当前书名在全网已存在重名，建议更换唯一书名`, 'error');
        } else if (res.data[0].status === 'similar') {
          onNotify(`当前书名存在近似撞名风险（${res.data[0].maxSimilarity}%），建议微调`, 'info');
        } else if (res.data[0].status === 'unique') {
          onNotify('全网查重通过：未发现重名或高危撞名！', 'success');
        }
      } else if (!res.ok) {
        onNotify(`查重失败：${res.error.message}`, 'error');
      }
    } finally {
      if (isMountedRef.current) {
        setCheckingProjectTitle(false);
      }
    }
  }

  async function runBatchCheckOnIdeas(
    ideas: readonly TitleIdea[],
    forceRefresh: boolean,
    silent = false,
  ): Promise<void> {
    if (ideas.length === 0) {
      return;
    }
    setCheckingBatch(true);
    try {
      const res = await api.checkTitlesUniqueness(
        ideas.map((i) => i.title),
        forceRefresh,
      );
      if (!isMountedRef.current) {
        return;
      }
      if (res.ok) {
        setTitleReports((prev) => {
          const next = { ...prev };
          for (const rep of res.data) {
            next[rep.title.trim()] = rep;
          }
          return next;
        });
        if (!silent) {
          const dup = res.data.filter((r) => r.status === 'duplicate').length;
          const uniq = res.data.filter((r) => r.status === 'unique').length;
          onNotify(
            dup > 0
              ? `全网查重完成：${uniq} 个唯一，发现 ${dup} 个重名已拦截`
              : `全网查重完成：${uniq}/${res.data.length} 个候选书名全网唯一`,
            dup > 0 ? 'error' : 'success',
          );
        }
      } else if (!silent) {
        onNotify(`批量查重失败：${res.error.message}`, 'error');
      }
    } finally {
      if (isMountedRef.current) {
        setCheckingBatch(false);
      }
    }
  }

  async function handleReplaceTitleIdea(idea: TitleIdea): Promise<void> {
    setReplacingId(idea.id);
    try {
      const res = await api.replaceDuplicateTitle({
        conflictTitle: idea.title,
        premise: premise.trim(),
        styles,
        avoidTitles: titleIdeas.map((t) => t.title),
      });
      if (!isMountedRef.current) {
        return;
      }
      if (res.ok) {
        const nextIdea: TitleIdea = {
          ...res.data.idea,
          id: idea.id,
          uniqueness: res.data.report,
        };
        setTitleReports((prev) => ({ ...prev, [nextIdea.title.trim()]: res.data.report }));
        onTitleIdeasChange(
          titleIdeas.map((t) => (t.id === idea.id ? nextIdea : t)),
          hasGeneratedTitles,
        );
        onNotify(`已替换为唯一新书名：${nextIdea.title}`, 'success');
      } else {
        onNotify(`换名失败：${res.error.message}`, 'error');
      }
    } finally {
      if (isMountedRef.current) {
        setReplacingId(null);
      }
    }
  }

  return {
    checkingProjectTitle,
    projectTitleReport,
    setProjectTitleReport,
    checkingBatch,
    titleReports,
    setTitleReports,
    replacingId,
    handleCheckProjectTitle,
    runBatchCheckOnIdeas,
    handleReplaceTitleIdea,
  };
}
