// 作品设定 AI 流式对话主面板（纯展示组件：不直接接收或调用 desktopApi，零跨视图私有目录导入）。
import { useState, type ReactElement } from 'react';
import { Send, Square } from 'lucide-react';
import type { DeconstructedBook, SkillSettingsConfig } from '@shared/types';
import { SkillEditorModal } from '../SkillEditorModal';
import { Button } from '../ui/Button';
import { cn } from '../ui/cn';
import { isEnterKey } from '../ui/keyboard';
import { Textarea } from '../ui/Textarea';
import { ChatMessageList } from './ChatMessageList';
import { ChatTopToolbar } from './ChatTopToolbar';
import { QUICK_TOOL_PILLS } from './constants';
import type { ProjectChatController } from './useProjectChat';

export interface ProjectAiChatPaneProps {
  readonly chat: ProjectChatController;
  readonly stretchToSibling?: boolean;
  readonly selectedTitle?: string;
  readonly skillSettings?: SkillSettingsConfig;
  readonly deconstructedBooks: readonly DeconstructedBook[];
  readonly hasWrittenChapters: boolean;
  readonly onJumpToFusion: () => void;
  readonly onJumpToSettings?: () => void;
  readonly onNotify: (message: string, level?: 'success' | 'info' | 'error') => void;
}

export function ProjectAiChatPane({
  chat,
  stretchToSibling = false,
  selectedTitle = '',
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
    <section
      className={cn(
        'bg-surface border border-border rounded-2xl p-4 sm:p-5 flex flex-col',
        stretchToSibling
          ? 'h-[calc(100vh-190px)] min-h-[600px] xl:h-auto xl:min-h-0 xl:absolute xl:inset-0'
          : 'h-[calc(100vh-190px)] min-h-[600px]',
      )}
    >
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

      <ChatMessageList chat={chat} selectedTitle={selectedTitle} hasWrittenChapters={hasWrittenChapters} />

      <div className="pt-2.5 border-t border-border/80 space-y-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {QUICK_TOOL_PILLS.map((pill) => {
            const cleanSelected = selectedTitle.trim();
            const prompt =
              pill.label.includes('完整作品立项卡') && cleanSelected && !cleanSelected.includes('未命名')
                ? `就定书名 ${cleanSelected}，${pill.prompt}`
                : pill.prompt;
            return (
              <Button
                key={pill.label}
                size="xs"
                disabled={chat.isStreaming}
                onClick={() => void chat.handleSendMessage(prompt)}
                className="text-slate-300"
              >
                {pill.label}
              </Button>
            );
          })}
        </div>

        <div className="flex items-end gap-2">
          <Textarea
            size="sm"
            rows={2}
            aria-label="给 AI 立项导师的消息"
            value={chat.input}
            onChange={(e) => chat.setInput(e.target.value)}
            onKeyDown={(e) => {
              if (isEnterKey(e) && !e.shiftKey) {
                e.preventDefault();
                void chat.handleSendMessage();
              }
            }}
            placeholder={
              creationMode === 'derivative'
                ? '输入二创想法（如：把对标书的修仙宗门换成赛博勘误局，起名查重并生成新书卡；或说“把这套写法存为我的技能”）…'
                : '输入你的脑洞、题材偏好或指令（如：想写底层杂役靠挑错外挂逆袭，帮我起名查重并搭金手指；回车发送）…'
            }
            className="flex-1 min-w-0 px-3.5 py-2 rounded-xl resize-none"
          />
          {chat.isStreaming ? (
            <Button variant="danger" size="md" onClick={() => void chat.handleAbortStream()} className="px-4 py-2.5 shrink-0">
              <Square className="w-3.5 h-3.5 fill-current" />
              停止
            </Button>
          ) : (
            <Button
              variant="primary"
              size="md"
              disabled={!chat.input.trim()}
              onClick={() => void chat.handleSendMessage()}
              className="px-4 py-2.5 shrink-0"
            >
              <Send className="w-3.5 h-3.5" />
              发送
            </Button>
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
