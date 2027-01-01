// 对话内嵌结构化作品设定提案卡（支持一键新建独立新书或写入左侧项目卡预览）。
import type { ReactElement } from 'react';
import { AlertTriangle, BookPlus, CheckCircle2, FileEdit, Rocket, Sparkles } from 'lucide-react';
import type { ProjectSettingProposal } from '@shared/types';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';

export interface ChatProposalCardProps {
  readonly proposal: ProjectSettingProposal;
  readonly hasWrittenChapters: boolean;
  readonly isStreaming?: boolean;
  readonly applyingProposal: boolean;
  readonly onPreviewProposal: (proposal: ProjectSettingProposal) => void;
  readonly onRefineProposal?: (proposal: ProjectSettingProposal) => void;
  readonly onCommitProposal: (
    proposal: ProjectSettingProposal,
    action: 'apply-current' | 'create-new',
    jumpToWriter?: boolean,
  ) => void;
}

export function ChatProposalCard({
  proposal: p,
  hasWrittenChapters,
  isStreaming = false,
  applyingProposal,
  onPreviewProposal,
  onRefineProposal,
  onCommitProposal,
}: ChatProposalCardProps): ReactElement {
  const charCount = p.starterCharacters?.length ?? 0;
  const chapCount = p.starterChapters?.length ?? 0;
  const warnings = p.homogenizationWarnings ?? [];

  return (
    <div className="rounded-xl border border-accent/45 bg-canvas/90 p-3.5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-border/80">
        <div className="flex items-center gap-2">
          <Badge tone="accent" className="px-2 font-semibold">
            {p.creationMode === 'derivative' ? '二创脱敏立项卡' : '原创立项提案卡'}
          </Badge>
          <span className="text-sm font-bold text-slate-100">{p.title}</span>
        </div>
        <span className="text-[11px] text-slate-400">{p.subtitle}</span>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {p.styles.map((tag) => (
          <Badge key={tag} size="sm" className="shrink text-[10px] bg-panel text-accent-ink border-accent/35">
            #{tag}
          </Badge>
        ))}
      </div>

      <div className="space-y-1.5 text-xs">
        {p.innovationHook && (
          <div className="rounded-lg bg-cyber/10 border border-cyber/30 px-2.5 py-1.5 text-slate-200 leading-relaxed">
            <span className="font-semibold text-cyber-ink">微创新卖点：</span>
            {p.innovationHook}
          </div>
        )}
        <div>
          <span className="font-semibold text-slate-300">核心脑洞：</span>
          <span className="text-slate-200 leading-relaxed">{p.premise}</span>
        </div>
        <div>
          <span className="font-semibold text-accent-ink">硬核金手指：</span>
          <span className="text-slate-200 leading-relaxed">{p.goldenFinger}</span>
        </div>
        {warnings.length > 0 && (
          <div className="rounded-lg bg-warning/10 border border-warning/35 p-2.5 space-y-1.5 text-[11px]">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-warning flex items-center gap-1">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                防同质化与低质预警（{warnings.length} 项）
              </span>
              {onRefineProposal && (
                <Button
                  variant="tinted"
                  size="xs"
                  disabled={isStreaming}
                  onClick={() => onRefineProposal(p)}
                  className="gap-1 shrink-0"
                >
                  <Sparkles className="w-3 h-3" />
                  一键按预警优化设定
                </Button>
              )}
            </div>
            <ul className="list-disc pl-4 space-y-0.5 text-slate-200">
              {warnings.map((w) => (
                <li key={w}>{w}</li>
              ))}
            </ul>
          </div>
        )}
        {(charCount > 0 || chapCount > 0) && (
          <div className="text-[11px] text-cyber-ink pt-0.5">
            附带初始化资产：<span className="font-mono tabular-nums">{charCount}</span> 张核心角色卡 ·{' '}
            <span className="font-mono tabular-nums">{chapCount}</span> 章黄金开篇细纲
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2 pt-1">
        {!hasWrittenChapters ? (
          <>
            <Button variant="primary" disabled={applyingProposal} onClick={() => onCommitProposal(p, 'apply-current', true)}>
              <Rocket className="w-3.5 h-3.5" />
              写入当前空书并去写第 1 章
            </Button>
            <Button
              variant="tinted"
              tone="success"
              disabled={applyingProposal}
              onClick={() => onCommitProposal(p, 'create-new', true)}
              className="px-2.5"
            >
              <BookPlus className="w-3.5 h-3.5" />
              另建新书并去写第 1 章
            </Button>
            <Button
              disabled={applyingProposal}
              onClick={() => onCommitProposal(p, 'apply-current', false)}
              className="gap-1 px-2.5 text-slate-300 hover:bg-surface"
            >
              <CheckCircle2 className="w-3.5 h-3.5 text-cyber-ink" />
              仅保存至当前空书
            </Button>
          </>
        ) : (
          <>
            <Button variant="primary" disabled={applyingProposal} onClick={() => onCommitProposal(p, 'create-new', true)}>
              <Rocket className="w-3.5 h-3.5" />
              以此新建独立新书并去写第 1 章
            </Button>
            <Button
              variant="tinted"
              tone="success"
              disabled={applyingProposal}
              onClick={() => onCommitProposal(p, 'create-new', false)}
              className="px-2.5"
            >
              <BookPlus className="w-3.5 h-3.5" />
              仅新建独立新书
            </Button>
          </>
        )}
        <Button onClick={() => onPreviewProposal(p)} className="gap-1 px-2.5 hover:bg-surface">
          <FileEdit className="w-3.5 h-3.5" />
          填入左侧项目卡预览
        </Button>
      </div>
    </div>
  );
}
