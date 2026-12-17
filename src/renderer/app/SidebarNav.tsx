import type { Dispatch, ReactElement, SetStateAction } from 'react';
import { APP_DISPLAY_NAME, APP_ENGLISH_NAME } from '@shared/constants';
import type { WorkspaceState } from '@shared/types';
import type { NavItem } from './navItems';
import type { NavTab } from './appTypes';

export interface SidebarNavProps {
  readonly workspace: WorkspaceState;
  readonly navItems: ReadonlyArray<NavItem>;
  readonly activeTab: NavTab;
  readonly setActiveTab: Dispatch<SetStateAction<NavTab>>;
  readonly hasLlmConfigured: boolean;
}

export function SidebarNav({
  workspace,
  navItems,
  activeTab,
  setActiveTab,
  hasLlmConfigured,
}: SidebarNavProps): ReactElement {
  return (
    <>
        {/* Left Navigation Rail (220px) */}
        <aside className="w-[220px] shrink-0 bg-surface border-r border-border flex flex-col justify-between p-3 select-none">
          <div className="space-y-4">
            {/* Brand Logo Block */}
            <div className="px-2.5 py-2.5 rounded-xl bg-gradient-to-br from-panel to-canvas border border-border/80 flex items-center gap-2.5">
              <img
                src="./icon.png"
                alt={APP_DISPLAY_NAME}
                className="w-10 h-10 shrink-0 rounded-xl object-contain"
              />
              <div className="min-w-0">
                <div className="text-sm font-bold tracking-tight text-slate-100 truncate">
                  {APP_DISPLAY_NAME}
                </div>
                <div className="text-[10px] font-mono text-cyber truncate">{APP_ENGLISH_NAME}</div>
              </div>
            </div>

            {/* 5 Navigation Tabs */}
            <nav className="space-y-1" aria-label="主功能导航">
              {navItems.map((item) => {
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveTab(item.id)}
                    className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-left transition-all border ${
                      active
                        ? 'bg-accent/15 text-orange-100 border-accent/40 shadow-sm'
                        : 'bg-transparent text-slate-400 border-transparent hover:bg-panel/80 hover:text-slate-100'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className={active ? 'text-accent' : 'text-slate-400'}>{item.icon}</span>
                      <div className="min-w-0">
                        <div className="text-xs font-semibold truncate">{item.label}</div>
                        <div className="text-[10px] text-slate-500 truncate">{item.desc}</div>
                      </div>
                    </div>

                    {typeof item.badge === 'number' && (
                      <span
                        className={`px-1.5 py-0.5 rounded-md text-[11px] font-mono tabular-nums font-semibold shrink-0 ${
                          active
                            ? 'bg-accent text-white'
                            : 'bg-panel text-slate-300 border border-border'
                        }`}
                      >
                        {item.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>
          </div>

          {/* Bottom Studio Metrics Footer */}
          <div className="p-3 rounded-xl bg-panel/60 border border-border/80 space-y-2 text-[11px]">
            <div className="flex items-center justify-between text-slate-400">
              <span>已建章节</span>
              <span className="font-mono tabular-nums font-semibold text-accent">
                {workspace.chapters.length} 章
              </span>
            </div>
            <div className="flex items-center justify-between text-slate-400">
              <span>拆书资产</span>
              <span className="font-mono tabular-nums font-semibold text-slate-200">
                {workspace.deconstructedBooks.length} 本
              </span>
            </div>
            <div className="flex items-center justify-between text-slate-400">
              <span>融书蓝图</span>
              <span className="font-mono tabular-nums font-semibold text-cyber">
                {workspace.fusionHistory.length} 份
              </span>
            </div>
            <div className="pt-2 border-t border-border/70 flex items-center gap-1.5 text-slate-400">
              <span className="w-2 h-2 rounded-full bg-emerald-400 shrink-0" />
              <span className="truncate">
                {hasLlmConfigured ? '本地 + LLM 双引擎就绪' : '离线本地引擎全功能就绪'}
              </span>
            </div>
          </div>
        </aside>
    </>
  );
}
