import type { Dispatch, FormEvent, ReactElement, SetStateAction } from 'react';
import { BookOpen, Check, Plus, ShieldCheck, Tag } from 'lucide-react';
import { AVAILABLE_STYLE_TAGS, BOOK_TAG_GROUPS } from '@shared/constants';
import type { TitleUniquenessReport, WritingWeightConfig } from '@shared/types';
import { TitleUniquenessBadge } from '../TitleUniquenessBadge';
import { WritingWeightControl } from '../WritingWeightControl';
import { Button } from '../ui/Button';
import { cn } from '../ui/cn';
import { Field } from '../ui/Field';
import { Input } from '../ui/Input';
import { isEnterKey } from '../ui/keyboard';
import { Spinner } from '../ui/Spinner';
import { Textarea } from '../ui/Textarea';
import { ToggleChip } from '../ui/ToggleChip';
import { PLATFORM_OPTIONS } from './constants';
import type { ProjectDraft } from './useProjectDraft';

export interface ProjectCardFormProps {
  readonly draft: ProjectDraft;
  readonly currentChapterNo?: number;
  readonly writingWeights?: WritingWeightConfig;
  readonly onSaveWritingWeights?: (next: WritingWeightConfig | undefined, message: string) => void;
  readonly projectTitleReport: TitleUniquenessReport | null;
  readonly checkingProjectTitle: boolean;
  readonly setProjectTitleReport: Dispatch<SetStateAction<TitleUniquenessReport | null>>;
  readonly handleCheckProjectTitle: () => Promise<void>;
  readonly handleSaveProject: (event?: FormEvent) => Promise<boolean>;
}

/** 左栏：当前创作项目卡（书名、平台、风格标签、梗概、金手指） */
export function ProjectCardForm({
  draft,
  currentChapterNo = 1,
  writingWeights,
  onSaveWritingWeights,
  projectTitleReport,
  checkingProjectTitle,
  setProjectTitleReport,
  handleCheckProjectTitle,
  handleSaveProject,
}: ProjectCardFormProps): ReactElement {
  const {
    title,
    setTitle,
    subtitle,
    setSubtitle,
    targetPlatform,
    setTargetPlatform,
    styles,
    premise,
    setPremise,
    goldenFinger,
    setGoldenFinger,
    customStyleInput,
    setCustomStyleInput,
    handleToggleStyle,
    handleAddCustomStyle,
  } = draft;
  const renderStylePill = (tag: string): ReactElement => {
    const active = styles.includes(tag);
    return (
      <ToggleChip
        key={tag}
        tone="accent"
        selected={active}
        onClick={() => handleToggleStyle(tag)}
        className={cn('gap-1 text-xs font-medium', !active && 'bg-panel/80 text-slate-400 hover:text-slate-200')}
      >
        {active ? <Check className="w-3 h-3" /> : <Tag className="w-3 h-3 opacity-60" />}
        {tag}
      </ToggleChip>
    );
  };

  return (
    <form
      onSubmit={(e) => void handleSaveProject(e)}
      className="xl:col-span-5 bg-surface border border-border rounded-2xl p-5 space-y-5"
    >
      <div className="flex items-center gap-2 pb-3 border-b border-border/80">
        <div className="w-8 h-8 rounded-lg bg-accent/15 border border-accent/30 flex items-center justify-center">
          <BookOpen className="w-4 h-4 text-accent-ink" />
        </div>
        <div>
          <h2 className="text-sm font-semibold text-slate-100">当前创作项目卡</h2>
          <p className="text-xs text-slate-400">修改书名后将实时同步至顶部全局标题栏与融书引擎</p>
        </div>
      </div>

      <div className="space-y-4">
        <div className="space-y-2">
          <Field label="作品书名" id="project-title-input">
            <div className="flex gap-2">
              <Input
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value);
                  setProjectTitleReport(null);
                }}
                placeholder="输入一个自带爆款点击率的书名…"
                className="flex-1 min-w-0 font-medium"
              />
              <Button
                variant="tinted"
                size="md"
                onClick={() => void handleCheckProjectTitle()}
                disabled={checkingProjectTitle || !title.trim()}
                className="px-3 shrink-0"
              >
                {checkingProjectTitle ? <Spinner /> : <ShieldCheck className="w-3.5 h-3.5" />}
                全网查重
              </Button>
            </div>
          </Field>
          {projectTitleReport && (
            <div className="pt-0.5 space-y-1">
              <TitleUniquenessBadge report={projectTitleReport} />
              <p className="text-[11px] text-slate-400">{projectTitleReport.summary}</p>
            </div>
          )}
        </div>

        <Field label="副标题 / 一句话卖点定位" id="project-subtitle-input">
          <Input
            value={subtitle}
            onChange={(e) => setSubtitle(e.target.value)}
            placeholder="如：程序员写网文穿书 · 搞笑硬核爽文"
            className="py-2"
          />
        </Field>

        <div>
          <span className="block text-xs font-medium text-slate-300 mb-1.5">目标发布平台</span>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {PLATFORM_OPTIONS.map((option) => (
              <ToggleChip
                key={option.value}
                tone="accent"
                size="lg"
                selected={targetPlatform === option.value}
                onClick={() => setTargetPlatform(option.value)}
                className={cn('justify-center px-3', targetPlatform === option.value && 'font-medium shadow-sm')}
              >
                {option.label}
              </ToggleChip>
            ))}
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-xs font-medium text-slate-300">风格基因标签</span>
            <span className="text-xs font-mono tabular-nums text-slate-400">
              已选 {styles.length} 项 · 点选即保存，下一章生效
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            {Array.from(new Set([...AVAILABLE_STYLE_TAGS, ...styles])).map(renderStylePill)}
          </div>
          <details className="mt-2">
            <summary className="text-xs text-slate-400 cursor-pointer hover:text-slate-200">
              更多标签（按剧情、文风、背景分组）
            </summary>
            <div className="mt-2 space-y-2">
              {BOOK_TAG_GROUPS.map((group) => (
                <div key={group.label}>
                  <div className="text-[11px] text-slate-500 mb-1">{group.label}</div>
                  <div className="flex flex-wrap gap-2">
                    {group.tags
                      .filter((tag) => !AVAILABLE_STYLE_TAGS.includes(tag) && !styles.includes(tag))
                      .map(renderStylePill)}
                  </div>
                </div>
              ))}
            </div>
          </details>
          <div className="flex gap-1.5 mt-2">
            <Input
              size="sm"
              aria-label="自定义风格标签"
              value={customStyleInput}
              onChange={(e) => setCustomStyleInput(e.target.value)}
              onKeyDown={(e) => {
                if (isEnterKey(e)) {
                  e.preventDefault();
                  handleAddCustomStyle();
                }
              }}
              placeholder="自由添加任意自定义风格标签（不限范围，回车添加）…"
              className="flex-1 min-w-0"
            />
            <Button onClick={handleAddCustomStyle} disabled={!customStyleInput.trim()} className="gap-1 px-2.5 shrink-0">
              <Plus className="w-3.5 h-3.5" />
              添加风格
            </Button>
          </div>
        </div>

        <Field
          label="核心脑洞 / 故事梗概"
          id="project-premise-input"
          aside={<span className="text-xs font-mono tabular-nums text-slate-500">{premise.length} 字</span>}
        >
          <Textarea
            rows={4}
            value={premise}
            onChange={(e) => setPremise(e.target.value)}
            placeholder="描述主角穿越背景、核心矛盾、爽点与笑点循环…"
            className="resize-y"
          />
        </Field>

        <Field label="硬核金手指设定" id="project-gf-input">
          <Textarea
            rows={2}
            value={goldenFinger}
            onChange={(e) => setGoldenFinger(e.target.value)}
            placeholder="例如：天道源码热更新终端（可查看万物注释与堆栈报错、支持在线 Hotfix）"
            className="resize-y"
          />
        </Field>

        {onSaveWritingWeights && (
          <WritingWeightControl
            chapterNo={currentChapterNo}
            value={writingWeights}
            onSave={onSaveWritingWeights}
          />
        )}
      </div>
    </form>
  );
}
