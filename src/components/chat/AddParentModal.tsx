import React, { useEffect, useState } from 'react';
import { X, Search, Users, MessageSquare, CircleCheck as CheckCircle2, ShieldCheck, Sparkles, Phone, Send, UserCheck, Award, CalendarCheck } from 'lucide-react';
import {
  STUDENT_PARENT_DIRECTORY,
  StudentParentDirectoryItem,
  TEACHER_CLASSES,
} from '../../data/mockData';
import { useApp } from '../../context/AppContext';
import { isDemoUser } from '../../lib/userScope';

interface AddParentModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectParent: (item: StudentParentDirectoryItem) => void;
  onAddByUniqueId: (parentId: string) => Promise<{ success: boolean; message: string }>;
  existingParentIds?: string[];
  activeClassId?: string;
}

export const AddParentModal: React.FC<AddParentModalProps> = ({
  isOpen,
  onClose,
  onSelectParent,
  onAddByUniqueId,
  existingParentIds = [],
  activeClassId = 'class_12_a',
}) => {
  const { currentUser } = useApp();
  const [selectedClassId, setSelectedClassId] = useState<string>(activeClassId || 'all');
  const [searchQuery, setSearchQuery] = useState('');
  const [uniqueIdInput, setUniqueIdInput] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Escape closes the modal — declared before the early return (hooks rule).
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  // STUDENT_PARENT_DIRECTORY is seeded demo content (Aarav Sharma's class).
  // A real user must not browse or contact those people.
  const isDemoAccount = isDemoUser(currentUser);
  const directory = isDemoAccount ? STUDENT_PARENT_DIRECTORY : [];

  const filteredItems = directory.filter((item) => {
    const matchesClass = selectedClassId === 'all' || item.classId === selectedClassId;
    const q = searchQuery.toLowerCase();
    const matchesSearch =
      item.parentName.toLowerCase().includes(q) ||
      item.studentName.toLowerCase().includes(q) ||
      item.rollNo.toLowerCase().includes(q) ||
      item.parentSchoolConnectId.toLowerCase().includes(q) ||
      item.studentSchoolConnectId.toLowerCase().includes(q);
    return matchesClass && matchesSearch;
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

  return (
    <div
      id="add-parent-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Student parents directory"
      className="animate-fadeIn fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        id="add-parent-modal-card"
        className="w-full max-w-2xl bg-slate-900 rounded-2xl shadow-2xl border border-slate-800 flex flex-col max-h-[90vh] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="px-6 py-4 bg-gradient-to-r from-blue-700 to-indigo-700 text-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center backdrop-blur-xs">
              <Users className="w-5 h-5 text-white" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-white leading-snug">
                Student Parents Directory
              </h2>
              <p className="text-xs text-blue-100">
                Connect with parents over test results, syllabus progress and upcoming tests
              </p>
            </div>
          </div>
          <button
            id="close-add-parent-modal-btn"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Quick ID connect & Search */}
        <div className="p-5 border-b border-slate-800/70 bg-slate-950/60 space-y-3 shrink-0">
          <form onSubmit={handleIdSubmit} className="flex gap-2">
            <div className="relative flex-1">
              <Sparkles className="w-4 h-4 text-indigo-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                id="parent-unique-id-input"
                type="text"
                value={uniqueIdInput}
                onChange={(e) => {
                  setUniqueIdInput(e.target.value);
                  if (feedback) setFeedback(null);
                }}
                placeholder="Enter Parent ID or Student ID (e.g. SC-PAR-1102 or SC-STU-4821)"
                className="w-full pl-9 pr-3 py-2 text-sm bg-slate-950 text-slate-100 placeholder-slate-500 border border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 font-mono"
              />
            </div>
            <button
              id="add-parent-by-id-btn"
              type="submit"
              className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold rounded-xl flex items-center gap-1.5 transition-colors shadow-xs shrink-0"
            >
              <Send className="w-3.5 h-3.5" />
              Connect
            </button>
          </form>

          {feedback && (
            <div
              className={`p-2.5 rounded-lg text-xs font-medium flex items-center gap-2 ${
                feedback.type === 'success'
                  ? 'bg-emerald-950/60 text-emerald-300 border border-emerald-500/30'
                  : 'bg-rose-950/60 text-rose-300 border border-rose-500/30'
              }`}
            >
              {feedback.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              ) : (
                <ShieldCheck className="w-4 h-4 text-rose-400 shrink-0" />
              )}
              {feedback.message}
            </div>
          )}

          {/* Search and Class Filter Tabs.
              TEACHER_CLASSES is the same seeded showcase batch list the directory
              comes from ("Class 12-A (JEE Alpha)", studentCount 45, …). The
              directory above is already demo-gated, but these chips were not — so
              a real user saw fake coaching batches filtering an empty list. Hide
              the whole row outside a demo session. */}
          {isDemoAccount && (
          <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                id="search-parent-input"
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by student name, parent name, or roll no..."
                className="w-full pl-9 pr-3 py-1.5 text-xs bg-slate-950 text-slate-100 placeholder-slate-500 border border-slate-800 rounded-lg focus:outline-none focus:ring-1 focus:ring-indigo-500"
              />
            </div>

            <div className="flex gap-1 overflow-x-auto pb-1 sm:pb-0">
              <button
                type="button"
                onClick={() => setSelectedClassId('all')}
                className={`px-2.5 py-1 text-xs rounded-lg font-medium whitespace-nowrap transition-colors ${
                  selectedClassId === 'all'
                    ? 'bg-indigo-600 text-white font-semibold shadow-xs'
                    : 'bg-slate-900 text-slate-300 hover:bg-slate-800 hover:text-white border border-slate-800'
                }`}
              >
                All Classes
              </button>
              {TEACHER_CLASSES.map((cls) => (
                <button
                  key={cls.id}
                  type="button"
                  onClick={() => setSelectedClassId(cls.id)}
                  className={`px-2.5 py-1 text-xs rounded-lg font-medium whitespace-nowrap transition-colors ${
                    selectedClassId === cls.id
                      ? 'bg-indigo-600 text-white font-semibold shadow-xs'
                      : 'bg-slate-900 text-slate-300 hover:bg-slate-800 hover:text-white border border-slate-800'
                  }`}
                >
                  {cls.shortName}
                </button>
              ))}
            </div>
          </div>
          )}
        </div>

        {/* Directory List with Prominent Student-Parent Relationship */}
        <div className="flex-1 overflow-y-auto p-5 space-y-3">
          <div className="flex items-center justify-between pb-1">
            <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
              Student &amp; Parent Mapping ({filteredItems.length})
            </span>
            <span className="text-[11px] text-slate-400">
              Respective Student info linked to each parent
            </span>
          </div>

          {filteredItems.map((item) => {
            const hasChat =
              existingParentIds.includes(item.parentId) ||
              existingParentIds.includes(item.parentSchoolConnectId);
            return (
              <div
                key={item.id}
                id={`parent-card-${item.id}`}
                className="bg-slate-950/60 border border-slate-800 hover:border-indigo-500/60 rounded-xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 transition-all shadow-xs hover:shadow-sm"
              >
                <div className="flex items-start sm:items-center gap-3 min-w-0">
                  {/* Parent Avatar */}
                  <div className="relative shrink-0">
                    <img
                      src={item.parentAvatar}
                      alt={item.parentName}
                      referrerPolicy="no-referrer"
                      className="w-11 h-11 rounded-xl object-cover border border-slate-800"
                    />
                    <span
                      className={`absolute -bottom-1 -right-1 w-3 h-3 rounded-full border-2 border-slate-900 ${
                        item.status === 'Online'
                          ? 'bg-emerald-500'
                          : item.status === 'Active today'
                          ? 'bg-blue-400'
                          : 'bg-slate-500'
                      }`}
                    />
                  </div>

                  {/* Parent & Respective Student Details */}
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h4 className="text-sm font-bold text-slate-100">
                        {item.parentName}
                      </h4>
                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-blue-950/60 text-blue-300 border border-blue-500/30">
                        {item.parentRelation}
                      </span>
                      <span className="text-[10px] font-mono text-slate-400 bg-slate-800 px-1.5 py-0.2 rounded">
                        {item.parentSchoolConnectId}
                      </span>
                    </div>

                    {/* Respective Student Highlight Box */}
                    <div className="mt-1.5 bg-indigo-950/60 border border-indigo-500/25 rounded-lg px-2.5 py-1.5 flex items-center gap-2.5 flex-wrap">
                      <div className="flex items-center gap-1.5">
                        <img
                          src={item.studentAvatar}
                          alt={item.studentName}
                          referrerPolicy="no-referrer"
                          className="w-5 h-5 rounded-full object-cover border border-indigo-500/30"
                        />
                        <span className="text-xs font-semibold text-indigo-950">
                          {item.studentName}
                        </span>
                      </div>
                      <span className="text-slate-300">•</span>
                      <span className="text-[11px] text-indigo-300 font-medium">
                        {item.standardClass} ({item.rollNo})
                      </span>
                      {item.lastTestScore && (
                        <>
                          <span className="text-slate-300">•</span>
                          <span className="text-[10px] font-medium text-emerald-300 flex items-center gap-0.5">
                            <Award className="w-3 h-3" />
                            {item.lastTestScore}
                          </span>
                        </>
                      )}
                      {item.attendanceRate && (
                        <>
                          <span className="text-slate-300">•</span>
                          <span className="text-[10px] font-medium text-blue-300 flex items-center gap-0.5">
                            <CalendarCheck className="w-3 h-3" />
                            {item.attendanceRate} Attd
                          </span>
                        </>
                      )}
                    </div>

                    <div className="flex items-center gap-3 mt-1 text-[11px] text-slate-400">
                      <span className="flex items-center gap-1">
                        <Phone className="w-3 h-3 text-slate-400" />
                        {item.parentPhone}
                      </span>
                      <span>•</span>
                      <span className="font-medium text-slate-300">{item.batchName}</span>
                    </div>
                  </div>
                </div>

                {/* Connect / Message Button */}
                <button
                  id={`select-parent-btn-${item.id}`}
                  onClick={() => {
                    onSelectParent(item);
                    onClose();
                  }}
                  className={`shrink-0 self-end sm:self-center px-3.5 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all shadow-xs ${
                    hasChat
                      ? 'bg-indigo-950/60 text-indigo-300 hover:bg-indigo-100 border border-indigo-500/30'
                      : 'bg-indigo-600 hover:bg-indigo-700 text-white'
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
                      Message Parent
                    </>
                  )}
                </button>
              </div>
            );
          })}

          {filteredItems.length === 0 && (
            <div className="py-12 text-center text-slate-400 text-xs">
              No parent found matching the search criteria. Try a different query or switch class.
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="px-6 py-3 bg-slate-950/60 border-t border-slate-800 flex items-center justify-between text-xs text-slate-400">
          <span>Teacher-Parent Academic Link</span>
          <button
            onClick={onClose}
            className="px-3.5 py-1.5 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 font-medium rounded-lg transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
