import {
  BookOpen,
  Database,
  Loader2,
  Plus,
  Save,
  X,
} from 'lucide-react';
import { useState } from 'react';
import type { ReactElement } from 'react';
import type { StoryLedger } from '@shared/types';

export interface StoryLedgerSidebarProps {
  ledger: StoryLedger;
  extracting: boolean;
  saving: boolean;
  canExtract: boolean;
  onExtractFromChapter: () => void;
  onSaveLedger: (next: StoryLedger) => void;
}

export function StoryLedgerSidebar({
  ledger,
  extracting,
  saving,
  canExtract,
  onExtractFromChapter,
  onSaveLedger,
}: StoryLedgerSidebarProps): ReactElement {
  const [newItem, setNewItem] = useState<string>('');
  const [newRule, setNewRule] = useState<string>('');

  function commitPatch(patch: Partial<StoryLedger>): void {
    onSaveLedger({
      ...ledger,
      ...patch,
      updatedAt: new Date().toISOString(),
    });
  }

  function handleAddInventory(): void {
    const trimmed = newItem.trim();
    if (!trimmed) return;
    if (!ledger.inventory.includes(trimmed)) {
      commitPatch({ inventory: [trimmed, ...ledger.inventory].slice(0, 24) });
    }
    setNewItem('');
  }

  function handleAddRule(): void {
    const trimmed = newRule.trim();
    if (!trimmed) return;
    if (!ledger.worldRules.includes(trimmed)) {
      commitPatch({ worldRules: [...ledger.worldRules, trimmed].slice(0, 12) });
    }
    setNewRule('');
  }

  return (
    <div className="space-y-3 text-xs">
      <button
        type="button"
        onClick={onExtractFromChapter}
        disabled={extracting || !canExtract}
        title="从当前章正文自动抽取剧情摘要、最新地点、新获得道具及新出场具名人物并同步至角色卡"
        className="w-full inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl font-semibold bg-cyber/15 hover:bg-cyber/25 text-cyber border border-cyber/40 transition-colors disabled:opacity-45"
      >
        {extracting ? (
          <Loader2 className="w-3.5 h-3.5 animate-spin" />
        ) : (
          <Database className="w-3.5 h-3.5" />
        )}
        从本章自动同步记忆账本 & 新人物
      </button>

      <div className="space-y-2.5 max-h-[520px] overflow-y-auto pr-1">
        {/* Time & Location + Protagonist State */}
        <div className="p-3 rounded-xl bg-panel/70 border border-border space-y-2">
          <div>
            <label className="block text-[11px] font-semibold text-cyber mb-1">
              当前时间与地点
            </label>
            <input
              type="text"
              value={ledger.currentTimeLocation}
              onChange={(e) => commitPatch({ currentTimeLocation: e.target.value })}
              placeholder="如：青云宗废丹房 · 酉时傍晚"
              className="w-full px-2.5 py-1.5 rounded-lg bg-surface border border-border text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyber/60"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-accent mb-1">
              主角当前状态（境界 / 伤势 / 身份）
            </label>
            <textarea
              rows={2}
              value={ledger.protagonistState}
              onChange={(e) => commitPatch({ protagonistState: e.target.value })}
              placeholder="如：炼气三层，左手微灼伤，废丹房杂役，刚激活悟性面板"
              className="w-full px-2.5 py-1.5 rounded-lg bg-surface border border-border text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-accent/60 resize-none"
            />
          </div>
        </div>

        {/* Inventory */}
        <div className="p-3 rounded-xl bg-panel/70 border border-border space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-emerald-300">
              道具 / 资产账本 ({ledger.inventory.length})
            </span>
          </div>
          <div className="flex gap-1.5">
            <input
              type="text"
              value={newItem}
              onChange={(e) => setNewItem(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddInventory();
                }
              }}
              placeholder="新增道具/灵石/功法…"
              className="flex-1 min-w-0 px-2 py-1 rounded-lg bg-surface border border-border text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-emerald-500/60"
            />
            <button
              type="button"
              onClick={handleAddInventory}
              className="px-2 py-1 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/35"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {ledger.inventory.length === 0 ? (
              <span className="text-[11px] text-slate-500">暂无登记道具</span>
            ) : (
              ledger.inventory.map((item) => (
                <span
                  key={item}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-surface border border-border text-[11px] text-slate-200"
                >
                  {item}
                  <button
                    type="button"
                    onClick={() =>
                      commitPatch({ inventory: ledger.inventory.filter((x) => x !== item) })
                    }
                    className="text-slate-500 hover:text-rose-400"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              ))
            )}
          </div>
        </div>

        {/* World Rules */}
        <div className="p-3 rounded-xl bg-panel/70 border border-border space-y-2">
          <span className="block text-[11px] font-semibold text-amber-300">
            本书世界观死规则（防吃设定）
          </span>
          <div className="flex gap-1.5">
            <input
              type="text"
              value={newRule}
              onChange={(e) => setNewRule(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddRule();
                }
              }}
              placeholder="如：筑基期以下严禁御剑飞行…"
              className="flex-1 min-w-0 px-2 py-1 rounded-lg bg-surface border border-border text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-amber-500/60"
            />
            <button
              type="button"
              onClick={handleAddRule}
              className="px-2 py-1 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-500/35"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>
          {ledger.worldRules.length > 0 && (
            <ul className="space-y-1">
              {ledger.worldRules.map((rule, idx) => (
                <li
                  key={`${rule}-${idx}`}
                  className="flex items-start justify-between gap-1.5 text-[11px] text-slate-300 bg-surface/80 border border-border rounded-lg px-2 py-1.5"
                >
                  <span className="leading-relaxed">{rule}</span>
                  <button
                    type="button"
                    onClick={() =>
                      commitPatch({
                        worldRules: ledger.worldRules.filter((_, i) => i !== idx),
                      })
                    }
                    className="text-slate-500 hover:text-rose-400 shrink-0 mt-0.5"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Few-Shot Style Sample */}
        <div className="p-3 rounded-xl bg-panel/70 border border-border space-y-1.5">
          <div className="flex items-center justify-between gap-1">
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-cyber">
              <BookOpen className="w-3 h-3" />
              文风参考样板（Few-Shot）
            </span>
            {saving && <Save className="w-3 h-3 text-emerald-400 animate-pulse" />}
          </div>
          <p className="text-[10px] text-slate-400 leading-relaxed">
            粘贴 1–2 段你喜欢的爆款网文片段，AI 写作时只学它的五感细节与短句节奏，不抄剧情人名。
          </p>
          <textarea
            rows={4}
            value={ledger.styleSample}
            onChange={(e) => commitPatch({ styleSample: e.target.value })}
            placeholder="在此粘贴 200–1500 字你喜欢的真人网文或满意章节片段（选填）…"
            className="w-full px-2.5 py-1.5 rounded-lg bg-surface border border-border text-[11px] leading-relaxed text-slate-200 placeholder:text-slate-500 focus:outline-none focus:border-cyber/60 resize-y"
          />
        </div>

        {/* Chapter Events Timeline */}
        <div className="p-3 rounded-xl bg-panel/70 border border-border space-y-2">
          <span className="block text-[11px] font-semibold text-slate-200">
            前文剧情脉络 ({ledger.chapterEvents.length} 章)
          </span>
          {ledger.chapterEvents.length === 0 ? (
            <p className="text-[11px] text-slate-500">
              每写完一章点顶部「自动同步记忆账本」，后续章节自动延续时间线与人物关系。
            </p>
          ) : (
            <div className="space-y-1.5">
              {ledger.chapterEvents
                .slice(-6)
                .reverse()
                .map((ev) => (
                  <div
                    key={ev.chapterNo}
                    className="p-2 rounded-lg bg-surface border border-border space-y-0.5 text-[11px]"
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="font-semibold text-slate-100 truncate">
                        第{ev.chapterNo}章 {ev.title.replace(/^第\d+章[：:\s]*/, '')}
                      </span>
                      {ev.location && (
                        <span className="text-[10px] text-cyber shrink-0">@{ev.location}</span>
                      )}
                    </div>
                    <p className="text-slate-400 leading-relaxed">{ev.summary}</p>
                  </div>
                ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
