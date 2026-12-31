import type { ReactElement } from 'react';
import { Compass, Flame, GitBranch, Sparkles, Wand2 } from 'lucide-react';
import type { DerivativeSubMode, ProjectCreationMode } from '@shared/types';
import { Badge } from '../ui/Badge';
import { cn, FOCUS_RING } from '../ui/cn';
import { BookStartPicker } from './BookStartPicker';
import { DERIVATIVE_STARTERS, ORIGINAL_STARTERS } from './constants';

const MODE_CARD_CLASS = 'p-4 rounded-2xl border text-left transition-all space-y-1.5';
const MODE_CARD_IDLE_CLASS = 'bg-panel/70 border-border hover:border-slate-500';

export interface ChatOnboardingCardsProps {
  readonly creationMode: ProjectCreationMode;
  readonly derivativeSubMode: DerivativeSubMode;
  readonly referenceCount: number;
  readonly onSelectMode: (mode: ProjectCreationMode) => void;
  readonly onQuickPrompt: (prompt: string) => void;
}

export function ChatOnboardingCards({
  creationMode,
  derivativeSubMode,
  referenceCount,
  onSelectMode,
  onQuickPrompt,
}: ChatOnboardingCardsProps): ReactElement {
  const starters = creationMode === 'derivative' ? DERIVATIVE_STARTERS : ORIGINAL_STARTERS;

  return (
    <div className="my-auto py-4 px-2 space-y-5">
      <div className="text-center space-y-1.5">
        <Badge tone="accent" size="sm" pill className="gap-1.5 px-3 py-1 font-semibold">
          <Sparkles className="w-3.5 h-3.5" />
          AI 流式立项导师 · 支持实时调用查重 / 热榜 / 拆书 / 技能工具
        </Badge>
        <h3 className="text-base font-semibold text-slate-100">
          想写一本书？先选「全新原创」或「二次创作」，边聊边立项
        </h3>
        <p className="text-xs text-slate-400 max-w-xl mx-auto leading-relaxed">
          无需自己苦思冥想填表格——告诉我哪怕半句模糊想法，我会按需加载创作技能、全网查重书名，并生成可一键建书的设定卡。
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <button
          type="button"
          aria-pressed={creationMode === 'original'}
          onClick={() => onSelectMode('original')}
          className={cn(MODE_CARD_CLASS, creationMode === 'original' ? 'bg-accent/10 border-accent/65 shadow-sm' : MODE_CARD_IDLE_CLASS, FOCUS_RING)}
        >
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-100">
              <Wand2 className="w-4 h-4 text-accent-ink" />
              全新原创开书（0 → 1 脑洞孵化）
            </span>
            {creationMode === 'original' && (
              <Badge tone="accent" pill className="px-2 font-semibold">
                当前选中
              </Badge>
            )}
          </div>
          <p className="text-[11px] text-slate-400 leading-relaxed">
            适合新手从零起步：查番茄实时风口 → 挑选差异化爽点 → 裂变全网唯一书名 → 搭建金手指与黄金三章。
          </p>
        </button>

        <button
          type="button"
          aria-pressed={creationMode === 'derivative'}
          onClick={() => onSelectMode('derivative')}
          className={cn(MODE_CARD_CLASS, creationMode === 'derivative' ? 'bg-cyber/10 border-cyber/65 shadow-sm' : MODE_CARD_IDLE_CLASS, FOCUS_RING)}
        >
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-100">
              <GitBranch className="w-4 h-4 text-cyber-ink" />
              二次创作开书（对标拆融 / 穿书衍生）
            </span>
            {creationMode === 'derivative' && (
              <Badge tone="cyber" pill className="px-2 font-semibold">
                当前选中
                {referenceCount > 0 && (
                  <>
                    {' '}
                    · 已关联 <span className="font-mono tabular-nums">{referenceCount}</span> 本
                  </>
                )}
              </Badge>
            )}
          </div>
          <p className="text-[11px] text-slate-400 leading-relaxed">
            基于爆款拆书资产、穿书反派视角或旧稿翻新，自动加载「换壳脱敏与防源书词泄漏」技能，安全高效开新书。
          </p>
        </button>
      </div>

      {creationMode === 'original' && <BookStartPicker onStart={onQuickPrompt} />}

      <div className="space-y-2">
        <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-400">
          {creationMode === 'derivative' ? (
            <>
              <Compass className="w-3.5 h-3.5 text-cyber-ink" />
              <span>
                二次创作快捷开聊（当前子模式：
                {derivativeSubMode === 'fusion-remix'
                  ? '爆款拆融二创'
                  : derivativeSubMode === 'transmigration-fanfic'
                    ? '穿书与经典衍生'
                    : '旧书换壳翻新'}
                ）：
              </span>
            </>
          ) : (
            <>
              <Flame className="w-3.5 h-3.5 text-accent-ink" />
              <span>新手一键开聊示例（点击立即流式推演）：</span>
            </>
          )}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {starters.map((item) => (
            <button
              key={item.label}
              type="button"
              onClick={() => onQuickPrompt(item.prompt)}
              className={cn('p-3 rounded-xl bg-panel/80 hover:bg-panel border border-border hover:border-accent/45 text-left transition-all group', FOCUS_RING)}
            >
              <div className="text-xs font-semibold text-slate-200 group-hover:text-accent-ink transition-colors">
                {item.label}
              </div>
              <div className="text-[11px] text-slate-400 line-clamp-2 mt-1 leading-relaxed">
                {item.prompt}
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
