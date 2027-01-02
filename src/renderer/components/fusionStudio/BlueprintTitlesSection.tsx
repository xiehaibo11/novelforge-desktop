import type { ReactElement } from 'react';
import { isShortBookTitle, bookTitleBody, orderTitleIdeas } from '@shared/bookTitle';
import { TitleUniquenessBadge } from '../TitleUniquenessBadge';
import type { TitleReplacementState } from './useTitleReplacement';
import type { TitleUniquenessState } from './useTitleUniquenessChecks';
import type { FusionBlueprint, NovelProject, TitleUniquenessReport } from '@shared/types';
import { Check, Flame, RefreshCw, Search, ShieldCheck } from 'lucide-react';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { cn } from '../ui/cn';
import { Input } from '../ui/Input';
import { isEnterKey } from '../ui/keyboard';
import { Spinner } from '../ui/Spinner';

export interface BlueprintTitlesSectionProps {
  readonly project: NovelProject;
  readonly activeBlueprint: FusionBlueprint;
  readonly titleChecks: TitleUniquenessState;
  readonly replacement: TitleReplacementState;
}

/** 推荐书名列表、全网查重和自定义书名查重 */
export function BlueprintTitlesSection({
  project,
  activeBlueprint,
  titleChecks,
  replacement,
}: BlueprintTitlesSectionProps): ReactElement {
  const { checkingTitles, customCheckInput, setCustomCheckInput, customCheckLoading, customCheckReport, setCustomCheckReport, getReportForIdea, runBatchTitleCheck, handleCheckCustomTitle } = titleChecks;
  const { applyingTitleId, replacingTitleId, batchReplacing, handleReplaceConflictingTitle, handleBatchReplaceConflicts, handleApplyRecommendedTitle } = replacement;
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
            <Flame className="w-3.5 h-3.5 text-accent-ink" />
            IP / 国漫品牌书名 · 优先 4–6 字（有冲突 / 有画面 / 可出周边）
          </h3>
          {(() => {
            const reports = activeBlueprint.recommendedTitles
              .map((idea) => getReportForIdea(idea))
              .filter((r): r is TitleUniquenessReport => Boolean(r));
            if (reports.length === 0) return null;
            const uniq = reports.filter((r) => r.status === 'unique').length;
            const sim = reports.filter((r) => r.status === 'similar').length;
            const dup = reports.filter((r) => r.status === 'duplicate').length;
            return (
              <span className="text-[11px] font-mono tabular-nums text-slate-400">
                <span className="text-success font-semibold">{uniq} 未见重名</span>
                {sim > 0 && <span className="text-warning font-semibold ml-1.5">{sim} 相似</span>}
                {dup > 0 && <span className="text-danger font-semibold ml-1.5">{dup} 重名</span>}
              </span>
            );
          })()}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {activeBlueprint.recommendedTitles.some((idea) => {
            const rep = getReportForIdea(idea);
            return !isShortBookTitle(idea.title) || rep?.status === 'duplicate' || rep?.status === 'similar';
          }) && (
            <Button
              variant="danger"
              size="xs"
              onClick={() => void handleBatchReplaceConflicts()}
              disabled={batchReplacing || checkingTitles || replacingTitleId !== null}
              className="gap-1"
            >
              {batchReplacing ? <Spinner className="w-3 h-3" /> : <RefreshCw className="w-3 h-3" />}
              {batchReplacing ? '重拟并查重中…' : '重拟长名和冲突书名'}
            </Button>
          )}

          <Button
            size="xs"
            onClick={() => void runBatchTitleCheck(activeBlueprint.recommendedTitles.map((t) => t.title), true)}
            disabled={checkingTitles || batchReplacing || !activeBlueprint.recommendedTitles.length}
            className="gap-1 text-cyber-ink border-cyber/35"
          >
            {checkingTitles ? <Spinner className="w-3 h-3" /> : <ShieldCheck className="w-3 h-3" />}
            {checkingTitles ? '全网查重中…' : '重新全网查重'}
          </Button>
        </div>
      </div>

      {/* 自己想的书名也能在这里查重 */}
      <div className="p-2.5 rounded-xl bg-panel/60 border border-border/80 space-y-2">
        <div className="flex gap-1.5">
          <div className="relative flex-1 min-w-0">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <Input
              size="sm"
              aria-label="自定义书名全网查重"
              value={customCheckInput}
              onChange={(e) => {
                setCustomCheckInput(e.target.value);
                setCustomCheckReport(null);
              }}
              onKeyDown={(e) => {
                if (isEnterKey(e)) {
                  e.preventDefault();
                  void handleCheckCustomTitle();
                }
              }}
              placeholder="自定义书名全网查重（同时检测番茄 / 纵横 / 百度百科 / 全网热词 / 本地拆书库）…"
              className="pl-8 bg-surface"
            />
          </div>
          <Button
            variant="tinted"
            onClick={() => void handleCheckCustomTitle()}
            disabled={customCheckLoading || !customCheckInput.trim()}
            className="gap-1 shrink-0"
          >
            {customCheckLoading ? <Spinner /> : <ShieldCheck className="w-3.5 h-3.5" />}
            全网查重
          </Button>
        </div>

        {customCheckReport && (
          <div className="flex flex-wrap items-start justify-between gap-2 pt-1">
            <div className="flex-1 min-w-[200px]">
              <TitleUniquenessBadge report={customCheckReport} />
              <p className="text-[11px] text-slate-400 mt-1">{customCheckReport.summary}</p>
            </div>
            {customCheckReport.status !== 'duplicate' && customCheckReport.status !== 'similar' && (
              <Button
                variant="primary"
                onClick={() =>
                  void handleApplyRecommendedTitle(
                    'custom-checked-title',
                    customCheckInput.trim().startsWith('《') ? customCheckInput.trim() : `《${customCheckInput.trim()}》`,
                  )
                }
                className="px-2.5 shrink-0"
              >
                设为项目标题
              </Button>
            )}
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-2.5">
        {activeBlueprint.recommendedTitles.length === 0 && (
          <p className="text-xs text-slate-400 lg:col-span-2">暂无贴合剧情的可用短名，可在上方输入自己的书名查重。</p>
        )}
        {orderTitleIdeas(activeBlueprint.recommendedTitles, getReportForIdea).map((idea) => {
          const stripQuotes = (s: string): string => s.replace(/^《|》$/g, '').trim();
          const isCurrent = stripQuotes(idea.title) === stripQuotes(project.title);
          const report = getReportForIdea(idea);
          const isDuplicate = report?.status === 'duplicate';
          const isSimilar = report?.status === 'similar';
          const isReplacing = replacingTitleId === idea.id;

          return (
            <div
              key={idea.id}
              className={cn(
                'p-3 rounded-xl border flex flex-wrap items-start justify-between gap-3',
                isDuplicate ? 'bg-danger/5 border-danger/40' : isCurrent ? 'bg-accent/10 border-accent/50' : 'bg-panel/80 border-border',
              )}
            >
              <div className="min-w-0 flex-1 space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-semibold text-slate-100">{idea.title}</span>
                  <Badge tone="cyber" size="sm" className="shrink rounded font-normal">
                    {idea.angle}
                  </Badge>
                  <span className="text-xs font-mono tabular-nums text-accent-ink font-semibold">
                    {isShortBookTitle(idea.title) ? Array.from(bookTitleBody(idea.title)).length + ' 字' : '非IP规范·建议换名'}
                  </span>
                </div>
                <p className="text-xs text-slate-400">{idea.reason}</p>
                <TitleUniquenessBadge report={report} checking={checkingTitles && !report} />
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <Button
                  variant={isDuplicate ? 'danger' : 'tinted'}
                  tone="warning"
                  onClick={() => void handleReplaceConflictingTitle(idea)}
                  disabled={replacingTitleId !== null || batchReplacing || checkingTitles}
                  title="按 IP / 国漫 / 动画 / 周边品牌标准调用 AI 重拟短书名并全网查重"
                  className="gap-1 px-2.5"
                >
                  {isReplacing ? <Spinner /> : <RefreshCw className="w-3.5 h-3.5" />}
                  {isReplacing ? '换名并查重…' : '按剧情换短名'}
                </Button>

                {!isDuplicate && !isSimilar && (
                  <Button
                    variant={isCurrent ? 'tinted' : 'primary'}
                    tone="success"
                    onClick={() => void handleApplyRecommendedTitle(idea.id, idea.title)}
                    disabled={isCurrent || applyingTitleId === idea.id || batchReplacing || isReplacing}
                    // 已经是当前书名时按钮只当状态看，不压暗
                    className={cn('shrink-0', isCurrent && 'cursor-default disabled:opacity-100')}
                  >
                    {applyingTitleId === idea.id ? <Spinner /> : isCurrent ? <Check className="w-3.5 h-3.5" /> : null}
                    {isCurrent ? '当前项目标题' : '设为项目标题'}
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
