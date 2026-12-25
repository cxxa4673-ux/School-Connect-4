import React, { useEffect, useState } from 'react';
import { X, Search, Users, MessageSquare, CircleCheck as CheckCircle2, ShieldCheck, Sparkles, Phone, Send, UserCheck, Award, CalendarCheck } from 'lucide-react';
import { Button } from '../ui/Button';
import { Chip } from '../ui/Chip';
import {
  STUDENT_PARENT_DIRECTORY,
  StudentParentDirectoryItem,
  TEACHER_CLASSES,
} from '../../data/mockData';
import { useApp } from '../../context/AppContext';
import { isDemoUser } from '../../lib/userScope';
import { displayError } from '../../lib/userFacingError';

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
      // addParentByUniqueId can reject (offline, expired session). The button
      // stopped spinning and said nothing, which reads as "wrong ID".
      setFeedback({
        type: 'error',
        message: displayError(String((err as Error)?.message || err), 'Link request nahi bheji ja saki. Connection check karke dobara try karein.'),
      });
    } finally {
      setConnecting(false);
    }
  };

  return (
    <div
      id="add-parent-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Student parents directory"
      className="animate-fadeIn fixed inset-0 z-50 flex items-center justify-center bg-[var(--ink)] p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        id="add-parent-modal-card"
        className="w-full max-w-2xl bg-[var(--surface)] rounded-2xl shadow-2xl border border-[var(--line)] flex flex-col max-h-[90vh] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="px-6 py-4 bg-gradient-to-r from-[var(--brand)] to-[var(--brand)] text-[var(--ink)] flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[var(--surface)] flex items-center justify-center backdrop-blur-xs">
              <Users className="w-5 h-5 text-[var(--ink)]" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-[var(--ink)] leading-snug">
                Student Parents Directory
              </h2>
              <p className="text-xs text-[var(--ink-2)]">
                Connect with parents over test results, syllabus progress and upcoming tests
              </p>
            </div>
          </div>
          <Button
            id="close-add-parent-modal-btn"
            variant="ghost"
            onClick={onClose}
            aria-label="Close"
            title="Close"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </Button>
        </div>

        {/* Quick ID connect & Search */}
        <div className="p-5 border-b border-[var(--line)] bg-[var(--bg)] space-y-3 shrink-0">
          <form onSubmit={handleIdSubmit} className="flex gap-2">
            <div className="relative flex-1">
              <Sparkles className="w-4 h-4 text-[var(--brand-ink)] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                id="parent-unique-id-input"
                type="text"
                required
                value={uniqueIdInput}
                onChange={(e) => {
                  setUniqueIdInput(e.target.value);
                  if (feedback) setFeedback(null);
                }}
                placeholder="Enter Parent ID or Student ID (e.g. SC-PAR-1102 or SC-STU-4821)"
                className="w-full pl-9 pr-3 py-2 text-sm bg-[var(--bg)] text-[var(--ink)] placeholder:text-[var(--muted)] border border-[var(--line)] rounded-xl focus:outline-none focus:ring-2 focus:ring-[color:var(--brand)] font-mono"
              />
            </div>
            <Button id="add-parent-by-id-btn" type="submit" variant="primary" loading={connecting} className="shrink-0">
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

          {/* Search and Class Filter Tabs.
              TEACHER_CLASSES is the same seeded showcase batch list the directory
              comes from ("Class 12-A (JEE Alpha)", studentCount 45, …). The
              directory above is already demo-gated, but these chips were not — so
              a real user saw fake coaching batches filtering an empty list. Hide
              the whole row outside a demo session. */}
          {isDemoAccount && (
          <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-[var(--muted)] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                id="search-parent-input"
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by student name, parent name, or roll no..."
                className="w-full pl-9 pr-3 py-1.5 text-xs bg-[var(--bg)] text-[var(--ink)] placeholder:text-[var(--muted)] border border-[var(--line)] rounded-lg focus:outline-none focus:ring-1 focus:ring-[color:var(--brand)]"
              />
            </div>

            <div className="flex gap-1 overflow-x-auto pb-1 sm:pb-0">
              <Chip selected={selectedClassId === 'all'} onClick={() => setSelectedClassId('all')}>
                All Classes
              </Chip>
              {TEACHER_CLASSES.map((cls) => (
                <Chip
                  key={cls.id}
                  selected={selectedClassId === cls.id}
                  onClick={() => setSelectedClassId(cls.id)}
                >
                  {cls.shortName}
                </Chip>
              ))}
            </div>
          </div>
          )}
        </div>

        {/* Directory List with Prominent Student-Parent Relationship */}
        <div className="flex-1 overflow-y-auto p-5 space-y-3">
          <div className="flex items-center justify-between pb-1">
            <span className="text-xs font-semibold text-[var(--muted)] uppercase tracking-wider">
              Student &amp; Parent Mapping ({filteredItems.length})
            </span>
            <span className="text-xs text-[var(--muted)]">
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
                className="bg-[var(--bg)] border border-[var(--line)] hover:border-[var(--brand)] rounded-xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 transition-all shadow-xs hover:shadow-sm"
              >
                <div className="flex items-start sm:items-center gap-3 min-w-0">
                  {/* Parent Avatar */}
                  <div className="relative shrink-0">
                    <img
                      src={item.parentAvatar}
                      alt={item.parentName}
                      referrerPolicy="no-referrer"
                      className="w-11 h-11 rounded-xl object-contain border border-[var(--line)]"
                    />
                    <span
                      className={`absolute -bottom-1 -right-1 w-3 h-3 rounded-full border-2 border-[var(--line)] ${
                        item.status === 'Online'
                          ? 'bg-[var(--brand-fill)]'
                          : item.status === 'Active today'
                          ? 'bg-[var(--brand-fill)]'
                          : 'bg-[var(--surface-2)]'
                      }`}
                    />
                  </div>

                  {/* Parent & Respective Student Details */}
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h4 className="text-sm font-bold text-[var(--ink)]">
                        {item.parentName}
                      </h4>
                      <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-[var(--brand-soft)] text-[var(--brand-ink)] border border-[var(--brand)]">
                        {item.parentRelation}
                      </span>
                      <span className="text-xs font-mono text-[var(--muted)] bg-[var(--surface-2)] px-1.5 py-0.2 rounded">
                        {item.parentSchoolConnectId}
                      </span>
                    </div>

                    {/* Respective Student Highlight Box */}
                    <div className="mt-1.5 bg-[var(--brand-soft)] border border-[var(--brand)] rounded-lg px-2.5 py-1.5 flex items-center gap-2.5 flex-wrap">
                      <div className="flex items-center gap-1.5">
                        <img
                          src={item.studentAvatar}
                          alt={item.studentName}
                          referrerPolicy="no-referrer"
                          className="w-5 h-5 rounded-full object-contain border border-[var(--brand)]"
                        />
                        {/* this name was indigo-950 on
                            an indigo-950/60 panel — about 1.1:1, effectively
                            invisible. It is a person's name, so it takes the ramp's
                            strong step. */}
                        <span className="text-xs font-semibold text-[var(--ink)]">
                          {item.studentName}
                        </span>
                      </div>
                      <span className="text-[var(--ink-2)]">•</span>
                      <span className="text-xs text-[var(--brand-ink)] font-medium">
                        {item.standardClass} ({item.rollNo})
                      </span>
                      {item.lastTestScore && (
                        <>
                          <span className="text-[var(--ink-2)]">•</span>
                          <span className="text-xs font-medium text-[var(--brand-ink)] flex items-center gap-0.5">
                            <Award className="w-3 h-3" />
                            {item.lastTestScore}
                          </span>
                        </>
                      )}
                      {item.attendanceRate && (
                        <>
                          <span className="text-[var(--ink-2)]">•</span>
                          <span className="text-xs font-medium text-[var(--brand-ink)] flex items-center gap-0.5">
                            <CalendarCheck className="w-3 h-3" />
                            {item.attendanceRate} Attd
                          </span>
                        </>
                      )}
                    </div>

                    <div className="flex items-center gap-3 mt-1 text-xs text-[var(--muted)]">
                      <span className="flex items-center gap-1">
                        <Phone className="w-3 h-3 text-[var(--muted)]" />
                        {item.parentPhone}
                      </span>
                      <span>•</span>
                      <span className="font-medium text-[var(--ink-2)]">{item.batchName}</span>
                    </div>
                  </div>
                </div>

                {/* Connect / Message Button */}
                <Button
                  id={`select-parent-btn-${item.id}`}
                  variant={hasChat ? 'secondary' : 'primary'}
                  onClick={() => {
                    onSelectParent(item);
                    onClose();
                  }}
                  className="shrink-0 self-end sm:self-center"
                >
                  {hasChat ? (
                    <>
                      <UserCheck className="w-3.5 h-3.5" aria-hidden="true" />
                      Open Chat
                    </>
                  ) : (
                    <>
                      <MessageSquare className="w-3.5 h-3.5" aria-hidden="true" />
                      Message Parent
                    </>
                  )}
                </Button>
              </div>
            );
          })}

          {filteredItems.length === 0 && (
            <div className="py-12 text-center text-[var(--muted)] text-xs">
              No parent found matching the search criteria. Try a different query or switch class.
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="px-6 py-3 bg-[var(--bg)] border-t border-[var(--line)] flex items-center justify-between text-xs text-[var(--muted)]">
          <span>Teacher-Parent Academic Link</span>
          <Button variant="secondary" onClick={onClose}>
            Close
          </Button>
        </div>
      </div>
    </div>
  );
};
