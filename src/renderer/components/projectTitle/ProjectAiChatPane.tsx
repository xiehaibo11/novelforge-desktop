// 作品设定 AI 流式对话主面板（纯展示组件：不直接接收或调用 desktopApi，零跨视图私有目录导入）。
import { useState, type ReactElement } from 'react';
import { Send, Square } from 'lucide-react';
import type { DeconstructedBook, SkillSettingsConfig } from '@shared/types';
import { SkillEditorModal } from '../SkillEditorModal';
import { ChatMessageList } from './ChatMessageList';
import { ChatTopToolbar } from './ChatTopToolbar';
import { QUICK_TOOL_PILLS } from './constants';
import type { ProjectChatController } from './useProjectChat';

export interface ProjectAiChatPaneProps {
  readonly chat: ProjectChatController;
  readonly skillSettings?: SkillSettingsConfig;
  readonly deconstructedBooks: readonly DeconstructedBook[];
  readonly hasWrittenChapters: boolean;
  readonly onJumpToFusion: () => void;
  readonly onJumpToSettings?: () => void;
  readonly onNotify: (message: string, level?: 'success' | 'info' | 'error') => void;
}

export function ProjectAiChatPane({
  chat,
  skillSettings,
  deconstructedBooks,
  hasWrittenChapters,
  onJumpToFusion,
  onJumpToSettings,
  onNotify,
}: ProjectAiChatPaneProps): ReactElement {
  const [createSkillOpen, setCreateSkillOpen] = useState<boolean>(false);

  const creationMode = chat.session?.creationMode ?? 'original';
  const derivativeSubMode = chat.session?.derivativeSubMode ?? 'fusion-remix';
  const referenceBookIds = chat.session?.referenceBookIds ?? [];
  const referenceSnippet = chat.session?.referenceSnippet ?? '';
  const pinnedSkillIds = chat.session?.pinnedSkillIds ?? [];
  const messages = chat.session?.messages ?? [];

  return (
    <section className="bg-surface border border-border rounded-2xl p-4 sm:p-5 flex flex-col h-[calc(100vh-190px)] min-h-[600px]">
      <ChatTopToolbar
        creationMode={creationMode}
        derivativeSubMode={derivativeSubMode}
        referenceBookIds={referenceBookIds}
        referenceSnippet={referenceSnippet}
        pinnedSkillIds={pinnedSkillIds}
        deconstructedBooks={deconstructedBooks}
        skillSettings={skillSettings}
        hasMessages={messages.length > 0}
        onSetCreationMode={(m) => void chat.handleSetCreationMode(m)}
        onSetDerivativeSubMode={(sub) => void chat.handleSetDerivativeSubMode(sub)}
        onToggleReferenceBook={(id) => void chat.handleToggleReferenceBook(id)}
        onSetReferenceSnippet={chat.handleSetReferenceSnippet}
        onBlurReferenceSnippet={() => void chat.handleBlurReferenceSnippet()}
        onTogglePinnedSkill={(id) => void chat.handleTogglePinnedSkill(id)}
        onOpenCreateSkillModal={() => setCreateSkillOpen(true)}
        onJumpToSettings={onJumpToSettings}
        onJumpToFusion={onJumpToFusion}
        onClearChat={() => void chat.handleClearSession()}
      />

      <ChatMessageList chat={chat} hasWrittenChapters={hasWrittenChapters} />

      <div className="pt-2.5 border-t border-border/80 space-y-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {QUICK_TOOL_PILLS.map((pill) => (
            <button
              key={pill.label}
              type="button"
              disabled={chat.isStreaming}
              onClick={() => void chat.handleSendMessage(pill.prompt)}
              className="px-2.5 py-1 rounded-lg text-[11px] font-medium bg-panel hover:bg-canvas text-slate-300 border border-border disabled:opacity-45"
            >
              {pill.label}
            </button>
          ))}
        </div>

        <div className="flex items-end gap-2">
          <textarea
            rows={2}
            value={chat.input}
            onChange={(e) => chat.setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                void chat.handleSendMessage();
              }
            }}
            placeholder={
              creationMode === 'derivative'
                ? '输入二创想法（如：把对标书的修仙宗门换成赛博勘误局，起名查重并生成新书卡；或说“把这套写法存为我的技能”）…'
                : '输入你的脑洞、题材偏好或指令（如：想写底层杂役靠挑错外挂逆袭，帮我起名查重并搭金手指；回车发送）…'
            }
            className="flex-1 min-w-0 px-3.5 py-2 rounded-xl bg-panel border border-border text-xs leading-relaxed text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-accent/70 resize-none"
          />
          {chat.isStreaming ? (
            <button
              type="button"
              onClick={() => void chat.handleAbortStream()}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-semibold bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 border border-rose-500/45 shrink-0"
            >
              <Square className="w-3.5 h-3.5 fill-current" />
              停止
            </button>
          ) : (
            <button
              type="button"
              disabled={!chat.input.trim()}
              onClick={() => void chat.handleSendMessage()}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-semibold bg-accent hover:bg-orange-500 text-white disabled:opacity-45 shrink-0"
            >
              <Send className="w-3.5 h-3.5" />
              发送
            </button>
          )}
        </div>
      </div>

      {createSkillOpen && (
        <SkillEditorModal
          initialSkill={null}
          onSave={chat.handleCreateAndPinCustomSkill}
          onClose={() => setCreateSkillOpen(false)}
          onNotify={onNotify}
        />
      )}
    </section>
  );
}
