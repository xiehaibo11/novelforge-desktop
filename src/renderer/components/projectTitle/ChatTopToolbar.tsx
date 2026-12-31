import { useState, type ReactElement } from 'react';
import { ChevronDown, GitBranch, GraduationCap, Layers, Plus, RotateCcw, Settings2, Wand2, X } from 'lucide-react';
import type { DeconstructedBook, DerivativeSubMode, ProjectCreationMode, SkillSettingsConfig } from '@shared/types';
import { getSelectableIdeationSkills } from '@shared/writerSkills';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { IconButton } from '../ui/IconButton';
import { Input } from '../ui/Input';
import { Popover, PopoverClose, PopoverContent, PopoverTrigger } from '../ui/Popover';
import { SegmentedControl } from '../ui/SegmentedControl';
import { Textarea } from '../ui/Textarea';
import { ToggleChip } from '../ui/ToggleChip';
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

const MODE_OPTION_CLASS = 'inline-flex items-center gap-1.5 py-1.5';
// 技能这一行的小按钮：比最小号按钮再矮一点，和旁边的标签齐平
const SKILL_BUTTON_CLASS = 'px-2 py-0.5 rounded-md';
const CHIP_IDLE_CLASS = 'bg-surface text-slate-400 hover:text-slate-200';

/** 对话区顶栏：原创 / 二创切换、二创素材、技能挂载 */
export function ChatTopToolbar({
  creationMode, derivativeSubMode, referenceBookIds, referenceSnippet, pinnedSkillIds,
  deconstructedBooks, skillSettings, hasMessages, onSetCreationMode, onSetDerivativeSubMode,
  onToggleReferenceBook, onSetReferenceSnippet, onBlurReferenceSnippet, onTogglePinnedSkill,
  onOpenCreateSkillModal, onJumpToSettings, onJumpToFusion, onClearChat,
}: ChatTopToolbarProps): ReactElement {
  const [skillSearch, setSkillSearch] = useState<string>('');
  const [showSnippetBox, setShowSnippetBox] = useState<boolean>(Boolean(referenceSnippet.trim()));
  // 技能菜单挂在本页签里：页签被隐藏时跟着隐藏
  const [anchor, setAnchor] = useState<HTMLSpanElement | null>(null);

  const allSkills = getSelectableIdeationSkills(skillSettings);
  const pinnedSkills = allSkills.filter((s) => pinnedSkillIds.includes(s.id));
  const kw = skillSearch.trim().toLowerCase();
  const filteredSkills = allSkills.filter(
    (s) => !kw || `${s.title} ${s.summary} ${s.genres.join(' ')}`.toLowerCase().includes(kw),
  );

  return (
    <div className="border-b border-border/80 pb-3 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <SegmentedControl
          aria-label="开书方式"
          value={creationMode}
          onValueChange={onSetCreationMode}
          className="p-0.5"
          options={[
            {
              value: 'original',
              label: (
                <>
                  <Wand2 className="w-3.5 h-3.5" />
                  全新原创开书
                </>
              ),
              className: MODE_OPTION_CLASS,
            },
            {
              value: 'derivative',
              label: (
                <>
                  <GitBranch className="w-3.5 h-3.5" />
                  二次创作开书
                </>
              ),
              className: `${MODE_OPTION_CLASS} data-[state=checked]:bg-cyber dark:data-[state=checked]:text-canvas`,
            },
          ]}
        />

        <div className="flex items-center gap-1.5">
          <Button size="xs" onClick={onJumpToFusion} className="gap-1 py-1.5 text-slate-300">
            <Layers className="w-3.5 h-3.5 text-cyber-ink" />
            拆融书台
          </Button>
          {hasMessages && (
            <Button size="xs" onClick={onClearChat} className="gap-1 py-1.5 text-slate-400 hover:text-slate-200">
              <RotateCcw className="w-3 h-3" />
              新对话
            </Button>
          )}
        </div>
      </div>

      {creationMode === 'derivative' && (
        <div className="rounded-xl bg-panel/70 border border-cyber/30 p-2.5 space-y-2 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] text-slate-400">二创路径：</span>
              {DERIVATIVE_SUB_MODES.map((m) => (
                <ToggleChip
                  key={m.id}
                  size="sm"
                  selected={derivativeSubMode === m.id}
                  onClick={() => onSetDerivativeSubMode(m.id)}
                  className={derivativeSubMode === m.id ? 'font-medium' : CHIP_IDLE_CLASS}
                >
                  {m.label}
                </ToggleChip>
              ))}
            </div>
            <Button
              variant="link"
              size="xs"
              onClick={() => setShowSnippetBox((v) => !v)}
              className="font-normal text-cyber-ink hover:text-cyber-ink hover:underline"
            >
              {showSnippetBox ? '收起参考片段' : '+ 粘贴参考简介/开篇片段'}
            </Button>
          </div>

          {deconstructedBooks.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] text-slate-400">勾选拆书样本：</span>
              {deconstructedBooks.slice(0, 6).map((b) => (
                <ToggleChip
                  key={b.id}
                  size="sm"
                  tone="accent"
                  selected={referenceBookIds.includes(b.id)}
                  onClick={() => onToggleReferenceBook(b.id)}
                  className={referenceBookIds.includes(b.id) ? 'font-normal' : `${CHIP_IDLE_CLASS} font-normal`}
                >
                  {b.title}
                </ToggleChip>
              ))}
            </div>
          )}

          {showSnippetBox && (
            <Textarea
              size="xs"
              rows={2}
              aria-label="参考简介或开篇片段"
              value={referenceSnippet}
              onChange={(e) => onSetReferenceSnippet(e.target.value)}
              onBlur={onBlurReferenceSnippet}
              placeholder="粘贴你想对标二创的小说简介、爽点桥段或旧稿开头，AI 会提炼情绪钩子并做换壳防撞名处理…"
              className="py-1.5 bg-canvas"
            />
          )}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
        <span className="inline-flex items-center gap-1 text-slate-400">
          <GraduationCap className="w-3.5 h-3.5 text-cyber-ink" />
          技能加载：
        </span>
        <Badge size="sm" className="bg-panel font-normal">
          {skillSettings?.autoLoadInChat !== false ? '⚡ 按意图自动匹配开启' : '仅加载手动挂载'}
        </Badge>
        {pinnedSkills.map((s) => (
          <Badge key={s.id} tone="cyber" size="sm" className="shrink font-normal border-cyber/40">
            {s.isCustom ? '[自定义] ' : ''}{s.title}
            <IconButton
              aria-label={`取消挂载「${s.title}」`}
              size="sm"
              onClick={() => onTogglePinnedSkill(s.id)}
              className="p-0 rounded text-inherit hover:text-inherit hover:bg-cyber/25"
            >
              <X className="w-3 h-3" />
            </IconButton>
          </Badge>
        ))}
        <Popover>
          <PopoverTrigger asChild>
            <Button size="xs" className={`${SKILL_BUTTON_CLASS} gap-1 font-normal`}>
              <span>挂载技能 (<span className="font-mono tabular-nums">{pinnedSkills.length}</span>)</span>
              <ChevronDown className="w-3 h-3" />
            </Button>
          </PopoverTrigger>
          <PopoverContent align="start" container={anchor} className="w-80 p-2.5 space-y-2 text-[11px]">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-slate-200">选择要固定注入对话的技能</span>
              <PopoverClose asChild>
                <IconButton aria-label="关闭" size="sm">
                  <X className="w-3.5 h-3.5" />
                </IconButton>
              </PopoverClose>
            </div>
            <Input
              type="search"
              size="xs"
              aria-label="搜索技能"
              value={skillSearch}
              onChange={(e) => setSkillSearch(e.target.value)}
              placeholder="搜自定义技能、二创、书名、品类…"
              className="py-1.5"
            />
            <div className="max-h-56 overflow-y-auto space-y-1 pr-0.5">
              {filteredSkills.map((s) => (
                <label key={s.id} className="flex items-start gap-2 p-1.5 rounded-lg hover:bg-panel cursor-pointer">
                  <input
                    type="checkbox"
                    checked={pinnedSkillIds.includes(s.id)}
                    onChange={() => onTogglePinnedSkill(s.id)}
                    className="mt-0.5 accent-cyber"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="font-medium text-slate-100 truncate">{s.isCustom ? '★ ' : s.isPreset ? '⚡ ' : ''}{s.title}</div>
                    <div className="text-[10px] text-slate-400 line-clamp-1">{s.summary}</div>
                  </div>
                </label>
              ))}
            </div>
          </PopoverContent>
        </Popover>
        <Button
          variant="tinted"
          tone="accent"
          size="xs"
          onClick={onOpenCreateSkillModal}
          className={`${SKILL_BUTTON_CLASS} gap-0.5 font-medium border-accent/35`}
        >
          <Plus className="w-3 h-3" />
          新建技能
        </Button>
        {onJumpToSettings && (
          <Button variant="ghost" size="xs" onClick={onJumpToSettings} className={`${SKILL_BUTTON_CLASS} gap-0.5 font-normal`}>
            <Settings2 className="w-3 h-3" />
            设置技能库
          </Button>
        )}
        <span ref={setAnchor} className="contents" />
      </div>
    </div>
  );
}
