import React, { useMemo, useState } from 'react';
import { useEscapeClose } from '../../lib/useEscapeClose';
import { useStudy } from '../../context/StudyContext';
import { useApp } from '../../context/AppContext';
import type { ForumThread } from '../../types';
import { sortThreads, timeAgo, type ForumSort } from '../../lib/studyKit';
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

const CATEGORIES: ForumThread['category'][] = ['Doubts', 'Physics', 'Chemistry', 'Mathematics', 'Biology', 'Exam Strategy', 'General'];

export const ForumView: React.FC = () => {
  const { forumThreads, createThread, replyToThread, upvoteThread, upvoteReply, acceptReply, deleteThread, registerThreadView } = useStudy();
  const { currentUser, triggerAIQuickPrompt, sendMessage, channels, setActiveChannelId, setCurrentView } = useApp();

  const [category, setCategory] = useState<ForumThread['category'] | 'All'>('All');
  const [sort, setSort] = useState<ForumSort>('recent');
  const [query, setQuery] = useState('');
  const [openId, setOpenId] = useState<string | null>(null);
  const [isComposing, setIsComposing] = useState(false);
  // Escape closes the compose sheet. Every other dialog in the app already can
  // be dismissed from the keyboard; this one trapped the user.
  useEscapeClose(isComposing, () => setIsComposing(false));
  const [draft, setDraft] = useState({ title: '', body: '', category: 'Doubts' as ForumThread['category'], tags: '' });
  const [replyText, setReplyText] = useState('');
  // H12: the forum is a student/faculty doubt space — parents read along but
  // cannot post threads, post answers, vote, or push threads into class chat.
  const isParent = currentUser.role === 'parent';

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = forumThreads.filter((t) => {
      if (category !== 'All' && t.category !== category) return false;
      if (!q) return true;
      return (
        t.title.toLowerCase().includes(q) ||
        t.body.toLowerCase().includes(q) ||
        t.authorName.toLowerCase().includes(q) ||
        t.tags.some((tag) => tag.toLowerCase().includes(q)) ||
        (t.replies || []).some((r) => r.text.toLowerCase().includes(q))
      );
    });
    return sortThreads(list, sort, currentUser.id);
  }, [forumThreads, category, query, sort, currentUser.id]);

  const openThread = useMemo(() => forumThreads.find((t) => t.id === openId) || null, [forumThreads, openId]);

  React.useEffect(() => {
    if (openThread) registerThreadView(openThread.id);
  }, [openThread, registerThreadView]);

  const counts = useMemo(() => {
    const out: Record<string, number> = {};
    for (const t of forumThreads) out[t.category] = (out[t.category] || 0) + 1;
    return out;
  }, [forumThreads]);

  const publish = () => {
    if (isParent) return;
    if (!draft.title.trim() || draft.title.trim().length < 8) return;
    const thread = createThread({
      title: draft.title,
      body: draft.body,
      category: draft.category,
      tags: draft.tags.split(',').map((t) => t.trim()).filter(Boolean),
    });
    setDraft({ title: '', body: '', category: 'Doubts', tags: '' });
    setIsComposing(false);
    setOpenId(thread.id);
  };

  const askInChat = (thread: ForumThread) => {
    // This used to post into `channels[0]`, i.e. whichever conversation happened to
    // sort first — quite often a private parent or 1:1 teacher chat. A question
    // asked "to the class" must only ever land in a class channel.
    const channel = channels.find((c) => c.type === 'class_group') || null;
    if (!channel) {
      setCurrentView('doubt-chat');
      return;
    }
    setActiveChannelId(channel.id);
    setCurrentView('doubt-chat');
    sendMessage(channel.id, `Forum thread: “${thread.title}” — ${thread.body.slice(0, 300)}`);
  };

  const totalAnswers = forumThreads.reduce((n, t) => n + (t.replies?.length || 0), 0);

  return (
    <div className="max-w-[1200px] mx-auto w-full pb-12">
      <section className="page-head">
        <div className="page-head-text">
          <p className="eyebrow">
            Discussion forum · {forumThreads.length} thread{forumThreads.length === 1 ? '' : 's'} ·{' '}
            {totalAnswers} answer{totalAnswers === 1 ? '' : 's'}
          </p>
          <h1 className="page-title">Ask once, answered forever</h1>
          <p className="lede">
            Doubts that deserve a permanent answer go here: searchable, upvotable, and the asker
            marks the answer that solved it.
          </p>
        </div>
        <div className="page-head-actions">
          {isParent ? (
            <span className="chip chip-quiet">
              Read-only for parents — students &amp; faculty post here
            </span>
          ) : (
            <button type="button" className="btn btn-primary" onClick={() => setIsComposing(true)}>
              <Plus className="ic" aria-hidden="true" /> New discussion
            </button>
          )}
        </div>
      </section>

      {/* Filters */}
      <section className="card-desk">
        <div className="toolbar">
          <div className="toolbar-field toolbar-grow">
            <label className="toolbar-label" htmlFor="forum-search">
              Search
            </label>
            <input
              id="forum-search"
              className="form-control"
              placeholder="Search titles, bodies, tags and replies…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          <div className="toolbar-field">
            <span className="toolbar-label">Sort by</span>
            <div className="seg seg-sm">
              {(['recent', 'top', 'active', 'unanswered'] as const).map((s) => (
                <button
                  key={s}
                  type="button"
                  className="seg-btn"
                  aria-pressed={sort === s}
                  onClick={() => setSort(s)}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="seg mt-3" aria-label="Category filter" style={{ maxWidth: '100%', overflowX: 'auto' }}>
          <button
            type="button"
            className="seg-btn"
            aria-pressed={category === 'All'}
            onClick={() => setCategory('All')}
          >
            All ({forumThreads.length})
          </button>
          {CATEGORIES.map((c) => (
            <button
              key={c}
              type="button"
              className="seg-btn"
              aria-pressed={category === c}
              onClick={() => setCategory(c)}
            >
              {c} {counts[c] ? `(${counts[c]})` : ''}
            </button>
          ))}
        </div>
      </section>

      {/* Thread list */}
      {filtered.length === 0 ? (
        <section className="card-desk text-center">
          <MessagesSquare
            className="mx-auto mb-2"
            style={{ width: 34, height: 34, color: 'var(--line-2)' }}
            aria-hidden="true"
          />
          <p className="card-title">
            {forumThreads.length === 0 ? 'The forum is empty' : 'No threads match those filters'}
          </p>
          <p className="gb-note" style={{ maxWidth: '46ch', margin: '0 auto' }}>
            {forumThreads.length === 0
              ? 'Post the doubt you were too shy to ask in class. It stays searchable and somebody will answer it.'
              : 'Clear the search or pick another category.'}
          </p>
          {forumThreads.length === 0 && !isParent && (
            <button
              type="button"
              className="btn btn-primary mt-3"
              onClick={() => setIsComposing(true)}
            >
              <Plus className="ic" aria-hidden="true" /> Start the first thread
            </button>
          )}
        </section>
      ) : (
        <div className="space-y-3">
          {filtered.map((t) => {
            const voted = t.upvotes.includes(currentUser.id);
            return (
              <div
                key={t.id}
                {...clickableProps(() => setOpenId(t.id), `Open thread: ${t.title}`)}
                className="card-desk flex gap-4 cursor-pointer"
              >
                <div className="flex flex-col items-center gap-1 shrink-0" style={{ width: 56 }}>
                  <button
                    type="button"
                    className={`btn btn-sm flex-col${voted ? ' btn-primary' : ' btn-outline'}`}
                    aria-pressed={voted}
                    aria-label={voted ? 'Remove your upvote' : 'Upvote'}
                    title={
                      isParent
                        ? 'Parents read along — voting is for students & faculty'
                        : voted
                          ? 'Remove your upvote'
                          : 'Upvote'
                    }
                    disabled={isParent}
                    onClick={(e) => {
                      e.stopPropagation();
                      if (!isParent) upvoteThread(t.id);
                    }}
                    style={{ padding: '.25rem .35rem', minWidth: 44 }}
                  >
                    <ArrowBigUp className="ic" aria-hidden="true" />
                    <span className="text-xs font-bold leading-none">{t.upvotes.length}</span>
                  </button>
                  <span
                    className="gb-note mb-0"
                    style={{ textTransform: 'uppercase', letterSpacing: '.08em', fontSize: '.64rem' }}
                  >
                    {t.isResolved ? 'solved' : 'open'}
                  </span>
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    {t.isPinned && <Pin className="ic" aria-hidden="true" style={{ color: 'var(--warn-ink)' }} />}
                    <h2 className="class-title mb-0 truncate max-w-[70ch]">{t.title}</h2>
                    <span className="chip chip-quiet">{t.category}</span>
                    {t.isResolved && (
                      <span className="chip chip-emerald">
                        <CheckCircle2 className="ic" aria-hidden="true" /> Answered
                      </span>
                    )}
                  </div>
                  <p className="gb-note mt-1 line-clamp-2">{t.body || 'No description.'}</p>
                  {t.tags.length > 0 && (
                    <div className="flex items-center gap-1.5 mt-2 flex-wrap">
                      {t.tags.map((tag) => (
                        <span key={tag} className="chip chip-quiet font-mono">
                          #{tag}
                        </span>
                      ))}
                    </div>
                  )}
                  <div className="flex items-center gap-3 mt-2 gb-note">
                    <span style={{ fontWeight: 600, color: 'var(--ink-2)' }}>{t.authorName}</span>
                    <span>•</span>
                    <span>{timeAgo(t.createdAt)}</span>
                    <span className="flex items-center gap-1">
                      <MessageSquare className="ic" aria-hidden="true" /> {t.replies?.length || 0}
                    </span>
                    <span className="flex items-center gap-1">
                      <Eye className="ic" aria-hidden="true" /> {t.views || 0}
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Compose */}
      {isComposing && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          style={{ background: 'rgba(20, 30, 24, .55)' }}
          onClick={() => setIsComposing(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="forum-compose-title"
            className="card-desk w-full max-w-2xl max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="card-desk-head">
              <h2 id="forum-compose-title" className="card-title mb-0">
                Start a discussion
              </h2>
              <button
                type="button"
                className="btn btn-quiet btn-sm"
                aria-label="Close"
                onClick={() => setIsComposing(false)}
              >
                <X className="ic" aria-hidden="true" />
              </button>
            </div>

            <div className="space-y-3">
              <div className="toolbar-field">
                <label className="toolbar-label" htmlFor="forum-draft-title">
                  Title (be specific — it is what people search)
                </label>
                <input
                  id="forum-draft-title"
                  className="form-control"
                  placeholder="Why does benzaldehyde not reduce Fehling’s solution but formaldehyde does?"
                  maxLength={120}
                  value={draft.title}
                  onChange={(e) => setDraft({ ...draft, title: e.target.value })}
                />
              </div>

              <div className="toolbar-field">
                <label className="toolbar-label" htmlFor="forum-draft-body">
                  What have you tried? Where exactly are you stuck?
                </label>
                <textarea
                  id="forum-draft-body"
                  className="form-control"
                  rows={6}
                  placeholder="I read that aromatic aldehydes are less reactive because of resonance with the ring, but I can’t reconcile that with Tollens working on benzaldehyde…"
                  maxLength={5000}
                  value={draft.body}
                  onChange={(e) => setDraft({ ...draft, body: e.target.value })}
                />
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                <div className="toolbar-field">
                  <label className="toolbar-label" htmlFor="forum-draft-category">
                    Category
                  </label>
                  <select
                    id="forum-draft-category"
                    className="form-control"
                    value={draft.category}
                    onChange={(e) =>
                      setDraft({ ...draft, category: e.target.value as ForumThread['category'] })
                    }
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="toolbar-field">
                  <label className="toolbar-label" htmlFor="forum-draft-tags">
                    Tags (comma separated)
                  </label>
                  <input
                    id="forum-draft-tags"
                    className="form-control"
                    placeholder="organic, aldehydes, neet"
                    maxLength={120}
                    value={draft.tags}
                    onChange={(e) => setDraft({ ...draft, tags: e.target.value })}
                  />
                </div>
              </div>

              <div
                className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-3"
                style={{ borderTop: '1px solid var(--line-soft)' }}
              >
                <button
                  type="button"
                  className="btn btn-quiet"
                  onClick={() => {
                    triggerAIQuickPrompt(
                      draft.title
                        ? `Explain this to me before I post it on the forum: ${draft.title}. ${draft.body}`
                        : 'Help me phrase a doubt for the discussion forum.',
                    );
                    setIsComposing(false);
                  }}
                >
                  <Sparkles className="ic" aria-hidden="true" /> Ask the AI tutor first
                </button>
                <div className="flex items-center gap-2">
                  <p id="forum-title-requirement" className="gb-note mb-0">
                    {draft.title.trim().length < 8
                      ? 'Title me kam se kam 8 characters likhein to post active hoga.'
                      : ''}
                  </p>
                  <button
                    type="button"
                    className="btn btn-outline"
                    onClick={() => setIsComposing(false)}
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={publish}
                    disabled={draft.title.trim().length < 8}
                    aria-describedby={
                      draft.title.trim().length < 8 ? 'forum-title-requirement' : undefined
                    }
                  >
                    Post thread
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Thread detail */}
      {openThread && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center p-3 sm:p-6 overflow-y-auto"
          style={{ background: 'rgba(20, 30, 24, .55)' }}
          onClick={() => setOpenId(null)}
        >
          <div
            className="card-desk w-full max-w-3xl my-4"
            style={{ padding: 0 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div
              className="p-4 sm:p-5 flex items-start justify-between gap-3"
              style={{ borderBottom: '1px solid var(--line-soft)' }}
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="chip chip-quiet">{openThread.category}</span>
                  {openThread.tags.map((t) => (
                    <span key={t} className="chip chip-quiet font-mono">
                      <Tag className="ic" aria-hidden="true" />
                      {t}
                    </span>
                  ))}
                </div>
                <h2 className="card-title mt-1.5">{openThread.title}</h2>
                <p className="gb-note mb-0 mt-1">
                  {openThread.authorName} • {timeAgo(openThread.createdAt)} • {openThread.views}{' '}
                  view{openThread.views === 1 ? '' : 's'}
                </p>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                {openThread.userId === currentUser.id && (
                  <button
                    type="button"
                    className="btn btn-danger-text btn-sm"
                    aria-label="Delete thread"
                    title="Delete thread"
                    onClick={() => {
                      deleteThread(openThread.id);
                      setOpenId(null);
                    }}
                  >
                    <Trash2 className="ic" aria-hidden="true" />
                  </button>
                )}
                <button
                  type="button"
                  className="btn btn-quiet btn-sm"
                  aria-label="Close thread"
                  onClick={() => setOpenId(null)}
                >
                  <X className="ic" aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="p-4 sm:p-5 space-y-4">
              <p className="whitespace-pre-line" style={{ lineHeight: 1.6 }}>
                {openThread.body || '—'}
              </p>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="button"
                  className={`btn btn-sm${openThread.upvotes.includes(currentUser.id) ? ' btn-primary' : ' btn-outline'}`}
                  aria-pressed={openThread.upvotes.includes(currentUser.id)}
                  disabled={isParent}
                  title={isParent ? 'Parents read along — voting is for students & faculty' : 'Upvote'}
                  onClick={() => {
                    if (!isParent) upvoteThread(openThread.id);
                  }}
                >
                  <ArrowBigUp className="ic" aria-hidden="true" /> {openThread.upvotes.length} found
                  this useful
                </button>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() => {
                    triggerAIQuickPrompt(
                      `Forum doubt: ${openThread.title}\n${openThread.body}\nExplain it step by step, then give me one similar practice question.`,
                    );
                    setOpenId(null);
                  }}
                >
                  <Sparkles className="ic" aria-hidden="true" /> Explain to me
                </button>
                {!isParent && (
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    onClick={() => askInChat(openThread)}
                  >
                    <CornerDownLeft className="ic" aria-hidden="true" /> Push to chat
                  </button>
                )}
              </div>

              {/* replies */}
              <div
                className="space-y-3 pt-3"
                style={{ borderTop: '1px solid var(--line-soft)' }}
              >
                <h3 className="card-eyebrow mb-0">
                  {openThread.replies?.length || 0} answer
                  {openThread.replies?.length === 1 ? '' : 's'}
                </h3>
                {(openThread.replies || [])
                  .slice()
                  .sort(
                    (a, b) =>
                      Number(Boolean(b.isAcceptedAnswer)) - Number(Boolean(a.isAcceptedAnswer)) ||
                      b.upvotes.length - a.upvotes.length,
                  )
                  .map((r) => (
                    <div
                      key={r.id}
                      className="inset-panel p-3.5"
                      style={
                        r.isAcceptedAnswer ? { borderColor: 'var(--brand-fill)' } : undefined
                      }
                    >
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className={`avatar av-${r.authorName.charCodeAt(0) % 6}`} aria-hidden="true">
                          {r.authorName.slice(0, 1).toUpperCase()}
                        </span>
                        <span className="text-xs" style={{ fontWeight: 700 }}>{r.authorName}</span>
                        <span
                          className="gb-note mb-0"
                          style={{ textTransform: 'uppercase', letterSpacing: '.07em', fontSize: '.66rem' }}
                        >
                          {r.authorRole.replace('_', ' ')}
                        </span>
                        {r.isAcceptedAnswer && (
                          <span className="chip chip-emerald">
                            <CheckCircle2 className="ic" aria-hidden="true" /> Accepted
                          </span>
                        )}
                        <span className="ml-auto gb-note mb-0">{timeAgo(r.createdAt)}</span>
                      </div>
                      <p className="mt-2 whitespace-pre-line" style={{ lineHeight: 1.55 }}>
                        {r.text}
                      </p>
                      <div className="flex items-center gap-2 mt-2">
                        <button
                          type="button"
                          className={`btn btn-sm${r.upvotes.includes(currentUser.id) ? ' btn-primary' : ' btn-outline'}`}
                          aria-pressed={r.upvotes.includes(currentUser.id)}
                          disabled={isParent}
                          title={isParent ? 'Parents read along — voting is for students & faculty' : 'Upvote'}
                          onClick={() => {
                            if (!isParent) upvoteReply(openThread.id, r.id);
                          }}
                        >
                          <ArrowBigUp className="ic" aria-hidden="true" /> {r.upvotes.length}
                        </button>
                        {openThread.userId === currentUser.id && (
                          <button
                            type="button"
                            className="btn btn-sm btn-outline"
                            onClick={() => acceptReply(openThread.id, r.id)}
                          >
                            <CheckCircle2 className="ic" aria-hidden="true" />{' '}
                            {r.isAcceptedAnswer ? 'Unmark' : 'Mark as answer'}
                          </button>
                        )}
                      </div>
                    </div>
                  ))}

                {isParent ? (
                  <p className="inset-panel p-3 gb-note mb-0">
                    You’re reading along as a parent — only students and faculty can post answers
                    here. To discuss this thread, open{' '}
                    <button
                      type="button"
                      className="link-more"
                      onClick={() => setCurrentView('doubt-chat')}
                    >
                      Chat → Add Teacher
                    </button>{' '}
                    and message your child’s teacher.
                  </p>
                ) : (
                  <div className="flex flex-col sm:flex-row gap-2 pt-1">
                    <textarea
                      className="form-control w-full flex-1"
                      rows={3}
                      placeholder={
                        currentUser.id
                          ? 'Write an answer — cite the NCERT page or the formula you used.'
                          : 'Sign in to answer'
                      }
                      maxLength={2000}
                      value={replyText}
                      onChange={(e) => setReplyText(e.target.value)}
                      aria-label="Write an answer"
                    />
                    <button
                      type="button"
                      className="btn btn-primary self-end"
                      onClick={() => {
                        if (!replyText.trim()) return;
                        replyToThread(openThread.id, replyText);
                        setReplyText('');
                      }}
                    >
                      Post answer
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
