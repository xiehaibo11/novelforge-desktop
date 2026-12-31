import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle } from 'lucide-react';
import { Button } from '@renderer/components/ui/Button';

interface TabErrorBoundaryProps {
  readonly children: ReactNode;
}

interface TabErrorBoundaryState {
  readonly error: Error | null;
}

/** 每个功能面板各包一层：出错只替换这一个面板并给出恢复按钮，常驻的写作台等其他面板保留草稿不受影响 */
export class TabErrorBoundary extends Component<TabErrorBoundaryProps, TabErrorBoundaryState> {
  public state: TabErrorBoundaryState = { error: null };

  public static getDerivedStateFromError(error: Error): TabErrorBoundaryState {
    return { error };
  }

  public componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('[TabErrorBoundary] 功能面板渲染失败', error, info.componentStack);
  }

  public render(): ReactNode {
    const { error } = this.state;
    if (!error) return this.props.children;
    return (
      <div className="h-full flex flex-col items-center justify-center gap-3 p-10 text-center">
        <AlertTriangle className="w-6 h-6 text-accent" />
        <p className="text-sm font-semibold text-slate-100">这个面板出错了，其他面板不受影响</p>
        <p className="max-w-xl break-all font-mono text-[11px] text-slate-400">{error.message}</p>
        <div className="flex gap-2">
          <Button variant="secondary" size="sm" onClick={() => this.setState({ error: null })}>
            重试
          </Button>
          <Button variant="primary" size="sm" onClick={() => window.location.reload()}>
            重新加载窗口
          </Button>
        </div>
      </div>
    );
  }
}
