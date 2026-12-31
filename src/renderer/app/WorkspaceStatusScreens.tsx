import type { ReactElement } from 'react';
import { AlertCircle, RefreshCw } from 'lucide-react';
import { APP_DISPLAY_NAME, APP_ENGLISH_NAME } from '@shared/constants';
import { Button } from '@renderer/components/ui/Button';
import { Spinner } from '@renderer/components/ui/Spinner';

export function WorkspaceLoadingScreen(): ReactElement {
  return (
    <div className="h-screen w-screen bg-canvas flex flex-col">
      <header data-tauri-drag-region="deep" className="h-14 pl-20 pr-4 bg-surface border-b border-border app-drag flex items-center justify-between">
        <div className="h-4 w-64 rounded bg-panel animate-pulse" />
        <div className="h-7 w-28 rounded-lg bg-panel animate-pulse" />
      </header>
      <div className="flex-1 flex flex-col items-center justify-center gap-3 text-slate-400">
        <div className="w-12 h-12 rounded-2xl bg-surface border border-border flex items-center justify-center">
          <Spinner className="w-6 h-6 text-accent" />
        </div>
        <p className="text-sm font-medium text-slate-200">正在加载 {APP_DISPLAY_NAME} 工作区…</p>
        <p className="text-xs text-slate-500">{APP_ENGLISH_NAME}</p>
      </div>
    </div>
  );
}

export interface WorkspaceErrorScreenProps {
  readonly loadError: string | null;
  readonly onRetry: () => void;
}

export function WorkspaceErrorScreen({ loadError, onRetry }: WorkspaceErrorScreenProps): ReactElement {
  return (
    <div className="h-screen w-screen bg-canvas flex flex-col">
      <header data-tauri-drag-region="deep" className="h-14 pl-20 pr-4 bg-surface border-b border-border app-drag flex items-center">
        <span className="text-sm font-semibold text-slate-200">{APP_DISPLAY_NAME}</span>
      </header>
      <div className="flex-1 flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-surface border border-rose-500/30 rounded-2xl p-6 text-center space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-rose-500/15 border border-rose-500/30 mx-auto flex items-center justify-center">
            <AlertCircle className="w-6 h-6 text-rose-400" />
          </div>
          <div className="space-y-1.5">
            <h1 className="text-base font-semibold text-slate-100">工作区加载失败</h1>
            <p className="text-xs text-slate-400 leading-relaxed">
              {loadError ?? '未能读取本地工作区数据，请重试。'}
            </p>
          </div>
          <Button variant="primary" size="lg" onClick={() => void onRetry()} className="text-xs">
            <RefreshCw className="w-3.5 h-3.5" />
            重新加载工作区
          </Button>
        </div>
      </div>
    </div>
  );
}
