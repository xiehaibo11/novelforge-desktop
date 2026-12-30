import { Loader2, Rocket } from 'lucide-react';
import type { Dispatch, ReactElement, SetStateAction } from 'react';
import type { ChapterItem } from '@shared/types';

export interface UsedAiSelectProps {
  readonly usedAi: boolean;
  readonly setUsedAi: Dispatch<SetStateAction<boolean>>;
}

/** 番茄发布时必填的「是否使用AI」，按作者选的如实申报 */
export function UsedAiSelect({ usedAi, setUsedAi }: UsedAiSelectProps): ReactElement {
  return (
    <label className="inline-flex items-center gap-1.5 text-slate-400">
      是否使用AI
      <select
        value={usedAi ? 'yes' : 'no'}
        onChange={(e) => setUsedAi(e.target.value === 'yes')}
        className="px-2.5 py-1.5 rounded-lg bg-panel border border-border text-slate-100"
      >
        <option value="yes">是</option>
        <option value="no">否</option>
      </select>
    </label>
  );
}

export interface FanqiePublishBoxProps extends UsedAiSelectProps {
  readonly chapter: ChapterItem;
  readonly loggedIn: boolean;
  readonly publishing: boolean;
  readonly onPublish: (chapterId: string) => Promise<void>;
}

/** 番茄后台左栏：把当前这一章直接发出去，不用复制粘贴 */
export function FanqiePublishBox({
  chapter,
  loggedIn,
  publishing,
  onPublish,
  usedAi,
  setUsedAi,
}: FanqiePublishBoxProps): ReactElement {
  return (
    <div className="p-3 rounded-xl bg-accent/10 border border-accent/40 space-y-2 text-xs">
      <button
        type="button"
        onClick={() => void onPublish(chapter.id)}
        disabled={publishing || !loggedIn}
        className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl font-bold bg-accent hover:bg-orange-500 text-white transition-colors disabled:opacity-45"
      >
        {publishing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Rocket className="w-4 h-4" />}
        {publishing ? '正在发布，请看弹出的番茄窗口…' : '一键发布本章到番茄'}
      </button>
      <UsedAiSelect usedAi={usedAi} setUsedAi={setUsedAi} />
      {!loggedIn && <p className="text-[11px] text-amber-300">请先在右侧扫码登录番茄。</p>}
    </div>
  );
}
