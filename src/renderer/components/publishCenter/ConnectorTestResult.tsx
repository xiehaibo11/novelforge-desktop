import { AlertTriangle, CheckCircle2 } from 'lucide-react';
import type { ReactElement } from 'react';

export interface ConnectorTestResultProps {
  readonly testConnectorResult: { ok: boolean; message: string; latencyMs?: number };
}

export function ConnectorTestResult({ testConnectorResult }: ConnectorTestResultProps): ReactElement {
  return (
    <div
      className={`p-3 rounded-xl border text-xs flex items-center gap-2 ${
        testConnectorResult.ok
          ? 'bg-emerald-500/10 border-emerald-500/35 text-emerald-200'
          : 'bg-rose-500/10 border-rose-500/35 text-rose-200'
      }`}
    >
      {testConnectorResult.ok ? (
        <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
      ) : (
        <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
      )}
      <span>
        {testConnectorResult.message}
        {testConnectorResult.latencyMs ? `（${testConnectorResult.latencyMs}ms）` : ''}
      </span>
    </div>
  );
}
