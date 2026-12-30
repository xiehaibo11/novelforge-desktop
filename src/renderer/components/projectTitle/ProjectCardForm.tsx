import type { Dispatch, FormEvent, ReactElement, SetStateAction } from 'react';
import { BookOpen, Check, Loader2, Plus, ShieldCheck, Tag } from 'lucide-react';
import { AVAILABLE_STYLE_TAGS } from '@shared/constants';
import type { TitleUniquenessReport } from '@shared/types';
import { TitleUniquenessBadge } from '../TitleUniquenessBadge';
import { PLATFORM_OPTIONS } from './constants';
import type { ProjectDraft } from './useProjectDraft';

export interface ProjectCardFormProps {
  readonly draft: ProjectDraft;
  readonly projectTitleReport: TitleUniquenessReport | null;
  readonly checkingProjectTitle: boolean;
  readonly setProjectTitleReport: Dispatch<SetStateAction<TitleUniquenessReport | null>>;
  readonly handleCheckProjectTitle: () => Promise<void>;
  readonly handleSaveProject: (event?: FormEvent) => Promise<void>;
}

export function ProjectCardForm({
  draft,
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
  return (
    <form
      onSubmit={(e) => void handleSaveProject(e)}
      className="xl:col-span-5 bg-surface border border-border rounded-2xl p-5 space-y-5"
    >
      <div className="flex items-center gap-2 pb-3 border-b border-border/80">
        <div className="w-8 h-8 rounded-lg bg-accent/15 border border-accent/30 flex items-center justify-center">
          <BookOpen className="w-4 h-4 text-accent" />
        </div>
        <div>
          <h2 className="text-sm font-semibold text-slate-100">当前创作项目卡</h2>
          <p className="text-xs text-slate-400">修改书名后将实时同步至顶部全局标题栏与融书引擎</p>
        </div>
      </div>

      <div className="space-y-4">
        {/* Title + Full-Web Check */}
        <div className="space-y-2">
          <label className="block text-xs font-medium text-slate-300" htmlFor="project-title-input">
            作品书名
          </label>
          <div className="flex gap-2">
            <input
              id="project-title-input"
              type="text"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                setProjectTitleReport(null);
              }}
              placeholder="输入一个自带爆款点击率的书名…"
              className="flex-1 min-w-0 px-3.5 py-2.5 rounded-xl bg-panel border border-border text-sm font-medium text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-accent/70 focus:ring-1 focus:ring-accent/40 transition-colors"
            />
            <button
              type="button"
              onClick={() => void handleCheckProjectTitle()}
              disabled={checkingProjectTitle || !title.trim()}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-cyber/15 hover:bg-cyber/25 text-cyber border border-cyber/40 transition-colors disabled:opacity-45 shrink-0"
            >
              {checkingProjectTitle ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <ShieldCheck className="w-3.5 h-3.5" />
              )}
              全网查重
            </button>
          </div>
          {projectTitleReport && (
            <div className="pt-0.5 space-y-1">
              <TitleUniquenessBadge report={projectTitleReport} />
              <p className="text-[11px] text-slate-400">{projectTitleReport.summary}</p>
            </div>
          )}
        </div>

        {/* Subtitle */}
        <div>
          <label className="block text-xs font-medium text-slate-300 mb-1.5" htmlFor="project-subtitle-input">
            副标题 / 一句话卖点定位
          </label>
          <input
            id="project-subtitle-input"
            type="text"
            value={subtitle}
            onChange={(e) => setSubtitle(e.target.value)}
            placeholder="如：程序员写网文穿书 · 搞笑硬核爽文"
            className="w-full px-3.5 py-2 rounded-xl bg-panel border border-border text-sm text-slate-200 placeholder:text-slate-500 focus:outline-none focus:border-cyber/70 focus:ring-1 focus:ring-cyber/40 transition-colors"
          />
        </div>

        {/* Target Platform */}
        <div>
          <span className="block text-xs font-medium text-slate-300 mb-1.5">目标发布平台</span>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {PLATFORM_OPTIONS.map((option) => {
              const selected = targetPlatform === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => setTargetPlatform(option.value)}
                  className={`px-3 py-2 rounded-xl text-xs font-medium border transition-all ${
                    selected
                      ? 'bg-accent/15 text-accent border-accent/50 shadow-sm'
                      : 'bg-panel text-slate-300 border-border hover:border-slate-600'
                  }`}
                >
                  {option.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Style Tag Pills */}
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-xs font-medium text-slate-300">风格基因标签</span>
            <span className="text-xs font-mono tabular-nums text-slate-400">
              已选 {styles.length} 项 · 点选即保存，下一章生效
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            {Array.from(new Set([...AVAILABLE_STYLE_TAGS, ...styles])).map((tag) => {
              const active = styles.includes(tag);
              return (
                <button
                  key={tag}
                  type="button"
                  onClick={() => handleToggleStyle(tag)}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium border transition-all ${
                    active
                      ? 'bg-accent/20 text-orange-200 border-accent/60'
                      : 'bg-panel/80 text-slate-400 border-border hover:text-slate-200 hover:border-slate-600'
                  }`}
                >
                  {active ? <Check className="w-3 h-3 text-accent" /> : <Tag className="w-3 h-3 opacity-60" />}
                  {tag}
                </button>
              );
            })}
          </div>
          <div className="flex gap-1.5 mt-2">
            <input
              type="text"
              value={customStyleInput}
              onChange={(e) => setCustomStyleInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddCustomStyle();
                }
              }}
              placeholder="自由添加任意自定义风格标签（不限范围，回车添加）…"
              className="flex-1 min-w-0 px-3 py-1.5 rounded-lg bg-panel border border-border text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-accent/60"
            />
            <button
              type="button"
              onClick={handleAddCustomStyle}
              disabled={!customStyleInput.trim()}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-panel hover:bg-canvas text-slate-200 border border-border disabled:opacity-45 shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              添加风格
            </button>
          </div>
        </div>

        {/* Core Premise */}
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label className="text-xs font-medium text-slate-300" htmlFor="project-premise-input">
              核心脑洞 / 故事梗概
            </label>
            <span className="text-xs font-mono tabular-nums text-slate-500">{premise.length} 字</span>
          </div>
          <textarea
            id="project-premise-input"
            rows={4}
            value={premise}
            onChange={(e) => setPremise(e.target.value)}
            placeholder="描述主角穿越背景、核心矛盾、爽点与笑点循环…"
            className="w-full px-3.5 py-2.5 rounded-xl bg-panel border border-border text-sm leading-relaxed text-slate-200 placeholder:text-slate-500 focus:outline-none focus:border-cyber/70 focus:ring-1 focus:ring-cyber/40 resize-y transition-colors"
          />
        </div>

        {/* Golden Finger */}
        <div>
          <label className="block text-xs font-medium text-slate-300 mb-1.5" htmlFor="project-gf-input">
            硬核金手指设定
          </label>
          <textarea
            id="project-gf-input"
            rows={2}
            value={goldenFinger}
            onChange={(e) => setGoldenFinger(e.target.value)}
            placeholder="例如：天道源码热更新终端（可查看万物注释与堆栈报错、支持在线 Hotfix）"
            className="w-full px-3.5 py-2.5 rounded-xl bg-panel border border-border text-sm leading-relaxed text-slate-200 placeholder:text-slate-500 focus:outline-none focus:border-accent/70 focus:ring-1 focus:ring-accent/40 resize-y transition-colors"
          />
        </div>
      </div>
    </form>
  );
}
