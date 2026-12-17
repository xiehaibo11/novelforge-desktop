import type { Dispatch, KeyboardEvent, ReactElement, ReactNode, RefObject, SetStateAction } from 'react';
import { BookOpen, Loader2, Pencil } from 'lucide-react';
import type { WorkspaceState } from '@shared/types';

export interface TitleBarProps {
  readonly workspace: WorkspaceState;
  readonly isEditingTitle: boolean;
  readonly titleDraft: string;
  readonly setTitleDraft: Dispatch<SetStateAction<string>>;
  readonly savingTitle: boolean;
  readonly titleInputRef: RefObject<HTMLInputElement | null>;
  readonly headerMenusRef: RefObject<HTMLDivElement | null>;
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
  headerMenusRef,
  handleStartEditTitle,
  handleCommitInlineTitle,
  handleInlineTitleKeyDown,
  children,
}: TitleBarProps): ReactElement {
  return (
    <>
      {/* Global macOS hiddenInset Titlebar (pl-20 safe zone for traffic lights) */}
      <header className="h-14 pl-20 pr-4 bg-surface/95 backdrop-blur border-b border-border app-drag flex items-center justify-between gap-4 shrink-0 z-20">
        {/* Left: Global Inline Editable Project Title + Style Badges */}
        <div className="flex items-center gap-3 min-w-0 flex-1">
          <div className="app-no-drag flex items-center gap-2 min-w-0 max-w-[540px]">
            {isEditingTitle ? (
              <div className="flex items-center gap-1.5 min-w-[280px] sm:min-w-[380px]">
                <input
                  ref={titleInputRef}
                  type="text"
                  value={titleDraft}
                  onChange={(e) => setTitleDraft(e.target.value)}
                  onBlur={() => void handleCommitInlineTitle()}
                  onKeyDown={handleInlineTitleKeyDown}
                  aria-label="编辑全局项目书名"
                  className="w-full px-2.5 py-1 rounded-lg bg-panel border border-accent/70 text-sm font-semibold text-slate-100 focus:outline-none focus:ring-1 focus:ring-accent/40"
                />
                {savingTitle && <Loader2 className="w-4 h-4 animate-spin text-accent shrink-0" />}
              </div>
            ) : (
              <button
                type="button"
                onClick={handleStartEditTitle}
                title="点击即可直接编辑项目书名（回车或失焦自动保存）"
                className="group inline-flex items-center gap-2 px-2.5 py-1 rounded-lg hover:bg-panel/90 border border-transparent hover:border-border transition-all min-w-0 max-w-full text-left"
              >
                <BookOpen className="w-4 h-4 text-accent shrink-0" />
                <span className="text-sm font-semibold text-slate-100 truncate">
                  {workspace.project.title}
                </span>
                <Pencil className="w-3.5 h-3.5 text-slate-500 group-hover:text-accent transition-colors shrink-0" />
              </button>
            )}
          </div>

          {/* Style Badges */}
          <div className="hidden lg:flex items-center gap-1.5 shrink-0">
            {workspace.project.styles.slice(0, 3).map((tag) => (
              <span
                key={tag}
                className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-panel text-slate-300 border border-border"
              >
                {tag}
              </span>
            ))}
            {workspace.project.styles.length > 3 && (
              <span className="text-[11px] font-mono tabular-nums text-slate-500">
                +{workspace.project.styles.length - 3}
              </span>
            )}
          </div>
        </div>
        {/* Right: Theme Picker, Multi-Project Switcher, Status Badges & Quick Export */}
        <div ref={headerMenusRef} className="app-no-drag flex items-center gap-2 shrink-0 relative">
          {children}
        </div>
      </header>
    </>
  );
}
