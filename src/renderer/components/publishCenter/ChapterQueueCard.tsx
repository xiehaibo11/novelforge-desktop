import { CheckSquare, Download, FileCode2, Square, Wand2 } from 'lucide-react';
import { useMemo, type Dispatch, type ReactElement, type SetStateAction } from 'react';
import type {
  ChapterPublishStatus,
  ChapterItem,
  ChapterQualityGateResult,
  PublishActionMode,
  PublishApiConfig,
} from '@shared/types';
import { openFactDoubts } from '@shared/factDoubts';
import type { BatchPolish } from '../../app/useBatchPolish';
import { PolishBar, PolishRowInfo } from './ChapterPolish';
import { PUBLISH_STATUS_BADGE } from './constants';
import type { UsedAiSelectProps } from './FanqiePublishBox';
import { PublishFooter } from './PublishFooter';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { IconButton } from '../ui/IconButton';
import { chapterMetrics } from '../../app/chapterMetrics';
import { pendingChapterIds } from './publishHelpers';
import type { PublishSubTab } from './types';

export interface ChapterQueueCardProps extends UsedAiSelectProps {
  readonly polish: BatchPolish;
  readonly chapters: ChapterItem[];
  readonly selectedIds: string[];
  readonly qualityResults: Record<string, ChapterQualityGateResult>;
  readonly pubConfig: PublishApiConfig;
  readonly setPubConfig: Dispatch<SetStateAction<PublishApiConfig>>;
  readonly exportingBundle: string | null;
  readonly handleExportBundle: (format: 'fanqie-txt' | 'qidian-txt' | 'json') => Promise<void>;
  readonly handleToggleSelect: (id: string) => void;
  readonly handleToggleSelectAll: () => void;
  readonly onJumpToWriter: (chapterId: string) => void;
  readonly onSendChapterToDeAi: (chapter: ChapterItem) => void;
  readonly setPortalChapterId: Dispatch<SetStateAction<string>>;
  readonly setSubTab: Dispatch<SetStateAction<PublishSubTab>>;
  readonly bypassGate: boolean;
  readonly setBypassGate: Dispatch<SetStateAction<boolean>>;
  readonly connectorConfigured: boolean;
  readonly handleApiBatchPublish: () => Promise<void>;
  readonly publishMode: PublishActionMode;
  readonly setPublishMode: Dispatch<SetStateAction<PublishActionMode>>;
  readonly publishingBatch: boolean;
}

export function ChapterQueueCard({
  polish,
  chapters,
  selectedIds,
  qualityResults,
  pubConfig,
  setPubConfig,
  exportingBundle,
  handleExportBundle,
  handleToggleSelect,
  handleToggleSelectAll,
  onJumpToWriter,
  onSendChapterToDeAi,
  setPortalChapterId,
  setSubTab,
  bypassGate,
  setBypassGate,
  connectorConfigured,
  handleApiBatchPublish,
  publishMode,
  setPublishMode,
  publishingBatch,
  usedAi,
  setUsedAi,
}: ChapterQueueCardProps): ReactElement {
  const pendingIds = useMemo(() => pendingChapterIds(chapters), [chapters]);
  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);
  const { words } = chapterMetrics(chapters);
  return (
    <div className="p-4 rounded-2xl bg-surface border border-border space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-border/80">
        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={handleToggleSelectAll}
            title="全选待发的章；已发布的和还没写的不勾"
            className="font-medium text-slate-200"
          >
            {pendingIds.length > 0 && pendingIds.every((id) => selectedSet.has(id)) ? (
              <CheckSquare className="w-3.5 h-3.5 text-accent" />
            ) : (
              <Square className="w-3.5 h-3.5 text-slate-400" />
            )}
            已选 {selectedIds.length} 章 · 待发共 {pendingIds.length} 章
          </Button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => void handleExportBundle('fanqie-txt')}
            disabled={exportingBundle !== null}
            className="font-medium text-slate-200"
          >
            <Download className="w-3.5 h-3.5 text-accent" />
            番茄连载稿 (.txt)
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => void handleExportBundle('qidian-txt')}
            disabled={exportingBundle !== null}
            className="font-medium text-slate-200"
          >
            <Download className="w-3.5 h-3.5 text-cyber" />
            起点连载稿 (.txt)
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => void handleExportBundle('json')}
            disabled={exportingBundle !== null}
            className="font-medium text-slate-200"
          >
            <FileCode2 className="w-3.5 h-3.5 text-success" />
            结构化发布包 (.json)
          </Button>
        </div>
      </div>

      <PolishBar polish={polish} chapters={chapters} selectedIds={selectedIds} />

      <div className="space-y-2 max-h-[380px] overflow-y-auto pr-1">
        {chapters.map((ch) => {
          const selected = selectedSet.has(ch.id);
          const wc = words.get(ch.id) ?? 0;
          const pubState: ChapterPublishStatus = ch.publishStatus ?? 'unpublished';
          const badge = PUBLISH_STATUS_BADGE[pubState];
          const gate = qualityResults[ch.id];

          return (
            <div
              key={ch.id}
              className={`nf-publish-row p-3 rounded-xl border transition-colors flex flex-wrap items-center justify-between gap-3 ${
                selected
                  ? 'bg-accent/10 border-accent/50'
                  : 'bg-panel/60 border-border hover:border-slate-600'
              }`}
            >
              <div className="flex items-start gap-2.5 min-w-0 flex-1">
                <IconButton
                  size="sm"
                  className="mt-0.5"
                  onClick={() => handleToggleSelect(ch.id)}
                  aria-label={`勾选第${ch.chapterNo}章`}
                  aria-pressed={selected}
                >
                  {selected ? (
                    <CheckSquare className="w-4 h-4 text-accent" />
                  ) : (
                    <Square className="w-4 h-4 text-slate-500" />
                  )}
                </IconButton>

                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone="neutral" size="xs" className="font-normal text-slate-400">
                      {ch.volumeName || '正文卷'}
                    </Badge>
                    <span className="text-xs font-semibold text-slate-100 truncate">
                      {ch.title}
                    </span>
                    <Badge tone={badge.tone} size="sm" className="font-semibold">
                      {badge.label}
                    </Badge>
                    <span
                      className={`text-[11px] font-mono tabular-nums ${
                        wc >= (pubConfig.minWordCountGate || 2000)
                          ? 'text-success font-semibold'
                          : 'text-warning'
                      }`}
                    >
                      {wc.toLocaleString()} 字
                    </span>
                    {ch.scheduledAt && (
                      <span className="text-[11px] font-mono text-cyber">
                        排期 {ch.scheduledAt}
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 text-[11px]">
                    {ch.publishedPlatforms && ch.publishedPlatforms.length > 0 && (
                      <span className="text-success">
                        已发渠道：{ch.publishedPlatforms.join(' / ')}
                      </span>
                    )}
                    {pubState === 'failed' && ch.publishError && (
                      <span className="text-danger">没发成功：{ch.publishError}</span>
                    )}
                    {(ch.incompleteReason || ch.reviewReason) && (
                      <span className="text-warning">待核稿 · {ch.incompleteReason || ch.reviewReason} 请点「编辑正文」。</span>
                    )}
                    {openFactDoubts(ch).length > 0 && (
                      <span className="text-warning">⚠ {openFactDoubts(ch).length} 处前后可能对不上，点「编辑正文」看</span>
                    )}
                    {gate && (
                      <span
                        className={
                          gate.passed ? 'text-success' : 'text-warning'
                        }
                      >
                        {gate.passed
                          ? `✓ 质检通过（${ch.aiScore === undefined ? 'AI 味还没检测' : `AI味 ${ch.aiScore}分`}）`
                          : `⚠ ${gate.issues.join('；')}`}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                <Button variant="secondary" size="xs" className="font-medium text-slate-200" onClick={() => onJumpToWriter(ch.id)}>
                  编辑正文
                </Button>
                <Button
                  variant="tinted"
                  tone="success"
                  size="xs"
                  className="font-medium"
                  onClick={() => onSendChapterToDeAi(ch)}
                  disabled={wc === 0}
                >
                  <Wand2 className="w-3 h-3" />
                  去AI味
                </Button>
                <Button
                  variant="tinted"
                  tone="accent"
                  size="xs"
                  className="font-semibold"
                  onClick={() => {
                    setPortalChapterId(ch.id);
                    setSubTab('portal');
                  }}
                >
                  官站发本章
                </Button>
              </div>
              <PolishRowInfo polish={polish} chapter={ch} />
            </div>
          );
        })}
      </div>
      {/* One-Click Open API Publish Footer */}
      <PublishFooter
        bypassGate={bypassGate}
        setBypassGate={setBypassGate}
        connectorConfigured={connectorConfigured}
        handleApiBatchPublish={handleApiBatchPublish}
        pubConfig={pubConfig}
        setPubConfig={setPubConfig}
        publishMode={publishMode}
        setPublishMode={setPublishMode}
        publishingBatch={publishingBatch}
        selectedIds={selectedIds}
        setSubTab={setSubTab}
        usedAi={usedAi}
        setUsedAi={setUsedAi}
      />
    </div>
  );
}
