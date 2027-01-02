import { BookOpen, Database, Plus, Save, X } from 'lucide-react';
import { useState } from 'react';
import type { ReactElement } from 'react';
import type { StoryLedger, WritingWeightConfig } from '@shared/types';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { IconButton } from '../ui/IconButton';
import { Input } from '../ui/Input';
import { isEnterKey } from '@renderer/components/ui/keyboard';
import { Spinner } from '../ui/Spinner';
import { Textarea } from '../ui/Textarea';
import { WritingWeightControl } from '../WritingWeightControl';
import { IrreversibleFactsCard } from './IrreversibleFactsCard';

// 「新增一条」那一行的输入框和小删除叉
const ADD_INPUT = 'flex-1 min-w-0 w-auto px-2 text-xs bg-surface';
const REMOVE_BUTTON = 'p-0 rounded text-slate-500';

export interface StoryLedgerSidebarProps {
  chapterNo?: number;
  writingWeights?: WritingWeightConfig;
  savingWritingWeights?: boolean;
  onSaveWritingWeights?: (next: WritingWeightConfig | undefined, message: string) => void;
  ledger: StoryLedger;
  extracting: boolean;
  saving: boolean;
  canExtract: boolean;
  onExtractFromChapter: () => void;
  onSaveLedger: (next: StoryLedger) => void;
}

export function StoryLedgerSidebar({
  chapterNo = 1,
  writingWeights,
  savingWritingWeights = false,
  onSaveWritingWeights,
  ledger,
  extracting,
  saving,
  canExtract,
  onExtractFromChapter,
  onSaveLedger,
}: StoryLedgerSidebarProps): ReactElement {
  const [newItem, setNewItem] = useState<string>('');
  const [newRule, setNewRule] = useState<string>('');
  const [showAllEvents, setShowAllEvents] = useState<boolean>(false);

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
      <Button
        variant="tinted"
        size="md"
        onClick={onExtractFromChapter}
        disabled={extracting || !canExtract}
        title="从当前章正文自动抽取剧情摘要、最新地点、新获得道具及新出场具名人物并同步至角色卡"
        className="w-full px-3"
      >
        {extracting ? <Spinner /> : <Database className="w-3.5 h-3.5" />}
        从本章自动同步记忆账本 & 新人物
      </Button>

      <div className="space-y-2.5 max-h-[520px] overflow-y-auto pr-1">
        {onSaveWritingWeights && (
          <WritingWeightControl compact chapterNo={chapterNo} value={writingWeights} saving={savingWritingWeights} onSave={onSaveWritingWeights} />
        )}
        {/* Time & Location + Protagonist State */}
        <div className="p-3 rounded-xl bg-panel/70 border border-border space-y-2">
          <div>
            <label className="block text-[11px] font-semibold text-cyber-ink mb-1">
              当前时间与地点
            </label>
            <Input
              size="sm"
              value={ledger.currentTimeLocation}
              onChange={(e) => commitPatch({ currentTimeLocation: e.target.value })}
              placeholder="如：青云宗废丹房 · 酉时傍晚"
              className="px-2.5 bg-surface"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-accent-ink mb-1">
              主角当前状态（境界 / 伤势 / 身份）
            </label>
            <Textarea
              size="sm"
              rows={2}
              value={ledger.protagonistState}
              onChange={(e) => commitPatch({ protagonistState: e.target.value })}
              placeholder="如：炼气三层，左手微灼伤，废丹房杂役，刚激活悟性面板"
              className="px-2.5 bg-surface leading-4 resize-none"
            />
          </div>
        </div>

        {/* Inventory */}
        <div className="p-3 rounded-xl bg-panel/70 border border-border space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-success">
              道具 / 资产账本 ({ledger.inventory.length})
            </span>
          </div>
          <div className="flex gap-1.5">
            <Input
              size="xs"
              value={newItem}
              onChange={(e) => setNewItem(e.target.value)}
              onKeyDown={(e) => {
                if (isEnterKey(e)) {
                  e.preventDefault();
                  handleAddInventory();
                }
              }}
              placeholder="新增道具/灵石/功法…"
              className={ADD_INPUT}
            />
            <Button variant="tinted" tone="success" size="xs" onClick={handleAddInventory} aria-label="添加道具" title="添加道具" className="px-2">
              <Plus className="w-3.5 h-3.5" />
            </Button>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {ledger.inventory.length === 0 ? (
              <span className="text-[11px] text-slate-500">暂无登记道具</span>
            ) : (
              ledger.inventory.map((item) => (
                <Badge key={item} size="sm" className="shrink font-normal text-slate-200">
                  {item}
                  <IconButton
                    size="sm"
                    tone="danger"
                    onClick={() =>
                      commitPatch({ inventory: ledger.inventory.filter((x) => x !== item) })
                    }
                    aria-label={`移除 ${item}`}
                    className={REMOVE_BUTTON}
                  >
                    <X className="w-3 h-3" />
                  </IconButton>
                </Badge>
              ))
            )}
          </div>
        </div>

        {/* World Rules */}
        <div className="p-3 rounded-xl bg-panel/70 border border-border space-y-2">
          <span className="block text-[11px] font-semibold text-warning">
            本书世界观死规则（防吃设定）
          </span>
          <div className="flex gap-1.5">
            <Input
              size="xs"
              value={newRule}
              onChange={(e) => setNewRule(e.target.value)}
              onKeyDown={(e) => {
                if (isEnterKey(e)) {
                  e.preventDefault();
                  handleAddRule();
                }
              }}
              placeholder="如：筑基期以下严禁御剑飞行…"
              className={ADD_INPUT}
            />
            <Button variant="tinted" tone="warning" size="xs" onClick={handleAddRule} aria-label="添加规则" title="添加规则" className="px-2">
              <Plus className="w-3.5 h-3.5" />
            </Button>
          </div>
          {ledger.worldRules.length > 0 && (
            <ul className="space-y-1">
              {ledger.worldRules.map((rule, idx) => (
                <li
                  key={`${rule}-${idx}`}
                  className="flex items-start justify-between gap-1.5 text-[11px] text-slate-300 bg-surface/80 border border-border rounded-lg px-2 py-1.5"
                >
                  <span className="leading-relaxed">{rule}</span>
                  <IconButton
                    size="sm"
                    tone="danger"
                    onClick={() =>
                      commitPatch({
                        worldRules: ledger.worldRules.filter((_, i) => i !== idx),
                      })
                    }
                    aria-label="移除这条规则"
                    className={`${REMOVE_BUTTON} shrink-0 mt-0.5`}
                  >
                    <X className="w-3 h-3" />
                  </IconButton>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Irreversible Facts (visible & editable so bad AI extractions can always be removed) */}
        <IrreversibleFactsCard
          facts={ledger.irreversibleFacts ?? []}
          disabled={extracting}
          onChange={(nextFacts) => commitPatch({ irreversibleFacts: nextFacts })}
        />

        {/* Few-Shot Style Sample */}
        <div className="p-3 rounded-xl bg-panel/70 border border-border space-y-1.5">
          <div className="flex items-center justify-between gap-1">
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-cyber-ink">
              <BookOpen className="w-3 h-3" />
              文风参考样板（Few-Shot）
            </span>
            {saving && <Save className="w-3 h-3 text-success animate-pulse" />}
          </div>
          <p className="text-[10px] text-slate-400 leading-relaxed">
            粘贴 1–2 段你喜欢的爆款网文片段，AI 写作时只学它的五感细节与短句节奏，不抄剧情人名。
          </p>
          <Textarea
            size="sm"
            rows={4}
            value={ledger.styleSample}
            onChange={(e) => commitPatch({ styleSample: e.target.value })}
            placeholder="在此粘贴 200–1500 字你喜欢的真人网文或满意章节片段（选填）…"
            className="px-2.5 bg-surface text-[11px] text-slate-200 resize-y"
          />
        </div>

        {/* Chapter Events Timeline */}
        <div className="p-3 rounded-xl bg-panel/70 border border-border space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="block text-[11px] font-semibold text-slate-200">
              前文剧情脉络 ({showAllEvents || ledger.chapterEvents.length <= 6
                ? `共 ${ledger.chapterEvents.length} 章`
                : `最近 6 / 共 ${ledger.chapterEvents.length} 章`})
            </span>
            {ledger.chapterEvents.length > 6 && (
              <button
                type="button"
                onClick={() => setShowAllEvents((prev) => !prev)}
                className="text-[10px] text-cyber-ink hover:underline"
              >
                {showAllEvents ? '收起' : '展开全部'}
              </button>
            )}
          </div>
          {ledger.chapterEvents.length === 0 ? (
            <p className="text-[11px] text-slate-500">
              每写完一章点顶部「自动同步记忆账本」，后续章节自动延续时间线与人物关系。
            </p>
          ) : (
            <div className="space-y-1.5">
              {(showAllEvents ? ledger.chapterEvents : ledger.chapterEvents.slice(-6))
                .slice()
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
                        <span className="text-[10px] text-cyber-ink shrink-0">@{ev.location}</span>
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
