import { useState } from 'react';
import type { Dispatch, RefObject, SetStateAction } from 'react';
import type { DesktopApi } from '@shared/ipc';
import type { TitleUniquenessReport } from '@shared/types';
import type { ProjectDraft } from './useProjectDraft';

export interface TitleChecks {
  readonly checkingProjectTitle: boolean;
  readonly projectTitleReport: TitleUniquenessReport | null;
  readonly setProjectTitleReport: Dispatch<SetStateAction<TitleUniquenessReport | null>>;
  readonly handleCheckProjectTitle: () => Promise<void>;
}

interface UseTitleChecksParams {
  readonly api: DesktopApi;
  readonly draft: ProjectDraft;
  readonly isMountedRef: RefObject<boolean>;
  readonly onNotify: (message: string, level?: 'success' | 'info' | 'error') => void;
}

/** 作品设定里「全网查重」按钮：只查当前书名 */
export function useTitleChecks({ api, draft, isMountedRef, onNotify }: UseTitleChecksParams): TitleChecks {
  const [checkingProjectTitle, setCheckingProjectTitle] = useState<boolean>(false);
  const [projectTitleReport, setProjectTitleReport] = useState<TitleUniquenessReport | null>(null);

  async function handleCheckProjectTitle(): Promise<void> {
    const clean = draft.title.trim();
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

  return { checkingProjectTitle, projectTitleReport, setProjectTitleReport, handleCheckProjectTitle };
}
