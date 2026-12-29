// 设置页创作技能库操作 Hook：持久化自定义技能、导入导出 (.md / .json)、加载防重态与卸载保护。
import { useState, type Dispatch, type MutableRefObject, type SetStateAction } from 'react';
import { DEFAULT_SKILL_SETTINGS } from '@shared/constants';
import type { DesktopApi } from '@shared/ipc';
import type { AppSettings, CustomWriterSkill, SkillSettingsConfig } from '@shared/types';
import { extractCandidateSkillArray, normalizeDraftSettings } from './settingsHelpers';

export interface UseSkillSettingsParams {
  readonly api: DesktopApi;
  readonly isMountedRef: MutableRefObject<boolean>;
  readonly draft: AppSettings;
  readonly setDraft: Dispatch<SetStateAction<AppSettings>>;
  readonly onSettingsSaved: (settings: AppSettings) => void;
  readonly onNotify: (message: string, level?: 'success' | 'info' | 'error') => void;
}

export interface SkillSettingsController {
  readonly skillsCfg: SkillSettingsConfig;
  readonly subTab: 'custom' | 'builtin';
  readonly setSubTab: Dispatch<SetStateAction<'custom' | 'builtin'>>;
  readonly search: string;
  readonly setSearch: Dispatch<SetStateAction<string>>;
  readonly editorOpen: boolean;
  readonly setEditorOpen: Dispatch<SetStateAction<boolean>>;
  readonly editingSkill: CustomWriterSkill | null;
  readonly setEditingSkill: Dispatch<SetStateAction<CustomWriterSkill | null>>;
  readonly busyAction: 'saving' | 'importing' | 'exporting' | null;
  readonly persistSkillsConfig: (nextSkills: SkillSettingsConfig, toast?: string) => Promise<void>;
  readonly handleSaveCustomSkill: (skill: CustomWriterSkill) => Promise<void>;
  readonly handleDeleteCustomSkill: (skill: CustomWriterSkill) => Promise<void>;
  readonly handleImportSkillFile: () => Promise<void>;
  readonly handleExportCustomSkills: () => Promise<void>;
  readonly handleSeedStarterCustomSkill: () => Promise<void>;
}

export function useSkillSettingsActions({
  api,
  isMountedRef,
  draft,
  setDraft,
  onSettingsSaved,
  onNotify,
}: UseSkillSettingsParams): SkillSettingsController {
  const skillsCfg: SkillSettingsConfig = draft.skills ?? DEFAULT_SKILL_SETTINGS;
  const [subTab, setSubTab] = useState<'custom' | 'builtin'>('custom');
  const [search, setSearch] = useState<string>('');
  const [editorOpen, setEditorOpen] = useState<boolean>(false);
  const [editingSkill, setEditingSkill] = useState<CustomWriterSkill | null>(null);
  const [busyAction, setBusyAction] = useState<'saving' | 'importing' | 'exporting' | null>(null);

  async function persistSkillsConfig(nextSkills: SkillSettingsConfig, toast?: string): Promise<void> {
    const nextDraft: AppSettings = { ...draft, skills: nextSkills };
    setDraft(nextDraft);
    setBusyAction('saving');
    try {
      const res = await api.saveSettings(normalizeDraftSettings(nextDraft));
      if (!isMountedRef.current) return;
      if (res.ok) {
        onSettingsSaved(res.data);
        if (toast) onNotify(toast, 'success');
      } else {
        onNotify(`保存技能配置失败：${res.error.message}`, 'error');
      }
    } finally {
      if (isMountedRef.current) setBusyAction(null);
    }
  }

  async function handleSaveCustomSkill(skill: CustomWriterSkill): Promise<void> {
    const exists = skillsCfg.customSkills.some((s) => s.id === skill.id);
    const nextList = exists
      ? skillsCfg.customSkills.map((s) => (s.id === skill.id ? skill : s))
      : [skill, ...skillsCfg.customSkills];
    await persistSkillsConfig(
      { ...skillsCfg, customSkills: nextList },
      exists ? `已更新技能：${skill.title}` : `已添加自定义技能：${skill.title}`,
    );
  }

  async function handleDeleteCustomSkill(skill: CustomWriterSkill): Promise<void> {
    if (busyAction !== null) return;
    const nextList = skillsCfg.customSkills.filter((s) => s.id !== skill.id);
    await persistSkillsConfig({ ...skillsCfg, customSkills: nextList }, `已移除自定义技能：${skill.title}`);
  }

  async function handleImportSkillFile(): Promise<void> {
    if (busyAction !== null) return;
    setBusyAction('importing');
    try {
      const res = await api.importTextFile();
      if (!isMountedRef.current) return;
      if (!res.ok) {
        onNotify(`读取文件失败：${res.error.message}`, 'error');
        return;
      }
      if (!res.data) return;
      const raw = res.data.content.trim();
      if (!raw) {
        onNotify('所选技能文件内容为空', 'info');
        return;
      }

      if (raw.startsWith('{') || raw.startsWith('[')) {
        try {
          const arr = extractCandidateSkillArray(JSON.parse(raw) as unknown);
          if (arr.length > 0) {
            const now = new Date().toISOString();
            const normalized: CustomWriterSkill[] = arr.map((item, idx) => ({
              ...item,
              id: item.id?.startsWith('custom-') ? item.id : `custom-${Date.now()}-${idx}`,
              tab: item.tab ?? '自定义技能',
              genres: Array.isArray(item.genres) ? item.genres : [],
              stages: Array.isArray(item.stages) && item.stages.length > 0 ? item.stages : ['ideation', 'chapter'],
              defaultOn: item.defaultOn ?? true,
              isCustom: true,
              checklist: Array.isArray(item.checklist) ? item.checklist : [],
              sources: [{ title: res.data?.fileName || '导入技能', link: 'https://fanqienovel.com/writer/zone/', material: '自定义规则' }],
              createdAt: item.createdAt ?? now,
              updatedAt: now,
            }));
            const mergedMap = new Map<string, CustomWriterSkill>();
            for (const s of [...normalized, ...skillsCfg.customSkills]) mergedMap.set(s.id, s);
            await persistSkillsConfig(
              { ...skillsCfg, customSkills: Array.from(mergedMap.values()) },
              `已成功导入 ${normalized.length} 项自定义技能`,
            );
            return;
          }
        } catch {
          // 非 JSON 走下方 Markdown / SKILL.md 提炼
        }
      }

      const extracted = await api.extractCustomSkillFromNotes({
        rawNotes: raw,
        preferredTitle: res.data.fileName.replace(/\.(md|txt|json)$/i, ''),
      });
      if (!isMountedRef.current) return;
      if (extracted.ok) {
        await handleSaveCustomSkill(extracted.data);
      } else {
        onNotify(`从文件提炼技能失败：${extracted.error.message}`, 'error');
      }
    } finally {
      if (isMountedRef.current) setBusyAction(null);
    }
  }

  async function handleExportCustomSkills(): Promise<void> {
    if (busyAction !== null) return;
    if (skillsCfg.customSkills.length === 0) {
      onNotify('当前还没有自定义技能可导出', 'info');
      return;
    }
    setBusyAction('exporting');
    try {
      const res = await api.exportTextFile({
        defaultFileName: `novelforge-custom-skills-${new Date().toISOString().slice(0, 10)}.json`,
        extension: 'json',
        content: JSON.stringify({ customSkills: skillsCfg.customSkills }, null, 2),
      });
      if (!isMountedRef.current) return;
      if (!res.ok) {
        onNotify(`导出技能失败：${res.error.message}`, 'error');
      } else if (res.data) {
        onNotify(`已导出 ${skillsCfg.customSkills.length} 项自定义技能`, 'success');
      }
    } finally {
      if (isMountedRef.current) setBusyAction(null);
    }
  }

  async function handleSeedStarterCustomSkill(): Promise<void> {
    if (busyAction !== null) return;
    const now = new Date().toISOString();
    await handleSaveCustomSkill({
      id: `custom-seed-${Date.now()}`,
      title: '二创人设反差与口头禅锚点',
      tab: '自定义技能',
      genres: ['穿书', '反套路', '爽文'],
      stages: ['ideation', 'outline', 'chapter'],
      defaultOn: true,
      isCustom: true,
      triggerKeywords: ['反差', '人设', '二创', '穿书'],
      summary: '给主角与核心反派绑定表面身份与真实动机的双层反差及标志动作',
      rules: [
        '立项设计主角时必须给出「外人眼中的弱势/离谱标签」与「实际掌控全局的底牌能力」双重反差。',
        '核心配角出场前三次必须绑定一个专属小动作或口头禅锚点，拒绝脸谱化路人台词。',
      ],
      checklist: ['主角的言行是否体现了表面身份与内在底牌的反差张力？'],
      sources: [{ title: '工坊示例自定义技能', link: 'https://fanqienovel.com/writer/zone/', material: '自定义规则' }],
      createdAt: now,
      updatedAt: now,
    });
  }

  return {
    skillsCfg,
    subTab,
    setSubTab,
    search,
    setSearch,
    editorOpen,
    setEditorOpen,
    editingSkill,
    setEditingSkill,
    busyAction,
    persistSkillsConfig,
    handleSaveCustomSkill,
    handleDeleteCustomSkill,
    handleImportSkillFile,
    handleExportCustomSkills,
    handleSeedStarterCustomSkill,
  };
}
