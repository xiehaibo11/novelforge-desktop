import type { Dispatch, ReactElement, SetStateAction } from 'react';
import { Film, Settings2 } from 'lucide-react';
import { COMFYUI_WORKFLOW_PRESETS } from '@shared/comfyuiPresets';
import type { ComfyUiConfig } from '@shared/types';
import type { StudioSubTab } from './constants';

export interface VideoDramaSubTabsProps {
  readonly subTab: StudioSubTab;
  readonly setSubTab: Dispatch<SetStateAction<StudioSubTab>>;
  readonly comfyDraft: ComfyUiConfig;
}

export function VideoDramaSubTabs({ subTab, setSubTab, comfyDraft }: VideoDramaSubTabsProps): ReactElement {
  /* Sub-Navigation Pills */
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => setSubTab('workbench')}
          className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold border transition-all ${
            subTab === 'workbench'
              ? 'bg-accent/15 text-accent border-accent/45 shadow-sm'
              : 'bg-panel text-slate-400 border-border hover:text-slate-100'
          }`}
        >
          <Film className="w-4 h-4" />
          短剧一键生产台 &amp; 分镜预览
        </button>
        <button
          type="button"
          onClick={() => setSubTab('comfyui')}
          className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold border transition-all ${
            subTab === 'comfyui'
              ? 'bg-accent/15 text-accent border-accent/45 shadow-sm'
              : 'bg-panel text-slate-400 border-border hover:text-slate-100'
          }`}
        >
          <Settings2 className="w-4 h-4" />
          ComfyUI 工作流与参数配置
          <span className="px-1.5 py-0.5 rounded text-[10px] bg-surface border border-border text-cyber">
            {COMFYUI_WORKFLOW_PRESETS[comfyDraft.activePresetId].shortLabel}
          </span>
        </button>
      </div>

      <div className="text-[11px] text-slate-400 flex items-center gap-2">
        <span>当前 ComfyUI 地址：</span>
        <code className="px-2 py-0.5 rounded bg-panel border border-border font-mono text-cyber">
          {comfyDraft.serverUrl}
        </code>
      </div>
    </div>
  );
}
