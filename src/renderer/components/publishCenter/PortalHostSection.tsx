import { AlertTriangle, Loader2 } from 'lucide-react';
import type { MutableRefObject } from 'react';
import type { ReactElement } from 'react';
import { CREATOR_PLATFORMS } from '@shared/constants';
import type { CreatorPlatformId } from '@shared/types';

export interface PortalHostSectionProps {
  readonly portalHostRef: MutableRefObject<HTMLDivElement | null>;
  readonly activePlatform: CreatorPlatformId;
  readonly portalError: string | null;
  readonly portalLoading: boolean;
  readonly openOrSyncPortalView: (platform: CreatorPlatformId, customUrl?: string) => Promise<void>;
}

export function PortalHostSection({
  portalHostRef,
  activePlatform,
  portalError,
  portalLoading,
  openOrSyncPortalView,
}: PortalHostSectionProps): ReactElement {
  return (
    <section className="relative h-full min-h-[max(620px,calc(100vh-330px))] rounded-2xl bg-surface border border-border overflow-hidden">
      <div ref={portalHostRef} className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center gap-3">
        {portalLoading ? (
          <>
            <Loader2 className="w-7 h-7 text-accent animate-spin" />
            <p className="text-xs text-slate-300">
              正在安全沙箱中加载 {CREATOR_PLATFORMS[activePlatform].label} 官方页面…
            </p>
          </>
        ) : portalError ? (
          <>
            <AlertTriangle className="w-7 h-7 text-amber-400" />
            <p className="text-xs text-rose-300 max-w-md">{portalError}</p>
            <button
              type="button"
              onClick={() => void openOrSyncPortalView(activePlatform)}
              className="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-accent text-white"
            >
              重试加载官方作家后台
            </button>
          </>
        ) : (
          <p className="text-xs text-slate-400">
            官方创作者工作台已就绪（{CREATOR_PLATFORMS[activePlatform].url}）
          </p>
        )}
      </div>
    </section>
  );
}
