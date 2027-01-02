import { Check, CheckCircle2, CheckSquare, Copy, Send, Square } from 'lucide-react';
import type { ReactElement } from 'react';
import { CREATOR_PLATFORMS } from '@shared/constants';
import { FanqiePublishBox } from './FanqiePublishBox';
import type { UsedAiSelectProps } from './FanqiePublishBox';
import { cleanTextForCopy, countWords } from './publishHelpers';
import type { ChapterItem, CreatorPlatformId, PublishApiConfig } from '@shared/types';
import type { Dispatch, SetStateAction } from 'react';
import { cn, FOCUS_RING } from '../ui/cn';
import { inputVariants } from '../ui/Input';
import { Button } from '../ui/Button';

export interface PortalQueueAsideProps extends UsedAiSelectProps {
  readonly fanqieLoggedIn: boolean;
  readonly publishingBatch: boolean;
  readonly handlePublishToFanqie: (chapterId: string) => Promise<void>;
  readonly chapters: ChapterItem[];
  readonly activePortalChapter: ChapterItem | null;
  readonly setPortalChapterId: Dispatch<SetStateAction<string>>;
  readonly activePlatform: CreatorPlatformId;
  readonly pubConfig: PublishApiConfig;
  readonly copiedKey: string | null;
  readonly aiDisclosureChecked: boolean;
  readonly setAiDisclosureChecked: Dispatch<SetStateAction<boolean>>;
  readonly handleCopyText: (key: string, text: string, label: string) => Promise<void>;
  readonly handleMarkChapterPublished: (chapter: ChapterItem, platformLabel: string) => Promise<void>;
}

export function PortalQueueAside({
  chapters,
  activePortalChapter,
  setPortalChapterId,
  activePlatform,
  pubConfig,
  copiedKey,
  aiDisclosureChecked,
  setAiDisclosureChecked,
  handleCopyText,
  handleMarkChapterPublished,
  fanqieLoggedIn,
  publishingBatch,
  handlePublishToFanqie,
  usedAi,
  setUsedAi,
}: PortalQueueAsideProps): ReactElement {
  return (
    <aside className="bg-surface border border-border rounded-2xl p-4 space-y-3.5 flex flex-col">
      <div className="space-y-1">
        <h3 className="text-xs font-bold text-slate-100 flex items-center gap-1.5">
          <Send className="w-3.5 h-3.5 text-accent" />
          合规极速发文助手 · {CREATOR_PLATFORMS[activePlatform].label}
        </h3>
        <p className="text-[11px] text-slate-400 leading-relaxed">
          {CREATOR_PLATFORMS[activePlatform].loginHint}。在弹出的官方后台新建章节框中依次粘贴下方清洗好的标题与正文，人工点官方「发布/定时发布」，100% 零风控。
        </p>
      </div>

      {/* Chapter selector */}
      <div className="space-y-1.5">
        <label className="text-[11px] font-semibold text-slate-300">选择当前待发布章节</label>
        <select
          value={activePortalChapter?.id ?? ''}
          onChange={(e) => setPortalChapterId(e.target.value)}
          className={cn(inputVariants({ size: 'sm' }), 'w-full')}
        >
          {chapters.map((ch) => (
            <option key={ch.id} value={ch.id}>
              {ch.publishStatus === 'published' ? '✓ [已发] ' : '○ '}
              {ch.title} ({countWords(ch.content)}字)
            </option>
          ))}
        </select>
      </div>

      {activePortalChapter && (
        <div className="flex-1 flex flex-col gap-3">
          <div className="p-3 rounded-xl bg-panel/70 border border-border space-y-1.5 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-slate-100 truncate">
                {activePortalChapter.title}
              </span>
              <span className="font-mono text-[11px] text-cyber shrink-0">
                {countWords(activePortalChapter.content).toLocaleString()} 字
              </span>
            </div>
            {activePortalChapter.scheduledAt && (
              <div className="text-[11px] text-accent font-mono">
                建议定时时间：{activePortalChapter.scheduledAt}
              </div>
            )}
            <div className="text-[11px] text-slate-400 line-clamp-4 leading-relaxed bg-surface/70 p-2 rounded-lg border border-border/70">
              {cleanTextForCopy(
                activePortalChapter.content,
                pubConfig.autoCleanFormat,
                pubConfig.indentParagraphs,
              ) || '（本章暂无正文，请先回写作工坊扩写 4000 字）'}
            </div>
          </div>

          {activePlatform === 'fanqie' && (
            <FanqiePublishBox
              chapter={activePortalChapter}
              loggedIn={fanqieLoggedIn}
              publishing={publishingBatch}
              onPublish={handlePublishToFanqie}
              usedAi={usedAi}
              setUsedAi={setUsedAi}
            />
          )}

          {/* Step-by-step 1-click copy buttons */}
          <div className="space-y-2">
            <Button
              variant="secondary"
              size="md"
              className="w-full justify-between font-semibold text-slate-100"
              onClick={() => void handleCopyText('title', activePortalChapter.title, '章节标题')}
            >
              <span>① 复制章节标题</span>
              {copiedKey === 'title' ? (
                <Check className="w-3.5 h-3.5 text-success" />
              ) : (
                <Copy className="w-3.5 h-3.5 text-cyber" />
              )}
            </Button>

            <Button
              variant="primary"
              size="lg"
              className="w-full justify-between font-bold shadow-sm"
              onClick={() =>
                void handleCopyText(
                  'body',
                  cleanTextForCopy(
                    activePortalChapter.content,
                    pubConfig.autoCleanFormat,
                    pubConfig.indentParagraphs,
                  ),
                  `纯净正文（${countWords(activePortalChapter.content)}字）`,
                )
              }
            >
              <span>
                ② 一键清洗并复制正文（{countWords(activePortalChapter.content)}字）
              </span>
              {copiedKey === 'body' ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
            </Button>

            <Button
              variant="secondary"
              size="md"
              className="w-full justify-between font-semibold text-slate-200"
              onClick={() =>
                void handleCopyText(
                  'note',
                  activePortalChapter.authorNote?.trim() || pubConfig.defaultAuthorNote,
                  '作家的话',
                )
              }
            >
              <span>③ 复制「作家的话 / 求催更」</span>
              {copiedKey === 'note' ? (
                <Check className="w-3.5 h-3.5 text-success" />
              ) : (
                <Copy className="w-3.5 h-3.5 text-slate-400" />
              )}
            </Button>

            <button
              type="button"
              aria-pressed={aiDisclosureChecked}
              onClick={() => setAiDisclosureChecked((prev) => !prev)}
              className={`w-full text-left p-2.5 rounded-xl border transition-colors flex items-start gap-2 focus-visible:outline-none ${FOCUS_RING} ${
                aiDisclosureChecked
                  ? 'bg-success/10 border-success/40 text-success'
                  : 'bg-panel/80 border-cyber/35 text-slate-300 hover:border-cyber/60'
              }`}
            >
              {aiDisclosureChecked ? (
                <CheckSquare className="w-4 h-4 text-success shrink-0 mt-0.5" />
              ) : (
                <Square className="w-4 h-4 text-cyber shrink-0 mt-0.5" />
              )}
              <div className="space-y-0.5 text-[11px] leading-relaxed">
                <div className="font-semibold">
                  发布前核对：在弹出的官方编辑页勾选「AI 辅助创作 / AI 写作」
                </div>
                <p className="text-[10px] opacity-80">
                  番茄、起点等平台均已支持 AI 辅助创作合规发布；若本章使用 AI 扩写，请按平台规范勾选官方 AI 标识并确认正文已做去 AI 味精修。
                </p>
              </div>
            </button>

            <Button
              variant="tinted"
              tone="success"
              size="md"
              className="w-full font-semibold"
              onClick={() => {
                setAiDisclosureChecked(false);
                void handleMarkChapterPublished(activePortalChapter, CREATOR_PLATFORMS[activePlatform].label);
              }}
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              ④ 已在官方后台提交发布 → 标记已发并切下一章
            </Button>
          </div>
        </div>
      )}
    </aside>
  );
}
