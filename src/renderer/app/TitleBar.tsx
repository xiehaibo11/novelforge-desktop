import type { Dispatch, KeyboardEvent, ReactElement, ReactNode, RefObject, SetStateAction } from 'react';
import { BookOpen, Pencil } from 'lucide-react';
import type { WorkspaceState } from '@shared/types';
import { Badge } from '@renderer/components/ui/Badge';
import { Button } from '@renderer/components/ui/Button';
import { Input } from '@renderer/components/ui/Input';
import { Spinner } from '@renderer/components/ui/Spinner';

export interface TitleBarProps {
  readonly workspace: WorkspaceState;
  readonly isEditingTitle: boolean;
  readonly titleDraft: string;
  readonly setTitleDraft: Dispatch<SetStateAction<string>>;
  readonly savingTitle: boolean;
  readonly titleInputRef: RefObject<HTMLInputElement | null>;
  readonly handleStartEditTitle: () => void;
  readonly handleCommitInlineTitle: () => Promise<void>;
  readonly handleInlineTitleKeyDown: (event: KeyboardEvent<HTMLInputElement>) => void;
  readonly children: ReactNode;
}

export function TitleBar({
  workspace,
  isEditingTitle,
  titleDraft,
  setTitleDraft,
  savingTitle,
  titleInputRef,
  handleStartEditTitle,
  handleCommitInlineTitle,
  handleInlineTitleKeyDown,
  children,
}: TitleBarProps): ReactElement {
  return (
    <header
      // Tauri 拖拽：deep 让子元素也能拖；.app-no-drag 的区域标 "false" 挡住拖拽（按钮本身会自动挡住）
      data-tauri-drag-region="deep"
      className="h-14 pl-20 pr-4 bg-surface/95 backdrop-blur border-b border-border app-drag flex items-center justify-between gap-4 shrink-0 z-20"
    >
      {/* Left: Global Inline Editable Project Title + Style Badges */}
      <div className="flex items-center gap-3 min-w-0 flex-1">
        <div data-tauri-drag-region="false" className="app-no-drag flex items-center gap-2 min-w-0 max-w-[540px]">
          {isEditingTitle ? (
            <div className="flex items-center gap-1.5 min-w-[280px] sm:min-w-[380px]">
              <Input
                ref={titleInputRef}
                size="sm"
                value={titleDraft}
                onChange={(e) => setTitleDraft(e.target.value)}
                onBlur={() => void handleCommitInlineTitle()}
                onKeyDown={handleInlineTitleKeyDown}
                aria-label="编辑全局项目书名"
                className="text-sm font-semibold border-accent/70 focus-visible:border-accent/70 focus-visible:ring-accent/40"
              />
              {savingTitle && <Spinner className="w-4 h-4 text-accent" />}
            </div>
          ) : (
            <Button
              variant="ghost"
              size="sm"
              onClick={handleStartEditTitle}
              title="点击即可直接编辑项目书名（回车或失焦自动保存）"
              className="group min-w-0 max-w-full px-2.5 py-1 border border-transparent hover:border-border hover:bg-panel/90 text-slate-100"
            >
              <BookOpen className="w-4 h-4 text-accent shrink-0" />
              <span className="text-sm font-semibold truncate">{workspace.project.title}</span>
              <Pencil className="w-3.5 h-3.5 text-slate-500 group-hover:text-accent transition-colors shrink-0" />
            </Button>
          )}
        </div>

        {/* Style Badges */}
        <div className="hidden lg:flex items-center gap-1.5 shrink-0">
          {workspace.project.styles.slice(0, 3).map((tag) => (
            <Badge key={tag} tone="neutral" size="sm" className="font-medium text-slate-300">
              {tag}
            </Badge>
          ))}
          {workspace.project.styles.length > 3 && (
            <span className="text-[11px] font-mono tabular-nums text-slate-500">+{workspace.project.styles.length - 3}</span>
          )}
        </div>
      </div>
      {/* Right: Theme Picker, Multi-Project Switcher, Status Badges & Quick Export */}
      <div data-tauri-drag-region="false" className="app-no-drag flex items-center gap-2 shrink-0 relative">
        {children}
      </div>
    </header>
  );
}
