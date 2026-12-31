import { useState, type ReactElement } from 'react';
import { Check, Rocket } from 'lucide-react';
import {
  BOOK_TAG_GROUPS,
  BOOK_TYPE_DETAILS,
  FANQIE_CATEGORIES,
  buildBookStartPrompt,
  splitTagText,
} from '@shared/constants';
import type { BookStartSelection } from '@shared/constants';
import { Button } from '../ui/Button';
import { cn, FOCUS_RING } from '../ui/cn';
import { Input } from '../ui/Input';
import { ToggleChip } from '../ui/ToggleChip';

export interface BookStartPickerProps {
  /** 把拼好的开场白交给立项 AI */
  readonly onStart: (prompt: string) => void;
}

const CHANNELS: ReadonlyArray<{ readonly value: BookStartSelection['channel']; readonly label: string; readonly hint: string }> = [
  { value: 'male', label: '男频', hint: '热血爽感 / 升级 / 强冲突' },
  { value: 'female', label: '女频', hint: '情感拉扯 / 人设 / 关系' },
];

/** 开书选择器：频道 → 类型 → 细分 → 标签，都可以不选；选完一键让立项 AI 按这个方向出脑洞 */
export function BookStartPicker({ onStart }: BookStartPickerProps): ReactElement {
  const [channel, setChannel] = useState<BookStartSelection['channel']>('male');
  const [type, setType] = useState('');
  const [subtype, setSubtype] = useState('');
  const [tags, setTags] = useState<readonly string[]>([]);
  const [extraTags, setExtraTags] = useState('');

  const types = FANQIE_CATEGORIES.filter((c) => c.channel === channel);
  const detail = type ? BOOK_TYPE_DETAILS[type] : undefined;
  const allTags = [...tags, ...splitTagText(extraTags)];
  const groups = [
    ...(detail ? [{ label: `「${type}」常用`, tags: detail.tags }] : []),
    ...BOOK_TAG_GROUPS,
  ];
  // 同一个标签可能既在类型推荐里又在通用分组里，只显示第一次
  const seen = new Set<string>();
  const visibleGroups = groups.map((g) => ({
    label: g.label,
    tags: g.tags.filter((t) => (seen.has(t) ? false : (seen.add(t), true))),
  }));

  const pickChannel = (next: BookStartSelection['channel']): void => {
    if (next === channel) return;
    setChannel(next);
    setType('');
    setSubtype('');
  };
  const pickType = (name: string): void => {
    setType(type === name ? '' : name);
    setSubtype('');
  };
  const toggleTag = (tag: string): void =>
    setTags(tags.includes(tag) ? tags.filter((t) => t !== tag) : [...tags, tag]);
  const chip = (label: string, selected: boolean, onClick: () => void, title?: string): ReactElement => (
    <ToggleChip key={label} tone="accent" selected={selected} title={title} onClick={onClick} className="gap-1 text-xs">
      {selected && <Check className="w-3 h-3" />}
      {label}
    </ToggleChip>
  );

  const picked = [channel === 'female' ? '女频' : '男频', type, subtype.trim(), allTags.length ? `${new Set(allTags).size} 个标签` : '']
    .filter(Boolean)
    .join(' · ');

  return (
    <div className="p-4 rounded-2xl bg-panel/60 border border-border space-y-3.5">
      <div>
        <div className="text-xs font-bold text-slate-100">按选项开书</div>
        <p className="text-[11px] text-slate-400 mt-0.5">
          先定频道和类型，细分和标签可以不选，也可以自己填。选完点最下面的按钮，AI 按这个方向出 3 个脑洞给你挑。
        </p>
      </div>

      <div className="grid grid-cols-2 gap-2">
        {CHANNELS.map((c) => (
          <button
            key={c.value}
            type="button"
            aria-pressed={channel === c.value}
            onClick={() => pickChannel(c.value)}
            className={cn(
              'px-3 py-2 rounded-xl border text-left transition-all',
              channel === c.value ? 'bg-accent/10 border-accent/65' : 'bg-panel/70 border-border hover:border-slate-500',
              FOCUS_RING,
            )}
          >
            <div className="text-xs font-bold text-slate-100">{c.label}</div>
            <div className="text-[11px] text-slate-400">{c.hint}</div>
          </button>
        ))}
      </div>

      <div>
        <div className="text-[11px] font-medium text-slate-400 mb-1.5">类型（番茄分类，点一下选中，再点取消）</div>
        <div className="flex flex-wrap gap-2">{types.map((c) => chip(c.name, type === c.name, () => pickType(c.name), c.desc))}</div>
      </div>

      <div>
        <div className="text-[11px] font-medium text-slate-400 mb-1.5">细分方向（可不选）</div>
        {detail && (
          <div className="flex flex-wrap gap-2 mb-2">
            {detail.subtypes.map((s) => chip(s, subtype === s, () => setSubtype(subtype === s ? '' : s)))}
          </div>
        )}
        <Input
          size="sm"
          aria-label="细分方向"
          value={subtype}
          onChange={(e) => setSubtype(e.target.value)}
          placeholder={detail ? '点上面的，或者自己写一个细分方向' : '先选类型会给出常见细分；也可以直接自己写'}
        />
      </div>

      <div className="space-y-2">
        <div className="text-[11px] font-medium text-slate-400">标签（可不选，可多选）</div>
        {visibleGroups.map((g) => (
          <div key={g.label}>
            <div className="text-[11px] text-slate-500 mb-1">{g.label}</div>
            <div className="flex flex-wrap gap-2">{g.tags.map((t) => chip(t, tags.includes(t), () => toggleTag(t)))}</div>
          </div>
        ))}
        <Input
          size="sm"
          aria-label="其他标签"
          value={extraTags}
          onChange={(e) => setExtraTags(e.target.value)}
          placeholder="上面没有的标签写在这里，用逗号隔开"
        />
      </div>

      <div className="flex items-center justify-between gap-3 pt-1">
        <span className="text-[11px] text-slate-400 truncate">已选：{picked}</span>
        <Button
          variant="tinted"
          tone="accent"
          className="shrink-0"
          onClick={() => onStart(buildBookStartPrompt({ channel, type, subtype, tags: allTags }))}
        >
          <Rocket className="w-3.5 h-3.5" />
          按这些选择开书
        </Button>
      </div>
    </div>
  );
}
