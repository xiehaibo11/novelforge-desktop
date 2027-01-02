import { AlertTriangle, AppWindow } from 'lucide-react';
import type { ReactElement } from 'react';
import { CREATOR_PLATFORMS } from '@shared/constants';
import type { CreatorPlatformId } from '@shared/types';
import { Button } from '../ui/Button';
import { Spinner } from '../ui/Spinner';

export interface PortalHostSectionProps {
  readonly activePlatform: CreatorPlatformId;
  readonly portalError: string | null;
  readonly portalLoading: boolean;
  readonly openOrSyncPortalView: (platform: CreatorPlatformId, customUrl?: string) => Promise<void>;
}

/** 官方后台在独立窗口里打开；这里只是一张说明卡，窗口被关掉后可以从这里重新打开 */
export function PortalHostSection({
  activePlatform,
  portalError,
  portalLoading,
  openOrSyncPortalView,
}: PortalHostSectionProps): ReactElement {
  const meta = CREATOR_PLATFORMS[activePlatform];
  return (
    <section className="rounded-2xl bg-surface border border-border p-5 flex flex-col items-start justify-center gap-3 min-h-[180px]">
      <div className="flex items-center gap-2 text-sm font-semibold text-slate-100">
        {portalLoading ? <Spinner className="w-4 h-4 text-accent" /> : <AppWindow className="w-4 h-4 text-accent-ink" />}
        {portalLoading
          ? `正在打开 ${meta.label} 官方后台…`
          : portalError
            ? `${meta.label} 官方后台未能打开`
            : `${meta.label} 官方后台已在独立窗口中打开`}
      </div>
      <p className="text-xs text-slate-400">
        后台窗口与一键发番茄共用登录态。关掉窗口后，点下面的按钮即可重新打开（{meta.url}）。
      </p>
      {portalError && (
        <p className="flex items-start gap-1.5 text-xs text-danger">
          <AlertTriangle aria-hidden className="w-3.5 h-3.5 mt-px shrink-0" />
          {portalError}
        </p>
      )}
      <Button variant="primary" size="md" disabled={portalLoading} onClick={() => void openOrSyncPortalView(activePlatform)}>
        {portalError ? '重试打开官方后台' : '打开官方作家后台窗口'}
      </Button>
    </section>
  );
}
