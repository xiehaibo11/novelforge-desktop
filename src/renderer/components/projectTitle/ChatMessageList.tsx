// 作品设定对话消息流列表：完整呈现空态引导、加载态、错误重试态、历史气泡、实时流式气泡与追问胶囊（纯展示组件）。
import { useEffect, useMemo, useRef, type ReactElement } from 'react';
import { AlertCircle, Bot, GraduationCap, RefreshCw, User } from 'lucide-react';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { cn } from '../ui/cn';
import { Spinner } from '../ui/Spinner';
import { ChatInteractiveCards } from './ChatInteractiveCards';
import { ChatOnboardingCards } from './ChatOnboardingCards';
import type { ProjectChatController } from './useProjectChat';

// 气泡里的技能小标签：名字可能很长，允许被挤短
const SKILL_BADGE_CLASS = 'shrink font-normal text-cyber-ink';

export interface ChatMessageListProps {
  readonly chat: ProjectChatController;
  readonly selectedTitle?: string;
  readonly hasWrittenChapters: boolean;
}

export function ChatMessageList({
  chat,
  selectedTitle,
  hasWrittenChapters,
}: ChatMessageListProps): ReactElement {
  const scrollEndRef = useRef<HTMLDivElement | null>(null);
  const creationMode = chat.session?.creationMode ?? 'original';
  const derivativeSubMode = chat.session?.derivativeSubMode ?? 'fusion-remix';
  const referenceBookIds = chat.session?.referenceBookIds ?? [];
  const messages = chat.session?.messages ?? [];
  const lastAssistant = useMemo(() => {
    for (let i = messages.length - 1; i >= 0; i -= 1) {
      if (messages[i].role === 'assistant') return messages[i];
    }
    return undefined;
  }, [messages]);
  const activeSuggestions =
    chat.streamingSuggestions.length > 0
      ? chat.streamingSuggestions
      : (lastAssistant?.suggestions ?? []);

  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      const list = scrollEndRef.current?.parentElement;
      if (list && list.clientHeight > 0) list.scrollTop = list.scrollHeight;
    });
    return () => cancelAnimationFrame(frame);
  }, [messages.length, chat.streamingText, chat.streamingTools.length, chat.streamingCards.length]);

  if (chat.loadingSession) {
    return (
      <div className="flex-1 flex items-center justify-center gap-2 text-xs text-slate-400">
        <Spinner className="w-4 h-4 text-accent-ink" />
        正在载入本书立项会话…
      </div>
    );
  }

  if (chat.sessionError) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center gap-3 p-6 text-center">
        <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-danger">
          <AlertCircle className="w-4 h-4" />
          载入本书立项对话失败：{chat.sessionError}
        </div>
        <Button onClick={() => void chat.reloadSession()} className="px-3.5 font-semibold">
          <RefreshCw className="w-3.5 h-3.5 text-cyber-ink" />
          重试载入会话
        </Button>
      </div>
    );
  }

  return (
    <div data-nf-streaming={chat.isStreaming} className="flex-1 min-h-0 overflow-y-auto py-3 pr-1 flex flex-col gap-3.5">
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
              className={cn('flex gap-2.5', msg.role === 'user' ? 'justify-end' : 'justify-start')}
            >
              {msg.role === 'assistant' && (
                <div className="w-7 h-7 rounded-lg bg-accent/15 border border-accent/35 flex items-center justify-center shrink-0 mt-0.5">
                  <Bot className="w-4 h-4 text-accent-ink" />
                </div>
              )}
              <div
                className={cn(
                  'max-w-[88%] rounded-2xl px-3.5 py-2.5 space-y-2 text-xs leading-relaxed',
                  msg.role === 'user' ? 'bg-accent text-white rounded-tr-sm' : 'bg-panel border border-border text-slate-100 rounded-tl-sm',
                )}
              >
                {msg.loadedSkills && msg.loadedSkills.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1 pb-1 border-b border-border/60 text-[10px] text-slate-400">
                    <GraduationCap className="w-3 h-3 text-cyber-ink shrink-0" />
                    <span>已加载技能：</span>
                    {msg.loadedSkills.slice(0, 5).map((sk) => (
                      <Badge key={sk.id} className={SKILL_BADGE_CLASS}>
                        {sk.isCustom ? '★ ' : ''}{sk.title}
                      </Badge>
                    ))}
                  </div>
                )}
                <div className="whitespace-pre-wrap break-words">{msg.content}</div>
                {msg.role === 'assistant' && (
                  <ChatInteractiveCards
                    toolTraces={msg.toolTraces}
                    cards={msg.cards}
                    selectedReferenceIds={referenceBookIds}
                    selectedTitle={selectedTitle}
                    isStreaming={chat.isStreaming}
                    hasWrittenChapters={hasWrittenChapters}
                    applyingProposal={chat.applyingProposal}
                    onPickTitle={chat.handlePickTitleCandidate}
                    onPickAndPropose={(title, report) => {
                      chat.handlePickTitleCandidate(title, report);
                      void chat.handleSendMessage(
                        `就定书名 ${title}，请把我们讨论的方案整合成完整作品设定提案卡（含核心角色卡与黄金三章细纲），方便我一键进入写作工坊。`,
                      );
                    }}
                    onToggleReferenceBook={(id) => void chat.handleToggleReferenceBook(id)}
                    onPreviewProposal={chat.handleFillDraftFromProposal}
                    onRefineProposal={(p) =>
                      void chat.handleSendMessage(
                        `请保留书名 ${p.title}，针对以下同质化与低质预警升级设定并重新输出完整立项提案卡：${(p.homogenizationWarnings ?? []).join('；')}。`,
                      )
                    }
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
                <Bot className="w-4 h-4 text-accent-ink animate-pulse" />
              </div>
              <div className="max-w-[88%] rounded-2xl rounded-tl-sm px-3.5 py-2.5 bg-panel border border-accent/40 text-slate-100 space-y-2 text-xs leading-relaxed">
                {chat.streamingSkills.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1 pb-1 border-b border-border/60 text-[10px] text-slate-400">
                    <GraduationCap className="w-3 h-3 text-cyber-ink shrink-0" />
                    <span>动态加载技能：</span>
                    {chat.streamingSkills.slice(0, 5).map((sk) => (
                      <Badge key={sk.id} className={SKILL_BADGE_CLASS}>
                        {sk.title}
                      </Badge>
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
                    <Spinner className="text-accent-ink" />
                    <span>{chat.streamStatus || '正在流式生成…'}</span>
                  </div>
                )}
                <ChatInteractiveCards
                  toolTraces={chat.streamingTools}
                  cards={chat.streamingCards}
                  selectedReferenceIds={referenceBookIds}
                  selectedTitle={selectedTitle}
                  isStreaming={chat.isStreaming}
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
                <Button
                  key={sug}
                  size="xs"
                  onClick={() => void chat.handleSendMessage(sug)}
                  className="rounded-full font-normal text-slate-300 hover:text-accent-ink hover:border-accent/50"
                >
                  {sug} →
                </Button>
              ))}
            </div>
          )}
        </>
      )}

      {chat.sendError && !chat.isStreaming && (
        <div className="rounded-xl border border-danger/40 bg-danger/10 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="text-danger flex items-center gap-1.5">
            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
            发送未成功：{chat.sendError.message}
          </span>
          <Button
            size="xs"
            onClick={() => void chat.handleSendMessage(chat.sendError?.retryPrompt)}
            className="gap-1 text-xs font-semibold bg-surface hover:bg-panel text-slate-100"
          >
            <RefreshCw className="w-3 h-3 text-cyber-ink" />
            重试发送
          </Button>
        </div>
      )}
      <div ref={scrollEndRef} />
    </div>
  );
}
