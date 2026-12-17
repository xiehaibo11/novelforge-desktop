import type { CharacterCard, ForeshadowItem } from '@shared/types';
import type { WriterStudioShared, BibleActions } from './writerStudioTypes';

export function useStoryBibleActions(ctx: WriterStudioShared): BibleActions {
  const {
    api, project, characters, foreshadows, onProjectUpdated, onCharactersSaved, onForeshadowsSaved, onNotify,
    isMountedRef, projectIdRef, activeChapter, premiseDraft, setSavingPremise, setEditingCharId, editingCharName, newCharName, setNewCharName,
    newCharRole, newCharArchetype, setNewCharArchetype, newCharCatchphrase, setNewCharCatchphrase, newFsTitle, setNewFsTitle, newFsDetail,
    setNewFsDetail,
  } = ctx;
  async function handleAddCharacter(): Promise<void> {
    const name = newCharName.trim();
    if (!name) {
      onNotify('请输入角色姓名', 'error');
      return;
    }
    const created: CharacterCard = {
      id: `char-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      name,
      role: newCharRole,
      archetype: newCharArchetype.trim() || '鲜明人设待补充',
      traits: [],
      catchphrase: newCharCatchphrase.trim(),
      currentState: activeChapter ? `第${activeChapter.chapterNo}章活跃` : '初始状态',
      notes: '',
    };
    const res = await api.saveCharacters([created, ...characters], projectIdRef.current);
    if (!isMountedRef.current) return;
    if (res.ok) {
      onCharactersSaved(res.data);
      setNewCharName('');
      setNewCharArchetype('');
      setNewCharCatchphrase('');
      onNotify(`已添加角色卡：${name}`, 'success');
    } else {
      onNotify(`保存角色失败：${res.error.message}`, 'error');
    }
  }

  async function handleSaveOpeningPremise(): Promise<void> {
    const trimmed = premiseDraft.trim();
    if (trimmed === project.premise.trim()) return;
    setSavingPremise(true);
    try {
      const res = await api.updateProject({ premise: trimmed }, projectIdRef.current);
      if (!isMountedRef.current) return;
      if (res.ok) {
        onProjectUpdated?.(res.data);
        onNotify('已保存本书开篇前提与世界背景，后续扩写将自动带入', 'success');
      } else {
        onNotify(`保存开篇前提失败：${res.error.message}`, 'error');
      }
    } finally {
      if (isMountedRef.current) {
        setSavingPremise(false);
      }
    }
  }

  async function handleRenameCharacter(id: string): Promise<void> {
    const trimmed = editingCharName.trim();
    if (!trimmed) {
      setEditingCharId(null);
      return;
    }
    const next = characters.map((c) => (c.id === id ? { ...c, name: trimmed } : c));
    const res = await api.saveCharacters(next, projectIdRef.current);
    if (!isMountedRef.current) return;
    if (res.ok) {
      onCharactersSaved(res.data);
      onNotify(`角色已改名为「${trimmed}」`, 'success');
    } else {
      onNotify(`修改角色名失败：${res.error.message}`, 'error');
    }
    setEditingCharId(null);
  }

  async function handleDeleteCharacter(id: string): Promise<void> {
    const res = await api.saveCharacters(characters.filter((c) => c.id !== id), projectIdRef.current);
    if (!isMountedRef.current) return;
    if (res.ok) {
      onCharactersSaved(res.data);
      onNotify('已移除该角色卡', 'info');
    }
  }

  async function handleAddForeshadow(): Promise<void> {
    const title = newFsTitle.trim();
    if (!title) {
      onNotify('请输入伏笔标题', 'error');
      return;
    }
    const created: ForeshadowItem = {
      id: `fs-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      title,
      detail: newFsDetail.trim() || '后续高潮回收点',
      plantedChapter: activeChapter?.chapterNo ?? 1,
      status: 'open',
    };
    const res = await api.saveForeshadows([created, ...foreshadows], projectIdRef.current);
    if (!isMountedRef.current) return;
    if (res.ok) {
      onForeshadowsSaved(res.data);
      setNewFsTitle('');
      setNewFsDetail('');
      onNotify(`已登记伏笔：${title}`, 'success');
    } else {
      onNotify(`保存伏笔失败：${res.error.message}`, 'error');
    }
  }

  async function handleToggleForeshadowStatus(item: ForeshadowItem): Promise<void> {
    const nextList: ForeshadowItem[] = foreshadows.map((f) => {
      if (f.id !== item.id) return f;
      if (f.status === 'open') {
        return {
          ...f,
          status: 'resolved',
          resolvedChapter: activeChapter?.chapterNo ?? f.plantedChapter,
        };
      }
      return { ...f, status: 'open', resolvedChapter: undefined };
    });
    const res = await api.saveForeshadows(nextList, projectIdRef.current);
    if (!isMountedRef.current) return;
    if (res.ok) {
      onForeshadowsSaved(res.data);
      onNotify(
        item.status === 'open'
          ? `伏笔「${item.title}」已标记在第 ${activeChapter?.chapterNo ?? 1} 章回收`
          : `伏笔「${item.title}」已重新打开`,
        'info',
      );
    }
  }

  async function handleDeleteForeshadow(id: string): Promise<void> {
    const res = await api.saveForeshadows(foreshadows.filter((f) => f.id !== id), projectIdRef.current);
    if (!isMountedRef.current) return;
    if (res.ok) {
      onForeshadowsSaved(res.data);
      onNotify('已删除该伏笔条目', 'info');
    }
  }


  return {
    handleAddCharacter,
    handleSaveOpeningPremise,
    handleRenameCharacter,
    handleDeleteCharacter,
    handleAddForeshadow,
    handleToggleForeshadowStatus,
    handleDeleteForeshadow,
  };
}
