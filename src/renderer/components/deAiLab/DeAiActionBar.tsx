import type { ReactElement } from 'react';
import { Loader2, ScanSearch, Wand2 } from 'lucide-react';
import { DeAiGenreStrip } from './DeAiGenreStrip';
import type { DeAiGenreStripProps } from './DeAiGenreStrip';
import { DeAiStrategyControls } from './DeAiStrategyControls';
import type { DeAiStrategyControlsProps } from './DeAiStrategyControls';

export type DeAiActionBarProps = DeAiStrategyControlsProps &
  DeAiGenreStripProps & {
    readonly busy: boolean;
    readonly detecting: boolean;
    readonly rewriting: boolean;
    readonly handleDetect: () => Promise<void>;
    readonly handleRewrite: () => Promise<void>;
  };

export function DeAiActionBar({
  busy,
  detecting,
  rewriting,
  handleDetect,
  handleRewrite,
  ...rest
}: DeAiActionBarProps): ReactElement {
  return (
    <div className="bg-surface border border-border rounded-2xl p-3.5 flex flex-wrap items-center justify-between gap-3">
      <DeAiStrategyControls {...rest} />
      <DeAiGenreStrip {...rest} />
        {/* Primary Action CTAs */}
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => void handleDetect()}
            disabled={busy}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-cyber/15 hover:bg-cyber/25 text-cyber border border-cyber/40 transition-colors disabled:opacity-50"
          >
            {detecting ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <ScanSearch className="w-4 h-4" />
            )}
            检测 AI 味
          </button>

          <button
            type="button"
            onClick={() => void handleRewrite()}
            disabled={busy}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-accent hover:bg-orange-500 text-white shadow-sm shadow-accent/25 transition-all disabled:opacity-50"
          >
            {rewriting ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Wand2 className="w-4 h-4" />
            )}
            {rewriting ? '正在去除 AI 味…' : '一键去除 AI 味'}
          </button>
        </div>
    </div>
  );
}
