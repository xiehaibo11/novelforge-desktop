// 设定集「技能」页：纯展示组件（不直接调用 desktopApi，状态落盘与外链打开全部由回调注入）。
import { useState, type ReactElement } from 'react';
import { BookOpen, ChevronDown, ChevronRight, ExternalLink, RotateCcw, Settings2, X } from 'lucide-react';
import type { NovelProject, SkillSettingsConfig, WriterSkillModule, WriterSkillStage } from '@shared/types';
import {
  WRITER_SKILL_STAGE_SHORT_LABELS,
  WRITER_SKILL_TAB_ORDER,
  getAllSkillModules,
  resolveWriterSkillIds,
  withChapterSkills,
} from '@shared/writerSkills';
import { CLASSROOM_COURSES, COURSE_SNAPSHOT_DATE } from '@shared/writerSkills/courses';
import { buildWriterSkillBlock } from '@shared/writerSkills/prompt';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { cn } from '../ui/cn';
import { Input, inputVariants } from '../ui/Input';

// 行内的文字按钮：跟着周围 11px 的字号走
const TEXT_LINK = 'gap-1 text-[11px] font-normal';
const CYBER_LINK = `${TEXT_LINK} text-cyber-ink hover:text-cyber-ink hover:underline`;

export interface WriterSkillTabProps {
  readonly project: NovelProject;
  readonly skillSettings?: SkillSettingsConfig;
  readonly savingSkills: boolean;
  readonly onSaveWriterSkills: (nextIds: string[] | undefined, doneMessage: string) => Promise<void>;
  readonly onOpenExternalUrl: (url: string) => void;
  readonly onJumpToSkillSettings?: () => void;
  readonly chapterNo: number;
  /** AI 为当前章挑的技能 */
  readonly chapterSkillIds?: readonly string[];
}

export function WriterSkillTab({
  project,
  skillSettings,
  savingSkills,
  onSaveWriterSkills,
  onOpenExternalUrl,
  onJumpToSkillSettings,
  chapterNo,
  chapterSkillIds,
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
  const auto = project.writerSkillIds === undefined;
  const picked = new Set(auto ? chapterSkillIds : undefined);
  const pickedTitles = catalog.filter((m) => picked.has(m.id)).map((m) => m.title);
  const preview = buildWriterSkillBlock(
    stage === 'chapter' ? withChapterSkills(project, chapterSkillIds, skillSettings) : project,
    stage,
    chapterNo,
    skillSettings,
  );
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
          {auto ? (
            <span className="text-cyber-ink">AI 自动选择</span>
          ) : (
            <>
              手动选择 <span className="text-cyber-ink font-mono tabular-nums">{enabled.size}</span>/
              <span className="font-mono tabular-nums">{injectableCount}</span> 项
            </>
          )}
        </span>
        <div className="flex items-center gap-2">
          {onJumpToSkillSettings && (
            <Button variant="link" onClick={onJumpToSkillSettings} className={`shrink-0 ${CYBER_LINK}`}>
              <Settings2 className="w-3 h-3" />
              添加技能
            </Button>
          )}
          <Button
            variant="link"
            disabled={savingSkills || auto}
            onClick={() =>
              void onSaveWriterSkills(undefined, '已交给 AI：写每一章前自动挑选技能')
            }
            className={`shrink-0 ${TEXT_LINK} hover:text-slate-100`}
          >
            <RotateCcw className="w-3 h-3" />
            交给 AI 选
          </Button>
        </div>
      </div>

      <section className="shrink-0 space-y-1.5 text-[11px] text-slate-400">
        <div>
          作家课堂 · <span className="font-mono tabular-nums">{CLASSROOM_COURSES.length}</span> 课 ·{' '}
          <span className="font-mono tabular-nums">{COURSE_SNAPSHOT_DATE}</span>
        </div>
        <div className="rounded-lg bg-panel p-2 text-slate-300">
          {!auto
            ? '现在只用你勾选的技能。想省事就点右上角「交给 AI 选」。'
            : pickedTitles.length > 0
              ? `第 ${chapterNo} 章 AI 挑了：${pickedTitles.join('、')}`
              : '写每一章前，AI 会按这章的内容自动挑技能，不用你选。下面勾着的是没挑成时的备用；你一动勾选，就改为只用你选的。'}
        </div>
        <div>
          带 <BookOpen className="inline w-3 h-3 text-slate-500" aria-hidden /> 的是平台规则，点标题查看就行，不用选。
        </div>
        <details className="rounded-lg bg-panel p-2">
          <summary className="cursor-pointer text-cyber-ink">
            预览第 <span className="font-mono tabular-nums">{chapterNo}</span> 章技能指令
          </summary>
          <select
            className={cn(inputVariants({ size: 'xs' }), 'mt-2 w-auto rounded bg-surface p-1')}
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
        <Input
          type="search"
          size="xs"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          aria-label="搜索技能或课程"
          placeholder="搜课程、技能或题材"
          className="rounded-md bg-canvas px-2 py-1.5 text-slate-200"
        />
        {!matching.length && (
          <div className="flex items-center justify-between rounded-md bg-panel px-2 py-1.5">
            <span>没有匹配的技能或课程</span>
            <Button variant="link" onClick={() => setQuery('')} className={`${CYBER_LINK} gap-0.5`}>
              <X className="w-3 h-3" />
              清空搜索
            </Button>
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
                pickedByAi={picked.has(skill.id)}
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
  readonly pickedByAi: boolean;
  readonly disabled: boolean;
  readonly expanded: boolean;
  readonly onToggle: () => void;
  readonly onExpand: () => void;
  readonly onOpenSource: (url: string) => void;
}

function SkillRow({ skill, checked, pickedByAi, disabled, expanded, onToggle, onExpand, onOpenSource }: SkillRowProps): ReactElement {
  // 签约、稿费这类平台规则不参与写作，不画勾选框，免得像是坏了点不动
  const readOnly = skill.stages.length === 0;
  const stageText = readOnly
    ? '平台规则 · 点开查看'
    : skill.stages.map((s) => WRITER_SKILL_STAGE_SHORT_LABELS[s]).join('·');
  return (
    <div className="rounded-lg border border-border bg-panel px-2 py-1.5 text-[11px]">
      <div className="flex items-start gap-1.5">
        {readOnly ? (
          <BookOpen className="mt-0.5 w-[13px] h-[13px] shrink-0 text-slate-500" aria-hidden />
        ) : (
          <input
            type="checkbox"
            checked={checked}
            disabled={disabled || skill.mandatory === true}
            onChange={onToggle}
            aria-label={`启用技能：${skill.title}`}
            className="mt-0.5 accent-cyber"
          />
        )}
        <button type="button" onClick={onExpand} className="flex-1 text-left min-w-0">
          <span className="flex items-center gap-1 font-semibold text-slate-100">
            {expanded ? <ChevronDown className="w-3 h-3 shrink-0" /> : <ChevronRight className="w-3 h-3 shrink-0" />}
            <span className="truncate">{skill.title}</span>
            {skill.mandatory && (
              <Badge tone="accent" className="px-1 py-0 font-normal">自动必选</Badge>
            )}
            {pickedByAi && (
              <Badge tone="cyber" className="px-1 py-0 font-normal">AI 已选</Badge>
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
            <Button
              variant="link"
              title={src.title}
              key={src.link}
              onClick={() => onOpenSource(src.link)}
              className="justify-start gap-1 text-left text-[10px] font-normal text-accent-ink hover:underline"
            >
              <ExternalLink className="w-2.5 h-2.5 shrink-0" />
              <span className="text-left break-words">[{src.material}] {src.title}</span>
            </Button>
          ))}
        </div>
      )}
    </div>
  );
}
