import { Button } from '../ui/Button';
import React from 'react';
import {
  ArrowBigUp, CheckCircle2, ChevronRight, Eye, MessageSquare, Pin, Plus, Search,
  Sparkles, Tag, Trash2, X,
} from 'lucide-react';
import { StudentNavigationPortal } from '../layout/studentMobile/StudentNavigationPortal';
import { timeAgo } from '../../lib/studyKit';

/**
 * Discussion Forum — the supplied phone designs
 * (student/mobile/DiscussionForum.tsx + ForumThread.tsx + StartDiscussionModal.tsx).
 *
 * Three surfaces, one component:
 *   list     — the design's thread rows (vote count / category / title / replies)
 *   thread   — a full-screen sheet: body, accepted answer, replies, answer box
 *   composer — "Start a discussion" sheet: title, body, category, tags
 *
 * All three read and write the SAME StudyContext methods the desktop uses
 * (createThread / replyToThread / upvoteThread / upvoteReply / acceptReply /
 * deleteThread). Parents stay read-only: the design's "ask" button is hidden and
 * votes are disabled exactly where the desktop disables them.
 */

export interface ForumThreadRow {
  id: string;
  title: string;
  body: string;
  category: string;
  tags: string[];
  authorName: string;
  createdAt: string;
  votes: number;
  replies: number;
  views: number;
  isResolved: boolean;
  isPinned: boolean;
  voted: boolean;
  mine: boolean;
}

export interface ForumReplyRow {
  id: string;
  authorName: string;
  authorRole: string;
  createdAt: string;
  text: string;
  votes: number;
  voted: boolean;
  accepted: boolean;
}

interface ForumMobileProps {
  threads: ForumThreadRow[];
  totalThreads: number;
  totalAnswers: number;
  categories: string[];
  category: string;
  setCategory: (value: string) => void;
  countsByCategory: Record<string, number>;
  sort: string;
  setSort: (value: string) => void;
  query: string;
  setQuery: (value: string) => void;
  isParent: boolean;
  openThread: (ForumThreadRow & { repliesDetail: ForumReplyRow[] }) | null;
  onOpen: (id: string) => void;
  onClose: () => void;
  onVoteThread: (id: string) => void;
  onVoteReply: (replyId: string) => void;
  onAcceptReply: (replyId: string) => void;
  onDeleteThread: (id: string) => void;
  replyText: string;
  setReplyText: (value: string) => void;
  onPostReply: () => void;
  onExplainThread: (title: string, body: string) => void;
  onShareToChat: () => void;
  composing: boolean;
  openComposer: () => void;
  closeComposer: () => void;
  draft: { title: string; body: string; category: string; tags: string };
  setDraft: (draft: { title: string; body: string; category: string; tags: string }) => void;
  onPublish: () => void;
  canPublish: boolean;
  titleMin: number;
  onAskAiFirst: () => void;
}

export function ForumMobile({
  threads, totalThreads, totalAnswers, categories, category, setCategory, countsByCategory,
  sort, setSort, query, setQuery, isParent, openThread, onOpen, onClose, onVoteThread,
  onVoteReply, onAcceptReply, onDeleteThread, replyText, setReplyText, onPostReply,
  onExplainThread, onShareToChat, composing, openComposer, closeComposer, draft, setDraft,
  onPublish, canPublish, titleMin, onAskAiFirst,
}: ForumMobileProps) {
  const sorts: [string, string][] = [
    ['recent', 'Recent'], ['top', 'Top'], ['active', 'Active'], ['unanswered', 'Unanswered'],
  ];

  return (
    <StudentNavigationPortal title="Discussion Forum" active="forum">
      <div className="smp-page">
        <div className="smp-stack flex flex-col">
          {openThread ? (
            <>
              <div className="flex items-start gap-2">
                <Button type="button" variant="ghost" className="smp-btn smp-btn--sm shrink-0 text-smp-brand" onClick={onClose}>
                  ← Forum
                </Button>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold uppercase tracking-wide text-smp-brand">{openThread.category}</p>
                  <h1 className="mt-0.5 text-sm font-bold leading-snug text-smp-ink">{openThread.title}</h1>
                  <p className="mt-0.5 text-xs text-smp-ink4">
                    {openThread.authorName} · {timeAgo(openThread.createdAt)} · {openThread.views} view{openThread.views === 1 ? '' : 's'}
                  </p>
                </div>
                {!isParent && openThread.mine && (
                  <Button
                    type="button" variant="ghost" className="smp-iconbtn smp-iconbtn--outline shrink-0 text-smp-red"
                    aria-label="Delete thread" onClick={() => onDeleteThread(openThread.id)}
                  >
                    <Trash2 size={14} aria-hidden="true" />
                  </Button>
                )}
              </div>

              <section className="smp-card smp-card--pad">
                <p className="whitespace-pre-line text-xs leading-relaxed text-smp-ink2">{openThread.body || '—'}</p>
                {openThread.tags.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1">
                    {openThread.tags.map((tag) => (
                      <span key={tag} className="inline-flex items-center gap-0.5 rounded bg-smp-card2 px-1.5 py-0.5 text-xs font-medium text-smp-ink3">
                        <Tag size={9} aria-hidden="true" />{tag}
                      </span>
                    ))}
                  </div>
                )}
                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  <Button
                    type="button" variant="ghost" className="smp-pill smp-pill--muted"
                    aria-pressed={openThread.voted} disabled={isParent}
                    onClick={() => onVoteThread(openThread.id)}
                  >
                    <ArrowBigUp size={12} aria-hidden="true" /> {openThread.votes} useful
                  </Button>
                  <Button
                    type="button" variant="secondary" className="smp-btn smp-btn--sm"
                    onClick={() => onExplainThread(openThread.title, openThread.body)}
                  >
                    <Sparkles size={12} aria-hidden="true" /> Explain to me
                  </Button>
                  {!isParent && (
                    <Button type="button" variant="ghost" className="smp-btn smp-btn--sm" onClick={onShareToChat}>
                      Push to chat
                    </Button>
                  )}
                </div>
              </section>

              <section aria-label="Answers">
                <h2 className="mb-1.5 text-xs font-bold text-smp-ink">
                  {openThread.replies} answer{openThread.replies === 1 ? '' : 's'}
                </h2>
                {openThread.repliesDetail.length === 0 ? (
                  <p className="smp-card smp-card--tight text-xs text-smp-ink4">
                    No answers yet — a clear first answer usually gets the thread solved.
                  </p>
                ) : (
                  <ul className="space-y-2">
                    {openThread.repliesDetail.map((reply) => (
                      <li
                        key={reply.id}
                        className={`smp-card smp-card--pad ${reply.accepted ? 'border-smp-emerald' : ''}`}
                      >
                        <div className="flex items-center gap-1.5">
                          <span className="grid h-6 w-6 place-items-center rounded-full bg-smp-brand-tint text-xs font-bold text-smp-brand">
                            {reply.authorName.slice(0, 1).toUpperCase()}
                          </span>
                          <span className="text-xs font-bold text-smp-ink">{reply.authorName}</span>
                          <span className="text-xs uppercase text-smp-ink4">{reply.authorRole.replace('_', ' ')}</span>
                          {reply.accepted && (
                            <span className="smp-pill smp-pill--emerald">
                              <CheckCircle2 size={9} aria-hidden="true" /> Accepted
                            </span>
                          )}
                          <span className="ml-auto text-xs text-smp-ink4">{timeAgo(reply.createdAt)}</span>
                        </div>
                        <p className="mt-1.5 whitespace-pre-line text-xs leading-relaxed text-smp-ink2">{reply.text}</p>
                        <div className="mt-1.5 flex items-center gap-1.5">
                          <Button
                            type="button" variant="ghost" className="smp-pill smp-pill--muted"
                            aria-pressed={reply.voted} disabled={isParent}
                            onClick={() => onVoteReply(reply.id)}
                          >
                            <ArrowBigUp size={11} aria-hidden="true" /> {reply.votes}
                          </Button>
                          {!isParent && openThread.mine && (
                            <Button type="button" variant="success" className="smp-btn smp-btn--sm" onClick={() => onAcceptReply(reply.id)}>
                              <CheckCircle2 size={11} aria-hidden="true" /> {reply.accepted ? 'Unmark' : 'Mark as answer'}
                            </Button>
                          )}
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              {isParent ? (
                <p className="smp-note">
                  You’re reading along as a parent — only students and faculty can post answers here.
                </p>
              ) : (
                <div className="smp-card smp-card--pad">
                  <label className="block">
                    <span className="text-xs font-bold text-smp-ink">Write an answer</span>
                    <textarea
                      className="smp-input mt-1 w-full"
                      rows={3}
                      placeholder="Cite the NCERT page or the formula you used."
                      maxLength={2000}
                      value={replyText}
                      onChange={(event) => setReplyText(event.target.value)}
                    />
                  </label>
                  <Button type="button" variant="primary" className="smp-btn smp-btn--primary smp-btn--block mt-2" onClick={onPostReply}>
                    Post answer
                  </Button>
                </div>
              )}
            </>
          ) : (
            <>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="smp-eyebrow text-smp-brand">Discussion forum</p>
                  <h1 className="mt-0.5 text-lg font-extrabold text-smp-ink">Ask once, answered forever</h1>
                  <p className="mt-0.5 text-xs text-smp-ink3">
                    {totalThreads} thread{totalThreads === 1 ? '' : 's'} · {totalAnswers} answers
                  </p>
                </div>
                {!isParent && (
                  <Button type="button" variant="primary" className="smp-btn smp-btn--primary shrink-0" onClick={openComposer}>
                    <Plus size={13} aria-hidden="true" /> Ask
                  </Button>
                )}
              </div>

              <label className="smp-card smp-card--tight flex items-center gap-2">
                <Search size={15} className="shrink-0 text-smp-ink3" aria-hidden="true" />
                <input
                  aria-label="Search discussions"
                  placeholder="Search titles, bodies, tags…"
                  className="min-w-0 flex-1 bg-transparent text-xs text-smp-ink outline-none"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                />
              </label>

              <div className="smp-tabs overflow-x-auto" aria-label="Sort">
                {sorts.map(([value, label]) => (
                  <Button
                    key={value} type="button" variant="ghost" className="smp-tab shrink-0"
                    aria-pressed={sort === value} onClick={() => setSort(value)}
                  >
                    {label}
                  </Button>
                ))}
              </div>

              <div className="smp-tabs overflow-x-auto" aria-label="Category">
                <Button
                  type="button" variant="ghost" className="smp-tab shrink-0"
                  aria-pressed={category === 'All'} onClick={() => setCategory('All')}
                >
                  All ({totalThreads})
                </Button>
                {categories.map((name) => (
                  <Button
                    key={name} type="button" variant="ghost" className="smp-tab shrink-0"
                    aria-pressed={category === name} onClick={() => setCategory(name)}
                  >
                    {name}{countsByCategory[name] ? ` (${countsByCategory[name]})` : ''}
                  </Button>
                ))}
              </div>

              {threads.length === 0 ? (
                <div className="smp-card smp-card--pad smp-empty">
                  <strong className="block text-sm font-bold text-smp-ink">
                    {totalThreads === 0 ? 'The forum is empty' : 'No threads match those filters'}
                  </strong>
                  <p className="mt-1">
                    {totalThreads === 0
                      ? 'Post the doubt you were too shy to ask in class — it stays searchable.'
                      : 'Clear the search or pick another category.'}
                  </p>
                  {totalThreads === 0 && !isParent && (
                    <Button type="button" variant="primary" className="smp-btn smp-btn--primary smp-btn--block mt-3" onClick={openComposer}>
                      <Plus size={13} aria-hidden="true" /> Start the first thread
                    </Button>
                  )}
                </div>
              ) : (
                <ul className="space-y-2">
                  {threads.map((thread) => (
                    <li key={thread.id} className="smp-card smp-card--pad">
                      <div className="flex items-start gap-2">
                        <span className="flex w-8 shrink-0 flex-col items-center rounded-lg bg-smp-card2 py-1">
                          <ArrowBigUp
                            size={12}
                            className={thread.voted ? 'fill-current text-smp-brand' : 'text-smp-ink4'}
                            aria-hidden="true"
                          />
                          <span className="text-xs font-bold text-smp-ink">{thread.votes}</span>
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1">
                            {thread.isPinned && <Pin size={10} className="text-smp-amber" aria-hidden="true" />}
                            <span className="rounded bg-smp-brand-tint px-1.5 py-0.5 text-xs font-bold uppercase text-smp-brand">
                              {thread.category}
                            </span>
                            {thread.isResolved && (
                              <span className="smp-pill smp-pill--emerald">
                                <CheckCircle2 size={9} aria-hidden="true" /> Answered
                              </span>
                            )}
                          </div>
                          <h2 className="mt-0.5 text-xs font-bold leading-snug text-smp-ink">{thread.title}</h2>
                          <p className="mt-0.5 line-clamp-2 text-xs text-smp-ink3">{thread.body || 'No description.'}</p>
                          <p className="mt-1 flex items-center gap-2 text-xs text-smp-ink4">
                            <span className="font-semibold">{thread.authorName}</span>
                            <span>{timeAgo(thread.createdAt)}</span>
                            <span className="inline-flex items-center gap-0.5"><MessageSquare size={9} aria-hidden="true" />{thread.replies}</span>
                            <span className="inline-flex items-center gap-0.5"><Eye size={9} aria-hidden="true" />{thread.views}</span>
                          </p>
                        </div>
                        <Button
                          type="button" variant="ghost" className="smp-iconbtn smp-iconbtn--outline shrink-0"
                          aria-label={`Open thread: ${thread.title}`} onClick={() => onOpen(thread.id)}
                        >
                          <ChevronRight size={14} aria-hidden="true" />
                        </Button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </>
          )}

          {composing && (
            <div className="fixed inset-0 z-50 flex items-end bg-black/50" role="presentation" onClick={closeComposer}>
              <div
                role="dialog"
                aria-modal="true"
                aria-label="Start a discussion"
                className="max-h-[90vh] w-full overflow-y-auto rounded-t-3xl border border-smp-line bg-smp-card p-4"
                onClick={(event) => event.stopPropagation()}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-xs font-extrabold uppercase tracking-wide text-smp-brand">New discussion</p>
                    <h2 className="mt-0.5 text-base font-bold text-smp-ink">Start a discussion</h2>
                  </div>
                  <Button type="button" variant="ghost" className="smp-iconbtn smp-iconbtn--outline" aria-label="Close" onClick={closeComposer}>
                    <X size={15} aria-hidden="true" />
                  </Button>
                </div>

                <label className="mt-3 block">
                  <span className="text-xs font-bold uppercase tracking-wide text-smp-ink3">
                    Title (be specific — it is what people search)
                  </span>
                  <input
                    aria-label="Thread title"
                    className="smp-input mt-1 w-full"
                    placeholder="Why does benzaldehyde not reduce Fehling’s solution?"
                    maxLength={120}
                    value={draft.title}
                    onChange={(event) => setDraft({ ...draft, title: event.target.value })}
                  />
                </label>

                <label className="mt-3 block">
                  <span className="text-xs font-bold uppercase tracking-wide text-smp-ink3">What have you tried?</span>
                  <textarea
                    aria-label="Thread body"
                    className="smp-input mt-1 w-full"
                    rows={5}
                    placeholder="I read that aromatic aldehydes are less reactive because of resonance…"
                    maxLength={5000}
                    value={draft.body}
                    onChange={(event) => setDraft({ ...draft, body: event.target.value })}
                  />
                </label>

                <label className="mt-3 block">
                  <span className="text-xs font-bold uppercase tracking-wide text-smp-ink3">Category</span>
                  <select
                    aria-label="Category"
                    className="smp-select mt-1 w-full"
                    value={draft.category}
                    onChange={(event) => setDraft({ ...draft, category: event.target.value })}
                  >
                    {categories.map((name) => <option key={name} value={name}>{name}</option>)}
                  </select>
                </label>

                <label className="mt-3 block">
                  <span className="text-xs font-bold uppercase tracking-wide text-smp-ink3">Tags (comma separated)</span>
                  <input
                    aria-label="Tags"
                    className="smp-input mt-1 w-full"
                    placeholder="organic, aldehydes, neet"
                    maxLength={120}
                    value={draft.tags}
                    onChange={(event) => setDraft({ ...draft, tags: event.target.value })}
                  />
                </label>

                <Button type="button" variant="ghost" className="smp-btn smp-btn--sm mt-2 text-smp-brand" onClick={onAskAiFirst}>
                  <Sparkles size={12} aria-hidden="true" /> Ask the AI tutor first
                </Button>

                <div className="mt-3 flex items-center gap-2">
                  <Button type="button" variant="secondary" className="smp-btn smp-btn--outline flex-1" onClick={closeComposer}>
                    Cancel
                  </Button>
                  <Button
                    type="button" variant="primary" className="smp-btn smp-btn--primary flex-1"
                    disabled={!canPublish} onClick={onPublish}
                  >
                    Post thread
                  </Button>
                </div>
                {!canPublish && (
                  <p className="mt-1.5 text-xs text-smp-ink4">
                    Title me kam se kam {titleMin} characters likhein to post active hoga.
                  </p>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </StudentNavigationPortal>
  );
}

export default ForumMobile;
