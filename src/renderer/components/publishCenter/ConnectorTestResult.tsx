import { AlertTriangle, CheckCircle2 } from 'lucide-react';
import type { ReactElement } from 'react';

export interface ConnectorTestResultProps {
  readonly testConnectorResult: { ok: boolean; message: string; latencyMs?: number };
}

export function ConnectorTestResult({ testConnectorResult }: ConnectorTestResultProps): ReactElement {
  return (
    <div
      role="status"
      className={`p-3 rounded-xl border text-xs flex items-center gap-2 ${
        testConnectorResult.ok ? 'bg-success/10 border-success/35 text-slate-100' : 'bg-danger/10 border-danger/35 text-slate-100'
      }`}
    >
      {testConnectorResult.ok ? (
        <CheckCircle2 aria-hidden className="w-4 h-4 text-success shrink-0" />
      ) : (
        <AlertTriangle aria-hidden className="w-4 h-4 text-danger shrink-0" />
      )}
      <span>
        {testConnectorResult.message}
        {testConnectorResult.latencyMs ? `（${testConnectorResult.latencyMs}ms）` : ''}
      </span>
    </div>
  );
}
