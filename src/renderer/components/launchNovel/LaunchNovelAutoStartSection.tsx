import type { ReactElement } from 'react';
import { UserCheck } from 'lucide-react';
import type { FusionBlueprint } from '@shared/types';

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
      <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-300">
        <span className="font-semibold text-slate-200 mr-1">将自动同步写入：</span>
        <span className="px-2 py-0.5 rounded-md bg-surface border border-border">
          书名 + 世界观梗概
        </span>
        <span className="px-2 py-0.5 rounded-md bg-surface border border-border">
          核心金手指
        </span>
        <span className="px-2 py-0.5 rounded-md bg-surface border border-border inline-flex items-center gap-1">
          <UserCheck className="w-3 h-3 text-emerald-400" />
          主角 / 对手角色卡
        </span>
        <span className="px-2 py-0.5 rounded-md bg-surface border border-border">
          初始待回收伏笔
        </span>
        <span className="px-2 py-0.5 rounded-md bg-surface border border-border">
          {blueprint.goldenThreeChapters.length} 章四拍细纲
        </span>
      </div>

      {forceChapterOne ? (
        <div className="pt-1 border-t border-border/70 text-xs">
          <span className="font-semibold text-slate-100">
            第 1 章开篇必须先写：进入写作工坊后自动按番茄平台开篇规范写第 1 章（{targetChapterWords} 字）
          </span>
          <p className="text-[11px] text-slate-400 mt-0.5">
            开篇黄金三章与内容红线两项平台规范技能强制生效；第 1 章写好之前，其他章节不能生成正文。
          </p>
        </div>
      ) : (
      <label className="flex items-start gap-2.5 cursor-pointer pt-1 border-t border-border/70">
        <input
          type="checkbox"
          checked={autoStartWrite}
          onChange={(e) => setAutoStartWrite(e.target.checked)}
          className="mt-0.5 w-4 h-4 rounded border-border accent-orange-500"
        />
        <div className="text-xs">
          <span className="font-semibold text-slate-100">
            进入写作工坊后，立即自动启动「四幕引擎」写满第 {initialStartChapterNo} 章（{targetChapterWords} 字）
          </span>
          <p className="text-[11px] text-slate-400 mt-0.5">
            不勾选则先进入写作工坊查看/微调角色卡与细纲，准备好后随时点「四幕写满 4000 字」按钮开始。
          </p>
        </div>
      </label>
      )}
    </div>
  );
}
