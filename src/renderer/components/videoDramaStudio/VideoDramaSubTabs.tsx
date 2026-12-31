import type { Dispatch, ReactElement, SetStateAction } from 'react';
import { Film, Settings2 } from 'lucide-react';
import { COMFYUI_WORKFLOW_PRESETS } from '@shared/comfyuiPresets';
import type { ComfyUiConfig } from '@shared/types';
import { Badge } from '@renderer/components/ui/Badge';
import { Tabs, TabsList, TabsTrigger } from '@renderer/components/ui/Tabs';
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
      <Tabs value={subTab} onValueChange={setSubTab}>
        <TabsList aria-label="短剧工坊子页签">
          <TabsTrigger value="workbench" className="inline-flex items-center gap-1.5 py-2">
            <Film className="w-4 h-4" />
            短剧一键生产台 &amp; 分镜预览
          </TabsTrigger>
          <TabsTrigger value="comfyui" className="inline-flex items-center gap-1.5 py-2">
            <Settings2 className="w-4 h-4" />
            ComfyUI 工作流与参数配置
            <Badge size="xs" className="bg-surface text-cyber-ink">
              {COMFYUI_WORKFLOW_PRESETS[comfyDraft.activePresetId].shortLabel}
            </Badge>
          </TabsTrigger>
        </TabsList>
      </Tabs>

      <div className="text-[11px] text-slate-400 flex items-center gap-2">
        <span>当前 ComfyUI 地址：</span>
        <code className="px-2 py-0.5 rounded bg-panel border border-border font-mono text-cyber">{comfyDraft.serverUrl}</code>
      </div>
    </div>
  );
}
