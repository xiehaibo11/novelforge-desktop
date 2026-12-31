// 跨视图共享自定义技能编辑与 AI 提炼弹窗（零 DesktopApi Prop 透传，供设置页与作品设定对话共用）。
import { useState, type ReactElement } from 'react';
import { Sparkles } from 'lucide-react';
import type { CustomWriterSkill, WriterSkillTab } from '@shared/types';
import { WRITER_SKILL_TAB_ORDER } from '@shared/writerSkills';
import { SKILL_EDITOR_STAGE_OPTIONS } from './skillEditor/skillEditorHelpers';
import { useSkillEditorForm } from './skillEditor/useSkillEditorForm';
import { Button } from './ui/Button';
import { cn } from './ui/cn';
import { Dialog, DialogContent, DialogFooter } from './ui/Dialog';
import { Field } from './ui/Field';
import { Input, inputVariants } from './ui/Input';
import { Spinner } from './ui/Spinner';
import { Textarea } from './ui/Textarea';
import { ToggleChip } from './ui/ToggleChip';

export interface SkillEditorModalProps {
  readonly initialSkill?: CustomWriterSkill | null;
  readonly onSave: (skill: CustomWriterSkill) => Promise<void>;
  readonly onClose: () => void;
  readonly onNotify: (message: string, level?: 'success' | 'info' | 'error') => void;
}

export function SkillEditorModal(props: SkillEditorModalProps): ReactElement {
  const form = useSkillEditorForm(props);
  // 弹窗挂在自己所在的位置：页签被隐藏时跟着隐藏，不会盖到别的页签上
  const [anchor, setAnchor] = useState<HTMLDivElement | null>(null);

  return (
    <div ref={setAnchor} className="contents">
      <Dialog
        open={anchor !== null}
        onOpenChange={(open) => {
          if (!open) props.onClose();
        }}
      >
        <DialogContent
          title={props.initialSkill ? '编辑自定义创作技能' : '新建 / AI 提炼自定义创作技能'}
          description="保存后可在「作品设定 AI 对话」按需加载，并同步至「章节写作工坊」"
          closeOnOutside={false}
          locked={form.saving || form.extracting}
          container={anchor}
          className="flex flex-col overflow-hidden"
        >
          <div className="flex-1 min-h-0 overflow-y-auto -mx-5 px-5 py-4 border-y border-border space-y-3.5 text-xs">
            <div className="p-3 rounded-xl bg-panel/80 border border-cyber/30 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-cyber-ink flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5" />
                  快捷提炼：粘贴写作心得 / 拆书笔记 / SKILL.md 一键填表
                </span>
                <Button
                  variant="tinted"
                  size="xs"
                  disabled={form.extracting || form.rawNotes.trim().length < 6}
                  onClick={() => void form.handleAiExtract()}
                  className="gap-1 text-xs"
                >
                  {form.extracting ? <Spinner className="w-3 h-3" /> : <Sparkles className="w-3 h-3" />}
                  一键提炼
                </Button>
              </div>
              <Textarea
                size="sm"
                rows={2}
                aria-label="待提炼的写作心得或笔记"
                value={form.rawNotes}
                onChange={(e) => form.setRawNotes(e.target.value)}
                placeholder="粘贴任意一段大神写作经验、拆书笔记或 SKILL.md 文本…"
                className="bg-canvas"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <Field label="技能名称 *" className="sm:col-span-2">
                <Input
                  size="sm"
                  value={form.title}
                  onChange={(e) => form.setTitle(e.target.value)}
                  placeholder="如：迪化错位反差爽点法则"
                  className="py-2"
                />
              </Field>
              <Field label="归属栏目" id="skill-editor-tab">
                <select
                  id="skill-editor-tab"
                  value={form.tab}
                  onChange={(e) => form.setTab(e.target.value as WriterSkillTab)}
                  className={cn(inputVariants({ size: 'sm' }), 'py-2')}
                >
                  {WRITER_SKILL_TAB_ORDER.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </Field>
            </div>

            <Field label="一句话摘要">
              <Input
                size="sm"
                value={form.summary}
                onChange={(e) => form.setSummary(e.target.value)}
                placeholder="简述该技能解决什么写作或立项问题"
                className="py-2"
              />
            </Field>

            <div>
              <span className="block font-medium text-slate-300 mb-1.5">注入生效阶段（多选）</span>
              <div className="flex flex-wrap gap-1.5">
                {SKILL_EDITOR_STAGE_OPTIONS.map((opt) => (
                  <ToggleChip
                    key={opt.id}
                    tone="accent"
                    selected={form.stages.includes(opt.id)}
                    onClick={() => form.toggleStage(opt.id)}
                    className="text-xs"
                  >
                    {opt.label}
                  </ToggleChip>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Field label="适用题材标签（顿号分隔，空=通用）">
                <Input
                  size="sm"
                  value={form.genresText}
                  onChange={(e) => form.setGenresText(e.target.value)}
                  placeholder="如：穿书、迪化流、玄幻升级"
                  className="py-2"
                />
              </Field>
              <Field label="AI 对话自动触发词（顿号分隔）">
                <Input
                  size="sm"
                  value={form.keywordsText}
                  onChange={(e) => form.setKeywordsText(e.target.value)}
                  placeholder="如：迪化、脑补、反差、二创"
                  className="py-2"
                />
              </Field>
            </div>

            <div className="flex flex-wrap items-center gap-5">
              <label className="inline-flex items-center gap-2 text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.defaultOn}
                  onChange={(e) => form.setDefaultOn(e.target.checked)}
                  className="accent-accent"
                />
                新书默认自动启用
              </label>
              <label className="inline-flex items-center gap-2 text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.openingOnly}
                  onChange={(e) => form.setOpeningOnly(e.target.checked)}
                  className="accent-cyber"
                />
                仅开篇前 3 章注入
              </label>
            </div>

            <Field label="核心执行规则 *（每行一条祈使句，直接注入大模型提示词）">
              <Textarea
                size="sm"
                rows={4}
                value={form.rulesText}
                onChange={(e) => form.setRulesText(e.target.value)}
                placeholder="每段对话必须包含潜台词交锋，禁止一问一答解释设定。"
                className="py-2"
              />
            </Field>

            <Field label="审稿 / 立项自检清单（每行一条问句，可选）">
              <Textarea
                size="sm"
                rows={2}
                value={form.checklistText}
                onChange={(e) => form.setChecklistText(e.target.value)}
                placeholder="本章结尾是否留下了迫使读者点开下一章的具体悬念？"
                className="py-2"
              />
            </Field>
          </div>

          <DialogFooter className="gap-2.5 pt-3.5">
            <Button onClick={props.onClose} className="px-3.5">
              取消
            </Button>
            <Button variant="primary" disabled={form.saving} onClick={() => void form.handleSubmit()} className="px-4">
              {form.saving && <Spinner />}
              保存技能到设置库
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
