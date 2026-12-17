import type { Dispatch, ReactElement, SetStateAction } from 'react';

export interface GeneratorCustomScriptProps {
  readonly customTitle: string;
  readonly setCustomTitle: Dispatch<SetStateAction<string>>;
  readonly customScript: string;
  readonly setCustomScript: Dispatch<SetStateAction<string>>;
}

export function GeneratorCustomScript({
  customTitle,
  setCustomTitle,
  customScript,
  setCustomScript,
}: GeneratorCustomScriptProps): ReactElement {
  return (
    <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
      <input
        type="text"
        value={customTitle}
        onChange={(e) => setCustomTitle(e.target.value)}
        placeholder="短剧标题（如：废丹房开局，一剑惊全场）"
        className="md:col-span-1 px-3 py-2 rounded-xl bg-panel border border-border text-xs text-slate-100 placeholder:text-slate-500"
      />
      <textarea
        rows={2}
        value={customScript}
        onChange={(e) => setCustomScript(e.target.value)}
        placeholder="粘贴小说高潮片段、反转对话或短剧大纲，AI 会自动拆分成高完播分镜、英文 ComfyUI 提示词与配音台词…"
        className="md:col-span-3 px-3 py-2 rounded-xl bg-panel border border-border text-xs text-slate-100 placeholder:text-slate-500 resize-none"
      />
    </div>
  );
}
