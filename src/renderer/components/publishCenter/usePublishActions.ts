import { useRef } from 'react';
import type { PublishCenterViewProps, PublishFormState } from './types';
import type { AppSettings, ChapterItem, PublishApiConfig, PublishChapterRequest } from '@shared/types';
import { DEFAULT_PUBLISH_CONFIG } from '@shared/constants';

export interface PublishActions {
  readonly handleMarkChapterPublished: (chapter: ChapterItem, platformLabel: string) => Promise<void>;
  readonly handleSavePublishConfig: () => Promise<boolean>;
  readonly handleTestConnector: () => Promise<void>;
  readonly handleApiBatchPublish: () => Promise<void>;
  readonly handlePublishToFanqie: (chapterId: string) => Promise<void>;
  readonly handleExportBundle: (format: 'fanqie-txt' | 'qidian-txt' | 'json') => Promise<void>;
}

/** 标记已发布、保存接口配置、接口测试、批量 API 发布与发布稿导出。 */
export function usePublishActions(options: PublishCenterViewProps, form: PublishFormState): PublishActions {
  const { api, project, chapters, settings, onChaptersSaved, onSettingsSaved, onNotify } = options;
  // 异步回调里读取当前书，发现已切书则丢弃章节结果，避免 A 书的列表覆盖 B 书
  const projectIdRef = useRef(project.id);
  projectIdRef.current = project.id;
  const {
    isMountedRef,
    selectedIds,
    setSelectedIds,
    usedAi,
    bypassGate,
    publishMode,
    pubConfig,
    setPortalChapterId,
    setPublishingBatch,
    setLastPublishResults,
    setSavingConfig,
    setTestingConnector,
    setTestConnectorResult,
    setExportingBundle,
  } = form;

  async function handleMarkChapterPublished(
    chapter: ChapterItem,
    platformLabel: string,
  ): Promise<void> {
    const nowIso = new Date().toISOString();
    const nextPlatforms = Array.from(
      new Set([...(chapter.publishedPlatforms ?? []), platformLabel]),
    );
    const updated = chapters.map((ch) =>
      ch.id === chapter.id
        ? {
            ...ch,
            publishStatus: 'published' as const,
            publishedAt: nowIso,
            publishedPlatforms: nextPlatforms,
            updatedAt: nowIso,
          }
        : ch,
    );
    const originProjectId = project.id;
    const res = await api.saveChapters(updated, originProjectId);
    if (!isMountedRef.current) return;
    if (projectIdRef.current !== originProjectId) {
      onNotify('已切换到其他作品，发布状态已保存到原作品，当前列表未刷新', 'info');
      return;
    }
    if (res.ok) {
      onChaptersSaved(res.data);
      setSelectedIds((prev) => prev.filter((id) => id !== chapter.id));
      onNotify(`已将「${chapter.title}」标记为已发布至 ${platformLabel}`, 'success');
      // 自动推进到下一待发章
      const curIdx = res.data.findIndex((c) => c.id === chapter.id);
      const next = res.data.slice(curIdx + 1).find((c) => c.publishStatus !== 'published');
      if (next) {
        setPortalChapterId(next.id);
      }
    } else {
      onNotify(`更新发布状态失败：${res.error.message}`, 'error');
    }
  }

  async function handleSavePublishConfig(): Promise<boolean> {
    setSavingConfig(true);
    try {
      const nextSettings: AppSettings = {
        ...settings,
        publishing: pubConfig,
      };
      const res = await api.saveSettings(nextSettings);
      if (!isMountedRef.current) return false;
      if (res.ok) {
        onSettingsSaved(res.data);
        onNotify('发布接口与质检门禁配置已加密保存', 'success');
        return true;
      }
      onNotify(`保存发布配置失败：${res.error.message}`, 'error');
      return false;
    } finally {
      if (isMountedRef.current) {
        setSavingConfig(false);
      }
    }
  }

  async function handleTestConnector(): Promise<void> {
    setTestingConnector(true);
    setTestConnectorResult(null);
    try {
      const res = await api.testPublishConnector(pubConfig);
      if (!isMountedRef.current) return;
      if (res.ok) {
        setTestConnectorResult({
          ok: true,
          message: res.data.detail,
          latencyMs: res.data.latencyMs,
        });
        onNotify(`发布接口测试通过（${res.data.latencyMs}ms）`, 'success');
      } else {
        setTestConnectorResult({
          ok: false,
          message: res.error.message,
        });
        onNotify(`接口测试失败：${res.error.message}`, 'error');
      }
    } finally {
      if (isMountedRef.current) {
        setTestingConnector(false);
      }
    }
  }

  async function handleApiBatchPublish(): Promise<void> {
    if (selectedIds.length === 0) {
      onNotify('请先勾选至少 1 个待发布章节', 'error');
      return;
    }
    await publishNow({ chapterIds: selectedIds, connector: pubConfig.activeConnector, mode: publishMode });
  }

  async function handlePublishToFanqie(chapterId: string): Promise<void> {
    await publishNow({ chapterIds: [chapterId], connector: 'fanqie', mode: 'publish' });
  }

  async function publishNow(
    req: Pick<PublishChapterRequest, 'chapterIds' | 'connector' | 'mode'>,
  ): Promise<void> {
    setPublishingBatch(true);
    setLastPublishResults([]);
    const originProjectId = project.id;
    try {
      // 若用户刚修改或切换了发布通道/密钥尚未点保存，先自动落盘，避免主进程读到旧配置
      const savedPub: PublishApiConfig = {
        ...DEFAULT_PUBLISH_CONFIG,
        ...(settings.publishing ?? {}),
      };
      if (JSON.stringify(pubConfig) !== JSON.stringify(savedPub)) {
        const saveRes = await api.saveSettings({
          ...settings,
          publishing: pubConfig,
        });
        if (!isMountedRef.current) return;
        if (!saveRes.ok) {
          onNotify(`自动保存发布配置失败：${saveRes.error.message}`, 'error');
          return;
        }
        onSettingsSaved(saveRes.data);
      }

      const res = await api.publishChapters({
        ...req,
        bypassQualityGate: bypassGate,
        usedAi,
      });
      // 发番茄要好几分钟，作者可能已经切到别的页面：照样更新章节状态并提示，不按「页面已关」丢掉
      if (res.ok) {
        const { results, succeeded, failed } = res.data;
        onChaptersSaved([...res.data.updatedChapters], originProjectId);
        if (projectIdRef.current === originProjectId) {
          setLastPublishResults([...results]);
          // 番茄上本来就有、这次只补记成「已发布」的章也要取消勾选
          const sent = new Set([
            ...results.filter((r) => r.ok).map((r) => r.chapterId),
            ...res.data.updatedChapters.filter((c) => c.publishStatus === 'published').map((c) => c.id),
          ]);
          setSelectedIds((prev) => prev.filter((id) => !sent.has(id)));
        }
        const problem = results.find((r) => !r.ok);
        const verb = req.mode === 'draft' ? '存进草稿箱' : '发出';
        if (!problem) {
          onNotify(`已${verb} ${succeeded} 章`, 'success');
        } else {
          onNotify(
            `已${verb} ${succeeded} 章，${failed} 章没发。「${problem.title}」：${problem.message}`,
            succeeded > 0 ? 'info' : 'error',
          );
        }
      } else {
        onNotify(`发布请求失败：${res.error.message}`, 'error');
      }
    } finally {
      if (isMountedRef.current) {
        setPublishingBatch(false);
      }
    }
  }

  async function handleExportBundle(format: 'fanqie-txt' | 'qidian-txt' | 'json'): Promise<void> {
    setExportingBundle(format);
    try {
      const res = await api.exportPublishBundle({
        format,
        chapterIds: selectedIds.length > 0 ? selectedIds : undefined,
        indentParagraphs: pubConfig.indentParagraphs,
      });
      if (!isMountedRef.current) return;
      if (!res.ok) {
        onNotify(`导出失败：${res.error.message}`, 'error');
      } else if (res.data) {
        onNotify(
          `已导出 ${res.data.exportedCount} 章连载发布稿：${res.data.savedPath}`,
          'success',
        );
      }
    } finally {
      if (isMountedRef.current) {
        setExportingBundle(null);
      }
    }
  }

  return {
    handleMarkChapterPublished,
    handleSavePublishConfig,
    handleTestConnector,
    handleApiBatchPublish,
    handlePublishToFanqie,
    handleExportBundle,
  };
}
