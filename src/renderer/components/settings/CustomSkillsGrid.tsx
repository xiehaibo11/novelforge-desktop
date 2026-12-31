// 设置页自定义技能网格与空态展示组件（纯展示组件，不直接调用 desktopApi）。
import type { ReactElement } from 'react';
import { Edit3, Plus, Sparkles, Trash2 } from 'lucide-react';
import type { CustomWriterSkill } from '@shared/types';
import { WRITER_SKILL_STAGE_SHORT_LABELS } from '@shared/writerSkills';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { IconButton } from '../ui/IconButton';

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
          <Button variant="primary" disabled={disabled} onClick={onCreateNew} className="px-3.5">
            <Plus className="w-3.5 h-3.5" />
            新建 / AI 提炼技能
          </Button>
          <Button variant="tinted" disabled={disabled} onClick={onSeedStarter} className="font-medium">
            <Sparkles className="w-3.5 h-3.5" />
            一键填入二创示例技能
          </Button>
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
                <Badge tone="accent">{skill.tab}</Badge>
                {skill.defaultOn && <Badge tone="success">默认启用</Badge>}
              </div>
              <p className="text-[11px] text-slate-400 mt-0.5">{skill.summary}</p>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <IconButton aria-label="编辑技能" disabled={disabled} onClick={() => onEdit(skill)}>
                <Edit3 className="w-3.5 h-3.5" />
              </IconButton>
              <IconButton aria-label="删除技能" tone="danger" disabled={disabled} onClick={() => onDelete(skill)}>
                <Trash2 className="w-3.5 h-3.5" />
              </IconButton>
            </div>
          </div>
          <div className="flex flex-wrap gap-1">
            {skill.stages.map((st) => (
              <Badge key={st} className="text-cyber-ink font-normal">
                {WRITER_SKILL_STAGE_SHORT_LABELS[st]}
              </Badge>
            ))}
            {skill.genres.map((g) => (
              <Badge key={g} className="font-normal">
                #{g}
              </Badge>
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
