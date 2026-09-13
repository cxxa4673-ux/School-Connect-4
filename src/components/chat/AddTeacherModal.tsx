import React, { useEffect, useState } from 'react';
import { X, Search, UserCheck, BookOpen, GraduationCap, Sparkles, MessageSquare, CircleCheck as CheckCircle2, ShieldCheck, Star, Clock, Send } from 'lucide-react';
import { TEACHERS_DIRECTORY, TeacherDirectoryItem } from '../../data/mockData';
import { SubjectName } from '../../types';
import { useApp } from '../../context/AppContext';
import { isDemoUser } from '../../lib/userScope';
import { getStorageMode } from '../../lib/config';
import { listLocalProfilesByRole } from '../../services/authService';
import { findTeacherDirectory } from '../../services/dataService';

interface AddTeacherModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectTeacher: (teacher: TeacherDirectoryItem) => void;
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
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSubject, setSelectedSubject] = useState<SubjectName | 'All'>('All');
  const [uniqueIdInput, setUniqueIdInput] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [realTeachers, setRealTeachers] = useState<TeacherDirectoryItem[]>([]);
  const [dirLoading, setDirLoading] = useState(false);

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
    (async () => {
      if (getStorageMode() === 'supabase') {
        setDirLoading(true);
        try {
          const rows = await findTeacherDirectory(50);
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
          if (!cancelled) setRealTeachers([]);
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
    })();
    return () => {
      cancelled = true;
    };
  }, [isOpen, currentUser, childName]);

  if (!isOpen) return null;

  const subjects: Array<SubjectName | 'All'> = ['All', 'Physics', 'Chemistry', 'Mathematics', 'Biology'];

  // TEACHERS_DIRECTORY is seeded demo content. A real user must not browse or
  // message those teachers — they get the real directory loaded above.
  const isRealDirectory = !isDemoUser(currentUser);
  const directory = isRealDirectory ? realTeachers : TEACHERS_DIRECTORY;

  const filteredTeachers = directory.filter((tch) => {
    const matchesSubject = selectedSubject === 'All' || tch.subject === selectedSubject;
    const q = searchQuery.toLowerCase();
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
    if (!uniqueIdInput.trim()) return;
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
  };

  const getSubjectBadgeColor = (subject: SubjectName | 'General') => {
    switch (subject) {
      case 'Physics':
        return 'bg-indigo-50 text-indigo-700 border-indigo-200';
      case 'Chemistry':
        return 'bg-emerald-50 text-emerald-700 border-emerald-200';
      case 'Mathematics':
        return 'bg-amber-50 text-amber-700 border-amber-200';
      case 'Biology':
        return 'bg-rose-50 text-rose-700 border-rose-200';
      default:
        return 'bg-slate-50 text-slate-700 border-slate-200';
    }
  };

  return (
    <div
      id="add-teacher-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="School faculty directory"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        id="add-teacher-modal-card"
        className="w-full max-w-2xl bg-white rounded-2xl shadow-2xl border border-slate-200 flex flex-col max-h-[88vh] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="px-6 py-4 bg-gradient-to-r from-emerald-600 to-teal-700 text-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center backdrop-blur-xs">
              <GraduationCap className="w-5 h-5 text-white" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-white leading-snug">
                Child&apos;s Subject Teachers
              </h2>
              <p className="text-xs text-emerald-100">
                Direct faculty messaging & doubt discussions for {childName}
              </p>
            </div>
          </div>
          <button
            id="close-add-teacher-modal-btn"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Quick Add By ID / Search Controls */}
        <div className="p-5 border-b border-slate-100 bg-slate-50/70 space-y-3 shrink-0">
          <form onSubmit={handleIdSubmit} className="flex gap-2">
            <div className="relative flex-1">
              <Sparkles className="w-4 h-4 text-emerald-600 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                id="teacher-unique-id-input"
                type="text"
                value={uniqueIdInput}
                onChange={(e) => {
                  setUniqueIdInput(e.target.value);
                  if (feedback) setFeedback(null);
                }}
                placeholder="Enter Teacher School-Connect ID (e.g. SC-TCH-3120)"
                className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 font-mono"
              />
            </div>
            <button
              id="add-teacher-by-id-btn"
              type="submit"
              className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-xl flex items-center gap-1.5 transition-colors shadow-xs shrink-0"
            >
              <Send className="w-3.5 h-3.5" />
              Connect
            </button>
          </form>

          {feedback && (
            <div
              className={`p-2.5 rounded-lg text-xs font-medium flex items-center gap-2 ${
                feedback.type === 'success'
                  ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                  : 'bg-rose-50 text-rose-800 border border-rose-200'
              }`}
            >
              {feedback.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              ) : (
                <ShieldCheck className="w-4 h-4 text-rose-600 shrink-0" />
              )}
              {feedback.message}
            </div>
          )}

          {/* Search & Subject Filter Tabs */}
          <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                id="search-teacher-input"
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search teacher by name or specialization..."
                className="w-full pl-9 pr-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-emerald-500"
              />
            </div>
            <div className="flex gap-1 overflow-x-auto pb-1 sm:pb-0">
              {subjects.map((sub) => (
                <button
                  key={sub}
                  type="button"
                  onClick={() => setSelectedSubject(sub)}
                  className={`px-2.5 py-1 text-xs rounded-lg font-medium whitespace-nowrap transition-colors ${
                    selectedSubject === sub
                      ? 'bg-emerald-600 text-white font-semibold shadow-xs'
                      : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
                  }`}
                >
                  {sub}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Teachers List */}
        <div className="flex-1 overflow-y-auto p-5 divide-y divide-slate-100 space-y-3">
          <div className="flex items-center justify-between pb-1">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
              Assigned School Faculty ({filteredTeachers.length})
            </span>
            {/* Real institution from the profile — never a hardcoded academy. */}
            {currentUser.institutionName && (
              <span className="text-[11px] text-slate-400">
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
                className="pt-3 first:pt-0 flex items-start justify-between gap-3 group hover:bg-slate-50/80 p-2.5 rounded-xl transition-all"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <div className="relative shrink-0">
                    <img
                      src={teacher.avatar}
                      alt={teacher.name}
                      referrerPolicy="no-referrer"
                      className="w-12 h-12 rounded-xl object-cover border border-slate-200 shadow-xs"
                    />
                    <span
                      className={`absolute -bottom-1 -right-1 w-3.5 h-3.5 rounded-full border-2 border-white ${
                        liveStatus === 'Online'
                          ? 'bg-emerald-500'
                          : liveStatus === 'In Lecture'
                          ? 'bg-amber-500'
                          : 'bg-slate-300'
                      }`}
                      title={liveStatus}
                    />
                  </div>

                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h4 className="text-sm font-semibold text-slate-900 group-hover:text-emerald-700 transition-colors">
                        {teacher.name}
                      </h4>
                      <span
                        className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${getSubjectBadgeColor(
                          teacher.subject
                        )}`}
                        title={teacher.subject === 'General' ? 'Subject not shared by this teacher' : teacher.subject}
                      >
                        {teacher.subject === 'General' ? 'Faculty' : teacher.subject}
                      </span>
                    </div>

                    <p className="text-xs text-slate-600 flex items-center gap-1.5 mt-0.5">
                      <BookOpen className="w-3 h-3 text-slate-400" />
                      <span>{teacher.qualifications || 'Qualifications not shared'}</span>
                      <span className="text-slate-300">•</span>
                      <span>{teacher.experience && teacher.experience !== 'Not shared' ? `${teacher.experience} Exp` : 'Experience not shared'}</span>
                    </p>

                    <p className="text-[11px] text-slate-500 line-clamp-1 mt-0.5">
                      {teacher.bio}
                    </p>

                    <div className="flex items-center gap-3 mt-1.5 text-[11px] text-slate-400 font-mono">
                      <span className="bg-slate-100 px-1.5 py-0.5 rounded text-slate-600 font-semibold text-[10px]">
                        {teacher.schoolConnectId}
                      </span>
                      <span className="flex items-center gap-1 text-amber-600 font-sans font-medium">
                        <Star className="w-3 h-3 fill-amber-400 text-amber-500" />
                        {teacher.rating > 0 ? `${teacher.rating} (${teacher.totalReviews})` : 'Unrated'}
                      </span>
                      <span className="flex items-center gap-1 text-slate-500 font-sans">
                        <Clock className="w-3 h-3 text-slate-400" />
                        {liveStatus}
                      </span>
                    </div>
                  </div>
                </div>

                <button
                  id={`select-teacher-btn-${teacher.id}`}
                  onClick={() => {
                    onSelectTeacher(teacher);
                    onClose();
                  }}
                  className={`shrink-0 px-3.5 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all shadow-xs ${
                    hasChat
                      ? 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200'
                      : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                  }`}
                >
                  {hasChat ? (
                    <>
                      <UserCheck className="w-3.5 h-3.5" />
                      Open Chat
                    </>
                  ) : (
                    <>
                      <MessageSquare className="w-3.5 h-3.5" />
                      Message
                    </>
                  )}
                </button>
              </div>
            );
          })}

          {dirLoading && (
            <div className="py-12 text-center text-slate-400 text-xs">
              Loading faculty directory…
            </div>
          )}

          {!dirLoading && filteredTeachers.length === 0 && directory.length > 0 && (
            <div className="py-12 text-center text-slate-400 text-xs">
              No teachers found matching your search. Try searching by ID or selecting another subject.
            </div>
          )}

          {!dirLoading && directory.length === 0 && (
            <div className="py-12 text-center text-slate-400 text-xs space-y-1">
              <p className="font-semibold text-slate-500">No teacher accounts found{getStorageMode() === 'local' ? ' on this device yet' : ''}.</p>
              <p>{getStorageMode() === 'local' ? 'A teacher must register on this device first — or connect directly below if you know their School-Connect ID.' : 'You can still connect directly if you know their School-Connect ID.'}</p>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="px-6 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-between text-xs text-slate-500">
          <span>Parent Communication Portal</span>
          <button
            onClick={onClose}
            className="px-3.5 py-1.5 bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 font-medium rounded-lg transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
