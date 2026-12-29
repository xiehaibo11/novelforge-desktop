// 跨视图共享自定义技能编辑与 AI 提炼弹窗（零 DesktopApi Prop 透传，供设置页与作品设定对话共用）。
import type { ReactElement } from 'react';
import { Loader2, Sparkles, X } from 'lucide-react';
import type { CustomWriterSkill, WriterSkillTab } from '@shared/types';
import { WRITER_SKILL_TAB_ORDER } from '@shared/writerSkills';
import { SKILL_EDITOR_STAGE_OPTIONS } from './skillEditor/skillEditorHelpers';
import { useSkillEditorForm } from './skillEditor/useSkillEditorForm';

export interface SkillEditorModalProps {
  readonly initialSkill?: CustomWriterSkill | null;
  readonly onSave: (skill: CustomWriterSkill) => Promise<void>;
  readonly onClose: () => void;
  readonly onNotify: (message: string, level?: 'success' | 'info' | 'error') => void;
}

export function SkillEditorModal(props: SkillEditorModalProps): ReactElement {
  const form = useSkillEditorForm(props);

  return (
    <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-2xl max-h-[90vh] bg-surface border border-border rounded-2xl shadow-2xl flex flex-col overflow-hidden">
        <div className="px-5 py-3.5 border-b border-border flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold text-slate-100">
              {props.initialSkill ? '编辑自定义创作技能' : '新建 / AI 提炼自定义创作技能'}
            </h3>
            <p className="text-xs text-slate-400">
              保存后可在「作品设定 AI 对话」按需加载，并同步至「章节写作工坊」
            </p>
          </div>
          <button
            type="button"
            onClick={props.onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-panel"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-3.5 text-xs">
          <div className="p-3 rounded-xl bg-panel/80 border border-cyber/30 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-cyber flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" />
                快捷提炼：粘贴写作心得 / 拆书笔记 / SKILL.md 一键填表
              </span>
              <button
                type="button"
                disabled={form.extracting || form.rawNotes.trim().length < 6}
                onClick={() => void form.handleAiExtract()}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg font-semibold bg-cyber/20 hover:bg-cyber/30 text-cyber border border-cyber/40 disabled:opacity-45"
              >
                {form.extracting ? <Loader2 className="w-3 h-3 animate-spin" /> : <Sparkles className="w-3 h-3" />}
                一键提炼
              </button>
            </div>
            <textarea
              rows={2}
              value={form.rawNotes}
              onChange={(e) => form.setRawNotes(e.target.value)}
              placeholder="粘贴任意一段大神写作经验、拆书笔记或 SKILL.md 文本…"
              className="w-full px-3 py-1.5 rounded-lg bg-canvas border border-border text-slate-200 placeholder:text-slate-500 focus:outline-none focus:border-cyber/60"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block font-medium text-slate-300 mb-1">技能名称 *</label>
              <input
                type="text"
                value={form.title}
                onChange={(e) => form.setTitle(e.target.value)}
                placeholder="如：迪化错位反差爽点法则"
                className="w-full px-3 py-2 rounded-lg bg-panel border border-border text-slate-100"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-300 mb-1">归属栏目</label>
              <select
                value={form.tab}
                onChange={(e) => form.setTab(e.target.value as WriterSkillTab)}
                className="w-full px-3 py-2 rounded-lg bg-panel border border-border text-slate-100"
              >
                {WRITER_SKILL_TAB_ORDER.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block font-medium text-slate-300 mb-1">一句话摘要</label>
            <input
              type="text"
              value={form.summary}
              onChange={(e) => form.setSummary(e.target.value)}
              placeholder="简述该技能解决什么写作或立项问题"
              className="w-full px-3 py-2 rounded-lg bg-panel border border-border text-slate-200"
            />
          </div>

          <div>
            <span className="block font-medium text-slate-300 mb-1.5">注入生效阶段（多选）</span>
            <div className="flex flex-wrap gap-1.5">
              {SKILL_EDITOR_STAGE_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => form.toggleStage(opt.id)}
                  className={`px-2.5 py-1 rounded-lg border font-medium ${
                    form.stages.includes(opt.id)
                      ? 'bg-accent/20 text-accent border-accent/60'
                      : 'bg-panel text-slate-400 border-border hover:text-slate-200'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-medium text-slate-300 mb-1">适用题材标签（顿号分隔，空=通用）</label>
              <input
                type="text"
                value={form.genresText}
                onChange={(e) => form.setGenresText(e.target.value)}
                placeholder="如：穿书、迪化流、玄幻升级"
                className="w-full px-3 py-2 rounded-lg bg-panel border border-border text-slate-200"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-300 mb-1">AI 对话自动触发词（顿号分隔）</label>
              <input
                type="text"
                value={form.keywordsText}
                onChange={(e) => form.setKeywordsText(e.target.value)}
                placeholder="如：迪化、脑补、反差、二创"
                className="w-full px-3 py-2 rounded-lg bg-panel border border-border text-slate-200"
              />
            </div>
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

          <div>
            <label className="block font-medium text-slate-300 mb-1">
              核心执行规则 *（每行一条祈使句，直接注入大模型提示词）
            </label>
            <textarea
              rows={4}
              value={form.rulesText}
              onChange={(e) => form.setRulesText(e.target.value)}
              placeholder="每段对话必须包含潜台词交锋，禁止一问一答解释设定。"
              className="w-full px-3 py-2 rounded-lg bg-panel border border-border text-slate-100 leading-relaxed"
            />
          </div>

          <div>
            <label className="block font-medium text-slate-300 mb-1">审稿 / 立项自检清单（每行一条问句，可选）</label>
            <textarea
              rows={2}
              value={form.checklistText}
              onChange={(e) => form.setChecklistText(e.target.value)}
              placeholder="本章结尾是否留下了迫使读者点开下一章的具体悬念？"
              className="w-full px-3 py-2 rounded-lg bg-panel border border-border text-slate-200 leading-relaxed"
            />
          </div>
        </div>

        <div className="px-5 py-3 border-t border-border bg-panel/50 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={props.onClose}
            className="px-3.5 py-1.5 rounded-lg text-xs font-medium bg-panel border border-border text-slate-300 hover:text-slate-100"
          >
            取消
          </button>
          <button
            type="button"
            disabled={form.saving}
            onClick={() => void form.handleSubmit()}
            className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-xs font-semibold bg-accent hover:bg-orange-500 text-white disabled:opacity-50"
          >
            {form.saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            保存技能到设置库
          </button>
        </div>
      </div>
    </div>
  );
}
