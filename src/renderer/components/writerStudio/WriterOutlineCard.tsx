import type { ReactElement } from 'react';
import { SceneBeatsPanel } from './SceneBeatsPanel';
import type { WriterStudioAll } from './writerStudioTypes';

export type WriterOutlineCardProps = Pick<WriterStudioAll, 'project' | 'draftHook' | 'setDraftHook' | 'draftConflict' | 'setDraftConflict' | 'draftPayoff' | 'setDraftPayoff' | 'draftMeme' | 'setDraftMeme' | 'draftSceneBeats' | 'setDraftSceneBeats' | 'premiseDraft' | 'setPremiseDraft' | 'savingPremise' | 'autoPlanBeats' | 'setAutoPlanBeats' | 'planningBeats' | 'savingChapter' | 'generatingMode' | 'handlePlanSceneBeats' | 'handleSaveOpeningPremise'>;

export function WriterOutlineCard({ project, draftHook, setDraftHook, draftConflict, setDraftConflict, draftPayoff, setDraftPayoff, draftMeme, setDraftMeme, draftSceneBeats, setDraftSceneBeats, premiseDraft, setPremiseDraft, savingPremise, autoPlanBeats, setAutoPlanBeats, planningBeats, savingChapter, generatingMode, handlePlanSceneBeats, handleSaveOpeningPremise }: WriterOutlineCardProps): ReactElement {
  return (
    <div className="p-3.5 rounded-xl bg-panel/60 border border-border grid grid-cols-1 md:grid-cols-2 gap-2.5 text-xs shrink-0">
      <div className="md:col-span-2 p-2.5 rounded-lg bg-surface/80 border border-border/80 space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <label className="text-[11px] font-semibold text-slate-200">
            全书开篇前提与世界背景
            <span className="ml-1.5 font-normal text-slate-400">
              （第 1 章开篇将自动自然交代主角来历、世界规矩与冲突因果）
            </span>
          </label>
          {premiseDraft.trim() !== project.premise.trim() && (
            <button
              type="button"
              onClick={() => void handleSaveOpeningPremise()}
              disabled={savingPremise}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-accent/15 hover:bg-accent/25 text-accent border border-accent/40 text-[11px] font-semibold shrink-0"
            >
              {savingPremise ? '保存中…' : '保存前提'}
            </button>
          )}
        </div>
        <textarea
          rows={2}
          value={premiseDraft}
          onChange={(e) => setPremiseDraft(e.target.value)}
          placeholder="填写主角身世处境、世界底层规则与故事开局前提（例如：主角因何沦落于此、所处宗门/行业有哪些残酷规矩、为何会触发后续金手指）…"
          className="w-full px-2.5 py-1.5 rounded-lg bg-panel border border-border text-xs text-slate-200 placeholder:text-slate-500 focus:outline-none focus:border-cyber/60 resize-none leading-relaxed"
        />
      </div>
      <div>
        <label className="block text-[11px] font-semibold text-cyber mb-1">开篇钩子 Hook</label>
        <input
          type="text"
          value={draftHook}
          onChange={(e) => setDraftHook(e.target.value)}
          placeholder="300字内切入冲突的开局画面…"
          className="w-full px-2.5 py-1.5 rounded-lg bg-surface border border-border text-slate-200 focus:outline-none focus:border-cyber/60"
        />
      </div>
      <div>
        <label className="block text-[11px] font-semibold text-amber-300 mb-1">核心冲突</label>
        <input
          type="text"
          value={draftConflict}
          onChange={(e) => setDraftConflict(e.target.value)}
          placeholder="反派施压或生死/利益矛盾…"
          className="w-full px-2.5 py-1.5 rounded-lg bg-surface border border-border text-slate-200 focus:outline-none focus:border-cyber/60"
        />
      </div>
      <div>
        <label className="block text-[11px] font-semibold text-emerald-300 mb-1">高燃爽点 / 破局</label>
        <input
          type="text"
          value={draftPayoff}
          onChange={(e) => setDraftPayoff(e.target.value)}
          placeholder="主角如何反杀、打脸或获利…"
          className="w-full px-2.5 py-1.5 rounded-lg bg-surface border border-border text-slate-200 focus:outline-none focus:border-cyber/60"
        />
      </div>
      <div>
        <label className="block text-[11px] font-semibold text-accent mb-1">预埋爆梗台词</label>
        <input
          type="text"
          value={draftMeme}
          onChange={(e) => setDraftMeme(e.target.value)}
          placeholder="本章最具记忆点的一句吐槽/金句…"
          className="w-full px-2.5 py-1.5 rounded-lg bg-surface border border-border text-slate-200 focus:outline-none focus:border-accent/60"
        />
      </div>

      <SceneBeatsPanel
        beats={draftSceneBeats}
        autoPlanBeats={autoPlanBeats}
        planning={planningBeats}
        disabled={generatingMode !== null || savingChapter}
        onToggleAutoPlan={setAutoPlanBeats}
        onPlanBeats={() => void handlePlanSceneBeats()}
        onChangeBeats={setDraftSceneBeats}
        onClearBeats={() => setDraftSceneBeats([])}
      />
    </div>
  );
}
