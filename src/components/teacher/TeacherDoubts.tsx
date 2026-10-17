import React from 'react';
import { HelpCircle, MessageCircle, Plus, Send } from 'lucide-react';
import { teacherInitials, teacherSubjectTone } from './TeacherPortalShell';
import type { TeacherDoubt } from './TeacherPortalShell';

interface TeacherDoubtsProps {
  doubts: TeacherDoubt[];
  totalThreads: number;
  onReply: (channelId: string) => void;
  onStartChat: () => void;
}

const TeacherDoubts: React.FC<TeacherDoubtsProps> = ({
  doubts,
  totalThreads,
  onReply,
  onStartChat,
}) => {
  const [subject, setSubject] = React.useState('all');
  const [query, setQuery] = React.useState('');

  const subjects = Array.from(new Set(doubts.map((doubt) => doubt.subject || 'General')));
  const visible = doubts
    .filter((doubt) => (subject === 'all' ? true : (doubt.subject || 'General') === subject))
    .filter((doubt) =>
      query.trim()
        ? `${doubt.studentName || ''} ${doubt.title || ''} ${doubt.lastMessage || ''}`
            .toLowerCase()
            .includes(query.trim().toLowerCase())
        : true,
    );

  return (
    <>
      <div className="stat-row" aria-label="Doubt queue at a glance">
        <div className="stat">
          <p className="stat-label">
            <HelpCircle className="ic" aria-hidden="true" />
            Open threads
          </p>
          <p className="stat-value">{doubts.length}</p>
          <p className="stat-note">Oldest first</p>
        </div>
        <div className="stat">
          <p className="stat-label">
            <MessageCircle className="ic" aria-hidden="true" />
            All threads
          </p>
          <p className="stat-value">{totalThreads}</p>
          <p className="stat-note">Channels that carry a doubt</p>
        </div>
        <div className="stat">
          <p className="stat-label">
            <Send className="ic" aria-hidden="true" />
            Cleared
          </p>
          <p className="stat-value">{Math.max(0, totalThreads - doubts.length)}</p>
          <p className="stat-note">
            {totalThreads
              ? `${Math.round(((totalThreads - doubts.length) / totalThreads) * 100)}% resolved`
              : 'No thread yet'}
          </p>
        </div>
        <div className="stat">
          <p className="stat-label">
            <Plus className="ic" aria-hidden="true" />
            Subjects waiting
          </p>
          <p className="stat-value">{subjects.length}</p>
          <p className="stat-note">{subjects.length ? subjects.join(' · ') : 'Nothing pending'}</p>
        </div>
      </div>

      <div className="row g-4 align-items-start">
        <div className="col-xl-8">
          <section className="card-desk" aria-labelledby="doubt-list-title">
            <header className="card-desk-head">
              <div>
                <p className="card-eyebrow">Reply queue</p>
                <h2 id="doubt-list-title" className="card-title">
                  {visible.length} doubt{visible.length === 1 ? '' : 's'} in this view
                </h2>
              </div>
            </header>

            <div className="toolbar toolbar-inset" role="group" aria-label="Filter doubts">
              <div className="seg seg-sm">
                <button
                  type="button"
                  className="seg-btn"
                  aria-pressed={subject === 'all'}
                  onClick={() => setSubject('all')}
                >
                  All <span>{doubts.length}</span>
                </button>
                {subjects.map((entry) => (
                  <button
                    key={entry}
                    type="button"
                    className="seg-btn"
                    aria-pressed={subject === entry}
                    onClick={() => setSubject(entry)}
                  >
                    {entry}
                    <span>{doubts.filter((doubt) => (doubt.subject || 'General') === entry).length}</span>
                  </button>
                ))}
              </div>
              <div className="toolbar-field toolbar-grow">
                <label className="visually-hidden" htmlFor="doubt-search">
                  Search doubts
                </label>
                <input
                  type="search"
                  id="doubt-search"
                  className="form-control form-control-sm"
                  placeholder="Search a student or a message"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  autoComplete="off"
                />
              </div>
            </div>

            {visible.length === 0 ? (
              <div className="py-4">
                <p className="empty-note">
                  {doubts.length === 0
                    ? 'No open doubts yet. When a student sends you a doubt, the thread lands here with their latest message.'
                    : 'No doubt matches this filter.'}
                </p>
                {doubts.length === 0 && (
                  <div className="form-actions justify-content-center">
                    <button type="button" className="btn btn-primary" onClick={onStartChat}>
                      <Plus className="ic" aria-hidden="true" />
                      Add a Student by Unique ID to start a doubt
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <ul className="assign-list">
                {visible.map((doubt) => {
                  const tone = teacherSubjectTone(doubt.subject);
                  return (
                    <li className="assign-item" key={doubt.id}>
                      <span className="avatar av-1" aria-hidden="true">
                        {teacherInitials(doubt.studentName)}
                      </span>
                      <div className="assign-main">
                        <p className="assign-kicker">
                          <span className={`chip chip-${tone}`}>
                            <span className="chip-dot" aria-hidden="true" />
                            {doubt.subject || 'General'}
                          </span>
                          <span className="gb-type t-essay">Doubt</span>
                        </p>
                        <h3 className="assign-title">
                          {doubt.studentName || 'Student'}
                          {doubt.title ? ` · ${doubt.title}` : ''}
                        </h3>
                        <p className="assign-meta">
                          <span>{doubt.lastMessage || 'Open the thread to read the question.'}</span>
                          {doubt.lastMessageTime && <span>{doubt.lastMessageTime}</span>}
                        </p>
                      </div>
                      <span className="pill pill-marking">To reply</span>
                      <button
                        type="button"
                        className="btn btn-sm btn-primary"
                        onClick={() => onReply(doubt.id)}
                      >
                        Reply
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
            <p className="card-foot-note">
              <HelpCircle className="ic" aria-hidden="true" />
              A reply happens inside the thread, so the student keeps the whole explanation.
            </p>
          </section>
        </div>

        <div className="col-xl-4">
          <section className="card-desk" aria-labelledby="doubt-help-title">
            <header className="card-desk-head">
              <div>
                <p className="card-eyebrow">How this queue works</p>
                <h2 id="doubt-help-title" className="card-title">
                  Clear the backlog
                </h2>
              </div>
            </header>
            <ul className="people">
              <li className="person">
                <span className="notify-ic" aria-hidden="true">
                  1
                </span>
                <span className="person-main">
                  <span className="person-name">Open the thread</span>
                  <span className="person-note">Read the student’s question and any working they sent.</span>
                </span>
              </li>
              <li className="person">
                <span className="notify-ic" aria-hidden="true">
                  2
                </span>
                <span className="person-main">
                  <span className="person-name">Reply in chat</span>
                  <span className="person-note">The reply lives with the question, not in a separate inbox.</span>
                </span>
              </li>
              <li className="person">
                <span className="notify-ic" aria-hidden="true">
                  3
                </span>
                <span className="person-main">
                  <span className="person-name">Mark it resolved</span>
                  <span className="person-note">Resolved threads leave the queue and count towards your cleared share.</span>
                </span>
              </li>
            </ul>
            <div className="form-actions">
              <button type="button" className="btn btn-outline" onClick={onStartChat}>
                <MessageCircle className="ic" aria-hidden="true" />
                Open messages
              </button>
            </div>
          </section>
        </div>
      </div>
    </>
  );
};

export default TeacherDoubts;
