// 跨视图共享技能编辑弹窗状态 Hook：封装表单、AI 提炼 IPC、卸载保护与 Escape 快捷键。
import { useEffect, useState, type Dispatch, type SetStateAction } from 'react';
import { useDesktopApi } from '@renderer/hooks/useDesktopApi';
import { useMountedRef } from '@renderer/hooks/useMountedRef';
import type { CustomWriterSkill, WriterSkillStage, WriterSkillTab } from '@shared/types';
import { splitSkillLines, splitSkillTags } from './skillEditorHelpers';

export interface UseSkillEditorFormParams {
  readonly initialSkill?: CustomWriterSkill | null;
  readonly onSave: (skill: CustomWriterSkill) => Promise<void>;
  readonly onClose: () => void;
  readonly onNotify: (message: string, level?: 'success' | 'info' | 'error') => void;
}

export interface SkillEditorFormController {
  readonly title: string;
  readonly setTitle: Dispatch<SetStateAction<string>>;
  readonly tab: WriterSkillTab;
  readonly setTab: Dispatch<SetStateAction<WriterSkillTab>>;
  readonly summary: string;
  readonly setSummary: Dispatch<SetStateAction<string>>;
  readonly stages: readonly WriterSkillStage[];
  readonly toggleStage: (stageId: WriterSkillStage) => void;
  readonly genresText: string;
  readonly setGenresText: Dispatch<SetStateAction<string>>;
  readonly keywordsText: string;
  readonly setKeywordsText: Dispatch<SetStateAction<string>>;
  readonly defaultOn: boolean;
  readonly setDefaultOn: Dispatch<SetStateAction<boolean>>;
  readonly openingOnly: boolean;
  readonly setOpeningOnly: Dispatch<SetStateAction<boolean>>;
  readonly rulesText: string;
  readonly setRulesText: Dispatch<SetStateAction<string>>;
  readonly checklistText: string;
  readonly setChecklistText: Dispatch<SetStateAction<string>>;
  readonly rawNotes: string;
  readonly setRawNotes: Dispatch<SetStateAction<string>>;
  readonly extracting: boolean;
  readonly saving: boolean;
  readonly handleAiExtract: () => Promise<void>;
  readonly handleSubmit: () => Promise<void>;
}

export function useSkillEditorForm({
  initialSkill,
  onSave,
  onClose,
  onNotify,
}: UseSkillEditorFormParams): SkillEditorFormController {
  const { api } = useDesktopApi();
  const isMountedRef = useMountedRef();

  const [title, setTitle] = useState<string>(initialSkill?.title ?? '');
  const [tab, setTab] = useState<WriterSkillTab>(initialSkill?.tab ?? '自定义技能');
  const [summary, setSummary] = useState<string>(initialSkill?.summary ?? '');
  const [stages, setStages] = useState<WriterSkillStage[]>(
    initialSkill ? [...initialSkill.stages] : ['ideation', 'outline', 'chapter'],
  );
  const [genresText, setGenresText] = useState<string>(initialSkill?.genres.join('、') ?? '');
  const [keywordsText, setKeywordsText] = useState<string>(
    initialSkill?.triggerKeywords?.join('、') ?? '',
  );
  const [defaultOn, setDefaultOn] = useState<boolean>(initialSkill?.defaultOn ?? true);
  const [openingOnly, setOpeningOnly] = useState<boolean>(initialSkill?.openingOnly === true);
  const [rulesText, setRulesText] = useState<string>(initialSkill?.rules.join('\n') ?? '');
  const [checklistText, setChecklistText] = useState<string>(
    initialSkill?.checklist.join('\n') ?? '',
  );
  const [rawNotes, setRawNotes] = useState<string>('');
  const [extracting, setExtracting] = useState<boolean>(false);
  const [saving, setSaving] = useState<boolean>(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent): void => {
      if (e.key === 'Escape' && !saving && !extracting) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [extracting, onClose, saving]);

  function toggleStage(stageId: WriterSkillStage): void {
    setStages((prev) =>
      prev.includes(stageId) ? prev.filter((s) => s !== stageId) : [...prev, stageId],
    );
  }

  async function handleAiExtract(): Promise<void> {
    if (rawNotes.trim().length < 6) {
      onNotify('请先粘贴至少 6 个字的写作心得、拆书总结或 SKILL.md 内容', 'info');
      return;
    }
    setExtracting(true);
    try {
      const res = await api.extractCustomSkillFromNotes({
        rawNotes,
        ...(title.trim() ? { preferredTitle: title.trim() } : {}),
        ...(stages.length > 0 ? { preferredStages: stages } : {}),
      });
      if (!isMountedRef.current) return;
      if (res.ok) {
        const s = res.data;
        setTitle(s.title);
        setSummary(s.summary);
        setStages([...s.stages]);
        setGenresText(s.genres.join('、'));
        setKeywordsText((s.triggerKeywords ?? []).join('、'));
        setRulesText(s.rules.join('\n'));
        setChecklistText(s.checklist.join('\n'));
        onNotify(`已提炼结构化技能「${s.title}」，确认无误后点击保存即可`, 'success');
      } else {
        onNotify(`提炼失败：${res.error.message}`, 'error');
      }
    } catch (err: unknown) {
      if (!isMountedRef.current) return;
      onNotify(`提炼异常：${err instanceof Error ? err.message : '未知错误'}`, 'error');
    } finally {
      if (isMountedRef.current) setExtracting(false);
    }
  }

  async function handleSubmit(): Promise<void> {
    const cleanTitle = title.trim();
    if (!cleanTitle) {
      onNotify('请填写技能名称', 'info');
      return;
    }
    const rules = splitSkillLines(rulesText);
    if (rules.length === 0) {
      onNotify('请至少填写 1 条可注入提示词的执行规则', 'info');
      return;
    }
    const now = new Date().toISOString();
    setSaving(true);
    try {
      await onSave({
        id: initialSkill?.id ?? `custom-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        title: cleanTitle,
        tab,
        genres: splitSkillTags(genresText),
        stages: stages.length > 0 ? stages : ['ideation'],
        defaultOn,
        ...(openingOnly ? { openingOnly: true } : {}),
        isCustom: true,
        triggerKeywords: splitSkillTags(keywordsText),
        summary: summary.trim() || `${cleanTitle}（自定义创作规则）`,
        rules,
        checklist: splitSkillLines(checklistText),
        sources: [
          {
            title: '作者自定义创作技能',
            link: 'https://fanqienovel.com/writer/zone/',
            material: '自定义规则',
          },
        ],
        createdAt: initialSkill?.createdAt ?? now,
        updatedAt: now,
      });
      if (isMountedRef.current) onClose();
    } catch (err: unknown) {
      if (isMountedRef.current) {
        onNotify(`保存技能失败：${err instanceof Error ? err.message : '未知异常'}`, 'error');
      }
    } finally {
      if (isMountedRef.current) setSaving(false);
    }
  }

  return {
    title,
    setTitle,
    tab,
    setTab,
    summary,
    setSummary,
    stages,
    toggleStage,
    genresText,
    setGenresText,
    keywordsText,
    setKeywordsText,
    defaultOn,
    setDefaultOn,
    openingOnly,
    setOpeningOnly,
    rulesText,
    setRulesText,
    checklistText,
    setChecklistText,
    rawNotes,
    setRawNotes,
    extracting,
    saving,
    handleAiExtract,
    handleSubmit,
  };
}
