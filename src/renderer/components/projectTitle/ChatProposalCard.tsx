// 对话内嵌结构化作品设定提案卡（支持一键新建独立新书或写入左侧项目卡预览）。
import type { ReactElement } from 'react';
import { BookPlus, CheckCircle2, FileEdit, Rocket } from 'lucide-react';
import type { ProjectSettingProposal } from '@shared/types';

export interface ChatProposalCardProps {
  readonly proposal: ProjectSettingProposal;
  readonly hasWrittenChapters: boolean;
  readonly applyingProposal: boolean;
  readonly onPreviewProposal: (proposal: ProjectSettingProposal) => void;
  readonly onCommitProposal: (
    proposal: ProjectSettingProposal,
    action: 'apply-current' | 'create-new',
    jumpToWriter?: boolean,
  ) => void;
}

export function ChatProposalCard({
  proposal: p,
  hasWrittenChapters,
  applyingProposal,
  onPreviewProposal,
  onCommitProposal,
}: ChatProposalCardProps): ReactElement {
  const charCount = p.starterCharacters?.length ?? 0;
  const chapCount = p.starterChapters?.length ?? 0;

  return (
    <div className="rounded-xl border border-accent/45 bg-canvas/90 p-3.5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-border/80">
        <div className="flex items-center gap-2">
          <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-accent/20 text-accent border border-accent/40">
            {p.creationMode === 'derivative' ? '二创脱敏立项卡' : '原创立项提案卡'}
          </span>
          <span className="text-sm font-bold text-slate-100">{p.title}</span>
        </div>
        <span className="text-[11px] text-slate-400">{p.subtitle}</span>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {p.styles.map((tag) => (
          <span
            key={tag}
            className="px-2 py-0.5 rounded-md text-[10px] font-medium bg-panel text-orange-200 border border-accent/35"
          >
            #{tag}
          </span>
        ))}
      </div>

      <div className="space-y-1.5 text-xs">
        <div>
          <span className="font-semibold text-slate-300">核心脑洞：</span>
          <span className="text-slate-200 leading-relaxed">{p.premise}</span>
        </div>
        <div>
          <span className="font-semibold text-accent">硬核金手指：</span>
          <span className="text-slate-200 leading-relaxed">{p.goldenFinger}</span>
        </div>
        {(charCount > 0 || chapCount > 0) && (
          <div className="text-[11px] text-cyber pt-0.5">
            附带初始化资产：<span className="font-mono tabular-nums">{charCount}</span> 张核心角色卡 ·{' '}
            <span className="font-mono tabular-nums">{chapCount}</span> 章黄金开篇细纲
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2 pt-1">
        <button
          type="button"
          disabled={applyingProposal}
          onClick={() => onCommitProposal(p, 'create-new', true)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-accent hover:bg-orange-500 text-white disabled:opacity-50"
        >
          <Rocket className="w-3.5 h-3.5" />
          以此新建独立新书并去写第 1 章
        </button>
        <button
          type="button"
          disabled={applyingProposal}
          onClick={() => onCommitProposal(p, 'create-new', false)}
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/40 disabled:opacity-50"
        >
          <BookPlus className="w-3.5 h-3.5" />
          仅新建独立新书
        </button>
        <button
          type="button"
          onClick={() => onPreviewProposal(p)}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-panel hover:bg-surface text-slate-200 border border-border"
        >
          <FileEdit className="w-3.5 h-3.5" />
          填入左侧项目卡预览
        </button>
        {!hasWrittenChapters && (
          <button
            type="button"
            disabled={applyingProposal}
            onClick={() => onCommitProposal(p, 'apply-current', false)}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-panel hover:bg-surface text-slate-300 border border-border disabled:opacity-50"
          >
            <CheckCircle2 className="w-3.5 h-3.5 text-cyber" />
            直接保存至当前空书
          </button>
        )}
      </div>
    </div>
  );
}
