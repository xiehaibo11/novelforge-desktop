import { useState } from 'react';
import type { ReactElement } from 'react';
import { Button } from '../Button';
import { Field } from '../Field';
import { Input, inputVariants } from '../Input';
import { SegmentedControl } from '../SegmentedControl';
import { Switch } from '../Switch';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../Tabs';
import { Textarea } from '../Textarea';
import { cn } from '../cn';
import { FORCED_RING, Row, Section } from './galleryParts';

// 输入框的焦点样式是边框变色加一圈淡环，和按钮的不一样
const FORCED_INPUT_FOCUS = 'border-cyber/70 ring-2 ring-cyber/30';
const LEVELS = [
  { value: 'light', label: '轻度', hint: '悬停提示' },
  { value: 'medium', label: '标准' },
  { value: 'hard', label: '硬核' },
] as const;
type Level = (typeof LEVELS)[number]['value'];

export function GalleryForms(): ReactElement {
  const [on, setOn] = useState<boolean>(true);
  const [tab, setTab] = useState<'a' | 'b' | 'c' | 'd'>('a');
  const [level, setLevel] = useState<Level>('medium');

  return (
    <>
      <Section title="Input · Textarea · Field · 原生控件">
        <Row label="Input 尺寸">
          {(['xs', 'sm', 'md'] as const).map((size) => (
            <Input key={size} size={size} aria-label={`尺寸 ${size}`} placeholder={`占位文字 ${size}`} className="w-44" />
          ))}
        </Row>
        <Row label="Input 状态">
          <Input aria-label="有内容" defaultValue="已填的内容" className="w-44" />
          <Input aria-label="禁用" defaultValue="禁用" disabled className="w-44" />
          <Input aria-label="焦点" defaultValue="焦点" className={cn('w-44', FORCED_INPUT_FOCUS)} />
          <Input aria-label="数字" type="number" size="sm" defaultValue={120} className="w-24 font-mono" />
        </Row>
        <Row label="Textarea" className="items-start">
          <Textarea aria-label="多行" placeholder="多行输入…" rows={2} className="w-64" />
          <Textarea aria-label="多行禁用" defaultValue="禁用" rows={2} disabled className="w-64" />
          <Textarea aria-label="多行焦点" defaultValue="焦点" rows={2} className={cn('w-64', FORCED_INPUT_FOCUS)} />
        </Row>
        <div className="grid grid-cols-2 gap-3">
          <Field label="带说明的字段" hint="输入框下方的说明文字" aside={<Button variant="link" size="xs">右侧操作</Button>}>
            <Input placeholder="点标签会聚焦到这里" />
          </Field>
          <Field label="多行字段">
            <Textarea rows={2} placeholder="和 Field 自动连上" />
          </Field>
        </div>
        <Row label="原生控件">
          <select aria-label="下拉" className={cn(inputVariants({ size: 'sm' }), 'w-40')}>
            <option>原生下拉框</option>
            <option>第二项</option>
          </select>
          <input aria-label="日期" type="date" defaultValue="2026-12-31" className={cn(inputVariants({ size: 'sm' }), 'w-40')} />
          <label className="inline-flex items-center gap-1.5 text-xs text-slate-300">
            <input type="checkbox" defaultChecked className="accent-cyber" />
            原生勾选框
          </label>
          <label className="inline-flex items-center gap-1.5 text-xs text-slate-300">
            <input type="checkbox" className="accent-cyber" />
            未勾选
          </label>
        </Row>
      </Section>

      <Section title="Switch · Tabs · SegmentedControl">
        <Row label="Switch">
          <Switch aria-label="品牌色 开" checked onCheckedChange={() => undefined} />
          <Switch aria-label="品牌色 关" checked={false} onCheckedChange={() => undefined} />
          <Switch aria-label="辅助色 开" tone="cyber" checked onCheckedChange={() => undefined} />
          <Switch aria-label="小号 开" tone="cyber" size="sm" checked onCheckedChange={() => undefined} />
          <Switch aria-label="小号 关" size="sm" checked={false} onCheckedChange={() => undefined} />
          <Switch aria-label="禁用 开" checked disabled onCheckedChange={() => undefined} />
          <Switch aria-label="禁用 关" checked={false} disabled onCheckedChange={() => undefined} />
          <Switch aria-label="焦点" checked onCheckedChange={() => undefined} className={FORCED_RING} />
          <label className="inline-flex items-center gap-2 text-xs text-slate-200 cursor-pointer">
            <Switch size="sm" tone="cyber" checked={on} onCheckedChange={setOn} />
            点文字也能切换
          </label>
        </Row>
        <Tabs value={tab} onValueChange={setTab} className="space-y-2">
          <Row label="Tabs pills">
            <TabsList aria-label="胶囊标签">
              <TabsTrigger value="a">第一页</TabsTrigger>
              <TabsTrigger value="b">第二页</TabsTrigger>
              <TabsTrigger value="c" disabled>
                禁用
              </TabsTrigger>
              <TabsTrigger value="d" className={FORCED_RING}>
                焦点
              </TabsTrigger>
            </TabsList>
          </Row>
          <Row label="Tabs segmented">
            <TabsList variant="segmented" aria-label="分段标签">
              <TabsTrigger value="a">第一页</TabsTrigger>
              <TabsTrigger value="b">第二页</TabsTrigger>
              <TabsTrigger value="c" disabled>
                禁用
              </TabsTrigger>
            </TabsList>
          </Row>
          <TabsContent value="a" className="text-xs text-slate-300 pl-[104px]">第一页的内容</TabsContent>
          <TabsContent value="b" className="text-xs text-slate-300 pl-[104px]">第二页的内容</TabsContent>
          <TabsContent value="d" className="text-xs text-slate-300 pl-[104px]">第四页的内容</TabsContent>
        </Tabs>
        <Row label="Segmented">
          <SegmentedControl aria-label="实底 品牌色" value={level} onValueChange={setLevel} options={LEVELS} />
          <SegmentedControl aria-label="实底 辅助色" tone="cyber" value={level} onValueChange={setLevel} options={LEVELS} />
          <SegmentedControl aria-label="浮起 品牌色" variant="soft" size="xs" value={level} onValueChange={setLevel} options={LEVELS} />
          <SegmentedControl
            aria-label="浮起 单项换色"
            variant="soft"
            tone="cyber"
            size="xs"
            value={level}
            onValueChange={setLevel}
            options={[
              { value: 'light', label: '绿', className: 'data-[state=checked]:text-success' },
              { value: 'medium', label: '默认' },
              { value: 'hard', label: '红', className: 'data-[state=checked]:text-danger' },
            ]}
          />
        </Row>
      </Section>
    </>
  );
}
