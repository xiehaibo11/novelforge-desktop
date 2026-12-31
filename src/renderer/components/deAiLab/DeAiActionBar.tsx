import type { ReactElement } from 'react';
import { ScanSearch, Wand2 } from 'lucide-react';
import { Button } from '../ui/Button';
import { Spinner } from '../ui/Spinner';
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
      {/* 两个主操作 */}
      <div className="flex items-center gap-2.5">
        <Button variant="tinted" size="md" onClick={() => void handleDetect()} disabled={busy}>
          {detecting ? <Spinner className="w-4 h-4" /> : <ScanSearch className="w-4 h-4" />}
          检测 AI 味
        </Button>

        <Button
          variant="primary"
          size="md"
          onClick={() => void handleRewrite()}
          disabled={busy}
          className="px-4 shadow-sm shadow-accent/25"
        >
          {rewriting ? <Spinner className="w-4 h-4" /> : <Wand2 className="w-4 h-4" />}
          {rewriting ? '正在去除 AI 味…' : '一键去除 AI 味'}
        </Button>
      </div>
    </div>
  );
}
