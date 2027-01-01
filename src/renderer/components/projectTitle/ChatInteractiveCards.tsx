// 对话气泡内工具调用轨迹条与结构化业务卡片组合器（纯展示组件）。
import type { ReactElement } from 'react';
import { AlertTriangle, Check, GraduationCap, Layers, Wrench } from 'lucide-react';
import type {
  ProjectChatCard,
  ProjectChatToolTrace,
  ProjectSettingProposal,
  TitleUniquenessReport,
} from '@shared/types';
import { Badge } from '../ui/Badge';
import { cn } from '../ui/cn';
import { Spinner } from '../ui/Spinner';
import { ToggleChip } from '../ui/ToggleChip';
import { ChatProposalCard } from './ChatProposalCard';
import { ChatTitleCandidatesCard } from './ChatTitleCandidatesCard';

export interface ChatInteractiveCardsProps {
  readonly toolTraces?: readonly ProjectChatToolTrace[];
  readonly cards?: readonly ProjectChatCard[];
  readonly selectedReferenceIds: readonly string[];
  readonly selectedTitle?: string;
  readonly isStreaming?: boolean;
  readonly hasWrittenChapters: boolean;
  readonly applyingProposal: boolean;
  readonly onPickTitle: (title: string, report?: TitleUniquenessReport) => void;
  readonly onPickAndPropose?: (title: string, report?: TitleUniquenessReport) => void;
  readonly onToggleReferenceBook: (bookId: string) => void;
  readonly onPreviewProposal: (proposal: ProjectSettingProposal) => void;
  readonly onRefineProposal?: (proposal: ProjectSettingProposal) => void;
  readonly onCommitProposal: (
    proposal: ProjectSettingProposal,
    action: 'apply-current' | 'create-new',
    jumpToWriter?: boolean,
  ) => void;
}

export function ChatInteractiveCards({
  toolTraces,
  cards,
  selectedReferenceIds,
  selectedTitle,
  isStreaming,
  hasWrittenChapters,
  applyingProposal,
  onPickTitle,
  onPickAndPropose,
  onToggleReferenceBook,
  onPreviewProposal,
  onRefineProposal,
  onCommitProposal,
}: ChatInteractiveCardsProps): ReactElement | null {
  const hasTools = Boolean(toolTraces && toolTraces.length > 0);
  const hasCards = Boolean(cards && cards.length > 0);
  if (!hasTools && !hasCards) return null;

  return (
    <div className="space-y-2.5 pt-1">
      {hasTools && (
        <div className="flex flex-col gap-1.5">
          {toolTraces?.map((trace) => (
            <div
              key={trace.callId}
              className="inline-flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-canvas/75 border border-border text-[11px] text-slate-300"
            >
              {trace.status === 'running' ? (
                <Spinner className="text-cyber-ink" />
              ) : trace.status === 'error' ? (
                <AlertTriangle className="w-3.5 h-3.5 text-warning shrink-0" />
              ) : (
                <Wrench className="w-3.5 h-3.5 text-success shrink-0" />
              )}
              <span className="truncate">{trace.summary}</span>
            </div>
          ))}
        </div>
      )}

      {cards?.map((card, cardIdx) => {
        if (card.kind === 'title-candidates') {
          return (
            <ChatTitleCandidatesCard
              key={`titles-${cardIdx}`}
              items={card.items}
              selectedTitle={selectedTitle}
              isStreaming={isStreaming}
              onPickTitle={onPickTitle}
              onPickAndPropose={onPickAndPropose}
            />
          );
        }
        if (card.kind === 'project-proposal') {
          return (
            <ChatProposalCard
              key={`prop-${cardIdx}`}
              proposal={card.proposal}
              hasWrittenChapters={hasWrittenChapters}
              isStreaming={isStreaming}
              applyingProposal={applyingProposal}
              onPreviewProposal={onPreviewProposal}
              onRefineProposal={onRefineProposal}
              onCommitProposal={onCommitProposal}
            />
          );
        }
        if (card.kind === 'reference-books') {
          return (
            <div
              key={`refs-${cardIdx}`}
              className="rounded-xl border border-border bg-canvas/85 p-3 space-y-2"
            >
              <div className="text-xs font-semibold text-slate-100 flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5 text-cyber-ink" />
                热门对标与拆书资产（可勾选作为二创骨架参考）
              </div>
              <div className="space-y-1.5">
                {card.items.map((book) => {
                  const selected = selectedReferenceIds.includes(book.id);
                  return (
                    <div
                      key={book.id}
                      className="flex items-center justify-between gap-2 p-2 rounded-lg bg-panel border border-border text-xs"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span className="font-semibold text-slate-100 truncate">
                            《{book.title.replace(/^《|》$/g, '')}》
                          </span>
                          <Badge className="font-normal text-slate-400">{book.category}</Badge>
                        </div>
                        <p className="text-[11px] text-slate-400 line-clamp-1 mt-0.5">{book.highlight}</p>
                      </div>
                      <ToggleChip
                        selected={selected}
                        onClick={() => onToggleReferenceBook(book.id)}
                        className={cn('gap-1 font-semibold shrink-0', !selected && 'bg-surface hover:text-slate-100')}
                      >
                        {selected && <Check className="w-3 h-3" />}
                        {selected ? '已选对标' : '选为对标'}
                      </ToggleChip>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        }

        return (
          <div
            key={`skill-${cardIdx}`}
            className="rounded-xl border border-success/40 bg-success/10 p-3 flex items-center gap-2.5 text-xs"
          >
            <GraduationCap className="w-4 h-4 text-success shrink-0" />
            <div>
              <div className="font-semibold text-success">
                已将自定义技能「{card.skill.title}」写入全局设置技能库
              </div>
              <div className="text-[11px] text-slate-300">{card.skill.summary}</div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
