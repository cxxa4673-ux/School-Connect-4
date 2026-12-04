import React, { useEffect, useState } from 'react';
import { X, Search, UserCheck, BookOpen, GraduationCap, Sparkles, MessageSquare, CircleCheck as CheckCircle2, ShieldCheck, Star, Clock, Send } from 'lucide-react';
import { Button } from '../ui/Button';
import { Chip } from '../ui/Chip';
import { TEACHERS_DIRECTORY, TeacherDirectoryItem } from '../../data/mockData';
import { SubjectName } from '../../types';
import { useApp } from '../../context/AppContext';
import { isDemoUser } from '../../lib/userScope';
import { displayError } from '../../lib/userFacingError';
import { getStorageMode } from '../../lib/config';
import { listLocalProfilesByRole } from '../../services/authService';
import { findTeacherDirectory } from '../../services/dataService';

interface AddTeacherModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectTeacher: (teacher: TeacherDirectoryItem) => void | { success: boolean; message: string } | Promise<void | { success: boolean; message: string }>;
  onAddByUniqueId: (teacherId: string) => Promise<{ success: boolean; message: string }>;
  existingTeacherIds?: string[];
  childName?: string;
}

export const AddTeacherModal: React.FC<AddTeacherModalProps> = ({
  isOpen,
  onClose,
  onSelectTeacher,
  onAddByUniqueId,
  existingTeacherIds = [],
  childName = 'your child',
}) => {
  const { currentUser, onlineUserIds } = useApp();
  const isStudentMode = currentUser.role === 'student';
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSubject, setSelectedSubject] = useState<SubjectName | 'All'>('All');
  const [uniqueIdInput, setUniqueIdInput] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [realTeachers, setRealTeachers] = useState<TeacherDirectoryItem[]>([]);
  const [dirLoading, setDirLoading] = useState(false);
  const [dirError, setDirError] = useState<string | null>(null);
  const [retry, setRetry] = useState(0);
  const [connecting, setConnecting] = useState(false);

  // Escape closes the modal — declared before the early return (hooks rule).
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  // Real faculty directory (H7): demo sessions browse the showcase; real
  // users get REAL teacher accounts — on-device registrations in local mode,
  // the cross-row-readable directory columns in Supabase mode. Unknowns stay
  // unknown ('General' subject, 'Not shared' strings) instead of invented.
  useEffect(() => {
    if (!isOpen || isDemoUser(currentUser)) return;
    let cancelled = false;
    setDirError(null);
    const timer = window.setTimeout(async () => {
      if (getStorageMode() === 'supabase') {
        setDirLoading(true);
        try {
          const rows = await findTeacherDirectory(50, searchQuery);
          if (cancelled) return;
          setRealTeachers(
            rows.map((r) => ({
              id: r.id,
              schoolConnectId: r.schoolConnectId,
              name: r.name,
              subject: 'General' as const,
              qualifications: 'Not shared',
              rating: 0,
              totalReviews: 0,
              avatar: r.avatar || `https://api.dicebear.com/7.x/bottts/svg?seed=${r.schoolConnectId}`,
              status: 'Offline' as const,
              bio: r.institutionName ? `Faculty member · ${r.institutionName}` : 'Faculty member',
              assignedChildName: childName,
              experience: 'Not shared',
            }))
          );
        } catch {
          if (!cancelled) { setRealTeachers([]); setDirError('Could not load the teacher directory. Please retry.'); }
        } finally {
          if (!cancelled) setDirLoading(false);
        }
      } else {
        const locals = listLocalProfilesByRole('teacher');
        setRealTeachers(
          locals.map((p) => ({
            id: p.id,
            schoolConnectId: p.schoolConnectId,
            name: p.name,
            subject: p.subject || p.subjects?.[0] || ('General' as const),
            qualifications: p.qualifications || 'Not shared',
            rating: p.rating || 0,
            totalReviews: p.totalRatings || 0,
            avatar: p.avatar,
            status: 'Offline' as const,
            bio: p.bio || 'Faculty member',
            assignedChildName: childName,
            experience: p.experience || 'Not shared',
          }))
        );
      }
    }, 250);
    return () => {
      window.clearTimeout(timer);
      cancelled = true;
    };
  }, [isOpen, currentUser.id, childName, searchQuery, retry]);

  if (!isOpen) return null;

  const subjects: Array<SubjectName | 'All'> = ['All', 'Physics', 'Chemistry', 'Mathematics', 'Biology'];

  // TEACHERS_DIRECTORY is seeded demo content. A real user must not browse or
  // message those teachers — they get the real directory loaded above.
  const isRealDirectory = !isDemoUser(currentUser);
  const directory = isRealDirectory ? realTeachers : TEACHERS_DIRECTORY;

  const filteredTeachers = directory.filter((tch) => {
    const matchesSubject = selectedSubject === 'All' || tch.subject === selectedSubject;
    const q = searchQuery.trim().toLowerCase();
    const matchesSearch =
      tch.name.toLowerCase().includes(q) ||
      tch.subject.toLowerCase().includes(q) ||
      tch.schoolConnectId.toLowerCase().includes(q) ||
      (tch.qualifications || '').toLowerCase().includes(q) ||
      (tch.bio || '').toLowerCase().includes(q);
    return matchesSubject && matchesSearch;
  });

  const handleIdSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!uniqueIdInput.trim() || connecting) return;
    setConnecting(true);
    try {
      const result = await onAddByUniqueId(uniqueIdInput.trim());
      if (result.success) {
        setFeedback({ type: 'success', message: result.message });
        setTimeout(() => {
          setFeedback(null);
          setUniqueIdInput('');
          onClose();
        }, 1000);
      } else {
        setFeedback({ type: 'error', message: result.message });
      }
    } catch (err) {
      // A rejected add (offline, expired session) used to look like a wrong ID:
      // the spinner stopped and no message was shown.
      setFeedback({
        type: 'error',
        message: displayError(String((err as Error)?.message || err), 'Teacher ko add nahi kar paye. Connection check karke dobara try karein.'),
      });
    } finally {
      setConnecting(false);
    }
  };

  const getSubjectBadgeColor = (subject: SubjectName | 'General') => {
    switch (subject) {
      case 'Physics':
        return 'bg-[var(--brand-soft)] text-[var(--brand-ink)] border-[var(--brand)]';
      case 'Chemistry':
        return 'bg-[var(--brand-soft)] text-[var(--brand-ink)] border-[var(--brand)]';
      case 'Mathematics':
        return 'bg-[var(--warn-soft)] text-[var(--warn-ink)] border-[var(--line-2)]';
      case 'Biology':
        return 'bg-[var(--accent-soft)] text-[var(--danger)] border-[var(--danger)]';
      default:
        return 'bg-[var(--bg)] text-[var(--ink)] border-[var(--line)]';
    }
  };

  return (
    <div
      id="add-teacher-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={isStudentMode ? 'Find a teacher and start a conversation' : 'School faculty directory'}
      className="animate-fadeIn fixed inset-0 z-50 flex items-center justify-center bg-[var(--ink)] p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        id="add-teacher-modal-card"
        className="w-full max-w-2xl bg-[var(--surface)] rounded-2xl shadow-2xl border border-[var(--line)] flex flex-col max-h-[88vh] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="px-6 py-4 bg-gradient-to-r from-[var(--brand)] to-[var(--sci)] text-[var(--ink)] flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[var(--surface)] flex items-center justify-center backdrop-blur-xs">
              <GraduationCap className="w-5 h-5 text-[var(--ink)]" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-[var(--ink)] leading-snug">
                {isStudentMode ? 'Find a Teacher' : <>Child&apos;s Subject Teachers</>}
              </h2>
              {/* `emerald-100` existed nowhere else. On the emerald
                  header the ramp's body colour reads better and does not add a
                  tenth palette entry. */}
              <p className="text-xs text-[var(--ink-2)]">
                {isStudentMode
                  ? 'Search faculty and start a direct doubt conversation'
                  : `Direct faculty messaging & doubt discussions for ${childName}`}
              </p>
            </div>
          </div>
          <Button
            id="close-add-teacher-modal-btn"
            variant="ghost"
            onClick={onClose}
            aria-label="Close"
            title="Close"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </Button>
        </div>

        {/* Quick Add By ID / Search Controls */}
        <div className="p-5 border-b border-[var(--line)] bg-[var(--bg)] space-y-3 shrink-0">
          <form onSubmit={handleIdSubmit} className="flex gap-2">
            <div className="relative flex-1">
              <Sparkles className="w-4 h-4 text-[var(--brand-ink)] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                id="teacher-unique-id-input"
                type="text"
                value={uniqueIdInput}
                onChange={(e) => {
                  setUniqueIdInput(e.target.value);
                  if (feedback) setFeedback(null);
                }}
                placeholder="Enter Teacher School-Connect ID (e.g. SC-TCH-3120)"
                className="w-full pl-9 pr-3 py-2 text-sm bg-[var(--bg)] text-[var(--ink)] placeholder:text-[var(--muted)] border border-[var(--line)] rounded-xl focus:outline-none focus:ring-2 focus:ring-[color:var(--brand)] focus:border-[var(--brand)] font-mono"
              />
            </div>
            <Button id="add-teacher-by-id-btn" type="submit" variant="success" loading={connecting} className="shrink-0">
              <Send className="w-3.5 h-3.5" aria-hidden="true" />
              Connect
            </Button>
          </form>

          {feedback && (
            <div
              className={`p-2.5 rounded-lg text-xs font-medium flex items-center gap-2 ${
                feedback.type === 'success'
                  ? 'bg-[var(--brand-soft)] text-[var(--brand-ink)] border border-[var(--brand)]'
                  : 'bg-[var(--accent-soft)] text-[var(--danger)] border border-[var(--danger)]'
              }`}
            >
              {feedback.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 text-[var(--brand-ink)] shrink-0" />
              ) : (
                <ShieldCheck className="w-4 h-4 text-[var(--danger)] shrink-0" />
              )}
              {feedback.message}
            </div>
          )}

          {/* Search & Subject Filter Tabs */}
          <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-[var(--muted)] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                id="search-teacher-input"
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search teacher by name or specialization..."
                className="w-full pl-9 pr-3 py-1.5 text-xs bg-[var(--bg)] text-[var(--ink)] placeholder:text-[var(--muted)] border border-[var(--line)] rounded-lg focus:outline-none focus:ring-1 focus:ring-[color:var(--brand)]"
              />
            </div>
            <div className="flex gap-1 overflow-x-auto pb-1 sm:pb-0">
              {subjects.map((sub) => (
                <Chip key={sub} selected={selectedSubject === sub} onClick={() => setSelectedSubject(sub)}>
                  {sub}
                </Chip>
              ))}
            </div>
          </div>
        </div>

        {/* Teachers List */}
        <div className="flex-1 overflow-y-auto p-5 divide-y divide-[var(--line)] space-y-3">
          <div className="flex items-center justify-between pb-1">
            <span className="text-xs font-semibold text-[var(--muted)] uppercase tracking-wider">
              {isStudentMode ? 'Available Faculty' : 'Assigned School Faculty'} ({filteredTeachers.length})
            </span>
            {/* Real institution from the profile — never a hardcoded academy. */}
            {currentUser.institutionName && (
              <span className="text-xs text-[var(--muted)]">
                {currentUser.institutionName}
              </span>
            )}
          </div>

          {filteredTeachers.map((teacher) => {
            const hasChat = existingTeacherIds.includes(teacher.id) || existingTeacherIds.includes(teacher.schoolConnectId);
            // Real rows use live presence (Supabase); demo rows keep scripted status.
            const liveStatus = isRealDirectory
              ? ((onlineUserIds || []).includes(teacher.id) ? 'Online' : 'Offline')
              : teacher.status;
            return (
              <div
                key={teacher.id}
                id={`teacher-card-${teacher.id}`}
                className="pt-3 first:pt-0 flex items-start justify-between gap-3 group hover:bg-[var(--surface-2)] p-2.5 rounded-xl transition-[color,background-color,border-color,box-shadow,transform,opacity]"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <div className="relative shrink-0">
                    <img
                      src={teacher.avatar}
                      alt={teacher.name}
                      referrerPolicy="no-referrer"
                      className="w-12 h-12 rounded-xl object-contain border border-[var(--line)] shadow-xs"
                    />
                    <span
                      className={`absolute -bottom-1 -right-1 w-3.5 h-3.5 rounded-full border-2 border-[var(--line)] ${
                        liveStatus === 'Online'
                          ? 'bg-[var(--brand-fill)]'
                          : liveStatus === 'In Lecture'
                          ? 'bg-[var(--warn-ink)]'
                          : 'bg-[var(--surface-2)]'
                      }`}
                      title={liveStatus}
                    />
                  </div>

                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h4 className="text-sm font-semibold text-[var(--ink)] group-hover:text-[var(--brand-ink)] transition-colors">
                        {teacher.name}
                      </h4>
                      <span
                        className={`text-xs font-semibold px-2 py-0.5 rounded-full border ${getSubjectBadgeColor(
                          teacher.subject
                        )}`}
                        title={teacher.subject === 'General' ? 'Subject not shared by this teacher' : teacher.subject}
                      >
                        {teacher.subject === 'General' ? 'Faculty' : teacher.subject}
                      </span>
                    </div>

                    <p className="text-xs text-[var(--ink-2)] flex items-center gap-1.5 mt-0.5">
                      <BookOpen className="w-3 h-3 text-[var(--muted)]" />
                      <span>{teacher.qualifications || 'Qualifications not shared'}</span>
                      <span className="text-[var(--ink-2)]">•</span>
                      <span>{teacher.experience && teacher.experience !== 'Not shared' ? `${teacher.experience} Exp` : 'Experience not shared'}</span>
                    </p>

                    <p className="text-xs text-[var(--muted)] line-clamp-1 mt-0.5">
                      {teacher.bio}
                    </p>

                    <div className="flex items-center gap-3 mt-1.5 text-xs text-[var(--muted)] font-mono">
                      <span className="bg-[var(--surface-2)] px-1.5 py-0.5 rounded text-[var(--ink-2)] font-semibold text-xs">
                        {teacher.schoolConnectId}
                      </span>
                      <span className="flex items-center gap-1 text-[var(--warn-ink)] font-sans font-medium">
                        <Star className="w-3 h-3 fill-[var(--line-2)] text-[var(--warn-ink)]" />
                        {teacher.rating > 0 ? `${teacher.rating} (${teacher.totalReviews})` : 'Unrated'}
                      </span>
                      <span className="flex items-center gap-1 text-[var(--muted)] font-sans">
                        <Clock className="w-3 h-3 text-[var(--muted)]" />
                        {liveStatus}
                      </span>
                    </div>
                  </div>
                </div>

                {/* `success` for "Message" (start something new) and
                    `secondary` for "Open Chat" (a conversation already exists) —
                    the same colour split the hand-rolled pair used, now from the
                    shared vocabulary. */}
                <Button
                  id={`select-teacher-btn-${teacher.id}`}
                  variant={hasChat ? 'secondary' : 'success'}
                  disabled={connecting}
                  onClick={async () => {
                    setConnecting(true);
                    setFeedback(null);
                    try {
                      const result = await onSelectTeacher(teacher);
                      if (result && !result.success) setFeedback({ type: 'error', message: result.message });
                      else onClose();
                    } catch {
                      setFeedback({ type: 'error', message: 'Could not open the conversation. Please retry.' });
                    } finally {
                      setConnecting(false);
                    }
                  }}
                  className="shrink-0"
                >
                  {hasChat ? (
                    <>
                      <UserCheck className="w-3.5 h-3.5" aria-hidden="true" />
                      Open Chat
                    </>
                  ) : (
                    <>
                      <MessageSquare className="w-3.5 h-3.5" aria-hidden="true" />
                      Message
                    </>
                  )}
                </Button>
              </div>
            );
          })}

          {dirError && (
            <p role="alert" className="text-sm text-[var(--danger)]">
              {dirError}{' '}
              <Button variant="ghost" onClick={() => setRetry((n) => n + 1)}>
                Retry
              </Button>
            </p>
          )}
          {dirLoading && (
            <div className="py-12 text-center text-[var(--muted)] text-xs">
              Loading faculty directory…
            </div>
          )}

          {!dirLoading && filteredTeachers.length === 0 && directory.length > 0 && (
            <div className="py-12 text-center text-[var(--muted)] text-xs">
              No teachers found matching your search. Try searching by ID or selecting another subject.
            </div>
          )}

          {!dirLoading && !dirError && directory.length === 0 && (
            <div className="py-12 text-center text-[var(--muted)] text-xs space-y-1">
              <p className="font-semibold text-[var(--muted)]">No teacher accounts found{getStorageMode() === 'local' ? ' on this device yet' : ''}.</p>
              <p>{getStorageMode() === 'local' ? 'A teacher must register on this device first — or connect directly below if you know their School-Connect ID.' : 'You can still connect directly if you know their School-Connect ID.'}</p>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="px-6 py-3 bg-[var(--bg)] border-t border-[var(--line)] flex items-center justify-between text-xs text-[var(--muted)]">
          <span>{isStudentMode ? 'Student–Faculty Doubt Chat' : 'Parent Communication Portal'}</span>
          <Button variant="secondary" onClick={onClose}>
            Close
          </Button>
        </div>
      </div>
    </div>
  );
};
