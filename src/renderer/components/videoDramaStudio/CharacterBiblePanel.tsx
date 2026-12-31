import type { ReactElement } from 'react';
import { Users } from 'lucide-react';
import type { DramaEpisode } from '@shared/types';
import { Badge } from '@renderer/components/ui/Badge';

export interface CharacterBiblePanelProps {
  readonly activeEpisode: DramaEpisode;
}

export function CharacterBiblePanel({ activeEpisode }: CharacterBiblePanelProps): ReactElement {
  return (
    <section className="p-4 rounded-2xl bg-surface border border-border space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-xs font-bold text-slate-100 flex items-center gap-1.5">
          <Users className="w-4 h-4 text-cyber" />
          角色视觉一致性圣经（锁定全集脸型与服饰）
        </h3>
        <span className="text-[11px] text-slate-400">
          {activeEpisode.characterBible.length} 位角色
        </span>
      </div>
      <div className="space-y-2">
        {activeEpisode.characterBible.map((char, idx) => (
          <div
            key={`${char.name}-${idx}`}
            className="p-2.5 rounded-xl bg-panel/70 border border-border space-y-1 text-xs"
          >
            <div className="flex items-center justify-between">
              <span className="font-semibold text-slate-100">{char.name}</span>
              <Badge size="xs" className="bg-surface text-cyber-ink">
                {char.role}
              </Badge>
            </div>
            <p className="text-[11px] text-slate-300">{char.appearanceZh}</p>
            <p className="text-[10px] font-mono text-slate-400 break-words">
              {char.appearanceEn}
            </p>
          </div>
        ))}
      </div>
    </section>
  );
}
