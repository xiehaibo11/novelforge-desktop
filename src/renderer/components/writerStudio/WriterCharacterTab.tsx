import { useCallback, useEffect, useMemo, useRef, useState, type ReactElement } from 'react';
import { Check, ChevronUp, Plus, Search, Sparkles } from 'lucide-react';
import type { CharacterRole } from '@shared/types';
import { SOLID_CYBER } from './constants';
import { WriterCharacterCard } from './WriterCharacterCard';
import type { WriterStudioAll } from './writerStudioTypes';
import { Button } from '../ui/Button';
import { cn } from '../ui/cn';
import { Input, inputVariants } from '../ui/Input';
import { Spinner } from '../ui/Spinner';

// 侧栏顶部并排的两个小按钮
const TOP_BUTTON = 'px-2 py-1.5 gap-1 rounded-xl whitespace-nowrap';
// 添加角色表单里的输入框
const FORM_INPUT = 'px-2.5 bg-surface';
const INITIAL_CHAR_LIMIT = 80;

export type WriterCharacterTabProps = Omit<
  Pick<
    WriterStudioAll,
    | 'characters'
    | 'showAddCharForm'
    | 'setShowAddCharForm'
    | 'extractingLedger'
    | 'editingCharId'
    | 'setEditingCharId'
    | 'editingCharName'
    | 'setEditingCharName'
    | 'newCharName'
    | 'setNewCharName'
    | 'newCharRole'
    | 'setNewCharRole'
    | 'newCharArchetype'
    | 'setNewCharArchetype'
    | 'newCharCatchphrase'
    | 'setNewCharCatchphrase'
    | 'generatingMode'
    | 'handleExtractLedger'
    | 'handleAddCharacter'
    | 'handleRenameCharacter'
    | 'handleDeleteCharacter'
  >,
  never
> & {
  readonly projectId: string;
  readonly hasDraftContent: boolean;
};

export function WriterCharacterTab({ projectId, characters, showAddCharForm, setShowAddCharForm, hasDraftContent, extractingLedger, editingCharId, setEditingCharId, editingCharName, setEditingCharName, newCharName, setNewCharName, newCharRole, setNewCharRole, newCharArchetype, setNewCharArchetype, newCharCatchphrase, setNewCharCatchphrase, generatingMode, handleExtractLedger, handleAddCharacter, handleRenameCharacter, handleDeleteCharacter }: WriterCharacterTabProps): ReactElement {
  const [query, setQuery] = useState('');
  const [limit, setLimit] = useState(INITIAL_CHAR_LIMIT);
  // 切书时清空上一本书留下的搜索词与展开页数，防止切到角色少的书时搜索框收起却仍按旧词过滤
  useEffect(() => {
    setQuery('');
    setLimit(INITIAL_CHAR_LIMIT);
  }, [projectId]);
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return characters;
    return characters.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.archetype.toLowerCase().includes(q) ||
        (c.currentState ?? '').toLowerCase().includes(q),
    );
  }, [characters, query]);
  const visible = useMemo(() => filtered.slice(0, limit), [filtered, limit]);

  const rowActionsRef = useRef({
    startEdit: (id: string, name: string): void => {
      setEditingCharId(id);
      setEditingCharName(name);
    },
    changeName: (val: string): void => setEditingCharName(val),
    saveRename: (id: string): void => {
      void handleRenameCharacter(id);
    },
    cancelEdit: (): void => setEditingCharId(null),
    remove: (id: string): void => {
      void handleDeleteCharacter(id);
    },
  });
  rowActionsRef.current = {
    startEdit: (id: string, name: string): void => {
      setEditingCharId(id);
      setEditingCharName(name);
    },
    changeName: (val: string): void => setEditingCharName(val),
    saveRename: (id: string): void => {
      void handleRenameCharacter(id);
    },
    cancelEdit: (): void => setEditingCharId(null),
    remove: (id: string): void => {
      void handleDeleteCharacter(id);
    },
  };
  const onStartEdit = useCallback((id: string, name: string) => rowActionsRef.current.startEdit(id, name), []);
  const onChangeEditName = useCallback((val: string) => rowActionsRef.current.changeName(val), []);
  const onSaveRename = useCallback((id: string) => rowActionsRef.current.saveRename(id), []);
  const onCancelEdit = useCallback(() => rowActionsRef.current.cancelEdit(), []);
  const onDelete = useCallback((id: string) => rowActionsRef.current.remove(id), []);
  return (
    <div className="flex-1 min-h-0 flex flex-col gap-2">
      <div className="grid grid-cols-2 gap-1.5 shrink-0">
        <Button variant="tinted" size="xs" onClick={() => setShowAddCharForm((prev) => !prev)} className={TOP_BUTTON}>
          {showAddCharForm ? (
            <>
              <ChevronUp className="w-3.5 h-3.5" />
              收起表单
            </>
          ) : (
            <>
              <Plus className="w-3.5 h-3.5" />
              添加角色
            </>
          )}
        </Button>
        <Button
          variant="tinted"
          tone="accent"
          size="xs"
          onClick={() => void handleExtractLedger()}
          disabled={!hasDraftContent || generatingMode !== null || extractingLedger}
          title="立刻扫描本章正文，自动发现新出场的具名配角/队友/大佬并沉淀到角色卡"
          className={TOP_BUTTON}
        >
          {extractingLedger ? <Spinner className="w-3 h-3" /> : <Sparkles className="w-3 h-3" />}
          识别新角色
        </Button>
      </div>

      {showAddCharForm && (
        <div className="p-2.5 rounded-xl bg-panel/70 border border-border space-y-2 text-xs">
          <div className="flex gap-1.5">
            <Input
              size="sm"
              value={newCharName}
              onChange={(e) => setNewCharName(e.target.value)}
              placeholder="角色姓名"
              className={`flex-1 min-w-0 w-auto ${FORM_INPUT}`}
            />
            <select
              value={newCharRole}
              onChange={(e) => setNewCharRole(e.target.value as CharacterRole)}
              className={cn(inputVariants({ size: 'sm' }), 'w-auto px-2 bg-surface text-slate-200 shrink-0')}
            >
              <option value="protagonist">主角</option>
              <option value="antagonist">反派</option>
              <option value="ally">队友</option>
              <option value="mentor">大佬</option>
              <option value="other">配角</option>
            </select>
          </div>
          <Input
            size="sm"
            value={newCharArchetype}
            onChange={(e) => setNewCharArchetype(e.target.value)}
            placeholder="人设定位（如：冷静果决逆袭剑修）"
            className={FORM_INPUT}
          />
          <Input
            size="sm"
            value={newCharCatchphrase}
            onChange={(e) => setNewCharCatchphrase(e.target.value)}
            placeholder="标志口癖/微动作（选填）"
            className={FORM_INPUT}
          />
          <Button
            variant="primary"
            onClick={() => {
              void handleAddCharacter();
              setShowAddCharForm(false);
            }}
            className={cn('w-full gap-1', SOLID_CYBER)}
          >
            <Check className="w-3.5 h-3.5" />
            确认添加（扩写自动注入）
          </Button>
        </div>
      )}

      {(characters.length > 15 || query.trim().length > 0) && (
        <div className="relative shrink-0">
          <Search className="w-3 h-3 text-slate-400 absolute left-2 top-1/2 -translate-y-1/2 pointer-events-none" />
          <Input
            size="xs"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setLimit(INITIAL_CHAR_LIMIT);
            }}
            placeholder={`搜角色名/人设（共 ${characters.length} 人）…`}
            className="pl-6 pr-2"
          />
        </div>
      )}

      <div className="flex-1 min-h-0 overflow-y-auto pr-0.5 space-y-2">
      {characters.length === 0 ? (
        <p className="text-xs text-slate-500 text-center py-8">
          暂无角色卡，添加后扩写/续写会自动保持人设与口癖一致
        </p>
      ) : filtered.length === 0 ? (
        <div className="py-8 px-3 text-center rounded-xl border border-dashed border-border bg-panel/40 space-y-1.5">
          <p className="text-xs text-slate-400">未匹配到相关角色</p>
          <Button
            variant="link"
            onClick={() => setQuery('')}
            className="text-[11px] font-normal text-cyber-ink hover:text-cyber-ink hover:underline"
          >
            重置筛选
          </Button>
        </div>
      ) : (
        <>
          {visible.map((c) => (
            <WriterCharacterCard
              key={c.id}
              card={c}
              isEditing={editingCharId === c.id}
              editingName={editingCharId === c.id ? editingCharName : ''}
              onStartEdit={onStartEdit}
              onChangeEditName={onChangeEditName}
              onSaveRename={onSaveRename}
              onCancelEdit={onCancelEdit}
              onDelete={onDelete}
            />
          ))}
          {filtered.length > limit && (
            <Button
              size="xs"
              onClick={() => setLimit((prev) => prev + 100)}
              className="w-full py-1.5 font-semibold text-cyber-ink border-cyber/30"
            >
              加载更多角色（剩余 {filtered.length - limit} 人）
            </Button>
          )}
        </>
      )}
    </div>
  </div>
  );
}
