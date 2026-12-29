import { useCallback, useEffect, useState } from 'react';
import type { Dispatch, RefObject, SetStateAction } from 'react';
import type { DesktopApi } from '@shared/ipc';
import type { FusionBlueprint, TitleIdea, TitleUniquenessReport } from '@shared/types';

export interface TitleUniquenessState {
  readonly titleReports: Record<string, TitleUniquenessReport>;
  readonly setTitleReports: Dispatch<SetStateAction<Record<string, TitleUniquenessReport>>>;
  readonly checkingTitles: boolean;
  readonly customCheckInput: string;
  readonly setCustomCheckInput: Dispatch<SetStateAction<string>>;
  readonly customCheckLoading: boolean;
  readonly customCheckReport: TitleUniquenessReport | null;
  readonly setCustomCheckReport: Dispatch<SetStateAction<TitleUniquenessReport | null>>;
  readonly getReportForIdea: (idea: TitleIdea) => TitleUniquenessReport | undefined;
  readonly runBatchTitleCheck: (titles: readonly string[], forceRefresh: boolean, silent?: boolean) => Promise<void>;
  readonly handleCheckCustomTitle: () => Promise<void>;
}

interface UseTitleUniquenessChecksParams {
  readonly api: DesktopApi;
  readonly onNotify: (message: string, level?: 'success' | 'info' | 'error') => void;
  readonly isMountedRef: RefObject<boolean>;
  readonly activeBlueprint: FusionBlueprint | null;
  readonly autoCheckedBpIdsRef: RefObject<Set<string>>;
  readonly projectId: string;
  readonly resetVersion: number;
}

export function useTitleUniquenessChecks({
  api,
  onNotify,
  isMountedRef,
  activeBlueprint,
  autoCheckedBpIdsRef,
  projectId,
  resetVersion,
}: UseTitleUniquenessChecksParams): TitleUniquenessState {
  // Full-web title uniqueness check & auto-dedup state
  const [titleReports, setTitleReports] = useState<Record<string, TitleUniquenessReport>>({});
  const [checkingTitles, setCheckingTitles] = useState<boolean>(false);

  const [customCheckInput, setCustomCheckInput] = useState<string>('');
  const [customCheckLoading, setCustomCheckLoading] = useState<boolean>(false);
  const [customCheckReport, setCustomCheckReport] = useState<TitleUniquenessReport | null>(null);

  // 切换作品或完成新立项时清理旧书查重与临时弹窗缓存
  useEffect(() => {
    setCustomCheckInput('');
    setCustomCheckReport(null);
    setTitleReports({});
    autoCheckedBpIdsRef.current.clear();
  }, [projectId, resetVersion]);

  const getReportForIdea = useCallback(
    (idea: TitleIdea): TitleUniquenessReport | undefined =>
      titleReports[idea.title.trim()] ?? idea.uniqueness,
    [titleReports],
  );

  const runBatchTitleCheck = useCallback(
    async (titles: readonly string[], forceRefresh: boolean, silent = false): Promise<void> => {
      const cleaned = titles.map((t) => t.trim()).filter((t) => t.length > 0);
      if (cleaned.length === 0) {
        return;
      }
      setCheckingTitles(true);
      try {
        const res = await api.checkTitlesUniqueness(cleaned, forceRefresh);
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
            const dupCount = res.data.filter((r) => r.status === 'duplicate').length;
            const simCount = res.data.filter((r) => r.status === 'similar').length;
            const uniqCount = res.data.filter((r) => r.status === 'unique').length;
            if (dupCount > 0) {
              onNotify(
                `全网查重完成：发现 ${dupCount} 个重名书名（已拦截）、${simCount} 个疑似撞名，建议一键替换`,
                'error',
              );
            } else if (simCount > 0) {
              onNotify(
                `全网查重完成：${uniqCount} 个未见重名，${simCount} 个高度相似可按需微调`,
                'info',
              );
            } else if (uniqCount < res.data.length) {
              onNotify(`有 ${res.data.length - uniqCount} 个书名待番茄复查`, 'info');
            } else {
              onNotify(`全网查重通过：全部 ${uniqCount} 个候选书名均未发现重名！`, 'success');
            }
          }
        } else if (!silent) {
          onNotify(`全网查重失败：${res.error.message}`, 'error');
        }
      } catch (err: unknown) {
        if (!isMountedRef.current || silent) {
          return;
        }
        onNotify(err instanceof Error ? err.message : '全网查重异常', 'error');
      } finally {
        if (isMountedRef.current) {
          setCheckingTitles(false);
        }
      }
    },
    [api, onNotify],
  );

  // 自动对未附带查重报告的蓝图书名执行一次后台全网查重
  useEffect(() => {
    if (!activeBlueprint) {
      return;
    }
    const missing = activeBlueprint.recommendedTitles.filter(
      (idea) => !idea.uniqueness && !titleReports[idea.title.trim()],
    );
    if (missing.length === 0 || autoCheckedBpIdsRef.current.has(activeBlueprint.id)) {
      return;
    }
    autoCheckedBpIdsRef.current.add(activeBlueprint.id);
    void runBatchTitleCheck(
      missing.map((m) => m.title),
      false,
      true,
    );
  }, [activeBlueprint, runBatchTitleCheck, titleReports]);

  async function handleCheckCustomTitle(): Promise<void> {
    const trimmed = customCheckInput.trim();
    if (!trimmed) {
      onNotify('请先输入待全网查重的书名', 'error');
      return;
    }
    setCustomCheckLoading(true);
    setCustomCheckReport(null);
    try {
      const res = await api.checkTitlesUniqueness([trimmed], true);
      if (!isMountedRef.current) {
        return;
      }
      if (res.ok && res.data[0]) {
        const rep = res.data[0];
        setCustomCheckReport(rep);
        setTitleReports((prev) => ({ ...prev, [rep.title.trim()]: rep }));
      } else if (!res.ok) {
        onNotify(`查重失败：${res.error.message}`, 'error');
      }
    } finally {
      if (isMountedRef.current) {
        setCustomCheckLoading(false);
      }
    }
  }

  return {
    titleReports, setTitleReports, checkingTitles, customCheckInput, setCustomCheckInput, customCheckLoading,
    customCheckReport, setCustomCheckReport, getReportForIdea, runBatchTitleCheck, handleCheckCustomTitle,
  };
}
