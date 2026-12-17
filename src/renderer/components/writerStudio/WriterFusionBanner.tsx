import type { FusionBlueprint } from '@shared/types';
import type { ReactElement } from 'react';
import { ArrowRight, PenTool, Sparkles, Trash2 } from 'lucide-react';
import type { WriterStudioAll } from './writerStudioTypes';

export type WriterFusionBannerProps = Pick<WriterStudioAll, 'fusionHistory' | 'onLaunchFromBlueprint' | 'onClearFusionHistory' | 'setSelectedImportBpId' | 'setShowLaunchModal' | 'setLaunchModalInitialMode' | 'handleImportFromBlueprint'> & { readonly selectedImportBlueprint: FusionBlueprint };

export function WriterFusionBanner({ fusionHistory, onLaunchFromBlueprint, onClearFusionHistory, setSelectedImportBpId, setShowLaunchModal, setLaunchModalInitialMode, selectedImportBlueprint, handleImportFromBlueprint }: WriterFusionBannerProps): ReactElement {
  return (
    <div className="p-3 rounded-2xl bg-gradient-to-r from-accent/12 via-surface to-cyber/10 border border-accent/40 flex flex-wrap items-center justify-between gap-3 shrink-0">
      <div className="min-w-0 space-y-0.5 flex-1">
        <div className="text-xs font-bold text-slate-100 flex items-center gap-1.5">
          <PenTool className="w-4 h-4 text-accent shrink-0" />
          检测到你刚生成了新融书蓝图「
          {selectedImportBlueprint.recommendedTitles[0]?.title || selectedImportBlueprint.logline.slice(0, 18)}
          」，尚未载入当前写作书库
        </div>
        <p className="text-[11px] text-slate-400">
          当前编辑区仍保留旧书内容；点击右侧即可一键清空旧书名/旧正文/旧角色/旧账本并载入新蓝图，或另开独立新书，绝不串书！
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-2 shrink-0">
        {fusionHistory.length > 1 && (
          <select
            value={selectedImportBlueprint.id}
            onChange={(e) => setSelectedImportBpId(e.target.value)}
            className="px-2.5 py-1.5 rounded-lg bg-panel border border-border text-xs text-slate-200 max-w-[220px]"
          >
            {fusionHistory.map((bp, idx) => (
              <option key={bp.id} value={bp.id}>
                #{fusionHistory.length - idx} · {bp.recommendedTitles[0]?.title || bp.logline.slice(0, 18)}
              </option>
            ))}
          </select>
        )}
        <button
          type="button"
          onClick={() => {
            if (onLaunchFromBlueprint) {
              setLaunchModalInitialMode('apply-current');
              setShowLaunchModal(true);
            } else {
              void handleImportFromBlueprint();
            }
          }}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-cyber hover:bg-sky-500 text-white shadow-sm transition-colors"
        >
          <Sparkles className="w-3.5 h-3.5" />
          清空旧记忆并载入新蓝图
        </button>
        {onLaunchFromBlueprint && (
          <button
            type="button"
            onClick={() => {
              setLaunchModalInitialMode('new-project');
              setShowLaunchModal(true);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-accent hover:bg-orange-500 text-white shadow-sm transition-colors"
          >
            新建独立新书
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        )}
        {onClearFusionHistory && (
          <button
            type="button"
            onClick={() => void onClearFusionHistory()}
            title="删除全部历史融书蓝图记录"
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-medium bg-rose-500/12 hover:bg-rose-500/22 text-rose-300 border border-rose-500/35 transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" />
            清空旧蓝图
          </button>
        )}
      </div>
    </div>
  );
}
