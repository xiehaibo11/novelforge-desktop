import type { ReactElement } from 'react';
import { UserCheck } from 'lucide-react';
import type { FusionBlueprint } from '@shared/types';
import { Badge } from '../ui/Badge';

export interface LaunchNovelAutoStartSectionProps {
  readonly blueprint: FusionBlueprint;
  readonly targetChapterWords: number;
  readonly autoStartWrite: boolean;
  readonly setAutoStartWrite: (value: boolean) => void;
  readonly initialStartChapterNo: number;
  readonly forceChapterOne: boolean;
}

export function LaunchNovelAutoStartSection({ blueprint, targetChapterWords, autoStartWrite, setAutoStartWrite, initialStartChapterNo, forceChapterOne }: LaunchNovelAutoStartSectionProps): ReactElement {
  return (
    <div className="p-3.5 rounded-xl bg-panel/70 border border-border space-y-3">
      <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
        <span className="font-semibold text-slate-200 mr-1">将自动同步写入：</span>
        <Badge size="sm" className="font-normal">书名 + 世界观梗概</Badge>
        <Badge size="sm" className="font-normal">核心金手指</Badge>
        <Badge size="sm" className="font-normal">
          <UserCheck className="w-3 h-3 text-success" />
          主角 / 对手角色卡
        </Badge>
        <Badge size="sm" className="font-normal">初始待回收伏笔</Badge>
        <Badge size="sm" className="font-normal">逐章推进 · 先建第 1 章</Badge>
      </div>

      {forceChapterOne ? (
        <div className="pt-1 border-t border-border/70 text-xs">
          <span className="font-semibold text-slate-100">
            第 1 章开篇必须先写：先载入第 1 章开篇细纲并按平台规范写满（{targetChapterWords} 字）
          </span>
          <p className="text-[11px] text-slate-400 mt-0.5">
            写完一章后由 AI 结合已写正文与账本逐章续推下一章高质量标题与四拍细纲
            {blueprint.goldenThreeChapters.length > 1
              ? `（蓝图其余 ${blueprint.goldenThreeChapters.length - 1} 章脉络留作参考，不一次性灌入空壳目录）。`
              : '。'}
          </p>
        </div>
      ) : (
        <label className="flex items-start gap-2.5 cursor-pointer pt-1 border-t border-border/70">
          <input
            type="checkbox"
            checked={autoStartWrite}
            onChange={(e) => setAutoStartWrite(e.target.checked)}
            className="mt-0.5 w-4 h-4 rounded border-border accent-accent"
          />
          <div className="text-xs">
            <span className="font-semibold text-slate-100">
              进入写作工坊后，立即自动启动「四幕引擎」写满第 {initialStartChapterNo} 章（{targetChapterWords} 字）
            </span>
            <p className="text-[11px] text-slate-400 mt-0.5">
              逐章推进：先载入第 1 章开篇细纲，写完一章后由 AI 结合已写正文与账本逐章续推下一章高质量标题与四拍细纲。
            </p>
          </div>
        </label>
      )}
    </div>
  );
}
