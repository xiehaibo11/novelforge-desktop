import { Plug, Save } from 'lucide-react';
import type { ReactElement } from 'react';
import { Button } from '../ui/Button';
import { Spinner } from '../ui/Spinner';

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
        <Button variant="tinted" tone="cyber" size="md" onClick={() => void handleTestConnector()} disabled={testingConnector}>
          {testingConnector ? <Spinner /> : <Plug className="w-3.5 h-3.5" />}
          测试发布接口
        </Button>
        <Button variant="primary" size="md" onClick={() => void handleSavePublishConfig()} disabled={savingConfig}>
          {savingConfig ? <Spinner /> : <Save className="w-3.5 h-3.5" />}
          保存发布配置
        </Button>
      </div>
    </div>
  );
}
