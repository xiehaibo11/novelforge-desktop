// 对话内嵌候选书名与全网深度查重结果交互卡（纯展示组件）。
import type { ReactElement } from 'react';
import { AlertTriangle, Check, Sparkles } from 'lucide-react';
import type { TitleCandidateCardItem, TitleUniquenessReport } from '@shared/types';
import { TitleUniquenessBadge } from '../TitleUniquenessBadge';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { cn } from '../ui/cn';

export interface ChatTitleCandidatesCardProps {
  readonly items: readonly TitleCandidateCardItem[];
  readonly selectedTitle?: string;
  readonly isStreaming?: boolean;
  readonly onPickTitle: (title: string, report?: TitleUniquenessReport) => void;
  readonly onPickAndPropose?: (title: string, report?: TitleUniquenessReport) => void;
}

const stripTitleBrackets = (raw: string): string => raw.replace(/^《+|》+$/g, '').trim();

export function ChatTitleCandidatesCard({
  items,
  selectedTitle = '',
  isStreaming = false,
  onPickTitle,
  onPickAndPropose,
}: ChatTitleCandidatesCardProps): ReactElement {
  const activeKey = stripTitleBrackets(selectedTitle);

  return (
    <div className="rounded-xl border border-cyber/35 bg-canvas/85 p-3 space-y-2">
      <div className="text-xs font-semibold text-slate-100 flex items-center justify-between gap-2">
        <span>
          候选书名与全网深度查重（<span className="font-mono tabular-nums">{items.length}</span> 个）
        </span>
        <span className="text-[11px] font-normal text-slate-400">选中后可一键生成立项卡直达写书</span>
      </div>
      <div className="space-y-1.5">
        {items.map((item) => {
          const isSelected = activeKey.length > 0 && stripTitleBrackets(item.title) === activeKey;
          return (
            <div
              key={item.title}
              className={cn(
                'flex flex-wrap items-center justify-between gap-2 p-2 rounded-lg bg-panel border',
                isSelected ? 'border-accent/60 bg-accent/5' : 'border-border',
              )}
            >
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-bold text-slate-100">{item.title}</span>
                  <Badge className="shrink font-normal text-slate-400">{item.angle}</Badge>
                  {item.report && <TitleUniquenessBadge report={item.report} />}
                  {isSelected && (
                    <Badge tone="accent" size="sm" className="gap-0.5">
                      <Check className="w-3 h-3" />
                      已选用
                    </Badge>
                  )}
                </div>
                {item.sourceLeakWarning && (
                  <p className="text-[11px] text-warning flex items-center gap-1">
                    <AlertTriangle className="w-3 h-3 shrink-0" />
                    {item.sourceLeakWarning}
                  </p>
                )}
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <Button
                  variant={isSelected ? 'secondary' : 'tinted'}
                  size="xs"
                  onClick={() => onPickTitle(item.title, item.report)}
                >
                  {isSelected ? '已填书名' : '选用此书名'}
                </Button>
                {onPickAndPropose && (
                  <Button
                    variant="primary"
                    size="xs"
                    disabled={isStreaming}
                    onClick={() => onPickAndPropose(item.title, item.report)}
                    className="gap-1"
                  >
                    <Sparkles className="w-3 h-3" />
                    选定并立项开写
                  </Button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
