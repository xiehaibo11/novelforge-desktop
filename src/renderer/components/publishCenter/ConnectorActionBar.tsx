import { Loader2, Plug, Save } from 'lucide-react';
import type { ReactElement } from 'react';

export interface ConnectorActionBarProps {
  readonly handleSavePublishConfig: () => Promise<boolean>;
  readonly handleTestConnector: () => Promise<void>;
  readonly savingConfig: boolean;
  readonly testingConnector: boolean;
}

export function ConnectorActionBar({
  handleSavePublishConfig,
  handleTestConnector,
  savingConfig,
  testingConnector,
}: ConnectorActionBarProps): ReactElement {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-border/80">
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => void handleTestConnector()}
          disabled={testingConnector}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-cyber/15 hover:bg-cyber/25 text-cyber border border-cyber/40 transition-colors disabled:opacity-50"
        >
          {testingConnector ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <Plug className="w-3.5 h-3.5" />
          )}
          测试发布接口
        </button>
        <button
          type="button"
          onClick={() => void handleSavePublishConfig()}
          disabled={savingConfig}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-accent hover:bg-orange-500 text-white transition-colors disabled:opacity-50"
        >
          {savingConfig ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <Save className="w-3.5 h-3.5" />
          )}
          保存发布配置
        </button>
      </div>
    </div>
  );
}
