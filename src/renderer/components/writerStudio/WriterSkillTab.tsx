// 设定集「技能」页：纯展示组件（不直接调用 desktopApi，状态落盘与外链打开全部由回调注入）。
import { useState, type ReactElement } from 'react';
import { ChevronDown, ChevronRight, ExternalLink, RotateCcw, Settings2, X } from 'lucide-react';
import type { NovelProject, SkillSettingsConfig, WriterSkillModule, WriterSkillStage } from '@shared/types';
import {
  WRITER_SKILL_STAGE_SHORT_LABELS,
  WRITER_SKILL_TAB_ORDER,
  getAllSkillModules,
  matchGenreSkills,
  resolveWriterSkillIds,
} from '@shared/writerSkills';
import { CLASSROOM_COURSES, COURSE_SNAPSHOT_DATE } from '@shared/writerSkills/courses';
import { buildWriterSkillBlock } from '@shared/writerSkills/prompt';

export interface WriterSkillTabProps {
  readonly project: NovelProject;
  readonly skillSettings?: SkillSettingsConfig;
  readonly savingSkills: boolean;
  readonly onSaveWriterSkills: (nextIds: string[] | undefined, doneMessage: string) => Promise<void>;
  readonly onOpenExternalUrl: (url: string) => void;
  readonly onJumpToSkillSettings?: () => void;
  readonly chapterNo: number;
}

export function WriterSkillTab({
  project,
  skillSettings,
  savingSkills,
  onSaveWriterSkills,
  onOpenExternalUrl,
  onJumpToSkillSettings,
  chapterNo,
}: WriterSkillTabProps): ReactElement {
  const [query, setQuery] = useState('');
  const [stage, setStage] = useState<WriterSkillStage>('chapter');
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const keyword = query.trim().toLowerCase();
  const catalog = getAllSkillModules(skillSettings);
  const matching = catalog.filter(
    (m) =>
      !keyword ||
      [m.title, m.tab, m.summary, ...m.genres, ...m.sources.map((src) => src.title)].some((text) =>
        text.toLowerCase().includes(keyword),
      ),
  );

  const enabled = new Set(resolveWriterSkillIds(project, skillSettings));
  const preview = buildWriterSkillBlock(project, stage, chapterNo, skillSettings);
  const autoGenreCount =
    project.writerSkillIds === undefined ? matchGenreSkills(project.styles, skillSettings).length : 0;
  const injectableCount = catalog.filter((m) => m.stages.length > 0).length;

  function toggle(skill: WriterSkillModule): void {
    const next = enabled.has(skill.id)
      ? [...enabled].filter((id) => id !== skill.id)
      : [...enabled, skill.id];
    void onSaveWriterSkills(next, `${enabled.has(skill.id) ? '已停用' : '已启用'}技能：${skill.title}`);
  }

  return (
    <div className="flex-1 min-h-0 overflow-y-auto pr-0.5 flex flex-col gap-2">
      <div className="flex items-center justify-between text-[11px] text-slate-400">
        <span>
          {project.writerSkillIds === undefined ? '自动匹配' : '手动选择'}{' '}
          <span className="text-cyber font-mono tabular-nums">{enabled.size}</span>/
          <span className="font-mono tabular-nums">{injectableCount}</span> 项
          {autoGenreCount > 0 && (
            <span className="block text-[10px] text-slate-500">
              含按本书题材自动匹配 <span className="font-mono tabular-nums">{autoGenreCount}</span> 项
            </span>
          )}
        </span>
        <div className="flex items-center gap-2">
          {onJumpToSkillSettings && (
            <button
              type="button"
              onClick={onJumpToSkillSettings}
              className="inline-flex shrink-0 items-center gap-1 text-cyber hover:underline"
            >
              <Settings2 className="w-3 h-3" />
              添加技能
            </button>
          )}
          <button
            type="button"
            disabled={savingSkills}
            onClick={() =>
              void onSaveWriterSkills(undefined, '已恢复默认技能，并按本书题材自动匹配')
            }
            className="inline-flex shrink-0 items-center gap-1 text-slate-400 hover:text-slate-100 disabled:opacity-50"
          >
            <RotateCcw className="w-3 h-3" />
            恢复自动
          </button>
        </div>
      </div>

      <section className="shrink-0 space-y-1.5 text-[11px] text-slate-400">
        <div>
          作家课堂 · <span className="font-mono tabular-nums">{CLASSROOM_COURSES.length}</span> 课 ·{' '}
          <span className="font-mono tabular-nums">{COURSE_SNAPSHOT_DATE}</span>
        </div>
        <div>大模型按阶段加载。仅查阅项及课程原文不进入提示词。</div>
        <details className="rounded-lg bg-panel p-2">
          <summary className="cursor-pointer text-cyber">
            预览第 <span className="font-mono tabular-nums">{chapterNo}</span> 章技能指令
          </summary>
          <select
            className="mt-2 rounded bg-surface p-1"
            value={stage}
            aria-label="预览阶段"
            onChange={(e) => setStage(e.target.value as WriterSkillStage)}
          >
            {Object.entries(WRITER_SKILL_STAGE_SHORT_LABELS).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>
          <div className="mt-1 max-h-64 overflow-auto whitespace-pre-wrap text-slate-300">{preview}</div>
        </details>
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          aria-label="搜索技能或课程"
          placeholder="搜课程、技能或题材"
          className="w-full rounded-md border border-border bg-canvas px-2 py-1.5 text-slate-200"
        />
        {!matching.length && (
          <div className="flex items-center justify-between rounded-md bg-panel px-2 py-1.5">
            <span>没有匹配的技能或课程</span>
            <button
              type="button"
              onClick={() => setQuery('')}
              className="inline-flex items-center gap-0.5 text-cyber hover:underline"
            >
              <X className="w-3 h-3" />
              清空搜索
            </button>
          </div>
        )}
      </section>

      {WRITER_SKILL_TAB_ORDER.map((tab) => {
        const skills = matching.filter((m) => m.tab === tab);
        if (skills.length === 0) return null;
        return (
          <section key={tab} className="flex flex-col gap-1">
            <h4 className="text-[11px] font-semibold text-slate-300">{tab}</h4>
            {skills.map((skill) => (
              <SkillRow
                key={skill.id}
                skill={skill}
                checked={enabled.has(skill.id)}
                disabled={savingSkills}
                expanded={expandedId === skill.id}
                onToggle={() => toggle(skill)}
                onExpand={() => setExpandedId((id) => (id === skill.id ? null : skill.id))}
                onOpenSource={onOpenExternalUrl}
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
  const stageText =
    skill.stages.length > 0
      ? skill.stages.map((s) => WRITER_SKILL_STAGE_SHORT_LABELS[s]).join('·')
      : '仅查阅';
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
              <span className="shrink-0 px-1 rounded border border-accent/40 text-[10px] text-accent">自动必选</span>
            )}
          </span>
          <span className="block text-slate-400 leading-snug">{skill.summary}</span>
          <span className="block text-[10px] text-slate-500">
            {stageText}
            {skill.openingOnly ? ' · 前三章' : ''} · <span className="font-mono tabular-nums">{skill.sources.length}</span> 来源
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
              title={src.title}
              key={src.link}
              type="button"
              onClick={() => onOpenSource(src.link)}
              className="inline-flex items-center gap-1 text-left text-[10px] text-accent hover:underline"
            >
              <ExternalLink className="w-2.5 h-2.5 shrink-0" />
              <span className="text-left break-words">[{src.material}] {src.title}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
