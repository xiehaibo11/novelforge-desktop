// 设置页自定义技能网格与空态展示组件（纯展示组件，不直接调用 desktopApi）。
import type { ReactElement } from 'react';
import { Edit3, Plus, Sparkles, Trash2 } from 'lucide-react';
import type { CustomWriterSkill } from '@shared/types';
import { WRITER_SKILL_STAGE_SHORT_LABELS } from '@shared/writerSkills';

export interface CustomSkillsGridProps {
  readonly customSkills: readonly CustomWriterSkill[];
  readonly disabled: boolean;
  readonly onCreateNew: () => void;
  readonly onSeedStarter: () => void;
  readonly onEdit: (skill: CustomWriterSkill) => void;
  readonly onDelete: (skill: CustomWriterSkill) => void;
}

export function CustomSkillsGrid({
  customSkills,
  disabled,
  onCreateNew,
  onSeedStarter,
  onEdit,
  onDelete,
}: CustomSkillsGridProps): ReactElement {
  if (customSkills.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-border bg-panel/50 p-6 text-center space-y-2.5">
        <p className="text-xs text-slate-300 font-medium">还没有添加自定义创作技能</p>
        <p className="text-xs text-slate-400">
          你可以把独家爽点公式、二创防撞名规范或 SKILL.md 添加进来，在立项对话与写正文中自动注入。
        </p>
        <div className="flex items-center justify-center gap-2 pt-1">
          <button
            type="button"
            disabled={disabled}
            onClick={onCreateNew}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-accent text-white disabled:opacity-50"
          >
            <Plus className="w-3.5 h-3.5" />
            新建 / AI 提炼技能
          </button>
          <button
            type="button"
            disabled={disabled}
            onClick={onSeedStarter}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-cyber/15 text-cyber border border-cyber/35 disabled:opacity-50"
          >
            <Sparkles className="w-3.5 h-3.5" />
            一键填入二创示例技能
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
      {customSkills.map((skill) => (
        <div key={skill.id} className="rounded-xl border border-border bg-panel p-3.5 space-y-2">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-xs font-semibold text-slate-100">{skill.title}</span>
                <span className="px-1.5 py-0.5 rounded text-[10px] bg-accent/15 text-accent border border-accent/30">
                  {skill.tab}
                </span>
                {skill.defaultOn && (
                  <span className="px-1.5 py-0.5 rounded text-[10px] bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                    默认启用
                  </span>
                )}
              </div>
              <p className="text-[11px] text-slate-400 mt-0.5">{skill.summary}</p>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                title="编辑技能"
                disabled={disabled}
                onClick={() => onEdit(skill)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-surface disabled:opacity-45"
              >
                <Edit3 className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                title="删除技能"
                disabled={disabled}
                onClick={() => onDelete(skill)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-surface disabled:opacity-45"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
          <div className="flex flex-wrap gap-1 text-[10px]">
            {skill.stages.map((st) => (
              <span key={st} className="px-1.5 py-0.5 rounded bg-surface text-cyber border border-border">
                {WRITER_SKILL_STAGE_SHORT_LABELS[st]}
              </span>
            ))}
            {skill.genres.map((g) => (
              <span key={g} className="px-1.5 py-0.5 rounded bg-surface text-slate-300 border border-border">
                #{g}
              </span>
            ))}
          </div>
          <ul className="text-[11px] text-slate-300 list-disc pl-4 space-y-0.5">
            {skill.rules.slice(0, 2).map((r) => (
              <li key={r} className="line-clamp-1">
                {r}
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}
