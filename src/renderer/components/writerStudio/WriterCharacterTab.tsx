import type { ReactElement } from 'react';
import { Check, ChevronUp, Loader2, Pencil, Plus, Sparkles, Trash2, X } from 'lucide-react';
import type { CharacterRole } from '@shared/types';
import { ROLE_LABELS } from './constants';
import type { WriterStudioAll } from './writerStudioTypes';

export type WriterCharacterTabProps = Pick<WriterStudioAll, 'characters' | 'showAddCharForm' | 'setShowAddCharForm' | 'draftContent' | 'autoDiscoverCast' | 'setAutoDiscoverCast' | 'extractingLedger' | 'editingCharId' | 'setEditingCharId' | 'editingCharName' | 'setEditingCharName' | 'newCharName' | 'setNewCharName' | 'newCharRole' | 'setNewCharRole' | 'newCharArchetype' | 'setNewCharArchetype' | 'newCharCatchphrase' | 'setNewCharCatchphrase' | 'generatingMode' | 'handleExtractLedger' | 'handleAddCharacter' | 'handleRenameCharacter' | 'handleDeleteCharacter'>;

export function WriterCharacterTab({ characters, showAddCharForm, setShowAddCharForm, draftContent, autoDiscoverCast, setAutoDiscoverCast, extractingLedger, editingCharId, setEditingCharId, editingCharName, setEditingCharName, newCharName, setNewCharName, newCharRole, setNewCharRole, newCharArchetype, setNewCharArchetype, newCharCatchphrase, setNewCharCatchphrase, generatingMode, handleExtractLedger, handleAddCharacter, handleRenameCharacter, handleDeleteCharacter }: WriterCharacterTabProps): ReactElement {
  return (
    <div className="flex-1 min-h-0 flex flex-col gap-2">
      <div className="grid grid-cols-2 gap-1.5 shrink-0">
        <button
          type="button"
          onClick={() => setShowAddCharForm((prev) => !prev)}
          className="inline-flex items-center justify-center gap-1 py-1.5 px-2 rounded-xl text-[11px] font-semibold whitespace-nowrap bg-cyber/12 hover:bg-cyber/20 text-cyber border border-cyber/35 transition-colors"
        >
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
        </button>
        <button
          type="button"
          onClick={() => void handleExtractLedger()}
          disabled={!draftContent.trim() || generatingMode !== null || extractingLedger}
          title="立刻扫描本章正文，自动发现新出场的具名配角/队友/大佬并沉淀到角色卡"
          className="inline-flex items-center justify-center gap-1 py-1.5 px-2 rounded-xl text-[11px] font-semibold whitespace-nowrap bg-accent/12 hover:bg-accent/20 text-accent border border-accent/35 transition-colors disabled:opacity-45"
        >
          {extractingLedger ? (
            <Loader2 className="w-3 h-3 animate-spin" />
          ) : (
            <Sparkles className="w-3 h-3" />
          )}
          识别新角色
        </button>
      </div>

      <label className="flex items-center justify-between gap-2 px-2.5 py-1 rounded-lg bg-panel/60 border border-border/70 text-[11px] text-slate-400 cursor-pointer select-none shrink-0">
        <span>写完自动沉淀新出场角色（不限人数）</span>
        <input
          type="checkbox"
          checked={autoDiscoverCast}
          onChange={(e) => setAutoDiscoverCast(e.target.checked)}
          className="rounded border-border accent-accent"
        />
      </label>

      {showAddCharForm && (
        <div className="p-2.5 rounded-xl bg-panel/70 border border-border space-y-2 text-xs">
          <div className="flex gap-1.5">
            <input
              type="text"
              value={newCharName}
              onChange={(e) => setNewCharName(e.target.value)}
              placeholder="角色姓名"
              className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg bg-surface border border-border text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyber/60"
            />
            <select
              value={newCharRole}
              onChange={(e) => setNewCharRole(e.target.value as CharacterRole)}
              className="px-2 py-1.5 rounded-lg bg-surface border border-border text-slate-200 shrink-0"
            >
              <option value="protagonist">主角</option>
              <option value="antagonist">反派</option>
              <option value="ally">队友</option>
              <option value="mentor">大佬</option>
              <option value="other">配角</option>
            </select>
          </div>
          <input
            type="text"
            value={newCharArchetype}
            onChange={(e) => setNewCharArchetype(e.target.value)}
            placeholder="人设定位（如：冷静果决逆袭剑修）"
            className="w-full px-2.5 py-1.5 rounded-lg bg-surface border border-border text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyber/60"
          />
          <input
            type="text"
            value={newCharCatchphrase}
            onChange={(e) => setNewCharCatchphrase(e.target.value)}
            placeholder="标志口癖/微动作（选填）"
            className="w-full px-2.5 py-1.5 rounded-lg bg-surface border border-border text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyber/60"
          />
          <button
            type="button"
            onClick={() => {
              void handleAddCharacter();
              setShowAddCharForm(false);
            }}
            className="w-full inline-flex items-center justify-center gap-1 py-1.5 rounded-lg bg-cyber text-white font-semibold hover:opacity-95"
          >
            <Check className="w-3.5 h-3.5" />
            确认添加（扩写自动注入）
          </button>
        </div>
      )}

      <div className="flex-1 min-h-0 overflow-y-auto pr-0.5 space-y-2">
      {characters.length === 0 ? (
        <p className="text-xs text-slate-500 text-center py-8">
          暂无角色卡，添加后扩写/续写会自动保持人设与口癖一致
        </p>
      ) : (
        characters.map((c) => (
          <div
            key={c.id}
            className="p-3 rounded-xl bg-panel/60 border border-border space-y-1.5 text-xs"
          >
            <div className="flex items-center justify-between gap-2">
              {editingCharId === c.id ? (
                <div className="flex items-center gap-1 flex-1 min-w-0">
                  <input
                    type="text"
                    value={editingCharName}
                    onChange={(e) => setEditingCharName(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        void handleRenameCharacter(c.id);
                      } else if (e.key === 'Escape') {
                        setEditingCharId(null);
                      }
                    }}
                    autoFocus
                    className="flex-1 min-w-0 px-2 py-0.5 rounded bg-surface border border-cyber/60 text-xs text-slate-100 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => void handleRenameCharacter(c.id)}
                    className="p-1 text-emerald-400 hover:text-emerald-300"
                    title="保存新姓名"
                  >
                    <Check className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingCharId(null)}
                    className="p-1 text-slate-500 hover:text-slate-300"
                    title="取消"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ) : (
                <>
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="font-semibold text-slate-100 truncate">{c.name}</span>
                    <span className="px-1.5 py-0.5 rounded text-[10px] bg-cyber/15 text-cyber border border-cyber/30 shrink-0">
                      {ROLE_LABELS[c.role]}
                    </span>
                  </div>
                  <div className="flex items-center gap-0.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingCharId(c.id);
                        setEditingCharName(c.name);
                      }}
                      title="修改角色姓名"
                      className="p-1 text-slate-500 hover:text-cyber"
                    >
                      <Pencil className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDeleteCharacter(c.id)}
                      className="p-1 text-slate-500 hover:text-rose-400"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                </>
              )}
            </div>
            <p className="text-[11px] text-slate-300">{c.archetype}</p>
            {c.catchphrase && (
              <p className="text-[11px] text-accent italic leading-relaxed">
                口癖：{c.catchphrase}
              </p>
            )}
            {c.currentState && (
              <p className="text-[11px] text-slate-400">当前：{c.currentState}</p>
            )}
          </div>
        ))
      )}
    </div>
  </div>
  );
}
