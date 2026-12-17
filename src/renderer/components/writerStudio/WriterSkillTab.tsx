import { useEffect, useRef, useState, type ReactElement } from 'react';
import { ChevronDown, ChevronRight, ExternalLink, RotateCcw } from 'lucide-react';
import type { WriterSkillModule, WriterSkillStage, WriterSkillTab as SkillTabName } from '@shared/types';
import { WRITER_SKILL_MODULES, matchGenreSkills, resolveWriterSkillIds } from '@shared/writerSkills';
import type { WriterStudioViewProps } from './writerStudioTypes';

export type WriterSkillTabProps = Pick<WriterStudioViewProps, 'api' | 'project' | 'onProjectUpdated' | 'onNotify'>;

const TAB_ORDER: readonly SkillTabName[] = ['新手专区', '写作技巧', '品类指南', '大神专访', '平台宝典'];
const STAGE_LABEL: Record<WriterSkillStage, string> = { outline: '细纲', chapter: '正文', review: '审稿' };

/** 设定集「技能」页：按本书勾选番茄作家课堂技能模块，勾选结果注入细纲、正文与审稿提示词 */
export function WriterSkillTab({ api, project, onProjectUpdated, onNotify }: WriterSkillTabProps): ReactElement {
  const [saving, setSaving] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const projectIdRef = useRef(project.id);
  useEffect(() => {
    projectIdRef.current = project.id;
  }, [project.id]);

  const enabled = new Set(resolveWriterSkillIds(project));
  // 未手动选择时，题材匹配的品类模块会自动启用
  const autoGenreCount = project.writerSkillIds === undefined ? matchGenreSkills(project.styles).length : 0;

  async function save(next: string[] | undefined, doneMessage: string): Promise<void> {
    const originId = project.id;
    setSaving(true);
    try {
      // null 清掉手动选择，回到默认项 + 按题材自动匹配，以后改了题材标签也会跟着变
      const res = await api.updateProject({ writerSkillIds: next ?? null }, originId);
      if (projectIdRef.current !== originId) return;
      if (res.ok) {
        onProjectUpdated?.(res.data);
        onNotify(doneMessage, 'success');
      } else {
        onNotify(`保存技能选择失败：${res.error.message}`, 'error');
      }
    } finally {
      setSaving(false);
    }
  }

  function toggle(skill: WriterSkillModule): void {
    const next = enabled.has(skill.id) ? [...enabled].filter((id) => id !== skill.id) : [...enabled, skill.id];
    void save(next, `${enabled.has(skill.id) ? '已停用' : '已启用'}技能：${skill.title}`);
  }

  return (
    <div className="flex-1 min-h-0 overflow-y-auto pr-0.5 flex flex-col gap-2">
      <div className="flex items-center justify-between text-[11px] text-slate-400">
        <span>
          已启用 <span className="text-cyber font-mono">{enabled.size}</span>/{WRITER_SKILL_MODULES.length} · 写作时自动带入
          {autoGenreCount > 0 && <span className="block text-[10px] text-slate-500">含按本书题材自动匹配 {autoGenreCount} 项</span>}
        </span>
        <button
          type="button"
          disabled={saving}
          onClick={() => void save(undefined, '已恢复默认技能，并按本书题材自动匹配')}
          className="inline-flex items-center gap-1 text-slate-400 hover:text-slate-100 disabled:opacity-50"
        >
          <RotateCcw className="w-3 h-3" />
          默认
        </button>
      </div>
      {TAB_ORDER.map((tab) => {
        const skills = WRITER_SKILL_MODULES.filter((m) => m.tab === tab);
        if (skills.length === 0) return null;
        return (
          <section key={tab} className="flex flex-col gap-1">
            <h4 className="text-[11px] font-semibold text-slate-300">{tab}</h4>
            {skills.map((skill) => (
              <SkillRow
                key={skill.id}
                skill={skill}
                checked={enabled.has(skill.id)}
                disabled={saving}
                expanded={expandedId === skill.id}
                onToggle={() => toggle(skill)}
                onExpand={() => setExpandedId((id) => (id === skill.id ? null : skill.id))}
                onOpenSource={(url) => void api.openExternalUrl(url)}
              />
            ))}
          </section>
        );
      })}
    </div>
  );
}

interface SkillRowProps {
  readonly skill: WriterSkillModule;
  readonly checked: boolean;
  readonly disabled: boolean;
  readonly expanded: boolean;
  readonly onToggle: () => void;
  readonly onExpand: () => void;
  readonly onOpenSource: (url: string) => void;
}

function SkillRow({ skill, checked, disabled, expanded, onToggle, onExpand, onOpenSource }: SkillRowProps): ReactElement {
  const stageText = skill.stages.length > 0 ? skill.stages.map((s) => STAGE_LABEL[s]).join('·') : '仅查阅';
  return (
    <div className="rounded-lg border border-border bg-panel px-2 py-1.5 text-[11px]">
      <div className="flex items-start gap-1.5">
        <input
          type="checkbox"
          checked={checked}
          disabled={disabled || skill.stages.length === 0 || skill.mandatory === true}
          onChange={onToggle}
          aria-label={`启用技能：${skill.title}`}
          className="mt-0.5 accent-cyber"
        />
        <button type="button" onClick={onExpand} className="flex-1 text-left min-w-0">
          <span className="flex items-center gap-1 font-semibold text-slate-100">
            {expanded ? <ChevronDown className="w-3 h-3 shrink-0" /> : <ChevronRight className="w-3 h-3 shrink-0" />}
            <span className="truncate">{skill.title}</span>
            {skill.mandatory && (
              <span className="shrink-0 px-1 rounded border border-accent/40 text-[10px] text-accent">平台规范·必选</span>
            )}
          </span>
          <span className="block text-slate-400 leading-snug">{skill.summary}</span>
          <span className="block text-[10px] text-slate-500">
            {stageText}
            {skill.genres.length > 0 ? ` · ${skill.genres.join('/')}` : ''}
          </span>
        </button>
      </div>
      {expanded && (
        <div className="mt-1.5 pl-5 flex flex-col gap-1 text-slate-300">
          {skill.rules.length > 0 && (
            <ul className="list-disc pl-3 space-y-0.5">
              {skill.rules.map((rule) => (
                <li key={rule}>{rule}</li>
              ))}
            </ul>
          )}
          {skill.checklist.length > 0 && (
            <ul className="pl-0.5 space-y-0.5 text-slate-400">
              {skill.checklist.map((item) => (
                <li key={item}>☐ {item}</li>
              ))}
            </ul>
          )}
          {skill.sources.map((src) => (
            <button
              key={src.link}
              type="button"
              onClick={() => onOpenSource(src.link)}
              className="inline-flex items-center gap-1 text-left text-[10px] text-accent hover:underline"
            >
              <ExternalLink className="w-2.5 h-2.5 shrink-0" />
              <span className="truncate">{src.title}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
