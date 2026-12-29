import { useState, type ReactElement } from 'react';
import { ChevronDown, GitBranch, GraduationCap, Layers, Plus, RotateCcw, Settings2, Wand2, X } from 'lucide-react';
import type { DeconstructedBook, DerivativeSubMode, ProjectCreationMode, SkillSettingsConfig } from '@shared/types';
import { getSelectableIdeationSkills } from '@shared/writerSkills';
import { DERIVATIVE_SUB_MODES } from './constants';

export interface ChatTopToolbarProps {
  readonly creationMode: ProjectCreationMode;
  readonly derivativeSubMode: DerivativeSubMode;
  readonly referenceBookIds: readonly string[];
  readonly referenceSnippet: string;
  readonly pinnedSkillIds: readonly string[];
  readonly deconstructedBooks: readonly DeconstructedBook[];
  readonly skillSettings?: SkillSettingsConfig;
  readonly hasMessages: boolean;
  readonly onSetCreationMode: (mode: ProjectCreationMode) => void;
  readonly onSetDerivativeSubMode: (sub: DerivativeSubMode) => void;
  readonly onToggleReferenceBook: (bookId: string) => void;
  readonly onSetReferenceSnippet: (text: string) => void;
  readonly onBlurReferenceSnippet: () => void;
  readonly onTogglePinnedSkill: (skillId: string) => void;
  readonly onOpenCreateSkillModal: () => void;
  readonly onJumpToSettings?: () => void;
  readonly onJumpToFusion: () => void;
  readonly onClearChat: () => void;
}

export function ChatTopToolbar({
  creationMode, derivativeSubMode, referenceBookIds, referenceSnippet, pinnedSkillIds,
  deconstructedBooks, skillSettings, hasMessages, onSetCreationMode, onSetDerivativeSubMode,
  onToggleReferenceBook, onSetReferenceSnippet, onBlurReferenceSnippet, onTogglePinnedSkill,
  onOpenCreateSkillModal, onJumpToSettings, onJumpToFusion, onClearChat,
}: ChatTopToolbarProps): ReactElement {
  const [skillMenuOpen, setSkillMenuOpen] = useState<boolean>(false);
  const [skillSearch, setSkillSearch] = useState<string>('');
  const [showSnippetBox, setShowSnippetBox] = useState<boolean>(Boolean(referenceSnippet.trim()));

  const allSkills = getSelectableIdeationSkills(skillSettings);
  const pinnedSkills = allSkills.filter((s) => pinnedSkillIds.includes(s.id));
  const kw = skillSearch.trim().toLowerCase();
  const filteredSkills = allSkills.filter(
    (s) => !kw || `${s.title} ${s.summary} ${s.genres.join(' ')}`.toLowerCase().includes(kw),
  );

  return (
    <div className="border-b border-border/80 pb-3 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex p-0.5 rounded-xl bg-panel border border-border">
          <button
            type="button"
            onClick={() => onSetCreationMode('original')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${creationMode === 'original' ? 'bg-accent text-white shadow-sm' : 'text-slate-300 hover:text-slate-100'}`}
          >
            <Wand2 className="w-3.5 h-3.5" />
            全新原创开书
          </button>
          <button
            type="button"
            onClick={() => onSetCreationMode('derivative')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${creationMode === 'derivative' ? 'bg-cyber text-slate-950 shadow-sm' : 'text-slate-300 hover:text-slate-100'}`}
          >
            <GitBranch className="w-3.5 h-3.5" />
            二次创作开书
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          <button type="button" onClick={onJumpToFusion} className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-medium bg-panel hover:bg-canvas text-slate-300 border border-border">
            <Layers className="w-3.5 h-3.5 text-cyber" />
            拆融书台
          </button>
          {hasMessages && (
            <button type="button" onClick={onClearChat} className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-medium bg-panel hover:bg-canvas text-slate-400 hover:text-slate-200 border border-border">
              <RotateCcw className="w-3 h-3" />
              新对话
            </button>
          )}
        </div>
      </div>

      {creationMode === 'derivative' && (
        <div className="rounded-xl bg-panel/70 border border-cyber/30 p-2.5 space-y-2 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] text-slate-400">二创路径：</span>
              {DERIVATIVE_SUB_MODES.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => onSetDerivativeSubMode(m.id)}
                  className={`px-2 py-0.5 rounded-md text-[11px] font-medium border ${derivativeSubMode === m.id ? 'bg-cyber/20 text-cyber border-cyber/50' : 'bg-surface text-slate-400 border-border hover:text-slate-200'}`}
                >
                  {m.label}
                </button>
              ))}
            </div>
            <button type="button" onClick={() => setShowSnippetBox((v) => !v)} className="text-[11px] text-cyber hover:underline">
              {showSnippetBox ? '收起参考片段' : '+ 粘贴参考简介/开篇片段'}
            </button>
          </div>

          {deconstructedBooks.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] text-slate-400">勾选拆书样本：</span>
              {deconstructedBooks.slice(0, 6).map((b) => (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => onToggleReferenceBook(b.id)}
                  className={`px-2 py-0.5 rounded-md text-[11px] border transition-colors ${referenceBookIds.includes(b.id) ? 'bg-accent/20 text-orange-200 border-accent/60' : 'bg-surface text-slate-400 border-border hover:text-slate-200'}`}
                >
                  {b.title}
                </button>
              ))}
            </div>
          )}

          {showSnippetBox && (
            <textarea
              rows={2}
              value={referenceSnippet}
              onChange={(e) => onSetReferenceSnippet(e.target.value)}
              onBlur={onBlurReferenceSnippet}
              placeholder="粘贴你想对标二创的小说简介、爽点桥段或旧稿开头，AI 会提炼情绪钩子并做换壳防撞名处理…"
              className="w-full px-2.5 py-1.5 rounded-lg bg-canvas border border-border text-[11px] text-slate-200 placeholder:text-slate-500 focus:outline-none focus:border-cyber/60"
            />
          )}
        </div>
      )}

      <div className="relative flex flex-wrap items-center gap-1.5 text-[11px]">
        <span className="inline-flex items-center gap-1 text-slate-400">
          <GraduationCap className="w-3.5 h-3.5 text-cyber" />
          技能加载：
        </span>
        <span className="px-2 py-0.5 rounded-md bg-panel text-slate-300 border border-border">
          {skillSettings?.autoLoadInChat !== false ? '⚡ 按意图自动匹配开启' : '仅加载手动挂载'}
        </span>
        {pinnedSkills.map((s) => (
          <span key={s.id} className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-cyber/15 text-cyber border border-cyber/40">
            {s.isCustom ? '[自定义] ' : ''}{s.title}
            <button type="button" onClick={() => onTogglePinnedSkill(s.id)} className="hover:text-white"><X className="w-3 h-3" /></button>
          </span>
        ))}
        <button type="button" onClick={() => setSkillMenuOpen((v) => !v)} className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-panel hover:bg-canvas text-slate-200 border border-border">
          <span>挂载技能 (<span className="font-mono tabular-nums">{pinnedSkills.length}</span>)</span>
          <ChevronDown className="w-3 h-3" />
        </button>
        <button type="button" onClick={onOpenCreateSkillModal} className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-md bg-accent/15 hover:bg-accent/25 text-accent border border-accent/35 font-medium">
          <Plus className="w-3 h-3" />
          新建技能
        </button>
        {onJumpToSettings && (
          <button type="button" onClick={onJumpToSettings} className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-md text-slate-400 hover:text-slate-200">
            <Settings2 className="w-3 h-3" />
            设置技能库
          </button>
        )}

        {skillMenuOpen && (
          <div className="absolute left-0 top-7 z-30 w-80 rounded-xl bg-surface border border-border shadow-xl p-2.5 space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-slate-200">选择要固定注入对话的技能</span>
              <button type="button" onClick={() => setSkillMenuOpen(false)} className="text-slate-400 hover:text-slate-100"><X className="w-3.5 h-3.5" /></button>
            </div>
            <input type="search" value={skillSearch} onChange={(e) => setSkillSearch(e.target.value)} placeholder="搜自定义技能、二创、书名、品类…" className="w-full px-2.5 py-1.5 rounded-lg bg-panel border border-border text-slate-200" />
            <div className="max-h-56 overflow-y-auto space-y-1 pr-0.5">
              {filteredSkills.map((s) => (
                <label key={s.id} className="flex items-start gap-2 p-1.5 rounded-lg hover:bg-panel cursor-pointer">
                  <input type="checkbox" checked={pinnedSkillIds.includes(s.id)} onChange={() => onTogglePinnedSkill(s.id)} className="mt-0.5 accent-cyber" />
                  <div className="min-w-0 flex-1">
                    <div className="font-medium text-slate-100 truncate">{s.isCustom ? '★ ' : s.isPreset ? '⚡ ' : ''}{s.title}</div>
                    <div className="text-[10px] text-slate-400 line-clamp-1">{s.summary}</div>
                  </div>
                </label>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
