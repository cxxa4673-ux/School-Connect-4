import React, { useMemo, useState } from 'react';
import { useIsMobileViewport } from '../mobile/useIsMobileViewport';
import { roleToMobileTone, MobileShell, DesktopShell, MobileCard, MobileRowCard, MobileButton, MobileBadge, MobileInput, MobileTextArea, MobilePillStrip, MobileSectionTitle, MOBILE_TONES } from '../mobile/MobileLayout';
import { useEscapeClose } from '../../lib/useEscapeClose';
// Shared button vocabulary: five colour variants, one geometry (issue 3).
import { Button } from '../ui/Button';
import { Chip } from '../ui/Chip';
import { useStudy } from '../../context/StudyContext';
import { useApp } from '../../context/AppContext';
import type { ForumThread } from '../../types';
import { timeAgo, type ForumSort } from '../../lib/studyKit';
import {
  countThreadsByCategory,
  filterAndSortForumThreads,
  FORUM_CATEGORIES,
  MAX_FORUM_CHAT_PREVIEW_CHARS,
  MIN_FORUM_TITLE_LENGTH,
  useForumSearch,
} from '../../features/forum';
import {
  MessagesSquare,
  Plus,
  ArrowBigUp,
  MessageSquare,
  Eye,
  Pin,
  Trash2,
  CheckCircle2,
  Sparkles,
  Search,
  X,
  CornerDownLeft,
  Tag,
} from 'lucide-react';
import { clickableProps } from '../../lib/a11yClickable';

/**
 * Discussion Forum — threaded, searchable, persistent.
 *
 * This did not exist before: every "discussion" in the app was a chat channel, so
 * questions vanished into a scroll-back and there was no way to search, vote or
 * mark an answer accepted. Threads here are stored with their replies, sorted by
 * recency / votes / activity / unanswered, and an accepted answer resolves the
 * thread. Chat stays for realtime conversation; the forum is the durable record.
 */

const card = 'bg-slate-800/70 border border-slate-700/60 rounded-2xl p-5 backdrop-blur';
const inputCls =
  'bg-slate-900/60 border border-slate-700 rounded-lg px-3 py-2.5 text-sm text-slate-200 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500';
export interface ForumViewProps {
  /** Reuse the existing thread/composer workflows from the student overview. */
  initialOpenId?: string;
  initialComposing?: boolean;
  modalOnly?: boolean;
  onDismiss?: () => void;
}
export const ForumView: React.FC<ForumViewProps> = ({ initialOpenId, initialComposing = false, modalOnly = false, onDismiss }) => {
  const { forumThreads, createThread, replyToThread, upvoteThread, upvoteReply, acceptReply, deleteThread, registerThreadView } = useStudy();
  const { currentUser, triggerAIQuickPrompt, sendMessage, channels, setActiveChannelId, setCurrentView } = useApp();

  const [category, setCategory] = useState<ForumThread['category'] | 'All'>('All');
  const [sort, setSort] = useState<ForumSort>('recent');
  const [query, setQuery] = useState('');
  const debouncedQuery = useForumSearch(query);
  const [openId, setOpenId] = useState<string | null>(initialOpenId || null);
  const [isComposing, setIsComposing] = useState(initialComposing);
  const closeComposer = () => { setIsComposing(false); if (modalOnly) onDismiss?.(); };
  const closeThread = () => { setOpenId(null); if (modalOnly) onDismiss?.(); };
  useEscapeClose(isComposing, closeComposer);
  useEscapeClose(Boolean(openId) && !isComposing, closeThread);
  const [draft, setDraft] = useState({ title: '', body: '', category: 'Doubts' as ForumThread['category'], tags: '' });
  const [replyText, setReplyText] = useState('');
  const isMobileViewport = useIsMobileViewport();
  const tone = roleToMobileTone(currentUser?.role);
  // H12: parents have read-only visibility — posting/voting stays student & faculty only.
  const isParent = currentUser.role === 'parent';

  const visibleThreads = useMemo(
    () => filterAndSortForumThreads(forumThreads, category, debouncedQuery, sort, currentUser.id),
    [forumThreads, category, debouncedQuery, sort, currentUser.id],
  );

  const openThread = useMemo(() => forumThreads.find((thread) => thread.id === openId) || null, [forumThreads, openId]);

  React.useEffect(() => {
    if (openThread) registerThreadView(openThread.id);
  }, [openThread, registerThreadView]);

  const threadCountsByCategory = useMemo(
    () => countThreadsByCategory(forumThreads),
    [forumThreads],
  );

  const handlePublishThread = () => {
    if (isParent) return;
    if (!draft.title.trim() || draft.title.trim().length < MIN_FORUM_TITLE_LENGTH) return;
    const createdThread = createThread({
      title: draft.title,
      body: draft.body,
      category: draft.category,
      tags: draft.tags.split(',').map((tag) => tag.trim()).filter(Boolean),
    });
    setDraft({ title: '', body: '', category: 'Doubts', tags: '' });
    setIsComposing(false);
    setOpenId(createdThread.id);
  };

  const handleShareThreadToClassChat = (thread: ForumThread) => {
    // Only route into a `class_group` room — channels[0] is often a private 1:1 parent/teacher DM.
    const classChannel = channels.find((ch) => ch.type === 'class_group') || null;
    if (!classChannel) {
      setCurrentView('doubt-chat');
      return;
    }
    setActiveChannelId(classChannel.id);
    setCurrentView('doubt-chat');
    sendMessage(classChannel.id, `Forum thread: “${thread.title}” — ${thread.body.slice(0, MAX_FORUM_CHAT_PREVIEW_CHARS)}`);
  };

  const mobileModalCanvas: Record<'student' | 'teacher' | 'parent' | 'institution' | 'admin', string> = {
    student: 'bg-[#f8fafc] dark:bg-[#020617]',
    teacher: 'bg-[#f3ede1] dark:bg-[#111714]',
    parent: 'bg-[#faf6f0] dark:bg-[#101921]',
    institution: 'bg-[#f2f5f6] dark:bg-[#0c1316]',
    admin: 'bg-[#f8fafc] dark:bg-[#020617]',
  };

  return (<>
    {isMobileViewport && (
      <div
        className={modalOnly ? `fixed inset-0 z-[80] overflow-y-auto pt-3 ${mobileModalCanvas[tone]}` : undefined}
        role={modalOnly ? 'dialog' : undefined}
        aria-modal={modalOnly ? 'true' : undefined}
        aria-label={modalOnly ? 'Discussion' : undefined}
      >
        <MobileShell tone={tone}>
          <div className="flex items-center justify-between gap-2">
            <MobileSectionTitle tone={tone}>{modalOnly ? 'Discussion' : 'Discussion Forum'}</MobileSectionTitle>
            {modalOnly ? (
              <MobileButton
                tone={tone}
                variant="ghost"
                onClick={() => {
                  if (openId) closeThread();
                  else if (isComposing) closeComposer();
                  else onDismiss?.();
                }}
              >
                Close
              </MobileButton>
            ) : (
              !isParent && (
                <MobileButton tone={tone} variant="solid" onClick={() => setIsComposing(true)}>
                  New thread
                </MobileButton>
              )
            )}

          </div>
          {!modalOnly && (
            <>
              <MobileInput
                tone={tone}
                placeholder="Search titles, bodies, tags and replies…"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
              <MobilePillStrip
                tone={tone}
                items={[
                  { id: 'All', label: 'All', active: category === 'All' },
                  ...(['Doubts', 'Study Tips', 'Exam Talk', 'General'] as const).map((c) => ({
                    id: c,
                    label: c,
                    active: category === c,
                  })),
                ]}
                onSelect={(id) => setCategory(id as ForumThread['category'] | 'All')}
              />
            </>
          )}
          {isComposing && !isParent && (
            <MobileCard tone={tone} className="space-y-2">
              <p className="text-sm font-bold">Ask a doubt</p>
              <MobileInput tone={tone} placeholder="Thread title" value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} />
              <MobileTextArea tone={tone} rows={3} placeholder="Explain your doubt…" value={draft.body} onChange={(e) => setDraft({ ...draft, body: e.target.value })} />
              <MobileInput tone={tone} placeholder="Tags (comma separated)" value={draft.tags} onChange={(e) => setDraft({ ...draft, tags: e.target.value })} />
              <div className="flex gap-2">
                <MobileButton tone={tone} variant="solid" onClick={handlePublishThread} disabled={draft.title.trim().length < MIN_FORUM_TITLE_LENGTH}>Publish</MobileButton>
                <MobileButton tone={tone} variant="ghost" onClick={closeComposer}>Cancel</MobileButton>
              </div>
            </MobileCard>
          )}
          {openThread && (
            <MobileCard tone={tone} className="space-y-2">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-sm font-bold">{openThread.title}</p>
                  <p className={`sc-text-10 ${MOBILE_TONES[tone].muted}`}>{openThread.authorName} · {openThread.views} views</p>
                </div>
                {!modalOnly && <MobileButton tone={tone} variant="ghost" onClick={closeThread}>Close</MobileButton>}
              </div>
              <p className="sc-text-11">{openThread.body || '—'}</p>
              <div className="flex flex-wrap gap-2">
                <MobileButton tone={tone} variant="ghost" disabled={isParent} onClick={() => { if (!isParent) upvoteThread(openThread.id); }}>{openThread.upvotes.length} upvotes</MobileButton>
                <MobileButton tone={tone} variant="ghost" onClick={() => handleShareThreadToClassChat(openThread)}>Share to class chat</MobileButton>
                {!isParent && openThread.userId === currentUser.id && <MobileButton tone={tone} variant="ghost" onClick={() => { deleteThread(openThread.id); closeThread(); }}>Delete</MobileButton>}
              </div>
              {openThread.replies.map((r) => (
                <div key={r.id} className="rounded-xl bg-slate-100 p-2 dark:bg-slate-800">
                  <p className="sc-text-10">{(r as { text?: string }).text || (r as { body?: string }).body || ''}</p>
                  <div className="mt-1 flex gap-2">
                    <MobileButton tone={tone} variant="ghost" disabled={isParent} onClick={() => { if (!isParent) upvoteReply(openThread.id, r.id); }}>Upvote</MobileButton>
                    {!isParent && openThread.userId === currentUser.id && <MobileButton tone={tone} variant="ghost" onClick={() => acceptReply(openThread.id, r.id)}>Accept</MobileButton>}
                  </div>
                </div>
              ))}
              {!isParent ? (
                <>
                  <MobileTextArea tone={tone} rows={2} placeholder="Write a reply…" value={replyText} onChange={(e) => setReplyText(e.target.value)} />
                  <MobileButton tone={tone} variant="solid" onClick={() => { replyToThread(openThread.id, replyText); setReplyText(''); }} disabled={!replyText.trim()}>Post reply</MobileButton>
                </>
              ) : (
                <p className={`sc-text-10 ${MOBILE_TONES[tone].muted}`}>Parents have read-only access to discussions.</p>
              )}

            </MobileCard>
          )}
          {!modalOnly && (
            <>
              {visibleThreads.length === 0 && <p className="sc-text-11">Post the doubt you were too shy to ask in class — it stays searchable.</p>}
              {visibleThreads.map((t) => (
                <MobileRowCard
                  key={t.id}
                  tone={tone}
                  title={t.title}
                  sub={`${t.authorName} · ${t.upvotes.length} upvotes · ${t.replies.length} replies`}
                  right={<MobileButton tone={tone} variant="ghost" onClick={() => setOpenId(t.id)}>Open</MobileButton>}
                >
                  <p className={`sc-text-10 ${MOBILE_TONES[tone].muted} line-clamp-2`}>{t.body || 'No description.'}</p>
                </MobileRowCard>
              ))}
            </>
          )}
        </MobileShell>
      </div>
    )}

    <DesktopShell className="h-full">
    <div className={modalOnly ? undefined : "space-y-5 max-w-[1200px] mx-auto pb-12"}>
      {!modalOnly && <>
      <div className="p-5 rounded-xl bg-gradient-to-r from-slate-900 via-sky-950/60 to-slate-900 border border-sky-500/30 text-white shadow-lg flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-sky-500/20 text-sky-200 border border-sky-500/30">
              Discussion Forum
            </span>
            <span className="text-xs text-slate-400 font-mono">
              {forumThreads.length} thread{forumThreads.length === 1 ? '' : 's'} •{' '}
              {forumThreads.reduce((n, t) => n + (t.replies?.length || 0), 0)} answers
            </span>
          </div>
          <h1 className="text-xl sm:text-2xl font-black text-white mt-1">{isParent ? 'Community Forum' : 'Ask once, answered forever'}</h1>
          <p className="text-xs text-slate-300 max-w-xl">
            Doubts that deserve a permanent answer go here: searchable, upvotable, and the asker marks the answer
            that solved it.
          </p>
        </div>
        {isParent ? (
          <span className="text-xs text-slate-300 bg-slate-800/70 border border-slate-700 rounded-xl px-4 py-2.5 font-semibold">
            Read-only for parents — students &amp; faculty post here
          </span>
        ) : (
          <Button variant="primary" onClick={() => setIsComposing(true)}>
            <Plus className="w-4 h-4" /> New discussion
          </Button>
        )}
      </div>

      <div className="p-3 rounded-xl bg-slate-900 border border-slate-800 space-y-3">
        <div className="flex flex-col sm:flex-row gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input className={`${inputCls} w-full pl-9`} placeholder="Search titles, bodies, tags and replies…" aria-label="Search discussions" value={query} onChange={(e) => setQuery(e.target.value)} />
          </div>
          <div className="flex items-center gap-1 bg-slate-800/80 border border-slate-700 rounded-lg p-1">
            {(['recent', 'top', 'active', 'unanswered'] as const).map((sortOption) => (
              <Chip selected={sort === sortOption} key={sortOption} onClick={() => setSort(sortOption)}>
                {sortOption}
              </Chip>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto custom-scrollbar pb-0.5">
          <Chip selected={category === 'All'} onClick={() => setCategory('All')}>
            All ({forumThreads.length})
          </Chip>
          {FORUM_CATEGORIES.map((categoryName) => (
            <Chip selected={category === categoryName} key={categoryName} onClick={() => setCategory(categoryName)}>
              {categoryName} {threadCountsByCategory[categoryName] ? `(${threadCountsByCategory[categoryName]})` : ''}
            </Chip>
          ))}
        </div>
      </div>

      {visibleThreads.length === 0 ? (
        <div className={card}>
          <div className="text-center py-8">
            <MessagesSquare className="w-9 h-9 text-slate-600 mx-auto mb-2" />
            <p className="text-sm font-bold text-white">{forumThreads.length === 0 ? 'The forum is empty' : 'No threads match those filters'}</p>
            <p className="text-xs text-slate-400 mt-1 max-w-md mx-auto">
              {forumThreads.length === 0
                ? 'Post the doubt you were too shy to ask in class. It stays searchable and somebody will answer it.'
                : 'Clear the search or pick another category.'}
            </p>
            {forumThreads.length === 0 && !isParent && (
              <Button variant="primary" className="mt-4" onClick={() => setIsComposing(true)}>
                <Plus className="w-4 h-4" /> Start the first thread
              </Button>
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          {visibleThreads.map((t) => {
            const voted = t.upvotes.includes(currentUser.id);
            return (
              <div
                key={t.id}
                {...clickableProps(() => setOpenId(t.id), `Open thread: ${t.title}`)}
                className="p-4 rounded-2xl bg-slate-900 border border-slate-800 hover:border-slate-700 transition flex gap-4 cursor-pointer"
              >
                <div className="flex flex-col items-center gap-1 shrink-0 w-14">
                  <Chip selected={voted} className="w-10 h-10 flex-col" onClick={(e) => {
                      e.stopPropagation();
                      if (!isParent) upvoteThread(t.id);
                    }} disabled={isParent} title={isParent ? 'Parents read along — voting is for students & faculty' : voted ? 'Remove your upvote' : 'Upvote'}>
                    <ArrowBigUp className="w-4 h-4" />
                    <span className="text-xs font-black leading-none">{t.upvotes.length}</span>
                  </Chip>
                  <span className="text-xs uppercase text-slate-500 font-bold">{t.isResolved ? 'solved' : 'open'}</span>
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    {t.isPinned && <Pin className="w-3 h-3 text-amber-300" />}
                    <h2 className="text-sm font-bold text-white truncate max-w-[70ch]">{t.title}</h2>
                    <span className="text-xs px-1.5 py-0.5 rounded bg-sky-500/15 border border-sky-500/30 text-sky-300 font-bold uppercase">{t.category}</span>
                    {t.isResolved && (
                      <span className="text-xs px-1.5 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 font-bold uppercase inline-flex items-center gap-1">
                        <CheckCircle2 className="w-2.5 h-2.5" /> Answered
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-400 mt-1 line-clamp-2 leading-relaxed">{t.body || 'No description.'}</p>
                  {t.tags.length > 0 && (
                    <div className="flex items-center gap-1.5 mt-2 flex-wrap">
                      {t.tags.map((tag) => (
                        <span key={tag} className="text-xs px-1.5 py-0.5 rounded bg-slate-800 border border-slate-700 text-slate-400 font-mono">
                          #{tag}
                        </span>
                      ))}
                    </div>
                  )}
                  <div className="flex items-center gap-3 mt-2 text-xs text-slate-500">
                    <span className="font-semibold text-slate-400">{t.authorName}</span>
                    <span>•</span>
                    <span>{timeAgo(t.createdAt)}</span>
                    <span className="flex items-center gap-1">
                      <MessageSquare className="w-3 h-3" /> {t.replies?.length || 0}
                    </span>
                    <span className="flex items-center gap-1">
                      <Eye className="w-3 h-3" /> {t.views || 0}
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      </>}
      {isComposing && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4" onClick={closeComposer}>
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="forum-compose-title"
            className="w-full max-w-2xl bg-slate-900 border border-slate-700 rounded-2xl p-5 space-y-4 shadow-2xl max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h2 id="forum-compose-title" className="text-base font-bold text-white">Start a discussion</h2>
              <Button variant="ghost" aria-label="Close" onClick={closeComposer}>
                <X className="w-5 h-5" />
              </Button>
            </div>

            <label className="block">
              <span className="text-xs uppercase tracking-wide text-slate-400 font-bold">Title (be specific — it is what people search)</span>
              <input
                className={`${inputCls} w-full mt-1`}
                placeholder="Why does benzaldehyde not reduce Fehling’s solution but formaldehyde does?"
                maxLength={120} value={draft.title}
                onChange={(e) => setDraft({ ...draft, title: e.target.value })}
              />
            </label>

            <label className="block">
              <span className="text-xs uppercase tracking-wide text-slate-400 font-bold">What have you tried? Where exactly are you stuck?</span>
              <textarea
                className={`${inputCls} w-full mt-1`}
                rows={6}
                placeholder="I read that aromatic aldehydes are less reactive because of resonance with the ring, but I can’t reconcile that with Tollens working on benzaldehyde…"
                maxLength={5000} value={draft.body}
                onChange={(e) => setDraft({ ...draft, body: e.target.value })}
              />
            </label>

            <div className="grid sm:grid-cols-2 gap-3">
              <label className="block">
                <span className="text-xs uppercase tracking-wide text-slate-400 font-bold">Category</span>
                <select className={`${inputCls} w-full mt-1`} value={draft.category} onChange={(e) => setDraft({ ...draft, category: e.target.value as ForumThread['category'] })}>
                  {FORUM_CATEGORIES.map((categoryName) => (
                    <option key={categoryName} value={categoryName}>{categoryName}</option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className="text-xs uppercase tracking-wide text-slate-400 font-bold">Tags (comma separated)</span>
                <input className={`${inputCls} w-full mt-1`} placeholder="organic, aldehydes, neet" maxLength={120} value={draft.tags} onChange={(e) => setDraft({ ...draft, tags: e.target.value })} />
              </label>
            </div>

            <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2 border-t border-slate-800">
              <Button variant="ghost" onClick={() => {
                  triggerAIQuickPrompt(draft.title ? `Explain this to me before I post it on the forum: ${draft.title}. ${draft.body}` : 'Help me phrase a doubt for the discussion forum.');
                  closeComposer();
                }}>
                <Sparkles className="w-3.5 h-3.5" /> Ask the AI tutor first
              </Button>
              <div className="flex gap-2">
                <p id="forum-title-requirement" className="self-center text-xs text-slate-500">
                  {draft.title.trim().length < MIN_FORUM_TITLE_LENGTH ? `Title me kam se kam ${MIN_FORUM_TITLE_LENGTH} characters likhein to post active hoga.` : ''}
                </p>
                <Button variant="secondary" onClick={closeComposer}>
                  Cancel
                </Button>
                <Button
                  variant="primary"
                  onClick={handlePublishThread}
                  disabled={draft.title.trim().length < MIN_FORUM_TITLE_LENGTH}
                  aria-describedby={draft.title.trim().length < MIN_FORUM_TITLE_LENGTH ? 'forum-title-requirement' : undefined}
                >
                  Post thread
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}

      {openThread && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-start justify-center p-3 sm:p-6 overflow-y-auto" onClick={closeThread}>
          <div role="dialog" aria-modal="true" aria-label={openThread.title} className="w-full max-w-3xl bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl my-4" onClick={(e) => e.stopPropagation()}>
            <div className="p-5 border-b border-slate-800 flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-xs px-1.5 py-0.5 rounded bg-sky-500/15 border border-sky-500/30 text-sky-300 font-bold uppercase">{openThread.category}</span>
                  {openThread.tags.map((t) => (
                    <span key={t} className="text-xs px-1.5 py-0.5 rounded bg-slate-800 border border-slate-700 text-slate-400 font-mono inline-flex items-center gap-1">
                      <Tag className="w-2 h-2" />{t}
                    </span>
                  ))}
                </div>
                <h2 className="text-lg font-black text-white mt-1.5">{openThread.title}</h2>
                <p className="text-xs text-slate-500 mt-1">
                  {openThread.authorName} • {timeAgo(openThread.createdAt)} • {openThread.views} view{openThread.views === 1 ? '' : 's'}
                </p>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                {!isParent && openThread.userId === currentUser.id && (
                  <Button variant="danger" aria-label="Delete thread" title="Delete thread" onClick={() => {
                      deleteThread(openThread.id);
                      closeThread();
                    }}>
                    <Trash2 className="w-4 h-4" />
                  </Button>
                )}
                <Button variant="ghost" aria-label="Close thread" onClick={closeThread}>
                  <X className="w-5 h-5" />
                </Button>
              </div>
            </div>

            <div className="p-5 space-y-4">
              <p className="text-sm text-slate-200 whitespace-pre-line leading-relaxed">{openThread.body || '—'}</p>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <Chip selected={openThread.upvotes.includes(currentUser.id)} onClick={() => {
                    if (!isParent) upvoteThread(openThread.id);
                  }} disabled={isParent} title={isParent ? 'Parents read along — voting is for students & faculty' : 'Upvote'}>
                  <ArrowBigUp className="w-3.5 h-3.5" /> {openThread.upvotes.length} found this useful
                </Chip>
                <Button variant="secondary" onClick={() => {
                    triggerAIQuickPrompt(`Forum doubt: ${openThread.title}\n${openThread.body}\nExplain it step by step, then give me one similar practice question.`);
                    closeThread();
                  }}>
                  <Sparkles className="w-3.5 h-3.5" /> Explain to me
                </Button>
                {!isParent && (
                  <Button variant="secondary" onClick={() => handleShareThreadToClassChat(openThread)}>
                    <CornerDownLeft className="w-3.5 h-3.5" /> Push to chat
                  </Button>
                )}
              </div>

              <div className="space-y-3 pt-3 border-t border-slate-800">
                <h3 className="text-xs font-bold uppercase tracking-wide text-slate-400">
                  {openThread.replies?.length || 0} answer{openThread.replies?.length === 1 ? '' : 's'}
                </h3>
                {(openThread.replies || [])
                  .slice()
                  .sort((a, b) => Number(Boolean(b.isAcceptedAnswer)) - Number(Boolean(a.isAcceptedAnswer)) || b.upvotes.length - a.upvotes.length)
                  .map((r) => (
                    <div
                      key={r.id}
                      className={`p-3.5 rounded-xl border ${
                        r.isAcceptedAnswer ? 'bg-emerald-950/40 border-emerald-500/40' : 'bg-slate-950 border-slate-800'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <span className="w-6 h-6 rounded-full bg-slate-700 flex items-center justify-center text-xs font-black text-white">
                          {r.authorName.slice(0, 1).toUpperCase()}
                        </span>
                        <span className="text-xs font-bold text-white">{r.authorName}</span>
                        <span className="text-xs uppercase text-slate-500 font-bold">{r.authorRole.replace('_', ' ')}</span>
                        {r.isAcceptedAnswer && (
                          <span className="text-xs px-1.5 py-0.5 rounded bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 font-bold uppercase inline-flex items-center gap-1">
                            <CheckCircle2 className="w-2.5 h-2.5" /> Accepted
                          </span>
                        )}
                        <span className="ml-auto text-xs text-slate-500">{timeAgo(r.createdAt)}</span>
                      </div>
                      <p className="text-[13px] text-slate-200 mt-2 whitespace-pre-line leading-relaxed">{r.text}</p>
                      <div className="flex items-center gap-2 mt-2">
                        <Chip selected={r.upvotes.includes(currentUser.id)} onClick={() => {
                            if (!isParent) upvoteReply(openThread.id, r.id);
                          }} disabled={isParent} title={isParent ? 'Parents read along — voting is for students & faculty' : 'Upvote'}>
                          <ArrowBigUp className="w-3 h-3" /> {r.upvotes.length}
                        </Chip>
                        {!isParent && openThread.userId === currentUser.id && (
                          <Button variant="success" onClick={() => acceptReply(openThread.id, r.id)}>
                            <CheckCircle2 className="w-3 h-3" /> {r.isAcceptedAnswer ? 'Unmark' : 'Mark as answer'}
                          </Button>
                        )}
                      </div>
                    </div>
                  ))}

                {isParent ? (
                  <p className="text-xs text-slate-400 bg-slate-800/60 border border-slate-700 rounded-xl px-4 py-3 leading-relaxed">
                    You’re reading along as a parent — only students and faculty can post answers here. To discuss
                    this thread, open{' '}
                    <Button variant="ghost" onClick={() => setCurrentView('doubt-chat')}>
                      Chat → Add Teacher
                    </Button>{' '}
                    and message your child’s teacher.
                  </p>
                ) : (
                  <div className="flex flex-col sm:flex-row gap-2 pt-1">
                    <textarea
                      className={`${inputCls} w-full flex-1`}
                      rows={3}
                      placeholder={currentUser.id ? 'Write an answer — cite the NCERT page or the formula you used.' : 'Sign in to answer'}
                      maxLength={2000} value={replyText}
                      onChange={(e) => setReplyText(e.target.value)}
                    />
                    <Button variant="primary" className="self-end" onClick={() => {
                        if (!replyText.trim()) return;
                        replyToThread(openThread.id, replyText);
                        setReplyText('');
                      }}>
                      Post answer
                    </Button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
    </DesktopShell>
  </>);
};
