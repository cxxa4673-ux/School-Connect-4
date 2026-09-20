import React, { useMemo, useState } from 'react';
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

const card = 'bg-slate-800/70 border border-slate-700/60 rounded-2xl p-5 backdrop-blur';
const inputCls =
  'bg-slate-900/60 border border-slate-700 rounded-lg px-3 py-2.5 text-sm text-slate-200 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500';
const btnPrimary =
  'inline-flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-500 text-white rounded-xl px-4 py-2.5 text-sm font-semibold shadow-lg shadow-blue-600/30 active:scale-95 transition';

export const ForumView: React.FC = () => {
  const { forumThreads, createThread, replyToThread, upvoteThread, upvoteReply, acceptReply, deleteThread, registerThreadView } = useStudy();
  const { currentUser, triggerAIQuickPrompt, sendMessage, channels, setActiveChannelId, setCurrentView } = useApp();

  const [category, setCategory] = useState<ForumThread['category'] | 'All'>('All');
  const [sort, setSort] = useState<ForumSort>('recent');
  const [query, setQuery] = useState('');
  const [openId, setOpenId] = useState<string | null>(null);
  const [isComposing, setIsComposing] = useState(false);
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

  return (
    <div className="space-y-5 max-w-[1200px] mx-auto pb-12">
      {/* Header */}
      <div className="p-5 rounded-xl bg-gradient-to-r from-slate-900 via-sky-950/60 to-slate-900 border border-sky-500/30 text-white shadow-lg flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-sky-500/20 text-sky-200 border border-sky-500/30">
              Discussion Forum
            </span>
            <span className="text-[11px] text-slate-400 font-mono">
              {forumThreads.length} thread{forumThreads.length === 1 ? '' : 's'} •{' '}
              {forumThreads.reduce((n, t) => n + (t.replies?.length || 0), 0)} answers
            </span>
          </div>
          <h1 className="text-xl sm:text-2xl font-black text-white mt-1">Ask once, answered forever</h1>
          <p className="text-xs text-slate-300 max-w-xl">
            Doubts that deserve a permanent answer go here: searchable, upvotable, and the asker marks the answer
            that solved it.
          </p>
        </div>
        {isParent ? (
          <span className="text-[11px] text-slate-300 bg-slate-800/70 border border-slate-700 rounded-xl px-4 py-2.5 font-semibold">
            Read-only for parents — students &amp; faculty post here
          </span>
        ) : (
          <button className={btnPrimary} onClick={() => setIsComposing(true)}>
            <Plus className="w-4 h-4" /> New discussion
          </button>
        )}
      </div>

      {/* Filters */}
      <div className="p-3 rounded-xl bg-slate-900 border border-slate-800 space-y-3">
        <div className="flex flex-col sm:flex-row gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input className={`${inputCls} w-full pl-9`} placeholder="Search titles, bodies, tags and replies…" value={query} onChange={(e) => setQuery(e.target.value)} />
          </div>
          <div className="flex items-center gap-1 bg-slate-800/80 border border-slate-700 rounded-lg p-1">
            {(['recent', 'top', 'active', 'unanswered'] as const).map((s) => (
              <button
                key={s}
                onClick={() => setSort(s)}
                className={`px-3 py-1.5 rounded-md text-[11px] font-bold capitalize transition ${
                  sort === s ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {s}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto custom-scrollbar pb-0.5">
          <button
            onClick={() => setCategory('All')}
            className={`px-3 py-1.5 rounded-lg text-[11px] font-bold whitespace-nowrap transition ${
              category === 'All' ? 'bg-slate-700 text-white' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            All ({forumThreads.length})
          </button>
          {CATEGORIES.map((c) => (
            <button
              key={c}
              onClick={() => setCategory(c)}
              className={`px-3 py-1.5 rounded-lg text-[11px] font-bold whitespace-nowrap transition ${
                category === c ? 'bg-slate-700 text-white' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {c} {counts[c] ? `(${counts[c]})` : ''}
            </button>
          ))}
        </div>
      </div>

      {/* Thread list */}
      {filtered.length === 0 ? (
        <div className={card}>
          <div className="text-center py-8">
            <MessagesSquare className="w-9 h-9 text-slate-600 mx-auto mb-2" />
            <p className="text-sm font-bold text-white">{forumThreads.length === 0 ? 'The forum is empty' : 'No threads match those filters'}</p>
            <p className="text-[11px] text-slate-400 mt-1 max-w-md mx-auto">
              {forumThreads.length === 0
                ? 'Post the doubt you were too shy to ask in class. It stays searchable and somebody will answer it.'
                : 'Clear the search or pick another category.'}
            </p>
            {forumThreads.length === 0 && !isParent && (
              <button className={`${btnPrimary} mt-4`} onClick={() => setIsComposing(true)}>
                <Plus className="w-4 h-4" /> Start the first thread
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((t) => {
            const voted = t.upvotes.includes(currentUser.id);
            return (
              <div
                key={t.id}
                className="p-4 rounded-2xl bg-slate-900 border border-slate-800 hover:border-slate-700 transition flex gap-4 cursor-pointer"
                onClick={() => setOpenId(t.id)}
              >
                <div className="flex flex-col items-center gap-1 shrink-0 w-14">
                  <button
                    className={`w-10 h-10 rounded-xl border flex flex-col items-center justify-center transition ${
                      voted ? 'bg-blue-600/25 border-blue-500/60 text-blue-200' : 'bg-slate-800 border-slate-700 text-slate-300 hover:border-blue-500/50'
                    }`}
                    onClick={(e) => {
                      e.stopPropagation();
                      if (!isParent) upvoteThread(t.id);
                    }}
                    disabled={isParent}
                    title={isParent ? 'Parents read along — voting is for students & faculty' : voted ? 'Remove your upvote' : 'Upvote'}
                  >
                    <ArrowBigUp className="w-4 h-4" />
                    <span className="text-[11px] font-black leading-none">{t.upvotes.length}</span>
                  </button>
                  <span className="text-[9px] uppercase text-slate-500 font-bold">{t.isResolved ? 'solved' : 'open'}</span>
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    {t.isPinned && <Pin className="w-3 h-3 text-amber-300" />}
                    <h2 className="text-sm font-bold text-white truncate max-w-[70ch]">{t.title}</h2>
                    <span className="text-[9px] px-1.5 py-0.5 rounded bg-sky-500/15 border border-sky-500/30 text-sky-300 font-bold uppercase">{t.category}</span>
                    {t.isResolved && (
                      <span className="text-[9px] px-1.5 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 font-bold uppercase inline-flex items-center gap-1">
                        <CheckCircle2 className="w-2.5 h-2.5" /> Answered
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-400 mt-1 line-clamp-2 leading-relaxed">{t.body || 'No description.'}</p>
                  {t.tags.length > 0 && (
                    <div className="flex items-center gap-1.5 mt-2 flex-wrap">
                      {t.tags.map((tag) => (
                        <span key={tag} className="text-[9px] px-1.5 py-0.5 rounded bg-slate-800 border border-slate-700 text-slate-400 font-mono">
                          #{tag}
                        </span>
                      ))}
                    </div>
                  )}
                  <div className="flex items-center gap-3 mt-2 text-[10px] text-slate-500">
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

      {/* Compose */}
      {isComposing && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4" onClick={() => setIsComposing(false)}>
          <div className="w-full max-w-2xl bg-slate-900 border border-slate-700 rounded-2xl p-5 space-y-4 shadow-2xl max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h2 className="text-base font-bold text-white">Start a discussion</h2>
              <button className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800" onClick={() => setIsComposing(false)}>
                <X className="w-5 h-5" />
              </button>
            </div>

            <label className="block">
              <span className="text-[11px] uppercase tracking-wide text-slate-400 font-bold">Title (be specific — it is what people search)</span>
              <input
                className={`${inputCls} w-full mt-1`}
                placeholder="Why does benzaldehyde not reduce Fehling’s solution but formaldehyde does?"
                maxLength={120} value={draft.title}
                onChange={(e) => setDraft({ ...draft, title: e.target.value })}
              />
            </label>

            <label className="block">
              <span className="text-[11px] uppercase tracking-wide text-slate-400 font-bold">What have you tried? Where exactly are you stuck?</span>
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
                <span className="text-[11px] uppercase tracking-wide text-slate-400 font-bold">Category</span>
                <select className={`${inputCls} w-full mt-1`} value={draft.category} onChange={(e) => setDraft({ ...draft, category: e.target.value as ForumThread['category'] })}>
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className="text-[11px] uppercase tracking-wide text-slate-400 font-bold">Tags (comma separated)</span>
                <input className={`${inputCls} w-full mt-1`} placeholder="organic, aldehydes, neet" maxLength={120} value={draft.tags} onChange={(e) => setDraft({ ...draft, tags: e.target.value })} />
              </label>
            </div>

            <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2 border-t border-slate-800">
              <button
                className="text-[11px] text-purple-300 hover:text-purple-200 font-bold inline-flex items-center gap-1.5"
                onClick={() => {
                  triggerAIQuickPrompt(draft.title ? `Explain this to me before I post it on the forum: ${draft.title}. ${draft.body}` : 'Help me phrase a doubt for the discussion forum.');
                  setIsComposing(false);
                }}
              >
                <Sparkles className="w-3.5 h-3.5" /> Ask the AI tutor first
              </button>
              <div className="flex gap-2">
                <button className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold" onClick={() => setIsComposing(false)}>
                  Cancel
                </button>
                <button className={btnPrimary} onClick={publish} disabled={draft.title.trim().length < 8}>
                  Post thread
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Thread detail */}
      {openThread && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-start justify-center p-3 sm:p-6 overflow-y-auto" onClick={() => setOpenId(null)}>
          <div className="w-full max-w-3xl bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl my-4" onClick={(e) => e.stopPropagation()}>
            <div className="p-5 border-b border-slate-800 flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-[9px] px-1.5 py-0.5 rounded bg-sky-500/15 border border-sky-500/30 text-sky-300 font-bold uppercase">{openThread.category}</span>
                  {openThread.tags.map((t) => (
                    <span key={t} className="text-[9px] px-1.5 py-0.5 rounded bg-slate-800 border border-slate-700 text-slate-400 font-mono inline-flex items-center gap-1">
                      <Tag className="w-2 h-2" />{t}
                    </span>
                  ))}
                </div>
                <h2 className="text-lg font-black text-white mt-1.5">{openThread.title}</h2>
                <p className="text-[11px] text-slate-500 mt-1">
                  {openThread.authorName} • {timeAgo(openThread.createdAt)} • {openThread.views} view{openThread.views === 1 ? '' : 's'}
                </p>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                {openThread.userId === currentUser.id && (
                  <button
                    className="p-2 rounded-lg text-slate-500 hover:text-rose-300 hover:bg-rose-500/10"
                    title="Delete thread"
                    onClick={() => {
                      deleteThread(openThread.id);
                      setOpenId(null);
                    }}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
                <button className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800" onClick={() => setOpenId(null)}>
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="p-5 space-y-4">
              <p className="text-sm text-slate-200 whitespace-pre-line leading-relaxed">{openThread.body || '—'}</p>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-bold border transition ${
                    openThread.upvotes.includes(currentUser.id)
                      ? 'bg-blue-600/25 border-blue-500/50 text-blue-200'
                      : 'bg-slate-800 border-slate-700 text-slate-300 hover:border-blue-500/50'
                  }`}
                  onClick={() => {
                    if (!isParent) upvoteThread(openThread.id);
                  }}
                  disabled={isParent}
                  title={isParent ? 'Parents read along — voting is for students & faculty' : 'Upvote'}
                >
                  <ArrowBigUp className="w-3.5 h-3.5" /> {openThread.upvotes.length} found this useful
                </button>
                <button
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-purple-600/20 hover:bg-purple-600/35 border border-purple-500/30 text-purple-200 text-[11px] font-bold transition"
                  onClick={() => {
                    triggerAIQuickPrompt(`Forum doubt: ${openThread.title}\n${openThread.body}\nExplain it step by step, then give me one similar practice question.`);
                    setOpenId(null);
                  }}
                >
                  <Sparkles className="w-3.5 h-3.5" /> Explain to me
                </button>
                {!isParent && (
                  <button
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-[11px] font-bold transition"
                    onClick={() => askInChat(openThread)}
                  >
                    <CornerDownLeft className="w-3.5 h-3.5" /> Push to chat
                  </button>
                )}
              </div>

              {/* replies */}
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
                        <span className="w-6 h-6 rounded-full bg-slate-700 flex items-center justify-center text-[10px] font-black text-white">
                          {r.authorName.slice(0, 1).toUpperCase()}
                        </span>
                        <span className="text-[11px] font-bold text-white">{r.authorName}</span>
                        <span className="text-[9px] uppercase text-slate-500 font-bold">{r.authorRole.replace('_', ' ')}</span>
                        {r.isAcceptedAnswer && (
                          <span className="text-[9px] px-1.5 py-0.5 rounded bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 font-bold uppercase inline-flex items-center gap-1">
                            <CheckCircle2 className="w-2.5 h-2.5" /> Accepted
                          </span>
                        )}
                        <span className="ml-auto text-[10px] text-slate-500">{timeAgo(r.createdAt)}</span>
                      </div>
                      <p className="text-[13px] text-slate-200 mt-2 whitespace-pre-line leading-relaxed">{r.text}</p>
                      <div className="flex items-center gap-2 mt-2">
                        <button
                          className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-1 rounded border transition ${
                            r.upvotes.includes(currentUser.id) ? 'bg-blue-600/25 border-blue-500/50 text-blue-200' : 'bg-slate-800 border-slate-700 text-slate-400 hover:text-slate-200'
                          }`}
                          onClick={() => {
                            if (!isParent) upvoteReply(openThread.id, r.id);
                          }}
                          disabled={isParent}
                          title={isParent ? 'Parents read along — voting is for students & faculty' : 'Upvote'}
                        >
                          <ArrowBigUp className="w-3 h-3" /> {r.upvotes.length}
                        </button>
                        {openThread.userId === currentUser.id && (
                          <button
                            className="text-[10px] font-bold text-emerald-300 hover:text-emerald-200 inline-flex items-center gap-1"
                            onClick={() => acceptReply(openThread.id, r.id)}
                          >
                            <CheckCircle2 className="w-3 h-3" /> {r.isAcceptedAnswer ? 'Unmark' : 'Mark as answer'}
                          </button>
                        )}
                      </div>
                    </div>
                  ))}

                {isParent ? (
                  <p className="text-xs text-slate-400 bg-slate-800/60 border border-slate-700 rounded-xl px-4 py-3 leading-relaxed">
                    You’re reading along as a parent — only students and faculty can post answers here. To discuss
                    this thread, open{' '}
                    <button
                      onClick={() => setCurrentView('doubt-chat')}
                      className="font-bold text-emerald-300 hover:text-emerald-200 underline underline-offset-2"
                    >
                      Chat → Add Teacher
                    </button>{' '}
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
                    <button
                      className={`${btnPrimary} self-end`}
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
