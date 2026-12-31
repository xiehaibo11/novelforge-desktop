// 设置页创作技能库管理分区（纯展示组件，不直接接收或调用 desktopApi）。
import type { ReactElement } from 'react';
import { Download, GraduationCap, Plus, Upload } from 'lucide-react';
import { IDEATION_PRESET_SKILLS, WRITER_SKILL_MODULES } from '@shared/writerSkills';
import { SkillEditorModal } from '../SkillEditorModal';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { Spinner } from '../ui/Spinner';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../ui/Tabs';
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

  const openNewSkill = (): void => {
    setEditingSkill(null);
    setEditorOpen(true);
  };

  return (
    <section id="settings-skills-section" className="bg-surface border border-border rounded-2xl p-5 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-border/80">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-cyber/15 border border-cyber/35 flex items-center justify-center">
            <GraduationCap className="w-4 h-4 text-cyber-ink" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-slate-100">创作技能库与自定义规则（Skills）</h2>
            <p className="text-xs text-slate-400">
              管理「作品设定 AI 对话」与「章节写作工坊」共用的技能包；支持新建技能、导入 SKILL.md 或全局启停内置技能。
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button disabled={isBusy} onClick={() => void handleImportSkillFile()} className="rounded-xl">
            {busyAction === 'importing' ? <Spinner className="text-cyber-ink" /> : <Upload className="w-3.5 h-3.5 text-cyber-ink" />}
            导入 (.md / .json)
          </Button>
          <Button
            onClick={() => void handleExportCustomSkills()}
            disabled={isBusy || skillsCfg.customSkills.length === 0}
            className="rounded-xl"
          >
            {busyAction === 'exporting' ? <Spinner /> : <Download className="w-3.5 h-3.5" />}
            导出技能包
          </Button>
          <Button variant="primary" disabled={isBusy} onClick={openNewSkill} className="rounded-xl px-3.5">
            <Plus className="w-3.5 h-3.5" />
            添加自定义技能
          </Button>
        </div>
      </div>

      <Tabs value={subTab} onValueChange={setSubTab} className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <TabsList variant="segmented" aria-label="技能来源">
            <TabsTrigger value="custom">
              我的自定义技能 (<span className="font-mono tabular-nums">{skillsCfg.customSkills.length}</span>)
            </TabsTrigger>
            <TabsTrigger value="builtin" className="data-[state=active]:text-cyber-ink">
              内置立项与作家课堂技能 (<span className="font-mono tabular-nums">{builtinList.length}</span>)
            </TabsTrigger>
          </TabsList>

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

        <TabsContent value="custom">
          <CustomSkillsGrid
            customSkills={skillsCfg.customSkills}
            disabled={isBusy}
            onCreateNew={openNewSkill}
            onSeedStarter={() => void handleSeedStarterCustomSkill()}
            onEdit={(skill) => {
              setEditingSkill(skill);
              setEditorOpen(true);
            }}
            onDelete={(skill) => void handleDeleteCustomSkill(skill)}
          />
        </TabsContent>

        <TabsContent value="builtin" className="space-y-2.5">
          <Input
            type="search"
            size="sm"
            aria-label="搜索内置技能"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="搜索内置立项预设或番茄作家课堂技能（如：二创、书名、黄金三章、悬疑）…"
            className="py-2 rounded-xl"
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
                      {mod.isPreset && <Badge tone="cyber">立项/二创预设</Badge>}
                      {mod.mandatory && <Badge tone="accent">平台必选</Badge>}
                    </div>
                    <p className="text-[11px] text-slate-400 line-clamp-1">{mod.summary}</p>
                  </div>
                </label>
              );
            })}
          </div>
        </TabsContent>
      </Tabs>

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
