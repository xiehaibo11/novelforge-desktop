import type { ReactElement } from 'react';
import { BlueprintTitlesSection } from './BlueprintTitlesSection';
import type { TitleReplacementState } from './useTitleReplacement';
import type { TitleUniquenessState } from './useTitleUniquenessChecks';
import type { FusionBlueprint, NovelProject } from '@shared/types';
import { GitMerge, Layers, MessageSquareQuote, UserCheck, Zap } from 'lucide-react';

export interface BlueprintOverviewTabProps {
  readonly project: NovelProject;
  readonly activeBlueprint: FusionBlueprint;
  readonly titleChecks: TitleUniquenessState;
  readonly replacement: TitleReplacementState;
}

export function BlueprintOverviewTab({
  project,
  activeBlueprint,
  titleChecks,
  replacement,
}: BlueprintOverviewTabProps): ReactElement {
  return (
    <div className="space-y-5">
      {/* Recommended Titles + Full-Web Uniqueness Checker */}
      <BlueprintTitlesSection activeBlueprint={activeBlueprint} project={project} titleChecks={titleChecks} replacement={replacement} />

      {/* Logline */}
      <div className="p-4 rounded-xl bg-gradient-to-br from-accent/10 via-panel to-panel border border-accent/30 space-y-1.5">
        <span className="text-xs font-semibold text-accent-ink">一句话核心卖点 (Logline)</span>
        <p className="text-sm text-slate-100 leading-relaxed font-medium">
          {activeBlueprint.logline}
        </p>
      </div>

      {/* Fusion Gene Matrix */}
      {activeBlueprint.fusionMatrix && activeBlueprint.fusionMatrix.length > 0 && (
        <div className="p-4 rounded-xl bg-panel/80 border border-border space-y-2.5">
          <h4 className="text-xs font-semibold text-cyber-ink flex items-center gap-1.5">
            <GitMerge className="w-3.5 h-3.5" />
            四维融书基因映射矩阵
          </h4>
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-2.5">
            {activeBlueprint.fusionMatrix.map((row) => (
              <div
                key={`${activeBlueprint.id}-${row.dimension}`}
                className="p-3 rounded-lg bg-surface border border-border/80 space-y-1 text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-slate-200">{row.dimension}</span>
                  <span className="font-mono tabular-nums text-accent-ink font-semibold">
                    {row.weight}%
                  </span>
                </div>
                <p className="text-[11px] text-cyber-ink truncate">来源：{row.sourceTitle}</p>
                <p className="text-[11px] text-slate-400 leading-relaxed line-clamp-2">
                  {row.extractedTrait}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* World Rule + Golden Finger + Protagonist Card */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
        <div className="p-4 rounded-xl bg-panel/80 border border-border space-y-1.5">
          <h4 className="text-xs font-semibold text-cyber-ink flex items-center gap-1.5">
            <Layers className="w-3.5 h-3.5" />
            世界观底层规则
          </h4>
          <p className="text-xs text-slate-200 leading-relaxed">
            {activeBlueprint.worldRule}
          </p>
        </div>

        <div className="p-4 rounded-xl bg-panel/80 border border-border space-y-1.5">
          <h4 className="text-xs font-semibold text-accent-ink flex items-center gap-1.5">
            <Zap className="w-3.5 h-3.5" />
            硬核金手指机制
          </h4>
          <p className="text-xs text-slate-200 leading-relaxed">
            {activeBlueprint.goldenFinger}
          </p>
        </div>
      </div>

      <div className="p-4 rounded-xl bg-panel/80 border border-border space-y-1.5">
        <h4 className="text-xs font-semibold text-success flex items-center gap-1.5">
          <UserCheck className="w-3.5 h-3.5" />
          主角人设卡
        </h4>
        <p className="text-xs text-slate-200 leading-relaxed">
          {activeBlueprint.protagonistCard}
        </p>
      </div>

      {/* Dialogue Meme Guide */}
      <div className="p-4 rounded-xl bg-panel/80 border border-border space-y-2.5">
        <h4 className="text-xs font-semibold text-cyber-ink flex items-center gap-1.5">
          <MessageSquareQuote className="w-3.5 h-3.5" />
          对话玩梗与喜剧节奏指南
        </h4>
        <ul className="space-y-1.5">
          {activeBlueprint.dialogueStyleGuide.map((rule, idx) => (
            <li
              key={`${activeBlueprint.id}-guide-${idx}`}
              className="flex items-start gap-2 text-xs text-slate-300 leading-relaxed"
            >
              <span className="font-mono tabular-nums text-accent-ink font-semibold shrink-0">
                0{idx + 1}.
              </span>
              <span>{rule}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
