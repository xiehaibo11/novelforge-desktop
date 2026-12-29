// 作品设定对话消息流列表：完整呈现空态引导、加载态、错误重试态、历史气泡、实时流式气泡与追问胶囊（纯展示组件）。
import { useEffect, useRef, type ReactElement } from 'react';
import { AlertCircle, Bot, GraduationCap, Loader2, RefreshCw, User } from 'lucide-react';
import { ChatInteractiveCards } from './ChatInteractiveCards';
import { ChatOnboardingCards } from './ChatOnboardingCards';
import type { ProjectChatController } from './useProjectChat';

export interface ChatMessageListProps {
  readonly chat: ProjectChatController;
  readonly hasWrittenChapters: boolean;
}

export function ChatMessageList({
  chat,
  hasWrittenChapters,
}: ChatMessageListProps): ReactElement {
  const scrollEndRef = useRef<HTMLDivElement | null>(null);
  const creationMode = chat.session?.creationMode ?? 'original';
  const derivativeSubMode = chat.session?.derivativeSubMode ?? 'fusion-remix';
  const referenceBookIds = chat.session?.referenceBookIds ?? [];
  const messages = chat.session?.messages ?? [];
  const lastAssistant = [...messages].reverse().find((m) => m.role === 'assistant');
  const activeSuggestions =
    chat.streamingSuggestions.length > 0
      ? chat.streamingSuggestions
      : (lastAssistant?.suggestions ?? []);

  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages.length, chat.streamingText, chat.streamingTools.length, chat.streamingCards.length]);

  if (chat.loadingSession) {
    return (
      <div className="flex-1 flex items-center justify-center gap-2 text-xs text-slate-400">
        <Loader2 className="w-4 h-4 animate-spin text-accent" />
        正在载入本书立项会话…
      </div>
    );
  }

  if (chat.sessionError) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center gap-3 p-6 text-center">
        <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-300">
          <AlertCircle className="w-4 h-4" />
          载入本书立项对话失败：{chat.sessionError}
        </div>
        <button
          type="button"
          onClick={() => void chat.reloadSession()}
          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-panel hover:bg-canvas text-slate-200 border border-border"
        >
          <RefreshCw className="w-3.5 h-3.5 text-cyber" />
          重试载入会话
        </button>
      </div>
    );
  }

  return (
    <div className="flex-1 min-h-0 overflow-y-auto py-3 pr-1 flex flex-col gap-3.5">
      {messages.length === 0 && !chat.isStreaming ? (
        <ChatOnboardingCards
          creationMode={creationMode}
          derivativeSubMode={derivativeSubMode}
          referenceCount={referenceBookIds.length}
          onSelectMode={(m) => void chat.handleSetCreationMode(m)}
          onQuickPrompt={(prompt) => void chat.handleSendMessage(prompt)}
        />
      ) : (
        <>
          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex gap-2.5 ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              {msg.role === 'assistant' && (
                <div className="w-7 h-7 rounded-lg bg-accent/15 border border-accent/35 flex items-center justify-center shrink-0 mt-0.5">
                  <Bot className="w-4 h-4 text-accent" />
                </div>
              )}
              <div
                className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 space-y-2 text-xs leading-relaxed ${
                  msg.role === 'user'
                    ? 'bg-accent text-white rounded-tr-sm'
                    : 'bg-panel border border-border text-slate-100 rounded-tl-sm'
                }`}
              >
                {msg.loadedSkills && msg.loadedSkills.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1 pb-1 border-b border-border/60 text-[10px] text-slate-400">
                    <GraduationCap className="w-3 h-3 text-cyber shrink-0" />
                    <span>已加载技能：</span>
                    {msg.loadedSkills.slice(0, 5).map((sk) => (
                      <span key={sk.id} className="px-1.5 py-0.5 rounded bg-surface text-cyber border border-border">
                        {sk.isCustom ? '★ ' : ''}{sk.title}
                      </span>
                    ))}
                  </div>
                )}
                <div className="whitespace-pre-wrap break-words">{msg.content}</div>
                {msg.role === 'assistant' && (
                  <ChatInteractiveCards
                    toolTraces={msg.toolTraces}
                    cards={msg.cards}
                    selectedReferenceIds={referenceBookIds}
                    hasWrittenChapters={hasWrittenChapters}
                    applyingProposal={chat.applyingProposal}
                    onPickTitle={chat.handlePickTitleCandidate}
                    onToggleReferenceBook={(id) => void chat.handleToggleReferenceBook(id)}
                    onPreviewProposal={chat.handleFillDraftFromProposal}
                    onCommitProposal={(p, act, jump) => void chat.handleCommitProposal(p, act, jump)}
                  />
                )}
              </div>
              {msg.role === 'user' && (
                <div className="w-7 h-7 rounded-lg bg-panel border border-border flex items-center justify-center shrink-0 mt-0.5">
                  <User className="w-3.5 h-3.5 text-slate-300" />
                </div>
              )}
            </div>
          ))}

          {chat.isStreaming && (
            <div className="flex gap-2.5 justify-start">
              <div className="w-7 h-7 rounded-lg bg-accent/15 border border-accent/35 flex items-center justify-center shrink-0 mt-0.5">
                <Bot className="w-4 h-4 text-accent animate-pulse" />
              </div>
              <div className="max-w-[88%] rounded-2xl rounded-tl-sm px-3.5 py-2.5 bg-panel border border-accent/40 text-slate-100 space-y-2 text-xs leading-relaxed">
                {chat.streamingSkills.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1 pb-1 border-b border-border/60 text-[10px] text-slate-400">
                    <GraduationCap className="w-3 h-3 text-cyber shrink-0" />
                    <span>动态加载技能：</span>
                    {chat.streamingSkills.slice(0, 5).map((sk) => (
                      <span key={sk.id} className="px-1.5 py-0.5 rounded bg-surface text-cyber border border-border">
                        {sk.title}
                      </span>
                    ))}
                  </div>
                )}
                {chat.streamingText ? (
                  <div className="whitespace-pre-wrap break-words">
                    {chat.streamingText}
                    <span className="inline-block w-1.5 h-3.5 ml-0.5 bg-accent align-middle animate-pulse" />
                  </div>
                ) : (
                  <div className="flex items-center gap-2 text-slate-400">
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-accent" />
                    <span>{chat.streamStatus || '正在流式生成…'}</span>
                  </div>
                )}
                <ChatInteractiveCards
                  toolTraces={chat.streamingTools}
                  cards={chat.streamingCards}
                  selectedReferenceIds={referenceBookIds}
                  hasWrittenChapters={hasWrittenChapters}
                  applyingProposal={chat.applyingProposal}
                  onPickTitle={chat.handlePickTitleCandidate}
                  onToggleReferenceBook={(id) => void chat.handleToggleReferenceBook(id)}
                  onPreviewProposal={chat.handleFillDraftFromProposal}
                  onCommitProposal={(p, act, jump) => void chat.handleCommitProposal(p, act, jump)}
                />
              </div>
            </div>
          )}

          {!chat.isStreaming && activeSuggestions.length > 0 && (
            <div className="pl-9 flex flex-wrap gap-1.5">
              {activeSuggestions.map((sug) => (
                <button
                  key={sug}
                  type="button"
                  onClick={() => void chat.handleSendMessage(sug)}
                  className="px-2.5 py-1 rounded-full text-[11px] bg-panel hover:bg-canvas text-slate-300 hover:text-accent border border-border hover:border-accent/50 transition-colors"
                >
                  {sug} →
                </button>
              ))}
            </div>
          )}
        </>
      )}

      {chat.sendError && !chat.isStreaming && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="text-rose-200 flex items-center gap-1.5">
            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
            发送未成功：{chat.sendError.message}
          </span>
          <button
            type="button"
            onClick={() => void chat.handleSendMessage(chat.sendError?.retryPrompt)}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg font-semibold bg-surface hover:bg-panel text-slate-100 border border-border"
          >
            <RefreshCw className="w-3 h-3 text-cyber" />
            重试发送
          </button>
        </div>
      )}
      <div ref={scrollEndRef} />
    </div>
  );
}
