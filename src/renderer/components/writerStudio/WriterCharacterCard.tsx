import { memo, type ReactElement } from 'react';
import { Check, Pencil, Trash2, X } from 'lucide-react';
import type { CharacterCard } from '@shared/types';
import { Badge } from '../ui/Badge';
import { IconButton } from '../ui/IconButton';
import { Input } from '../ui/Input';
import { isEnterKey } from '@renderer/components/ui/keyboard';
import { ROLE_LABELS } from './constants';

export interface WriterCharacterCardProps {
  readonly card: CharacterCard;
  readonly isEditing: boolean;
  readonly editingName: string;
  readonly onStartEdit: (id: string, currentName: string) => void;
  readonly onChangeEditName: (value: string) => void;
  readonly onSaveRename: (id: string) => void;
  readonly onCancelEdit: () => void;
  readonly onDelete: (id: string) => void;
}

const AUTO_NOTES_FOOTER_RE =
  /(?:由第\d+章记忆账本自动抽取沉淀。?|由融书蓝图[^。]*。?|由写作工坊自动[^。]*。?|（立项生成于[^）]*）|（第\d+章自动建卡）)/g;

export const WriterCharacterCard = memo(function WriterCharacterCard({
  card: c,
  isEditing,
  editingName,
  onStartEdit,
  onChangeEditName,
  onSaveRename,
  onCancelEdit,
  onDelete,
}: WriterCharacterCardProps): ReactElement {
  const bioSummary = (c.notes ?? '').replace(AUTO_NOTES_FOOTER_RE, '').trim();
  const isRetired = /【已退场】|【已身亡】|已身亡|彻底退场|永久下线/.test(c.currentState ?? '');
  return (
    <div className="p-3 rounded-xl bg-panel/60 border border-border space-y-1.5 text-xs">
      <div className="flex items-center justify-between gap-2">
        {isEditing ? (
          <div className="flex items-center gap-1 flex-1 min-w-0">
            <Input
              size="xs"
              value={editingName}
              onChange={(e) => onChangeEditName(e.target.value)}
              onKeyDown={(e) => {
                if (isEnterKey(e)) {
                  e.preventDefault();
                  onSaveRename(c.id);
                } else if (e.key === 'Escape') {
                  onCancelEdit();
                }
              }}
              autoFocus
              className="flex-1 min-w-0 w-auto px-2 py-0.5 rounded text-xs bg-surface border-cyber/60"
            />
            <IconButton
              size="sm"
              onClick={() => onSaveRename(c.id)}
              aria-label="保存新姓名"
              className="text-success hover:text-success"
            >
              <Check className="w-3.5 h-3.5" />
            </IconButton>
            <IconButton size="sm" onClick={onCancelEdit} aria-label="取消" className="text-slate-500">
              <X className="w-3.5 h-3.5" />
            </IconButton>
          </div>
        ) : (
          <>
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="font-semibold text-slate-100 truncate">{c.name}</span>
              <Badge tone="cyber">{ROLE_LABELS[c.role]}</Badge>
              {isRetired && <Badge size="sm" className="text-slate-400">已退场</Badge>}
            </div>
            <div className="flex items-center gap-0.5 shrink-0">
              <IconButton
                size="sm"
                onClick={() => onStartEdit(c.id, c.name)}
                aria-label="修改角色姓名"
                className="text-slate-500 hover:text-cyber-ink"
              >
                <Pencil className="w-3 h-3" />
              </IconButton>
              <IconButton
                size="sm"
                tone="danger"
                onClick={() => onDelete(c.id)}
                aria-label={`删除角色 ${c.name}`}
                className="text-slate-500"
              >
                <Trash2 className="w-3 h-3" />
              </IconButton>
            </div>
          </>
        )}
      </div>
      <p className="text-[11px] text-slate-300">{c.archetype}</p>
      {c.traits.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {c.traits.slice(0, 4).map((t) => (
            <span key={t} className="px-1.5 py-0.5 rounded bg-surface border border-border/70 text-[10px] text-slate-300">
              {t}
            </span>
          ))}
        </div>
      )}
      {c.catchphrase && (
        <p className="text-[11px] text-accent-ink italic leading-relaxed">口癖：{c.catchphrase}</p>
      )}
      {bioSummary && <p className="text-[11px] text-slate-400 leading-relaxed line-clamp-2">{bioSummary}</p>}
      {c.currentState && <p className="text-[11px] text-slate-400">当前：{c.currentState}</p>}
    </div>
  );
});
