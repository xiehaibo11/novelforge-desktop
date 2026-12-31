import type { FusionBlueprint } from '@shared/types';
import type { ReactElement } from 'react';
import { ArrowRight, PenTool, Sparkles, Trash2 } from 'lucide-react';
import { Button } from '../ui/Button';
import { cn } from '../ui/cn';
import { inputVariants } from '../ui/Input';
import { SOLID_CYBER } from './constants';
import type { WriterStudioAll } from './writerStudioTypes';

export type WriterFusionBannerProps = Pick<WriterStudioAll, 'fusionHistory' | 'onLaunchFromBlueprint' | 'onClearFusionHistory' | 'setSelectedImportBpId' | 'setShowLaunchModal' | 'setLaunchModalInitialMode' | 'handleImportFromBlueprint'> & { readonly selectedImportBlueprint: FusionBlueprint };

export function WriterFusionBanner({ fusionHistory, onLaunchFromBlueprint, onClearFusionHistory, setSelectedImportBpId, setShowLaunchModal, setLaunchModalInitialMode, selectedImportBlueprint, handleImportFromBlueprint }: WriterFusionBannerProps): ReactElement {
  return (
    <div className="p-3 rounded-2xl bg-gradient-to-r from-accent/12 via-surface to-cyber/10 border border-accent/40 flex flex-wrap items-center justify-between gap-3 shrink-0">
      <div className="min-w-0 space-y-0.5 flex-1">
        <div className="text-xs font-bold text-slate-100 flex items-center gap-1.5">
          <PenTool className="w-4 h-4 text-accent-ink shrink-0" />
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
            className={cn(inputVariants({ size: 'sm' }), 'w-auto max-w-[220px] px-2.5 text-slate-200')}
          >
            {fusionHistory.map((bp, idx) => (
              <option key={bp.id} value={bp.id}>
                #{fusionHistory.length - idx} · {bp.recommendedTitles[0]?.title || bp.logline.slice(0, 18)}
              </option>
            ))}
          </select>
        )}
        <Button
          variant="primary"
          onClick={() => {
            if (onLaunchFromBlueprint) {
              setLaunchModalInitialMode('apply-current');
              setShowLaunchModal(true);
            } else {
              void handleImportFromBlueprint();
            }
          }}
          className={cn('rounded-xl shadow-sm', SOLID_CYBER)}
        >
          <Sparkles className="w-3.5 h-3.5" />
          清空旧记忆并载入新蓝图
        </Button>
        {onLaunchFromBlueprint && (
          <Button
            variant="primary"
            onClick={() => {
              setLaunchModalInitialMode('new-project');
              setShowLaunchModal(true);
            }}
            className="rounded-xl shadow-sm"
          >
            新建独立新书
            <ArrowRight className="w-3.5 h-3.5" />
          </Button>
        )}
        {onClearFusionHistory && (
          <Button
            variant="danger"
            onClick={() => void onClearFusionHistory()}
            title="删除全部历史融书蓝图记录"
            className="px-2.5 gap-1 rounded-xl font-medium"
          >
            <Trash2 className="w-3.5 h-3.5" />
            清空旧蓝图
          </Button>
        )}
      </div>
    </div>
  );
}
