import { Button } from '../ui/Button';
import React, { useState } from 'react';
import { ArrowLeft, Plus, Search, Users, GraduationCap, User, Heart, Sparkles, Lock, Send } from 'lucide-react';
import { StudentNavigationPortal } from '../layout/studentMobile/StudentNavigationPortal';

/**
 * Chat & Doubts — the supplied phone designs (student/mobile/ChatAndDoubts.tsx
 * and DoubtConversationThread.tsx).
 *
 * Design: a search row, then thread rows — initials bubble, name + time,
 * one-line last message, a small kind badge, and an unread count bubble. Tapping
 * a row opens the conversation: a back header, the attached-PYQ card, the
 * student's own bubble on the right, and the teacher's answer card.
 *
 * This component is a RENDERER. The channel list, the membership/role filtering,
 * the search, the unread counts, the messages and the send action all stay in
 * `DoubtChatSystem` — the phone branch just draws them. Nothing here fabricates a
 * thread, an unread count or a "Resolved" state the server did not return.
 */

export interface MobileChatRow {
  id: string;
  title: string;
  subtitle: string;
  lastMessage: string;
  kind: 'teacher' | 'group' | 'classmate' | 'family';
  kindLabel: string;
  unread: number;
  initials: string;
  online: boolean;
}

export interface MobileChatBubble {
  id: string;
  mine: boolean;
  senderName: string;
  text: string;
  at: string;
  failed: boolean;
  attachmentLabel?: string;
}

interface ChatDoubtsMobileProps {
  rows: MobileChatRow[];
  tabs: { id: string; label: string }[];
  tab: string;
  setTab: (id: string) => void;
  query: string;
  setQuery: (value: string) => void;
  myId: string;
  emptyHint: string;
  onOpenRow: (id: string) => void;
  onAdd: () => void;
  addLabel: string;
  openId: string | null;
  openTitle: string | null;
  openSubtitle: string | null;
  openOnline: boolean;
  openMessages: MobileChatBubble[];
  onBack: () => void;
  input: string;
  setInput: (value: string) => void;
  onSend: () => void;
  canSend: boolean;
  typingLabel: string | null;
  syncError: string | null;
  onRetry: () => void;
  readOnlyNote: string | null;
  onAskAi: () => void;
  onOpenGroup: (() => void) | null;
}

const KIND_ICON = {
  teacher: GraduationCap,
  group: Users,
  classmate: User,
  family: Heart,
} as const;

export function ChatDoubtsMobile({
  rows, tabs, tab, setTab, query, setQuery, myId, emptyHint, onOpenRow, onAdd, addLabel,
  openId, openTitle, openSubtitle, openOnline, openMessages, onBack, input, setInput, onSend,
  canSend, typingLabel, syncError, onRetry, readOnlyNote, onAskAi, onOpenGroup,
}: ChatDoubtsMobileProps) {
  const [draftId, setDraftId] = useState<string | null>(null);

  /* ---------------- Conversation ---------------- */
  if (openId) {
    return (
      <StudentNavigationPortal title={openTitle || 'Doubt'} active="chat" hideNav>
        <div className="smp-page flex min-h-0 flex-1 flex-col">
          <div className="flex items-center gap-2">
            <Button type="button" variant="ghost" className="smp-iconbtn smp-iconbtn--outline" aria-label="Back to chats" onClick={onBack}>
              <ArrowLeft size={15} aria-hidden="true" />
            </Button>
            <div className="min-w-0">
              <h1 className="truncate text-sm font-bold text-smp-ink">{openTitle}</h1>
              <p className="truncate text-xs text-smp-ink3">
                {openOnline ? 'Online · ' : ''}{openSubtitle || 'Doubt thread'}
              </p>
            </div>
          </div>

          {syncError && (
            <div role="alert" className="smp-card smp-card--tight flex items-start justify-between gap-2 text-xs text-smp-red">
              <span>{syncError}</span>
              <Button type="button" variant="ghost" className="shrink-0" onClick={onRetry}>Retry</Button>
            </div>
          )}

          <div className="flex-1 space-y-2 overflow-y-auto pb-2" aria-label="Conversation">
            {openMessages.length === 0 && (
              <p className="smp-card smp-card--pad text-center text-xs text-smp-ink3">
                No messages yet — ask your doubt below.
              </p>
            )}
            {openMessages.map((message) => (
              <div key={message.id} className={message.mine ? 'flex justify-end' : 'flex justify-start'}>
                <div
                  className={`max-w-[85%] rounded-2xl p-3 text-xs leading-relaxed ${
                    message.mine
                      ? 'bg-smp-brand text-white'
                      : 'border border-smp-line bg-smp-card text-smp-ink2'
                  }`}
                >
                  {!message.mine && (
                    <p className="mb-0.5 text-xs font-bold text-smp-brand">{message.senderName}</p>
                  )}
                  {message.attachmentLabel && (
                    <p className={`mb-1 rounded-lg px-2 py-1 text-xs font-bold ${message.mine ? 'bg-white/15' : 'bg-smp-brand-tint text-smp-brand'}`}>
                      {message.attachmentLabel}
                    </p>
                  )}
                  <p className="whitespace-pre-wrap break-words">{message.text}</p>
                  <p className={`mt-1 text-xs ${message.mine ? 'text-white/70' : 'text-smp-ink4'}`}>
                    {message.at}
                    {message.failed ? ' · not sent' : ''}
                  </p>
                </div>
              </div>
            ))}
            {typingLabel && <p className="text-xs text-smp-ink3">{typingLabel}</p>}
          </div>

          {readOnlyNote ? (
            <p className="smp-note">{readOnlyNote}</p>
          ) : (
            <div className="sticky bottom-0 flex items-end gap-1.5 border-t border-smp-line bg-smp-canvas pt-2">
              <textarea
                aria-label="Message"
                className="smp-textarea min-h-[42px] flex-1"
                rows={1}
                value={input}
                onChange={(event) => setInput(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' && !event.shiftKey) {
                    event.preventDefault();
                    if (canSend) onSend();
                  }
                }}
                placeholder="Type your doubt…"
              />
              <Button type="button" variant="primary" className="smp-btn smp-btn--primary shrink-0" aria-label="Send message" disabled={!canSend} onClick={onSend}>
                <Send size={13} aria-hidden="true" />
              </Button>
            </div>
          )}

          <div className="flex flex-wrap gap-1.5">
            <Button type="button" variant="secondary" className="smp-btn smp-btn--outline" onClick={onAskAi}>
              <Sparkles size={12} aria-hidden="true" /> Ask AI first
            </Button>
            {onOpenGroup && (
              <Button type="button" variant="secondary" className="smp-btn smp-btn--outline" onClick={onOpenGroup}>
                <Users size={12} aria-hidden="true" /> Group tools
              </Button>
            )}
          </div>
        </div>
      </StudentNavigationPortal>
    );
  }

  /* ---------------- List ---------------- */
  return (
    <StudentNavigationPortal title="Chat & Doubts" active="chat">
      <div className="smp-page">
        <div className="smp-stack flex flex-col">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="smp-eyebrow text-smp-brand">Chat &amp; doubts</p>
              <h1 className="mt-0.5 text-lg font-extrabold text-smp-ink">
                Doubts answered by real teachers
              </h1>
              <p className="mt-0.5 text-xs text-smp-ink3">ID: {myId}</p>
            </div>
            <Button type="button" variant="primary" className="smp-btn smp-btn--primary shrink-0" onClick={onAdd}>
              <Plus size={13} aria-hidden="true" /> {addLabel}
            </Button>
          </div>

          <label className="relative block">
            <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-smp-ink4" aria-hidden="true" />
            <input
              aria-label="Search chats"
              className="smp-input pl-8"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search teachers, doubts, groups…"
            />
          </label>

          <div className="smp-tabs overflow-x-auto" aria-label="Chat categories">
            {tabs.map((row) => (
              <Button
                key={row.id}
                type="button"
                variant="ghost"
                className="smp-tab shrink-0"
                aria-pressed={tab === row.id}
                onClick={() => setTab(row.id)}
              >
                {row.label}
              </Button>
            ))}
          </div>

          {rows.length === 0 ? (
            <p className="smp-card smp-card--pad text-center text-xs text-smp-ink3">{emptyHint}</p>
          ) : (
            <div className="space-y-1.5">
              {rows.map((row) => {
                const Icon = KIND_ICON[row.kind];
                const open = draftId === row.id;
                return (
                  <div key={row.id} className="smp-card smp-card--pad">
                    <div className="flex items-start gap-2.5">
                      <span className="relative grid h-10 w-10 shrink-0 place-items-center rounded-full bg-smp-brand-tint text-xs font-bold text-smp-brand" aria-hidden="true">
                        {row.initials}
                        {row.online && <span className="absolute test-online-dot" aria-hidden="true" />}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <p className="truncate text-xs font-bold text-smp-ink">{row.title}</p>
                          <span className="shrink-0 text-xs text-smp-ink4">{row.subtitle}</span>
                        </div>
                        <p className="mt-0.5 truncate text-xs text-smp-ink3">{row.lastMessage}</p>
                        <div className="mt-1.5 flex items-center justify-between gap-2">
                          <span className="smp-pill smp-pill--brand">
                            <Icon size={10} aria-hidden="true" /> {row.kindLabel}
                          </span>
                          {row.unread > 0 && (
                            <span className="grid h-5 min-w-5 place-items-center rounded-full bg-smp-brand px-1 text-xs font-bold text-white" aria-label={`${row.unread} unread`}>
                              {row.unread}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                    <Button
                      type="button"
                      variant="secondary"
                      className="smp-btn smp-btn--sm mt-2 w-full"
                      onClick={() => { setDraftId(row.id); onOpenRow(row.id); }}
                    >
                      Open doubt <ArrowLeft size={11} className="rotate-180" aria-hidden="true" />
                    </Button>
                  </div>
                );
              })}
            </div>
          )}

          <p className="smp-note">
            A thread appears here only after a teacher or group member has been added — an empty
            list means no one is linked yet, not a broken chat.
          </p>
        </div>
      </div>
    </StudentNavigationPortal>
  );
}

export default ChatDoubtsMobile;
