import type { Dispatch, ReactElement, SetStateAction } from 'react';
import { FileUp, Loader2, Save } from 'lucide-react';
import { getSampleCustomWorkflowJson } from '@shared/comfyuiPresets';
import type { ComfyUiConfig } from '@shared/types';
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
          <button
            type="button"
            onClick={() => void handleImportWorkflowJson()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-cyber/15 hover:bg-cyber/25 text-cyber border border-cyber/40"
          >
            <FileUp className="w-3.5 h-3.5" />
            导入 .json 文件
          </button>
          <button
            type="button"
            onClick={() =>
              setComfyDraft((prev) => ({
                ...prev,
                activePresetId: 'custom-json',
                customWorkflowJson: getSampleCustomWorkflowJson('wan22-t2v'),
              }))
            }
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium bg-panel hover:bg-canvas text-slate-300 border border-border"
          >
            填入 Wan T2V 模板
          </button>
        </div>
      </div>

      <textarea
        rows={10}
        value={comfyDraft.customWorkflowJson}
        onChange={(e) =>
          setComfyDraft((prev) => ({ ...prev, customWorkflowJson: e.target.value }))
        }
        placeholder='粘贴 ComfyUI 「Save (API Format)」导出的 JSON，例如：{ "3": { "class_type": "KSampler", "inputs": { ... } }, ... }'
        className="w-full p-3 rounded-xl bg-panel border border-border text-xs font-mono text-slate-200 leading-relaxed resize-y"
      />

      <div className="flex items-center justify-between pt-2">
        <button
          type="button"
          onClick={() => setSubTab('workbench')}
          className="px-4 py-2 rounded-xl text-xs font-medium bg-panel hover:bg-canvas text-slate-300 border border-border"
        >
          返回一键短剧生产台
        </button>
        <button
          type="button"
          onClick={() => void handleSaveComfyConfig()}
          disabled={savingConfig}
          className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl text-xs font-bold bg-accent hover:bg-orange-500 text-white shadow-sm disabled:opacity-55"
        >
          {savingConfig ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Save className="w-4 h-4" />
          )}
          保存 ComfyUI 工作流配置
        </button>
      </div>
    </section>
  );
}
