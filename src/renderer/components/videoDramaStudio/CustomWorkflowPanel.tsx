import type { Dispatch, ReactElement, SetStateAction } from 'react';
import { FileUp, Save } from 'lucide-react';
import { getSampleCustomWorkflowJson } from '@shared/comfyuiPresets';
import type { ComfyUiConfig } from '@shared/types';
import { Button } from '@renderer/components/ui/Button';
import { Spinner } from '@renderer/components/ui/Spinner';
import { Textarea } from '@renderer/components/ui/Textarea';
import type { StudioSubTab } from './constants';

export interface CustomWorkflowPanelProps {
  readonly comfyDraft: ComfyUiConfig;
  readonly setComfyDraft: Dispatch<SetStateAction<ComfyUiConfig>>;
  readonly handleImportWorkflowJson: () => Promise<void>;
  readonly handleSaveComfyConfig: () => Promise<void>;
  readonly savingConfig: boolean;
  readonly setSubTab: (tab: StudioSubTab) => void;
}

export function CustomWorkflowPanel({
  comfyDraft,
  setComfyDraft,
  handleImportWorkflowJson,
  handleSaveComfyConfig,
  savingConfig,
  setSubTab,
}: CustomWorkflowPanelProps): ReactElement {
  return (
    <section className="p-5 rounded-2xl bg-surface border border-border space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-bold text-slate-100">
            3. 自定义 ComfyUI API Workflow JSON（可选）
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            在 ComfyUI 右上角设置中开启「Dev Mode Options」→ 点击「Save (API Format)」导出的 JSON 可直接导入，无需手改也能自动识别提示词与随机种子，也支持占位符{' '}
            <code className="font-mono text-cyber">{'{{PROMPT}}'}</code>{' '}
            <code className="font-mono text-cyber">{'{{NEGATIVE_PROMPT}}'}</code>{' '}
            <code className="font-mono text-cyber">{'{{SEED}}'}</code>{' '}
            <code className="font-mono text-cyber">{'{{WIDTH}}'}</code>{' '}
            <code className="font-mono text-cyber">{'{{HEIGHT}}'}</code>{' '}
            <code className="font-mono text-cyber">{'{{FRAMES}}'}</code>。
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="tinted" tone="cyber" size="sm" onClick={() => void handleImportWorkflowJson()} className="font-semibold">
            <FileUp className="w-3.5 h-3.5" />
            导入 .json 文件
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={() =>
              setComfyDraft((prev) => ({
                ...prev,
                activePresetId: 'custom-json',
                customWorkflowJson: getSampleCustomWorkflowJson('wan22-t2v'),
              }))
            }
          >
            填入 Wan T2V 模板
          </Button>
        </div>
      </div>

      <Textarea
        size="sm"
        aria-label="自定义 ComfyUI 工作流 JSON"
        rows={10}
        value={comfyDraft.customWorkflowJson}
        onChange={(e) => setComfyDraft((prev) => ({ ...prev, customWorkflowJson: e.target.value }))}
        placeholder='粘贴 ComfyUI 「Save (API Format)」导出的 JSON，例如：{ "3": { "class_type": "KSampler", "inputs": { ... } }, ... }'
        className="font-mono leading-relaxed resize-y"
      />

      <div className="flex items-center justify-between pt-2">
        <Button variant="secondary" size="md" onClick={() => setSubTab('workbench')} className="rounded-xl font-medium">
          返回一键短剧生产台
        </Button>
        <Button variant="primary" size="lg" onClick={() => void handleSaveComfyConfig()} disabled={savingConfig} className="rounded-xl font-bold">
          {savingConfig ? <Spinner className="w-4 h-4" /> : <Save className="w-4 h-4" />}
          保存 ComfyUI 工作流配置
        </Button>
      </div>
    </section>
  );
}
