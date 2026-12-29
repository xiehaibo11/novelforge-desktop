// 设置页创作技能库管理分区（纯展示组件，不直接接收或调用 desktopApi）。
import type { ReactElement } from 'react';
import { Download, GraduationCap, Loader2, Plus, Upload } from 'lucide-react';
import { IDEATION_PRESET_SKILLS, WRITER_SKILL_MODULES } from '@shared/writerSkills';
import { SkillEditorModal } from '../SkillEditorModal';
import { CustomSkillsGrid } from './CustomSkillsGrid';
import type { SkillSettingsController } from './useSkillSettingsActions';

export interface SkillsSectionProps {
  readonly ctrl: SkillSettingsController;
  readonly onNotify: (message: string, level?: 'success' | 'info' | 'error') => void;
}

export function SkillsSection({ ctrl, onNotify }: SkillsSectionProps): ReactElement {
  const {
    skillsCfg,
    subTab,
    setSubTab,
    search,
    setSearch,
    editorOpen,
    setEditorOpen,
    editingSkill,
    setEditingSkill,
    busyAction,
    persistSkillsConfig,
    handleSaveCustomSkill,
    handleDeleteCustomSkill,
    handleImportSkillFile,
    handleExportCustomSkills,
    handleSeedStarterCustomSkill,
  } = ctrl;

  const isBusy = busyAction !== null;
  const builtinList = [...IDEATION_PRESET_SKILLS, ...WRITER_SKILL_MODULES.filter((m) => m.stages.length > 0)];
  const kw = search.trim().toLowerCase();
  const disabledSet = new Set(skillsCfg.disabledBuiltinIds);
  const filteredBuiltins = builtinList.filter(
    (m) => !kw || `${m.title} ${m.summary} ${m.genres.join(' ')} ${m.tab}`.toLowerCase().includes(kw),
  );

  return (
    <section id="settings-skills-section" className="bg-surface border border-border rounded-2xl p-5 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-border/80">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-cyber/15 border border-cyber/35 flex items-center justify-center">
            <GraduationCap className="w-4 h-4 text-cyber" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-slate-100">创作技能库与自定义规则（Skills）</h2>
            <p className="text-xs text-slate-400">
              管理「作品设定 AI 对话」与「章节写作工坊」共用的技能包；支持新建技能、导入 SKILL.md 或全局启停内置技能。
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={isBusy}
            onClick={() => void handleImportSkillFile()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium bg-panel hover:bg-canvas text-slate-200 border border-border disabled:opacity-45"
          >
            {busyAction === 'importing' ? <Loader2 className="w-3.5 h-3.5 animate-spin text-cyber" /> : <Upload className="w-3.5 h-3.5 text-cyber" />}
            导入 (.md / .json)
          </button>
          <button
            type="button"
            onClick={() => void handleExportCustomSkills()}
            disabled={isBusy || skillsCfg.customSkills.length === 0}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium bg-panel hover:bg-canvas text-slate-200 border border-border disabled:opacity-45"
          >
            {busyAction === 'exporting' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
            导出技能包
          </button>
          <button
            type="button"
            disabled={isBusy}
            onClick={() => {
              setEditingSkill(null);
              setEditorOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-semibold bg-accent hover:bg-orange-500 text-white disabled:opacity-45"
          >
            <Plus className="w-3.5 h-3.5" />
            添加自定义技能
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex p-0.5 rounded-xl bg-panel border border-border text-xs">
          <button
            type="button"
            onClick={() => setSubTab('custom')}
            className={`px-3 py-1.5 rounded-lg font-semibold transition-colors ${subTab === 'custom' ? 'bg-surface text-accent shadow-sm' : 'text-slate-400 hover:text-slate-200'}`}
          >
            我的自定义技能 (<span className="font-mono tabular-nums">{skillsCfg.customSkills.length}</span>)
          </button>
          <button
            type="button"
            onClick={() => setSubTab('builtin')}
            className={`px-3 py-1.5 rounded-lg font-semibold transition-colors ${subTab === 'builtin' ? 'bg-surface text-cyber shadow-sm' : 'text-slate-400 hover:text-slate-200'}`}
          >
            内置立项与作家课堂技能 (<span className="font-mono tabular-nums">{builtinList.length}</span>)
          </button>
        </div>

        <label className="inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
          <input
            type="checkbox"
            disabled={isBusy}
            checked={skillsCfg.autoLoadInChat}
            onChange={(e) =>
              void persistSkillsConfig(
                { ...skillsCfg, autoLoadInChat: e.target.checked },
                e.target.checked ? '已开启 AI 对话自动按需加载技能' : '已切换为仅加载手动挂载技能',
              )
            }
            className="accent-cyber"
          />
          在「作品设定 AI 对话」中按题材与聊天意图自动加载技能
        </label>
      </div>

      {subTab === 'custom' ? (
        <CustomSkillsGrid
          customSkills={skillsCfg.customSkills}
          disabled={isBusy}
          onCreateNew={() => {
            setEditingSkill(null);
            setEditorOpen(true);
          }}
          onSeedStarter={() => void handleSeedStarterCustomSkill()}
          onEdit={(skill) => {
            setEditingSkill(skill);
            setEditorOpen(true);
          }}
          onDelete={(skill) => void handleDeleteCustomSkill(skill)}
        />
      ) : (
        <div className="space-y-2.5">
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="搜索内置立项预设或番茄作家课堂技能（如：二创、书名、黄金三章、悬疑）…"
            className="w-full px-3 py-2 rounded-xl bg-panel border border-border text-xs text-slate-200"
          />
          <div className="max-h-72 overflow-y-auto grid grid-cols-1 md:grid-cols-2 gap-2 pr-1">
            {filteredBuiltins.map((mod) => {
              const enabled = mod.mandatory || !disabledSet.has(mod.id);
              return (
                <label key={mod.id} className="flex items-start gap-2 rounded-xl border border-border bg-panel p-2.5 text-xs cursor-pointer">
                  <input
                    type="checkbox"
                    checked={enabled}
                    disabled={isBusy || mod.mandatory === true}
                    onChange={() => {
                      const nextDisabled = disabledSet.has(mod.id)
                        ? skillsCfg.disabledBuiltinIds.filter((id) => id !== mod.id)
                        : [...skillsCfg.disabledBuiltinIds, mod.id];
                      void persistSkillsConfig({ ...skillsCfg, disabledBuiltinIds: nextDisabled });
                    }}
                    className="mt-0.5 accent-cyber"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="font-semibold text-slate-100 truncate">{mod.title}</span>
                      {mod.isPreset && (
                        <span className="shrink-0 px-1.5 py-0.5 rounded text-[10px] bg-cyber/15 text-cyber border border-cyber/30">
                          立项/二创预设
                        </span>
                      )}
                      {mod.mandatory && (
                        <span className="shrink-0 px-1.5 py-0.5 rounded text-[10px] bg-accent/15 text-accent border border-accent/30">
                          平台必选
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-400 line-clamp-1">{mod.summary}</p>
                  </div>
                </label>
              );
            })}
          </div>
        </div>
      )}

      {editorOpen && (
        <SkillEditorModal
          initialSkill={editingSkill}
          onSave={handleSaveCustomSkill}
          onClose={() => setEditorOpen(false)}
          onNotify={onNotify}
        />
      )}
    </section>
  );
}
