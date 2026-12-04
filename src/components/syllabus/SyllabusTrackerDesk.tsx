import React, { useEffect, useMemo, useState } from 'react';
import { userFacingMessage } from '../../lib/userFacingError';
import { getStorageMode } from '../../lib/config';
import { useApp } from '../../context/AppContext';
import { ExamType, SubjectName, SyllabusChapter, SyllabusTopic } from '../../types';
import { examTargetLabel } from '../../lib/examSchedule';
import { subjectsForExam } from '../../lib/subjectScope';
import { examMatches } from '../../lib/pyqExamMatch';
import { BookOpen, CircleCheck as CheckCircle2, Sparkles, Layers, ChevronDown, ChevronUp, User, Users, Heart, GraduationCap, MessageSquare, ShieldAlert, ArrowRight, RefreshCw, Search, Plus, Trash2, Edit2, X, FileText, Check, Flame } from 'lucide-react';
import { ChapterLibraryStrip } from '../study/ChapterLibraryStripDesk';
import { primarySubject } from '../../lib/teacherSubject';
import { ChapterLinks } from '../study/ChapterLinksDesk';

/** Template button vocabulary for this screen (see ChapterPage's adapter). */
type SyllabusButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  size?: 'sm' | 'md';
  fullWidth?: boolean;
  stateful?: boolean;
  align?: 'left' | 'center';
  wrap?: boolean;
};

const Btn: React.FC<SyllabusButtonProps> = ({
  variant = 'secondary',
  size = 'md',
  fullWidth,
  stateful: _stateful,
  align: _align,
  wrap: _wrap,
  className,
  children,
  ...rest
}) => (
  <button
    type="button"
    className={[
      'btn',
      variant === 'primary'
        ? 'btn-primary'
        : variant === 'ghost'
          ? 'btn-quiet'
          : variant === 'danger'
            ? 'btn-danger-text'
            : 'btn-outline',
      size === 'sm' ? 'btn-sm' : '',
      fullWidth ? 'w-full' : '',
      className ?? '',
    ]
      .filter(Boolean)
      .join(' ')}
    {...rest}
  >
    {children}
  </button>
);

export const SyllabusTracker: React.FC<{ initialStudentId?: string; initialTeacherSubject?: SubjectName }> = ({ initialStudentId, initialTeacherSubject }) => {
  const {
    currentUser,
    currentExam,
    setCurrentExam,
    syllabus,
    addSyllabusChapter,
    updateSyllabusChapter,
    deleteSyllabusChapter,
    childMirror,
    studentSyllabusRecords,
    toggleTopicCompletion,
    updateChapterStatus,
    updateStudentSyllabusTopic,
    triggerAIQuickPrompt,
    openChatWithTeacher,
    openDirectChat,
    updateUserProfile,
    institution,
    setCurrentView,
    childDisplayName,
    // The studio's class + exam pickers come from the live catalogs, so a
    // chapter can be authored for ANY class/exam an admin has configured.
    classes,
    availableExams,
  } = useApp();

  // Teacher specific state
  const [teacherTab, setTeacherTab] = useState<'roster' | 'curriculum'>('roster');
  const [isChapterModalOpen, setIsChapterModalOpen] = useState(false);
  /** In-flight publish + its real outcome (see subscribeMessages in the modal). */
  const [chapterBusy, setChapterBusy] = useState(false);
  const [chapterMsg, setChapterMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [editingChapterId, setEditingChapterId] = useState<string | null>(null);
  const [teacherShowBulkPaste, setTeacherShowBulkPaste] = useState(false);
  const [teacherBulkPasteText, setTeacherBulkPasteText] = useState('');
  const [teacherQuickTopics, setTeacherQuickTopics] = useState<{
    [chapterId: string]: { name: string; difficulty: SyllabusTopic['difficulty']; status: 'in' | 'reduced' | 'out' };
  }>({});
  const [chapterForm, setChapterForm] = useState<{
    name: string;
    standardClass: string;
    targetExam: string;
    weightagePercent: number;
    expectedQuestions: number;
    isHighYield: boolean;
    topics: Array<{ id: string; name: string; difficulty: 'Easy' | 'Medium' | 'Hard'; syllabusStatus: 'in' | 'reduced' | 'out' }>;
  }>({
    name: '',
    standardClass: 'Class 12',
    targetExam: 'JEE Main',
    weightagePercent: 5,
    expectedQuestions: 1,
    isHighYield: false,
    topics: [{ id: `top_${Date.now()}_1`, name: '', difficulty: 'Medium', syllabusStatus: 'in' }],
  });

  const [selectedSubject, setSelectedSubject] = useState<SubjectName | 'All'>('All');
  const [selectedClass, setSelectedClass] = useState<string>(() => {
    const num = parseInt(String(currentUser.standardClass || '').replace(/\D/g, ''), 10);
    if (Number.isFinite(num) && num >= 1 && num <= 12) return `Class ${num}`;
    return 'All';
  });

  useEffect(() => {
    if (currentUser.role === 'student' && currentUser.standardClass) {
      const num = parseInt(String(currentUser.standardClass).replace(/\D/g, ''), 10);
      if (Number.isFinite(num) && num >= 1 && num <= 12) {
        setSelectedClass(`Class ${num}`);
      }
    }
  }, [currentUser.role, currentUser.standardClass]);

  const [expandedChapters, setExpandedChapters] = useState<{ [chId: string]: boolean }>({
    ch_phy_1: true,
    ch_chem_1: true,
  });

  // For Parent View: select child (empty = first linked child; never a hardcoded ID)
  const [selectedChildId, setSelectedChildId] = useState<string>(
    currentUser.linkedChildIds?.[0] || ''
  );
  // Keep the highlight truthful when the roster changes after mount (a link
  // accepted while this screen is open used to leave `selectedChildId` stale
  // at '' with no button highlighted — M4).
  useEffect(() => {
    if (currentUser.role !== 'parent') return;
    const codes = (currentUser.linkedChildIds || []).map((c) => (c || '').trim().toUpperCase());
    setSelectedChildId((prev) =>
      prev && codes.includes(prev.trim().toUpperCase()) ? prev : codes[0] || ''
    );
  }, [currentUser.role, currentUser.linkedChildIds]);

  // For Teacher View: selected student for deep inspect (empty = first record)
  const [selectedStudentForTeacher, setSelectedStudentForTeacher] = useState<string>(initialStudentId || '');

  // Chat-button failures (unknown ID, no network) surface here — never silent.
  const [chatError, setChatError] = useState<string | null>(null);

  // Teacher portal subject override (a department that is not one of the four
  // subjects must not silently become Physics — the teacher picks instead).
  const [teacherSubjectPick, setTeacherSubjectPick] = useState<SubjectName | ''>(initialTeacherSubject || '');
  const [teacherSearch, setTeacherSearch] = useState('');

  /**
   * Hooks must stay ABOVE every early return in this component.
   *
   * These two memos used to live down in the student view, after the
   * `role === 'teacher'` / `role === 'parent'` / empty-syllabus returns. A
   * render that took a different branch therefore called a different number of
   * hooks than the one before it — React aborts the whole screen with
   * "Rendered fewer hooks than expected" the moment the role arrives from the
   * profile hydration, a teacher switches subject, or a student's syllabus goes
   * from empty to published.
   */
  const examSubjects = useMemo(() => {
    const base = subjectsForExam(currentExam);
    const hasScience = syllabus.some((ch) => ch.subject === 'Science');
    const selectedNum = parseInt(String(selectedClass).replace(/\D/g, ''), 10);
    const isJunior = Number.isFinite(selectedNum) && selectedNum >= 1 && selectedNum <= 10;
    if ((hasScience || isJunior) && !base.includes('Science')) {
      return [...base, 'Science' as SubjectName];
    }
    return base;
  }, [currentExam, syllabus, selectedClass]);

  const availableClasses = useMemo(() => {
    const set = new Set<string>();
    syllabus.forEach((ch) => {
      if (ch.standardClass) set.add(ch.standardClass);
    });
    if (currentUser.standardClass) {
      const num = parseInt(String(currentUser.standardClass).replace(/\D/g, ''), 10);
      if (Number.isFinite(num) && num >= 1 && num <= 12) {
        set.add(`Class ${num}`);
      }
    }
    const list = Array.from(set).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
    return ['All', ...list];
  }, [syllabus, currentUser.standardClass]);

  const toggleChapterExpand = (id: string) => {
    setExpandedChapters((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  // ==========================================
  // 1. SCHOOL ADMIN VIEW (Confidentiality Rule)
  // ==========================================
  if (currentUser.role === 'institution_admin') {
    return (
      <div className="max-w-4xl mx-auto space-y-6 pb-12">
        <div className="card-desk p-8 rounded-2xl border text-center space-y-4">
          <div className="w-16 h-16 rounded-2xl bg-[var(--warn-soft)] border border-[var(--warn-ink)] flex items-center justify-center text-[var(--warn-ink)] mx-auto">
            <ShieldAlert className="w-8 h-8" />
          </div>
          <div className="space-y-2">
            <span className="eyebrow">
              Access & Privacy Policy Enforced
            </span>
            <h2 className="text-2xl font-black text-[var(--ink)]">Student Syllabus Micro-Tracking Restricted</h2>
            <p className="text-sm text-[var(--ink-2)] max-w-xl mx-auto leading-relaxed">
              As per the School-Connect visibility and communication blueprint, individual chapter-by-chapter and topic micro-trackers are confidential and visible strictly to the <strong>Student</strong>, their <strong>Linked Parent</strong>, and their respective <strong>Subject Faculty</strong>.
            </p>
          </div>

          <div className="card-desk p-4 rounded-xl border text-left max-w-lg mx-auto space-y-2 text-xs text-[var(--muted)]">
            <div className="flex items-center gap-2 text-[var(--brand-ink)] font-bold">
              <Layers className="w-4 h-4" />
              <span>Institutional Aggregate Dashboard</span>
            </div>
            <p>
              School Administrators can view cohort-level analytics, batch pass rates, and teacher syllabus completion milestones from the main Institution Portal.
            </p>
            <p className="pt-1 text-[var(--ink-2)]">
              Naya chapter publish karne ke liye Institution Portal ke <strong>Curriculum &amp; Exams</strong>{' '}
              tab me <strong>Syllabus Studio</strong> use karein — wahan se kisi bhi class/exam ka syllabus
              add hota hai.
            </p>
          </div>

          <div className="pt-2">
            <Btn variant="ghost"
              onClick={() => setCurrentView('institution-portal')}
              className="px-5 py-2.5 bg-[var(--accent-fill)] hover:bg-[var(--brand-fill)] text-[var(--on-brand)] rounded-xl text-xs font-bold transition shadow-lg shadow-indigo-600/30 inline-flex items-center gap-2"
            >
              <span>Go to Institution Portal</span>
              <ArrowRight className="w-4 h-4" />
            </Btn>
          </div>
        </div>
      </div>
    );
  }

  // ==========================================
  // 2. PARENT VIEW (Live Child Syllabus Progress)
  // ==========================================
  if (currentUser.role === 'parent') {
    const isLocalMirror = getStorageMode() !== 'supabase';
    // NH1: the roster is the LINK state (accepted-request codes + linked ids),
    // never the records bucket — in local mode the parent's own per-user
    // bucket can never hold the child's rows, so building anything from it
    // left the selector empty and every control below fell back to the
    // parent's own data. This mirrors ParentDashboard's roster exactly.
    const roster: { code: string; name: string }[] = (() => {
      const seen = new Set<string>();
      const out: { code: string; name: string }[] = [];
      const push = (rawCode: string | undefined, name?: string) => {
        const code = (rawCode || '').trim().toUpperCase();
        if (!/^SC-STU-\d+$/.test(code) || seen.has(code)) return;
        seen.add(code);
        out.push({ code, name: (name || '').trim() || code });
      };
      for (const r of currentUser.sentChildRequests || []) {
        if (r.status === 'accepted') push(r.studentSchoolConnectId || r.childId, r.childName);
      }
      for (const c of currentUser.linkedChildIds || []) push(c);
      return out;
    })();
    const activeCode = roster.some((r) => r.code === selectedChildId.trim().toUpperCase())
      ? selectedChildId.trim().toUpperCase()
      : roster[0]?.code || '';
    const activeRosterName = roster.find((r) => r.code === activeCode)?.name || '';

    // linkedChildIds holds SC-ID codes — match the record's code field (the old
    // check compared codes against the internal user-id field and never hit).
    const linkedChildRecords = studentSyllabusRecords.filter((rec) =>
      currentUser.linkedChildIds?.some(
        (c) => c.trim().toUpperCase() === (rec.schoolConnectId || '').trim().toUpperCase()
      )
    );
    const activeChildRecord =
      linkedChildRecords.find((r) => (r.schoolConnectId || '').trim().toUpperCase() === activeCode) || linkedChildRecords[0];

    // NH1: local mode reads the LINKED CHILD's on-device bucket (childMirror),
    // exactly like ParentDashboard — the old `|| syllabus` fallback rendered
    // the PARENT's own curriculum under the child's name. No record + no mirror
    // rows = honest empty list, never someone else's chapters.
    const mirrorChapters = activeCode ? childMirror[activeCode]?.syllabus || [] : [];
    const childChapters = isLocalMirror ? mirrorChapters : activeChildRecord?.chapters || [];
    const filteredChildChapters = childChapters.filter((ch) => {
      if (selectedSubject !== 'All' && ch.subject !== selectedSubject) return false;
      return true;
    });

    const totalTopics = childChapters.reduce((acc, ch) => acc + ch.topics.length, 0);
    const completedTopics = childChapters.reduce(
      (acc, ch) => acc + ch.topics.filter((t) => t.completed).length,
      0
    );
    const childSyllabusPercent = totalTopics > 0 ? Math.round((completedTopics / totalTopics) * 100) : 0;

    // Display identity: roster (server-stamped on accept) first, then the
    // record name, then the global fallback. Never a blank "completed by".
    const displayChildName = (activeRosterName && activeRosterName !== activeCode ? activeRosterName : '') || activeChildRecord?.studentName || (activeCode || childDisplayName);
    const displayChildFirst = displayChildName.split(' ')[0] || displayChildName;
    // Local subject cards derive from the mirrored chapters (the record's
    // subjectProgress only exists in Supabase mode).
    const localSubjectStats = (sub: string) => {
      let total = 0;
      let done = 0;
      for (const ch of childChapters) {
        if (ch.subject !== sub) continue;
        for (const t of ch.topics || []) {
          total += 1;
          if (t.completed) done += 1;
        }
      }
      return { total, done, pct: total ? Math.round((done / total) * 100) : 0 };
    };

    return (
      <div className="space-y-6 max-w-7xl mx-auto pb-12">
        {/* Parent Header Banner */}
        <div className="page-head">
        <div className="page-head-text">
            <div className="flex items-center gap-2">
              <span className="eyebrow">
                <Heart className="w-3 h-3 text-[var(--brand-ink)]" />
                <span>Child Syllabus Progress</span>
              </span>
              <span
                className="text-xs text-[var(--brand-ink)] font-mono flex items-center gap-1"
                title={getStorageMode() === 'supabase' ? 'Syllabus rows synced from the server' : 'Same-device mirror — your child’s progress on this device'}
              >
                <RefreshCw className="w-3 h-3" />
                <span>{getStorageMode() === 'supabase' ? 'Server synced' : 'On-device mirror'}</span>
              </span>
            </div>
            <h1 className="page-title">
              {displayChildName}'s Academic Syllabus Tracker
            </h1>
            <p className="lede">
              Chapter completion, micro-topic milestones and subject preparedness for {activeChildRecord?.targetExam || examTargetLabel(currentExam)}.
            </p>
          </div>

          <div className="flex items-center gap-4 bg-[var(--surface-2)]/80 p-3.5 rounded-xl border border-[var(--line)]">
            <div className="text-right">
              <span className="text-xs text-[var(--muted)] block">Total Completed</span>
              <span className="text-2xl font-black text-[var(--brand-ink)]">{childSyllabusPercent}%</span>
            </div>
            <div className="w-12 h-12 rounded-full border-4 border-[var(--brand)] flex items-center justify-center font-bold text-xs text-[var(--ink)]">
              {completedTopics}/{totalTopics}
            </div>
          </div>
        </div>

        {/* NH1: unlinked parents get a link prompt, never the parent's own curriculum. */}
        {roster.length === 0 && (
          <div className="flex flex-wrap items-center gap-2 bg-[var(--warn-soft)] border border-[var(--warn-ink)] text-[var(--warn-ink)] text-xs rounded-xl px-4 py-3">
            <span className="font-semibold">No child linked yet —</span>
            <Btn variant="ghost"
              onClick={() => setCurrentView('parent-link')}
              className="font-bold underline underline-offset-2 hover:text-[var(--warn-ink)]"
            >
              Link your child
            </Btn>
            <span>to start monitoring their syllabus progress.</span>
          </div>
        )}

        {/* Child Selector & Quick Actions */}
        <div className="flex flex-wrap items-center justify-between gap-3 bg-[var(--surface)]/80 p-3.5 rounded-xl border border-[var(--line-soft)]">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-[var(--muted)]">Monitoring Student:</span>
            <div className="flex items-center gap-2">
              {roster.length === 0 ? (
                <Btn variant="ghost"
                  onClick={() => setCurrentView('parent-link')}
                  className="px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-2 transition bg-[var(--brand)] text-[var(--on-brand)] shadow-sm hover:bg-[var(--brand-strong)]"
                >
                  <User className="w-3.5 h-3.5" />
                  <span>Link a child</span>
                </Btn>
              ) : (
                roster.map((child) => (
                  <Btn variant="ghost"
                    key={child.code}
                    onClick={() => setSelectedChildId(child.code)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-2 transition ${
                      activeCode === child.code
                        ? 'bg-[var(--brand)] text-[var(--on-brand)] shadow-sm'
                        : 'bg-[var(--surface-2)] text-[var(--muted)] hover:text-[var(--ink)]'
                    }`} stateful>
                    <User className="w-3.5 h-3.5" />
                    <span>{child.name} ({child.code})</span>
                  </Btn>
                ))
              )}
            </div>
          </div>

          <div className="flex flex-col items-end gap-1">
            <Btn variant="ghost"
              onClick={async () => {
                setChatError(null);
                if (!activeCode) {
                  setChatError('Link a child first — there is nobody to chat with yet.');
                  return;
                }
                let res: Awaited<ReturnType<typeof openDirectChat>>;
                try {
                  res = await openDirectChat(
                  activeCode,
                  displayChildName
                );
                } catch (err) {
                  // A throw here left the button doing nothing at all.
                  setChatError(userFacingMessage(String((err as Error)?.message || err), 'Chat khul nahi paya — connection check karke dobara try karein.'));
                  return;
                }
                if (!res.ok) setChatError(res.message);
              }}
              className="px-4 py-2 bg-[var(--accent-fill)] hover:bg-[var(--brand-fill)] text-[var(--on-brand)] rounded-xl text-xs font-bold flex items-center gap-2 shadow transition"
            >
              <MessageSquare className="w-4 h-4" />
              <span>Chat with {displayChildFirst}</span>
            </Btn>
            {chatError && <span className="text-xs text-[var(--danger-ink)]">{chatError}</span>}
          </div>
        </div>

        {/* Subject Cards Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {(['Physics', 'Chemistry', 'Mathematics', 'Biology'] as const).map((sub) => {
            // NH1: local cards derive from the child's mirrored chapters — the
            // record's subjectProgress only exists with a live server.
            const local = isLocalMirror ? localSubjectStats(sub) : null;
            const subData = activeChildRecord?.subjectProgress[sub];
            const pct = local ? local.pct : subData?.percentage || 0;
            const doneCount = local ? local.done : subData?.completedTopics || 0;
            const totalCount = local ? local.total : subData?.totalTopics || 0;
            return (
              <div key={sub} className="class-card space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[var(--ink)]">{sub}</span>
                  <span className="text-xs font-mono font-bold text-[var(--brand-ink)]">{pct}%</span>
                </div>
                <div className="w-full bg-[var(--surface-2)] h-2 rounded-full overflow-hidden">
                  <div
                    className="bg-[var(--brand-fill)] h-full rounded-full transition-[width] duration-300"
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <div className="flex justify-between text-xs text-[var(--muted)] pt-1">
                  <span>{doneCount} of {totalCount} topics</span>
                  <span className="text-[var(--muted)]">{subData?.lastActiveDate ? `Active: ${subData.lastActiveDate}` : 'Not started yet'}</span>
                </div>
              </div>
            );
          })}
        </div>

        {/* Subject Filter Tabs */}
        <div className="flex flex-wrap items-center gap-2 border-b border-[var(--line-soft)] pb-2 text-xs font-semibold">
          {(['All', 'Physics', 'Chemistry', 'Mathematics', 'Biology'] as const).map((sub) => (
            <Btn variant="ghost"
              key={sub}
              wrap
              onClick={() => setSelectedSubject(sub)}
              className={`max-w-full px-3.5 py-1.5 rounded-lg transition ${
                selectedSubject === sub ? 'bg-[var(--brand)] text-[var(--on-brand)] font-bold' : 'text-[var(--muted)] hover:text-[var(--ink)]'
              }`} stateful>
              {sub}
            </Btn>
          ))}
        </div>

        {/* Chapter Breakdown */}
        <div className="space-y-4">
          {filteredChildChapters.map((ch) => {
            const completedCount = ch.topics.filter((t) => t.completed).length;
            const totalInChapter = ch.topics.length;
            // A chapter with no topics would make this 0/0 and render "NaN%".
            const pct = totalInChapter > 0 ? Math.round((completedCount / totalInChapter) * 100) : 0;
            const isExpanded = expandedChapters[ch.id];

            return (
              <div
                key={ch.id}
                className="class-card overflow-hidden transition"
              >
                <Btn
                  variant="ghost"
                  stateful
                  fullWidth
                  align="left"
                  wrap
                  aria-expanded={!!isExpanded}
                  aria-label={`${isExpanded ? 'Collapse' : 'Expand'} ${ch.name}`}
                  onClick={() => toggleChapterExpand(ch.id)}
                  className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 cursor-pointer hover:bg-[var(--surface-2)] transition"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-lg bg-[var(--ok-soft)] border border-[var(--brand)] flex items-center justify-center text-[var(--brand-ink)] shrink-0">
                      <BookOpen className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs font-bold px-2 py-0.5 rounded bg-[var(--surface-2)] text-[var(--ink-2)] font-mono">
                          {ch.subject}
                        </span>
                        {ch.standardClass && (
                          <span className="text-xs font-bold px-2 py-0.5 rounded bg-[var(--ok-soft)] text-[var(--brand-ink)] border border-[var(--brand)] font-mono">
                            {ch.standardClass}
                          </span>
                        )}
                        {ch.isHighYield && (
                          <span className="text-xs font-bold px-2 py-0.5 rounded bg-[var(--warn-soft)] text-[var(--warn-ink)] border border-[var(--warn-ink)] font-mono inline-flex items-center gap-1">
                            <Flame className="w-3 h-3 text-[var(--warn-ink)] shrink-0" aria-hidden="true" /> High-Yield
                          </span>
                        )}
                        <span className="text-xs font-bold text-[var(--ink)]">{ch.name}</span>
                      </div>
                      <div className="flex items-center gap-2 text-xs text-[var(--muted)] mt-0.5">
                        <span>Weightage: <strong className="text-[var(--warn-ink)]">{ch.weightagePercent ?? '—'}%{ch.expectedQuestions != null ? ` (${ch.expectedQuestions} Qs)` : ''}</strong></span>
                        <span>•</span>
                        <span>{completedCount}/{totalInChapter} topics completed by {displayChildFirst}</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-4">
                    <div className="w-32 hidden sm:block">
                      <div className="flex justify-between text-xs text-[var(--muted)] mb-1">
                        <span>Progress</span>
                        <span className="font-mono font-bold text-[var(--brand-ink)]">{pct}%</span>
                      </div>
                      <div className="w-full bg-[var(--surface-2)] h-1.5 rounded-full overflow-hidden">
                        <div
                          className="bg-[var(--brand-fill)] h-full rounded-full transition-[width] duration-300"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>

                    <span
                      className={`text-xs font-bold px-2 py-0.5 rounded border ${
                        ch.status === 'Completed'
                          ? 'bg-[var(--ok-soft)] text-[var(--brand-ink)] border-[var(--brand)]'
                          : ch.status === 'Needs Revision'
                          ? 'bg-[var(--warn-soft)] text-[var(--warn-ink)] border-[var(--warn-ink)]'
                          : 'bg-[var(--brand-soft)] text-[var(--brand-ink)] border-[var(--brand-fill)]/30'
                      }`}
                    >
                      {ch.status}
                    </span>

                    {isExpanded ? <ChevronUp className="w-4 h-4 text-[var(--muted)]" /> : <ChevronDown className="w-4 h-4 text-[var(--muted)]" />}
                  </div>
                </Btn>

                {isExpanded && (
                  <div className="p-4 bg-[var(--surface-2)]/60 border-t border-[var(--line-soft)] space-y-2.5">
                    <span className="text-xs font-bold uppercase tracking-wider text-[var(--muted)] block mb-1">
                      Live Student Checklist Status:
                    </span>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                      {ch.topics.map((topic) => (
                        <div
                          key={topic.id}
                          className={`p-3 rounded-lg border flex items-center justify-between ${
                            topic.completed
                              ? 'bg-[var(--ok-soft)] border-[var(--brand)] text-[var(--brand-ink)]'
                              : 'bg-[var(--surface)] border-[var(--line-soft)] text-[var(--muted)]'
                          }`}
                        >
                          <div className="flex items-center gap-2.5">
                            <div
                              className={`w-4 h-4 rounded flex items-center justify-center border ${
                                topic.completed
                                  ? 'bg-[var(--brand-fill)] border-[var(--brand)] text-[var(--on-brand)]'
                                  : 'border-[var(--line-2)] bg-[var(--surface-2)]'
                              }`}
                            >
                              {topic.completed && <CheckCircle2 className="w-3.5 h-3.5" />}
                            </div>
                            <span className={topic.completed ? 'line-through opacity-80' : ''}>
                              {topic.name}
                            </span>
                          </div>

                          <span className="text-xs font-mono">
                            {topic.completed ? (
                              <span className="text-[var(--brand-ink)] font-bold">Done</span>
                            ) : (
                              <span className="text-[var(--warn-ink)]">Pending</span>
                            )}
                          </span>
                        </div>
                      ))}
                    </div>

                    {/* Is chapter ka Library material — Library hi base hai, isliye
                        yahan wahi dikhta hai (teacher/admin wahan badle, yahan turant). */}
                    <ChapterLibraryStrip
                      subject={ch.subject as never}
                      chapter={ch.name}
                    />
                  </div>
                )}
              </div>
            );
          })}
          {/* NH1: honest empty states — never a blank screen, never another user's chapters. */}
          {filteredChildChapters.length === 0 && (
            <div className="card-desk text-center">
              <BookOpen className="w-6 h-6 text-[var(--muted)] mx-auto mb-2" />
              <p className="text-sm font-bold text-[var(--ink-2)]">
                {roster.length === 0
                  ? 'No child linked yet'
                  : `No ${selectedSubject === 'All' ? '' : `${selectedSubject} `}chapters to show yet`}
              </p>
              <p className="text-xs text-[var(--muted)] mt-1">
                {roster.length === 0
                  ? 'Link your child to start monitoring their syllabus progress.'
                  : `Once ${displayChildFirst} starts tracking on this device, their chapters will appear here.`}
              </p>
            </div>
          )}
        </div>
      </div>
    );
  }

  // ==========================================
  // 3. TEACHER VIEW (Enrolled Students & Subject Tracking)
  // ==========================================
  if (currentUser.role === 'teacher') {
    // FIX(M1): this derived the roster subject from `currentUser.department`
    // ALONE — a field onboarding never writes — and otherwise fell back to the
    // literal string 'Physics'. So a teacher who chose Chemistry during
    // onboarding got the Physics portal (wrong students, wrong checklist) until
    // they separately set "Department" in the Profile modal. Resolve through the
    // shared helper instead: picker > department > subject > subjects[0].
    const teacherSubject: SubjectName =
      primarySubject(currentUser, { override: teacherSubjectPick, fallback: 'Physics' }) as SubjectName;

    // Scope: only students in this teacher's batches. Batch ids come from the
    // teacher's own enrollments plus their institution's batch list — a teacher
    // never sees another institution's students.
    // the campus batch list was added wholesale, which let
    // every teacher track every colleague's students. Now only batches assigned
    // to this teacher (or still unassigned) count toward the scope.
    const myBatchIds = new Set([
      ...(currentUser.enrolledBatches || []),
      ...(institution?.batches || [])
        .filter((b) => b.teacherId === currentUser.id || !b.teacherId)
        .map((b) => b.id),
    ]);
    const enrolledRecords = studentSyllabusRecords.filter((rec) => {
      // No batches on the teacher profile (and none on the institution) means no
      // visible students — never fall back to showing everyone else's data.
      if (!myBatchIds.has(rec.enrolledBatch)) return false;
      if (teacherSearch) {
        const q = teacherSearch.toLowerCase();
        return (
          rec.studentName.toLowerCase().includes(q) ||
          rec.studentId.toLowerCase().includes(q) ||
          (rec.enrolledBatchName || '').toLowerCase().includes(q)
        );
      }
      return true;
    });

    const activeStudent =
      enrolledRecords.find((r) => r.studentId === selectedStudentForTeacher) || enrolledRecords[0];

    const studentChapters = (activeStudent?.chapters || syllabus).filter(
      (c) => c.subject === teacherSubject
    );

    const totalSubjectTopics = studentChapters.reduce((acc, c) => acc + c.topics.length, 0);
    const completedSubjectTopics = studentChapters.reduce(
      (acc, c) => acc + c.topics.filter((t) => t.completed).length,
      0
    );
    const subjectPercent =
      totalSubjectTopics > 0 ? Math.round((completedSubjectTopics / totalSubjectTopics) * 100) : 0;

    const teacherChapters = syllabus.filter((c) => c.subject === teacherSubject);

    const openAddChapterModal = () => {
      setEditingChapterId(null);
      setChapterMsg(null);
      setTeacherShowBulkPaste(false);
      setTeacherBulkPasteText('');
      setChapterForm({
        name: '',
        standardClass: currentUser.standardClass || 'Class 12',
        targetExam: currentExam || 'JEE Main',
        weightagePercent: 5,
        expectedQuestions: 1,
        isHighYield: false,
        topics: [
          { id: `top_${Date.now()}_1`, name: '', difficulty: 'Medium', syllabusStatus: 'in' },
        ],
      });
      setIsChapterModalOpen(true);
    };

    const openEditChapterModal = (ch: SyllabusChapter) => {
      setEditingChapterId(ch.id);
      setChapterMsg(null);
      setTeacherShowBulkPaste(false);
      setTeacherBulkPasteText('');
      setChapterForm({
        name: ch.name,
        standardClass: ch.standardClass || 'Class 12',
        targetExam: ch.targetExam || 'JEE Main',
        weightagePercent: ch.weightagePercent || 5,
        expectedQuestions: ch.expectedQuestions || 1,
        isHighYield: ch.isHighYield || false,
        topics: ch.topics.length > 0 ? ch.topics.map((t) => ({
          id: t.id,
          name: t.name,
          difficulty: t.difficulty || 'Medium',
          syllabusStatus: t.syllabusStatus || 'in',
        })) : [{ id: `top_${Date.now()}_1`, name: '', difficulty: 'Medium', syllabusStatus: 'in' }],
      });
      setIsChapterModalOpen(true);
    };

    const handleSaveChapter = async () => {
      if (chapterBusy) return;
      if (!chapterForm.name.trim()) {
        setChapterMsg({ ok: false, text: 'Chapter ka naam likhein.' });
        return;
      }
      const validTopicCount = chapterForm.topics.filter((t) => t.name.trim().length > 0).length;
      if (validTopicCount === 0) {
        setChapterMsg({ ok: false, text: 'Kam se kam ek micro-topic likhein.' });
        return;
      }
      setChapterBusy(true);
      const validTopics: SyllabusTopic[] = chapterForm.topics
        .filter((t) => t.name.trim().length > 0)
        .map((t, idx) => ({
          id: t.id || `top_${Date.now()}_${idx + 1}`,
          name: t.name.trim(),
          completed: false,
          difficulty: t.difficulty,
          weightageLevel: 'Medium',
          syllabusStatus: t.syllabusStatus,
        }));

      let result: { ok: boolean; message: string };
      try {
        if (editingChapterId) {
          result = await updateSyllabusChapter(editingChapterId, {
            name: chapterForm.name.trim(),
            standardClass: chapterForm.standardClass,
            targetExam: chapterForm.targetExam,
            exams: [chapterForm.targetExam],
            weightagePercent: chapterForm.weightagePercent,
            expectedQuestions: chapterForm.expectedQuestions,
            isHighYield: chapterForm.isHighYield,
            topics: validTopics,
          });
        } else {
          const newChapterId = `ch_${teacherSubject.toLowerCase().slice(0, 3)}_${Date.now().toString(36)}`;
          result = await addSyllabusChapter({
            id: newChapterId,
            subject: teacherSubject,
            name: chapterForm.name.trim(),
            standardClass: chapterForm.standardClass,
            targetExam: chapterForm.targetExam,
            exams: [chapterForm.targetExam],
            weightagePercent: chapterForm.weightagePercent,
            expectedQuestions: chapterForm.expectedQuestions,
            isHighYield: chapterForm.isHighYield,
            formulaSheetAvailable: true,
            status: 'Not Started',
            topics: validTopics,
          });
        }
      } catch (err) {
        // A throw used to leave "Saving…" on forever and the typed chapter
        // silently unsaved; keep the modal open and say why.
        setChapterMsg({
          ok: false,
          text: userFacingMessage(String((err as Error)?.message || err), 'Chapter save nahi hua. Dobara try karein.'),
        });
        return;
      } finally {
        setChapterBusy(false);
      }
      // Honest outcome: the modal stays OPEN on a failure (so the typed chapter
      // is not lost) and shows why, instead of closing on a save that never
      // reached the database.
      if (!result.ok) {
        setChapterMsg({ ok: false, text: result.message });
        return;
      }
      setChapterMsg({ ok: true, text: result.message });
      setIsChapterModalOpen(false);
      setEditingChapterId(null);
    };

    const handleTeacherBulkPaste = () => {
      if (!teacherBulkPasteText.trim()) return;
      const lines = teacherBulkPasteText
        .split(/\r?\n/)
        .map((l) => l.replace(/^(\d+[\.\)\-:]|\([a-z0-9]+\)|[ivxIVX]+[\.\)\-:]|[•\*\-\–\—\>])\s*/i, '').trim())
        .filter((l) => l.length > 0);

      if (lines.length === 0) return;

      const newTopics = lines.map((name, i) => {
        const lower = name.toLowerCase();
        const status: 'in' | 'reduced' | 'out' =
          lower.includes('(reduced)') || lower.includes('[reduced]') || lower.includes('reduced')
            ? 'reduced'
            : lower.includes('(deleted)') || lower.includes('out of syllabus')
            ? 'out'
            : 'in';
        return {
          id: `top_${Date.now()}_${i + 1}`,
          name,
          difficulty: 'Medium' as const,
          syllabusStatus: status,
        };
      });

      setChapterForm({
        ...chapterForm,
        topics: [...chapterForm.topics.filter((t) => t.name.trim().length > 0), ...newTopics],
      });
      setTeacherBulkPasteText('');
      setTeacherShowBulkPaste(false);
    };

    const handleTeacherInlineQuickAddTopic = async (chapter: SyllabusChapter) => {
      const input = teacherQuickTopics[chapter.id] || { name: '', difficulty: 'Medium', status: 'in' };
      const name = input.name.trim();
      if (!name) return;

      const newTopic: SyllabusTopic = {
        id: `top_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        name,
        completed: false,
        difficulty: input.difficulty || 'Medium',
        weightageLevel: 'Medium',
        syllabusStatus: input.status || 'in',
        exams: chapter.exams || (chapter.targetExam ? [chapter.targetExam] : []),
      };

      const updatedTopics = [...chapter.topics, newTopic];
      await updateSyllabusChapter(chapter.id, { topics: updatedTopics });
      setTeacherQuickTopics((prev) => ({
        ...prev,
        [chapter.id]: { name: '', difficulty: 'Medium', status: 'in' },
      }));
    };

    const handleTeacherInlineDeleteTopic = async (chapter: SyllabusChapter, topicId: string) => {
      const updatedTopics = chapter.topics.filter((t) => t.id !== topicId);
      await updateSyllabusChapter(chapter.id, { topics: updatedTopics });
    };

    const handleTeacherInlineToggleStatus = async (chapter: SyllabusChapter, topicId: string) => {
      const updatedTopics = chapter.topics.map((t) => {
        if (t.id === topicId) {
          const nextStatus: 'in' | 'reduced' | 'out' =
            t.syllabusStatus === 'reduced' ? 'in' : t.syllabusStatus === 'in' ? 'reduced' : 'in';
          return { ...t, syllabusStatus: nextStatus };
        }
        return t;
      });
      await updateSyllabusChapter(chapter.id, { topics: updatedTopics });
    };

    return (
      <div className="space-y-6 max-w-7xl mx-auto pb-12">
        {/* Teacher Banner */}
        <div className="page-head">
        <div className="page-head-text">
            <div className="flex items-center gap-2">
              <span className="eyebrow">
                <GraduationCap className="w-3 h-3 text-[var(--brand-ink)]" />
                <span>Subject Faculty Syllabus Portal</span>
              </span>
              <span className="text-xs text-[var(--brand-ink)] font-mono font-bold">
                {teacherSubject} Portal{currentUser.standardClass ? ` • ${currentUser.standardClass}` : ''}
              </span>
            </div>
            <h1 className="page-title">
              {teacherSubject} Curriculum, Chapter Studio &amp; Student Matrix
            </h1>
            <p className="lede">
              Add or edit {teacherSubject} chapters and micro-topics, track enrolled students&apos; completion, and clear topic doubts.
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <label className="flex items-center gap-1.5 text-xs text-[var(--ink-2)] mr-2">
              <span className="font-semibold">Subject:</span>
              <select
                value={teacherSubject}
                onChange={(e) => {
                  const picked = e.target.value as SubjectName;
                  setTeacherSubjectPick(picked);
                  updateUserProfile({ department: picked });
                }}
                className="px-2.5 py-1.5 rounded-xl bg-[var(--surface-2)] border border-[var(--line)] text-xs font-bold text-[var(--ink)] focus:outline-none focus:border-[var(--brand-fill)]"
              >
                {(['Physics', 'Chemistry', 'Mathematics', 'Biology', 'Science'] as const).map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </label>
            {/* One plus, from the icon. The label used to carry a second one,
                which rendered as "+  + Add Chapter" — the icon plus a typed
                "+", i.e. two marks for the same action. */}
            <Btn
              variant="primary"
              onClick={openAddChapterModal}
              title="Add a new chapter to the curriculum"
              className="px-3.5 py-2 flex items-center gap-1.5 whitespace-nowrap font-bold text-xs"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>Add Chapter</span>
            </Btn>
            <Btn
              variant="ghost"
              onClick={() => setCurrentView('teacher-doubts')}
              title="Open the teacher doubt-resolution queue"
              /* Visible label stays short; the full name is what a screen
                 reader announces and what voice control matches. */
              aria-label="Open Doubt Resolution Queue"
              className="px-3.5 py-2 flex items-center gap-1.5 bg-[var(--surface-2)] hover:bg-[var(--surface-3)] text-[var(--ink-2)] font-bold text-xs rounded-xl border border-[var(--line)]"
            >
              <MessageSquare className="w-4 h-4 text-[var(--brand-ink)]" />
              <span>Doubt Queue</span>
            </Btn>
          </div>
        </div>

        {/* Tab Switcher for Teacher */}
        <div className="flex items-center gap-2 border-b border-[var(--line-soft)] pb-2">
          <Btn
            variant="ghost"
            onClick={() => setTeacherTab('roster')}
            aria-pressed={teacherTab === 'roster'}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition ${
              teacherTab === 'roster'
                ? 'bg-[var(--brand-fill)] text-[var(--on-brand)] shadow-md shadow-blue-500/20'
                : 'bg-[var(--surface)] text-[var(--muted)] hover:text-[var(--ink)] border border-[var(--line-soft)]'
            }`}
          >
            <Users className="w-3.5 h-3.5 mr-1.5 inline" />
            Enrolled Students Roster ({enrolledRecords.length})
          </Btn>
          <Btn
            variant="ghost"
            onClick={() => setTeacherTab('curriculum')}
            aria-pressed={teacherTab === 'curriculum'}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition ${
              teacherTab === 'curriculum'
                ? 'bg-[var(--brand-fill)] text-[var(--on-brand)] shadow-md shadow-blue-500/20'
                : 'bg-[var(--surface)] text-[var(--muted)] hover:text-[var(--ink)] border border-[var(--line-soft)]'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5 mr-1.5 inline" />
            Manage {teacherSubject} Curriculum ({teacherChapters.length} Chapters)
          </Btn>
        </div>

        {/* Tab 1: Enrolled Students Roster */}
        {teacherTab === 'roster' && (
          <div className="space-y-4">
            {/* Enrolled Students Row */}
            <div className="space-y-3 bg-[var(--surface)]/90 p-4 rounded-2xl border border-[var(--line-soft)]">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Users className="w-4 h-4 text-[var(--brand-ink)]" />
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--ink)]">
                    Enrolled Students in {teacherSubject} ({enrolledRecords.length})
                  </h3>
                </div>
                <div className="relative w-full sm:w-64">
                  <Search className="w-3.5 h-3.5 text-[var(--muted)] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder="Search enrolled student..."
                    aria-label="Search enrolled student"
                    value={teacherSearch}
                    onChange={(e) => setTeacherSearch(e.target.value)}
                    className="w-full pl-8 pr-3 py-1.5 bg-[var(--surface-2)] border border-[var(--line)] rounded-lg text-xs text-[var(--ink)]"
                  />
                </div>
              </div>

              {enrolledRecords.length === 0 ? (
                <p className="text-xs text-[var(--muted)] pt-1">
                  No students in your batches yet. Records appear here once your institution enrolls students into your batches.
                </p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                  {enrolledRecords.map((stu) => {
                    const isSelected = stu.studentId === activeStudent?.studentId;
                    const stuProgress = stu.subjectProgress[teacherSubject]?.percentage || 0;

                    return (
                      <Btn
                        variant="ghost"
                        stateful
                        fullWidth
                        align="left"
                        wrap
                        key={stu.studentId}
                        aria-pressed={isSelected}
                        onClick={() => setSelectedStudentForTeacher(stu.studentId)}
                        className={`p-3.5 rounded-xl border cursor-pointer transition flex items-center justify-between gap-3 ${
                          isSelected
                            ? 'bg-[var(--brand-soft)] border-[var(--brand-fill)] shadow-md'
                            : 'bg-[var(--surface-2)]/60 border-[var(--line-soft)] hover:border-[var(--line)]'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-9 h-9 rounded-lg bg-[var(--brand-soft)] border border-[var(--line)] flex items-center justify-center font-bold text-xs text-[var(--brand-ink)] shrink-0">
                            {stu.studentName.charAt(0)}
                          </div>
                          <div className="min-w-0">
                            <h4 className="text-xs font-bold text-[var(--ink)] truncate">{stu.studentName}</h4>
                            <span className="text-xs text-[var(--muted)] font-mono block">
                              {stu.studentId} • {stu.enrolledBatchName || stu.standardClass}
                            </span>
                          </div>
                        </div>

                        <div className="text-right shrink-0">
                          <span className="text-xs font-bold font-mono text-[var(--brand-ink)]">{stuProgress}%</span>
                          <span className="text-xs text-[var(--muted)] block">Syllabus</span>
                        </div>
                      </Btn>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Selected Student Chapter Breakdown */}
            {activeStudent && (
              <div className="space-y-4 bg-[var(--surface)]/60 p-4 rounded-2xl border border-[var(--line-soft)]">
                <div className="flex items-center justify-between border-b border-[var(--line-soft)] pb-3">
                  <div>
                    <h3 className="text-sm font-bold text-[var(--ink)] flex items-center gap-2">
                      <span>{activeStudent.studentName}&apos;s {teacherSubject} Checklist</span>
                      <span className="text-xs font-mono text-[var(--brand-ink)] bg-[var(--brand-soft)] px-2 py-0.5 rounded border border-[var(--brand-fill)]/30">
                        {subjectPercent}% Complete
                      </span>
                    </h3>
                    <p className="text-xs text-[var(--muted)]">
                      You can inspect or toggle topics completed in class sessions.
                    </p>
                  </div>

                  <div className="flex flex-col items-end gap-1">
                    <Btn variant="ghost"
                      onClick={async () => {
                        setChatError(null);
                        if (!activeStudent) {
                          setChatError('Pick a student first — there is nobody to message yet.');
                          return;
                        }
                        let res: Awaited<ReturnType<typeof openDirectChat>>;
                        try {
                          res = await openDirectChat(
                          activeStudent.schoolConnectId,
                          activeStudent.studentName,
                          'Hello ' + activeStudent.studentName + ', I was reviewing your ' + teacherSubject + ' syllabus progress.'
                        );
                        } catch (err) {
                          // A throw here left the button doing nothing at all.
                          setChatError(userFacingMessage(String((err as Error)?.message || err), 'Chat khul nahi paya — connection check karke dobara try karein.'));
                          return;
                        }
                        if (!res.ok) setChatError(res.message);
                      }}
                      className="px-3 py-1.5 bg-[var(--brand-fill)] hover:bg-[var(--brand-fill)] text-[var(--on-brand)] rounded-lg text-xs font-bold flex items-center gap-1.5 transition"
                    >
                      <MessageSquare className="w-3.5 h-3.5" />
                      <span>Message Student</span>
                    </Btn>
                    {chatError && <span className="text-xs text-[var(--danger-ink)]">{chatError}</span>}
                  </div>
                </div>

                <div className="space-y-3">
                  {studentChapters.map((ch) => {
                    const completedCount = ch.topics.filter((t) => t.completed).length;
                    const totalInChapter = ch.topics.length;
                    const pct = totalInChapter > 0 ? Math.round((completedCount / totalInChapter) * 100) : 0;
                    const isExpanded = expandedChapters[ch.id];

                    return (
                      <div
                        key={ch.id}
                        className="card-desk rounded-xl border overflow-hidden"
                      >
                        <Btn
                          variant="ghost"
                          stateful
                          fullWidth
                          align="left"
                          wrap
                          aria-expanded={!!expandedChapters[ch.id]}
                          aria-label={`${expandedChapters[ch.id] ? 'Collapse' : 'Expand'} ${ch.name}`}
                          onClick={() => toggleChapterExpand(ch.id)}
                          className="p-3.5 flex items-center justify-between cursor-pointer hover:bg-[var(--surface-2)] transition"
                        >
                          <div className="flex items-center gap-3">
                            <div className="w-7 h-7 rounded-lg bg-[var(--brand-soft)] border border-[var(--brand-fill)]/30 flex items-center justify-center text-[var(--brand-ink)] shrink-0">
                              <BookOpen className="w-3.5 h-3.5" />
                            </div>
                            <div>
                              <span className="text-xs font-bold text-[var(--ink)]">{ch.name}</span>
                              <span className="text-xs text-[var(--muted)] ml-2 font-mono">
                                ({completedCount}/{totalInChapter} completed)
                              </span>
                            </div>
                          </div>

                          <div className="flex items-center gap-3">
                            <span className="text-xs font-bold font-mono text-[var(--brand-ink)]">{pct}%</span>
                            {isExpanded ? (
                              <ChevronUp className="w-4 h-4 text-[var(--muted)]" />
                            ) : (
                              <ChevronDown className="w-4 h-4 text-[var(--muted)]" />
                            )}
                          </div>
                        </Btn>

                        {isExpanded && (
                          <div className="p-3.5 bg-[var(--surface)]/60 border-t border-[var(--line-soft)] space-y-2">
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                              {ch.topics.map((topic) => (
                                <Btn
                                  variant="ghost"
                                  stateful
                                  fullWidth
                                  align="left"
                                  wrap
                                  key={topic.id}
                                  role="checkbox"
                                  aria-checked={topic.completed}
                                  onClick={() =>
                                    updateStudentSyllabusTopic(activeStudent.studentId, ch.id, topic.id)
                                  }
                                  className={`p-2.5 rounded-lg border flex items-center justify-between cursor-pointer transition ${
                                    topic.completed
                                      ? 'bg-[var(--ok-soft)] border-[var(--brand)] text-[var(--brand-ink)]'
                                      : 'bg-[var(--surface-2)] border-[var(--line-soft)] text-[var(--ink-2)] hover:border-[var(--line)]'
                                  }`}
                                >
                                  <div className="flex items-center gap-2">
                                    <div
                                      className={`w-3.5 h-3.5 rounded flex items-center justify-center border ${
                                        topic.completed
                                          ? 'bg-[var(--brand-fill)] border-[var(--brand)] text-[var(--on-brand)]'
                                          : 'border-[var(--line-2)] bg-[var(--surface-2)]'
                                      }`}
                                    >
                                      {topic.completed && <CheckCircle2 className="w-3 h-3" />}
                                    </div>
                                    <span className={topic.completed ? 'line-through opacity-80' : ''}>
                                      {topic.name}
                                    </span>
                                  </div>
                                  <span className="text-xs text-[var(--muted)]">
                                    {topic.completed ? 'Mastered' : 'Pending'}
                                  </span>
                                </Btn>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Tab 2: Manage Subject Curriculum */}
        {teacherTab === 'curriculum' && (
          <div className="space-y-4">
            <div className="card-desk p-4 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-[var(--ink)] flex items-center gap-2">
                  <BookOpen className="w-4 h-4 text-[var(--brand-ink)]" />
                  <span>{teacherSubject} Chapters &amp; Micro-Topics Catalog</span>
                </h3>
                <p className="text-xs text-[var(--muted)] mt-0.5">
                  Manage the chapters and topics your enrolled students study. Publish karte hi chapter sabhi
                  students ke syllabus me chala jata hai.
                </p>
              </div>
              <Btn
                variant="primary"
                onClick={openAddChapterModal}
                className="px-4 py-2 flex items-center gap-1.5 whitespace-nowrap font-bold text-xs shrink-0"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                <span>Add New Chapter</span>
              </Btn>
            </div>

            {teacherChapters.length === 0 ? (
              <div className="p-8 text-center bg-[var(--surface)] rounded-2xl border border-[var(--line-soft)] space-y-3">
                <BookOpen className="w-8 h-8 text-[var(--muted)] mx-auto" />
                <p className="text-sm font-bold text-[var(--ink-2)]">No chapters found for {teacherSubject}.</p>
                <p className="text-xs text-[var(--muted)] max-w-sm mx-auto">
                  Click the &quot;Add New Chapter&quot; button above to create your first curriculum chapter with micro-topics.
                </p>
                {!isChapterModalOpen && (
                  <Btn
                    variant="primary"
                    onClick={openAddChapterModal}
                    className="px-4 py-2 bg-[var(--brand-fill)] hover:bg-[var(--brand-fill)] text-[var(--on-brand)] text-xs font-bold rounded-lg"
                  >
                    Create Chapter Now
                  </Btn>
                )}
              </div>
            ) : (
              <div className="space-y-3">
                {teacherChapters.map((ch) => (
                  <div key={ch.id} className="class-card space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-x-2 gap-y-1.5 flex-wrap">
                        <span className="text-[.82rem] font-bold leading-snug text-[var(--ink)]">{ch.name}</span>
                        {ch.standardClass && (
                          <span className="rounded-md border border-[var(--brand-fill)]/30 bg-[var(--brand-soft)] px-1.5 py-0.5 text-[.75rem] font-semibold leading-none text-[var(--brand-ink)]">
                            {ch.standardClass}
                          </span>
                        )}
                        {ch.targetExam && (
                          <span className="rounded-md border border-[var(--line)] bg-[var(--surface-2)] px-1.5 py-0.5 text-[.75rem] font-semibold leading-none text-[var(--ink-2)]">
                            {ch.targetExam}
                          </span>
                        )}
                        {ch.isHighYield && (
                          <span className="inline-flex items-center gap-1 rounded-md border border-[var(--warn-ink)] bg-[var(--warn-soft)] px-1.5 py-0.5 text-[.75rem] font-semibold leading-none text-[var(--warn-ink)]">
                            <Flame className="w-3 h-3 text-[var(--warn-ink)] shrink-0" aria-hidden="true" /> High-Yield
                          </span>
                        )}
                        <span className="text-[.75rem] font-semibold leading-none text-[var(--warn-ink)]">
                          {ch.weightagePercent}% wt · {ch.expectedQuestions || 1} Qs
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        <Btn
                          variant="ghost"
                          onClick={() => openEditChapterModal(ch)}
                          className="px-3 py-1.5 bg-[var(--surface-2)] hover:bg-[var(--surface-3)] text-[var(--ink-2)] text-xs font-bold rounded-lg border border-[var(--line)] flex items-center gap-1.5"
                        >
                          <Edit2 className="w-3.5 h-3.5 text-[var(--brand-ink)]" />
                          <span>Edit</span>
                        </Btn>
                        <Btn
                          variant="ghost"
                          onClick={() => {
                            if (window.confirm(`Delete "${ch.name}" from ${teacherSubject} curriculum?`)) {
                              deleteSyllabusChapter(ch.id);
                            }
                          }}
                          className="px-3 py-1.5 bg-[var(--accent-soft)] hover:bg-[var(--accent)] text-[var(--danger-ink)] hover:text-[var(--on-accent)] text-xs font-bold rounded-lg border border-[var(--danger)] flex items-center gap-1.5"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Delete</span>
                        </Btn>
                      </div>
                    </div>

                    {/* Micro-Topics Preview
                        Three chips per row used to leave the name about six
                        characters of room, so every topic read
                        "Nomenclature & Prepa…". Two columns carry the full
                        name at a readable size; the third only comes back on
                        a wide screen, and even there the name owns the row
                        with the meta chips pinned to its end. */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-2 pt-3 mt-1 border-t border-[var(--line-soft)]">
                      {ch.topics.map((tp) => (
                        <div
                          key={tp.id}
                          className="topic-chip flex items-center gap-2 rounded-[10px] border border-[var(--line-soft)] bg-[var(--surface-2)] px-2.5 py-2 text-[.78rem]"
                        >
                          <span className="min-w-0 flex-1 truncate text-[var(--ink-2)]" title={tp.name}>
                            {tp.name}
                          </span>
                          <span className="flex shrink-0 items-center gap-1">
                            <Btn
                              variant="ghost"
                              size="sm"
                              type="button"
                              stateful
                              onClick={() => handleTeacherInlineToggleStatus(ch, tp.id)}
                              title="Click to toggle status"
                              className={`min-h-0 h-auto rounded-md border px-1.5 py-0.5 text-[.75rem] font-semibold leading-none ${
                                tp.syllabusStatus === 'reduced'
                                  ? 'bg-[var(--warn-soft)] text-[var(--warn-ink)] border-[var(--warn-ink)]'
                                  : tp.syllabusStatus === 'out'
                                  ? 'bg-[var(--accent-soft)] text-[var(--danger-ink)] border-[var(--danger)]'
                                  : 'bg-[var(--ok-soft)] text-[var(--brand-ink)] border-[var(--brand)]'
                              }`}
                            >
                              {tp.syllabusStatus === 'reduced' ? 'Reduced' : tp.syllabusStatus === 'out' ? 'Out' : 'In'}
                            </Btn>
                            {tp.difficulty && (
                              <span
                                className={`rounded-md border px-1.5 py-0.5 text-[.75rem] font-semibold leading-none ${
                                  tp.difficulty === 'Hard'
                                    ? 'bg-[var(--accent-soft)] text-[var(--danger-ink)] border-[var(--danger)]'
                                    : tp.difficulty === 'Easy'
                                    ? 'bg-[var(--ok-soft)] text-[var(--brand-ink)] border-[var(--brand)]'
                                    : 'bg-[var(--warn-soft)] text-[var(--warn-ink)] border-[var(--warn-ink)]'
                                }`}
                              >
                                {tp.difficulty}
                              </span>
                            )}
                            <Btn
                              variant="ghost"
                              size="sm"
                              type="button"
                              onClick={() => handleTeacherInlineDeleteTopic(ch, tp.id)}
                              aria-label={`Remove topic ${tp.name}`}
                              className="min-h-0 h-auto rounded-md p-1 text-[var(--muted)] hover:bg-[var(--accent-soft)] hover:text-[var(--danger-ink)]"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </Btn>
                          </span>
                        </div>
                      ))}
                    </div>

                    {/* Inline Quick-Add Topic for Teachers */}
                    <div className="pt-2 border-t border-[var(--line-soft)] flex items-center gap-1.5 flex-wrap sm:flex-nowrap">
                      <input
                        type="text"
                        placeholder="Quick add topic (e.g. Lenz's Law)..."
                        value={teacherQuickTopics[ch.id]?.name || ''}
                        onChange={(e) =>
                          setTeacherQuickTopics((prev) => ({
                            ...prev,
                            [ch.id]: {
                              name: e.target.value,
                              difficulty: prev[ch.id]?.difficulty || 'Medium',
                              status: prev[ch.id]?.status || 'in',
                            },
                          }))
                        }
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleTeacherInlineQuickAddTopic(ch);
                          }
                        }}
                        className="min-w-[160px] flex-1 rounded-[10px] border border-[var(--line)] bg-[var(--surface-2)] px-2.5 py-1.5 text-xs text-[var(--ink)] placeholder:text-[var(--muted)] focus:border-[var(--brand-fill)] focus:outline-none"
                      />
                      <select
                        value={teacherQuickTopics[ch.id]?.difficulty || 'Medium'}
                        onChange={(e) =>
                          setTeacherQuickTopics((prev) => ({
                            ...prev,
                            [ch.id]: {
                              name: prev[ch.id]?.name || '',
                              difficulty: e.target.value as SyllabusTopic['difficulty'],
                              status: prev[ch.id]?.status || 'in',
                            },
                          }))
                        }
                        className="shrink-0 rounded-[10px] border border-[var(--line)] bg-[var(--surface-2)] px-2 py-1.5 text-xs text-[var(--ink)]"
                      >
                        <option value="Easy">Easy</option>
                        <option value="Medium">Medium</option>
                        <option value="Hard">Hard</option>
                      </select>
                      <Btn
                        variant="primary"
                        size="sm"
                        type="button"
                        onClick={() => handleTeacherInlineQuickAddTopic(ch)}
                        disabled={!teacherQuickTopics[ch.id]?.name?.trim()}
                        className="shrink-0 px-2.5 py-1.5 text-xs"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add</span>
                      </Btn>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Add / Edit Chapter Modal */}
        {isChapterModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[rgba(20,30,26,0.55)] backdrop-blur-sm overflow-y-auto">
            <div className="w-full max-w-2xl bg-[var(--surface)] border border-[var(--line)] rounded-2xl p-6 space-y-4 shadow-2xl my-8">
              <div className="flex items-center justify-between border-b border-[var(--line-soft)] pb-3">
                <div className="flex items-center gap-2">
                  <BookOpen className="w-5 h-5 text-[var(--brand-ink)]" />
                  <h3 className="text-base font-bold text-[var(--ink)]">
                    {editingChapterId ? `Edit ${teacherSubject} Chapter` : `Add New ${teacherSubject} Chapter`}
                  </h3>
                </div>
                {/* A raw button element here failed the zero-budget button
                    ratchet and had no accessible name; the shared Button fixes
                    both. */}
                <Btn
                  variant="ghost"
                  size="sm"
                  type="button"
                  onClick={() => setIsChapterModalOpen(false)}
                  aria-label="Close chapter dialog"
                >
                  <X className="w-5 h-5" />
                </Btn>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="text-xs font-semibold text-[var(--ink-2)] block mb-1">Chapter Name *</label>
                  <input
                    type="text"
                    value={chapterForm.name}
                    onChange={(e) => setChapterForm({ ...chapterForm, name: e.target.value })}
                    placeholder="e.g. Electromagnetic Induction & Alternating Current"
                    className="w-full px-3.5 py-2.5 bg-[var(--surface-2)] border border-[var(--line)] rounded-xl text-sm text-[var(--ink)] focus:outline-none focus:border-[var(--brand-fill)]"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-semibold text-[var(--ink-2)] block mb-1">Standard Class</label>
                    {/* Class list comes from the LIVE catalog (admin-managed +
                        Class 1…12 defaults) instead of a hardcoded five, and
                        never loses a value a chapter was authored with. */}
                    <select
                      value={chapterForm.standardClass}
                      onChange={(e) => setChapterForm({ ...chapterForm, standardClass: e.target.value })}
                      className="w-full px-3.5 py-2.5 bg-[var(--surface-2)] border border-[var(--line)] rounded-xl text-sm text-[var(--ink)] focus:outline-none focus:border-[var(--brand-fill)]"
                    >
                      {(
                        chapterForm.standardClass && !classes.includes(chapterForm.standardClass)
                          ? [chapterForm.standardClass, ...classes]
                          : classes
                      ).map((c) => (
                        <option key={c} value={c}>{c}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-[var(--ink-2)] block mb-1">Target Exam</label>
                    <select
                      value={chapterForm.targetExam}
                      onChange={(e) => setChapterForm({ ...chapterForm, targetExam: e.target.value })}
                      className="w-full px-3.5 py-2.5 bg-[var(--surface-2)] border border-[var(--line)] rounded-xl text-sm text-[var(--ink)] focus:outline-none focus:border-[var(--brand-fill)]"
                    >
                      {(
                        chapterForm.targetExam && !availableExams.includes(chapterForm.targetExam as ExamType)
                          ? [chapterForm.targetExam, ...availableExams]
                          : availableExams
                      ).map((ex) => (
                        <option key={ex} value={ex}>{ex}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="text-xs font-semibold text-[var(--ink-2)] block mb-1">Weightage (%)</label>
                    <input
                      type="number"
                      min="1"
                      max="100"
                      value={chapterForm.weightagePercent}
                      onChange={(e) => setChapterForm({ ...chapterForm, weightagePercent: Number(e.target.value) || 0 })}
                      className="w-full px-3.5 py-2.5 bg-[var(--surface-2)] border border-[var(--line)] rounded-xl text-sm text-[var(--ink)] focus:outline-none focus:border-[var(--brand-fill)]"
                    />
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-[var(--ink-2)] block mb-1">Expected Questions</label>
                    <input
                      type="number"
                      min="1"
                      max="20"
                      value={chapterForm.expectedQuestions}
                      onChange={(e) => setChapterForm({ ...chapterForm, expectedQuestions: Number(e.target.value) || 1 })}
                      className="w-full px-3.5 py-2.5 bg-[var(--surface-2)] border border-[var(--line)] rounded-xl text-sm text-[var(--ink)] focus:outline-none focus:border-[var(--brand-fill)]"
                    />
                  </div>

                  <div className="flex items-center pt-6">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={chapterForm.isHighYield}
                        onChange={(e) => setChapterForm({ ...chapterForm, isHighYield: e.target.checked })}
                        className="w-4 h-4 rounded text-[var(--brand-ink)] focus:ring-[var(--focus)]"
                      />
                      <span className="text-xs font-bold text-[var(--warn-ink)] inline-flex items-center gap-1">
                        <Flame className="w-3.5 h-3.5 text-[var(--warn-ink)] shrink-0" aria-hidden="true" /> Mark as High-Yield
                      </span>
                    </label>
                  </div>
                </div>

                {/* Micro-topics checklist builder */}
                <div className="space-y-2 pt-2 border-t border-[var(--line-soft)]">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <label className="text-xs font-bold text-[var(--ink-2)] uppercase tracking-wide">
                      Micro-Topics Checklist ({chapterForm.topics.length})
                    </label>
                    <div className="flex items-center gap-2">
                      <Btn
                        variant="ghost"
                        type="button"
                        onClick={() => setTeacherShowBulkPaste(!teacherShowBulkPaste)}
                        className="px-2.5 py-1 text-xs text-[var(--brand-ink)] hover:text-[var(--ink)] border border-[var(--brand-fill)]/30 rounded-lg"
                      >
                        <FileText className="w-3.5 h-3.5 inline mr-1" />
                        <span>{teacherShowBulkPaste ? 'Hide Bulk Paste' : '📋 Bulk Paste'}</span>
                      </Btn>
                      <Btn
                        variant="ghost"
                        type="button"
                        onClick={() =>
                          setChapterForm({
                            ...chapterForm,
                            topics: [
                              ...chapterForm.topics,
                              { id: `top_${Date.now()}_${chapterForm.topics.length + 1}`, name: '', difficulty: 'Medium', syllabusStatus: 'in' },
                            ],
                          })
                        }
                        className="px-2.5 py-1 bg-[var(--surface-2)] hover:bg-[var(--surface-3)] text-[var(--brand-ink)] text-xs font-bold rounded-lg border border-[var(--line)] flex items-center gap-1"
                      >
                        <Plus className="w-3 h-3" />
                        <span>Add Topic</span>
                      </Btn>
                    </div>
                  </div>

                  {teacherShowBulkPaste && (
                    <div className="inset-panel p-3 space-y-2">
                      <p className="text-xs text-[var(--muted)]">
                        Book ya notes se topics copy karke yahan paste karein (har line me ek topic):
                      </p>
                      <textarea
                        value={teacherBulkPasteText}
                        onChange={(e) => setTeacherBulkPasteText(e.target.value)}
                        rows={3}
                        placeholder={`1. Magnetic Flux and Faraday's Law\n2. Lenz's Law and Energy Conservation\n3. Eddy Currents (Reduced)`}
                        className="card-desk w-full p-2 rounded-lg border text-xs text-[var(--ink-2)] font-mono"
                      />
                      <div className="flex justify-end gap-2">
                        <Btn variant="secondary" size="sm" type="button" onClick={() => setTeacherShowBulkPaste(false)}>
                          Cancel
                        </Btn>
                        <Btn variant="primary" size="sm" type="button" onClick={handleTeacherBulkPaste}>
                          <Check className="w-3.5 h-3.5" /> Convert to Topics
                        </Btn>
                      </div>
                    </div>
                  )}

                  <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                    {chapterForm.topics.map((tp, idx) => (
                      <div key={tp.id} className="flex items-center gap-2 p-2 bg-[var(--surface-2)] rounded-xl border border-[var(--line-soft)]">
                        <span className="text-xs font-mono text-[var(--muted)] w-5">{idx + 1}.</span>
                        <input
                          type="text"
                          placeholder="Topic name (e.g. Faraday Law & Induced EMF)"
                          value={tp.name}
                          onChange={(e) => {
                            const updated = [...chapterForm.topics];
                            updated[idx].name = e.target.value;
                            setChapterForm({ ...chapterForm, topics: updated });
                          }}
                          className="flex-1 px-2.5 py-1.5 bg-[var(--surface)] border border-[var(--line)] rounded-lg text-xs text-[var(--ink)] focus:outline-none focus:border-[var(--brand-fill)]"
                        />
                        <select
                          value={tp.difficulty}
                          onChange={(e) => {
                            const updated = [...chapterForm.topics];
                            updated[idx].difficulty = e.target.value as 'Easy' | 'Medium' | 'Hard';
                            setChapterForm({ ...chapterForm, topics: updated });
                          }}
                          className="px-2 py-1.5 bg-[var(--surface)] border border-[var(--line)] rounded-lg text-xs font-mono text-[var(--ink-2)]"
                        >
                          <option value="Easy">Easy</option>
                          <option value="Medium">Medium</option>
                          <option value="Hard">Hard</option>
                        </select>
                        <select
                          value={tp.syllabusStatus}
                          onChange={(e) => {
                            const updated = [...chapterForm.topics];
                            updated[idx].syllabusStatus = e.target.value as 'in' | 'reduced' | 'out';
                            setChapterForm({ ...chapterForm, topics: updated });
                          }}
                          className="px-2 py-1.5 bg-[var(--surface)] border border-[var(--line)] rounded-lg text-xs font-mono text-[var(--ink-2)]"
                        >
                          <option value="in">Included</option>
                          <option value="reduced">Reduced</option>
                          <option value="out">Out of Syllabus</option>
                        </select>
                        {chapterForm.topics.length > 1 && (
                          <Btn
                            variant="ghost"
                            size="sm"
                            type="button"
                            onClick={() => {
                              const updated = chapterForm.topics.filter((_, i) => i !== idx);
                              setChapterForm({ ...chapterForm, topics: updated });
                            }}
                            aria-label={`Remove topic ${idx + 1}`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </Btn>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {chapterMsg && (
                <p
                  role="status"
                  className={`text-xs rounded-lg px-3 py-2 border ${
                    chapterMsg.ok
                      ? 'bg-[var(--ok-soft)] border-[var(--brand)] text-[var(--brand-ink)]'
                      : 'bg-[var(--warn-soft)] border-[var(--warn-ink)] text-[var(--warn-ink)]'
                  }`}
                >
                  {chapterMsg.text}
                </p>
              )}
              <div className="flex justify-end gap-2 pt-3 border-t border-[var(--line-soft)]">
                <Btn
                  variant="ghost"
                  type="button"
                  onClick={() => setIsChapterModalOpen(false)}
                  className="px-4 py-2 bg-[var(--surface-2)] hover:bg-[var(--surface-3)] text-[var(--ink-2)] text-xs font-bold rounded-xl"
                >
                  Cancel
                </Btn>
                <Btn
                  variant="primary"
                  type="button"
                  disabled={chapterBusy}
                  onClick={handleSaveChapter}
                  className="px-5 py-2 bg-gradient-to-r from-[var(--brand-fill)] to-[var(--accent-fill)] hover:from-[var(--brand)] hover:to-[var(--accent)] text-[var(--ink)] text-xs font-bold rounded-xl shadow-md"
                >
                  {chapterBusy ? 'Publishing…' : editingChapterId ? 'Save Changes' : 'Publish Chapter'}
                </Btn>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // ==========================================
  // 4. STUDENT VIEW (Personal Multi-Subject Tracker) — ZERO-FAKE
  // ==========================================
  // If syllabus is empty (real user, no platform content yet), show honest empty state
  if (syllabus.length === 0) {
    return (
      <div className="space-y-6 max-w-7xl mx-auto pb-12">
        <div className="page-head">
        <div className="page-head-text">
            <span className="eyebrow">Syllabus Tracker</span>
            <h1 className="page-title">Your syllabus, chapter by chapter</h1>
            <p className="lede">
              Progress yahan se tick hota hai — har tick aapke account me save hota hai aur dashboard ke
              percentage me seedha jata hai.
            </p>
          </div>
        </div>
        <div className="card-desk text-center">
          <BookOpen className="mx-auto mb-3 h-10 w-10 text-[var(--muted)]" aria-hidden="true" />
          <h2 className="card-title">Syllabus Tracker khali hai</h2>
          <p className="text-xs text-[var(--muted)] mt-1 max-w-md mx-auto">
            Aapne abhi koi syllabus upload nahi kiya aur platform pe bhi koi official syllabus publish nahi hua hai.
            Ye sahi hai — yahan koi fake ya nakli data nahi dikhega. Admin console se syllabus publish hote hi yahan dikhega.
          </p>
        </div>
      </div>
    );
  }

  // Exam scope: a chapter tagged for exams other than the current one belongs
  // to a different track — before this, switching JEE → NEET left the exact
  // same chapter list on screen. Untagged (school/legacy) chapters always show.
  const chapterInExam = (ch: SyllabusChapter): boolean => {
    const tags = [...(ch.exams || []), ...(ch.targetExam ? [ch.targetExam] : [])].filter(Boolean);
    if (!tags.length) return true;
    return tags.some((t) => examMatches(t, currentExam));
  };
  const filteredChapters = syllabus.filter((ch) => {
    if (currentUser.role === 'student' && !chapterInExam(ch)) return false;
    if (selectedSubject !== 'All' && ch.subject !== selectedSubject) return false;
    if (selectedClass !== 'All') {
      const chNum = parseInt(String(ch.standardClass || '').replace(/\D/g, ''), 10);
      const targetNum = parseInt(String(selectedClass).replace(/\D/g, ''), 10);
      if (Number.isFinite(chNum) && Number.isFinite(targetNum)) {
        if (chNum !== targetNum) return false;
      } else {
        const chClass = (ch.standardClass || '').toLowerCase().replace(/\s+/g, '');
        const targetClass = selectedClass.toLowerCase().replace(/\s+/g, '');
        if (chClass && targetClass && chClass !== targetClass) {
          return false;
        }
      }
    }
    return true;
  });

  const totalTopics = filteredChapters.reduce((acc, ch) => acc + ch.topics.length, 0);
  const completedTopics = filteredChapters.reduce(
    (acc, ch) => acc + ch.topics.filter((t) => t.completed).length,
    0
  );
  const syllabusPercent = totalTopics > 0 ? Math.round((completedTopics / totalTopics) * 100) : 0;

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      {/* Banner */}
      <div className="page-head">
        <div className="page-head-text">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="eyebrow">
              Personal Syllabus Tracker
            </span>
            <div className="flex items-center gap-1.5 bg-[var(--surface-2)] px-2 py-0.5 rounded border border-[var(--line)]">
              <span className="text-xs text-[var(--muted)] font-mono">Exam:</span>
              <select
                aria-label="Target Exam"
                value={currentExam}
                onChange={(e) => {
                  setCurrentExam(e.target.value as any);
                  setSelectedSubject('All');
                }}
                className="text-xs bg-transparent text-[var(--brand-ink)] font-mono font-bold cursor-pointer focus:outline-none"
              >
                {/* Same catalogue as the navbar/profile — a hardcoded legacy list
                    showed "JEE Main" for a Boards student and wrote CBSE-era
                    labels back into the profile. */}
                {(availableExams.includes(currentExam) ? availableExams : [currentExam, ...availableExams]).map((ex) => (
                  <option key={ex} value={ex} className="bg-[var(--surface)] text-[var(--ink-2)]">{ex}</option>
                ))}
              </select>
            </div>
            {currentUser.standardClass && (
              <span className="text-xs text-[var(--brand-ink)] font-mono font-bold bg-[var(--surface-2)] px-2 py-0.5 rounded border border-[var(--line)]">
                {currentUser.standardClass}
              </span>
            )}
          </div>
          <h1 className="page-title">
            Complete Syllabus & Topic Completion Tracker
          </h1>
          <p className="lede">
            Track micro-topic coverage, high-yield exam weightage, and spaced revision statuses customized to your class & exam.
          </p>
        </div>

        {/* Big Percentage Widget */}
        <div className="flex items-center gap-4 bg-[var(--surface-2)]/80 p-3.5 rounded-xl border border-[var(--line)]">
          <div className="text-right">
            <span className="text-xs text-[var(--muted)] block">
              {selectedClass !== 'All' || selectedSubject !== 'All' ? 'Filtered Preparedness' : 'Overall Preparedness'}
            </span>
            <span className="text-2xl font-black text-[var(--brand-ink)]">{syllabusPercent}%</span>
          </div>
          <div className="w-12 h-12 rounded-full border-4 border-[var(--brand-fill)] flex items-center justify-center font-bold text-xs text-[var(--ink)]">
            {completedTopics}/{totalTopics}
          </div>
        </div>
      </div>

      {/* Class & Level Selector Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-[var(--surface)]/80 p-3.5 rounded-xl border border-[var(--line-soft)]">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-bold text-[var(--muted)]">Class Scope:</span>
          <div className="flex flex-wrap items-center gap-1.5">
            {availableClasses.map((cls) => (
              <Btn
                variant="ghost"
                key={cls}
                onClick={() => setSelectedClass(cls)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                  selectedClass === cls
                    ? 'bg-[var(--brand-fill)] text-[var(--on-brand)] shadow-sm'
                    : 'bg-[var(--surface-2)] text-[var(--muted)] hover:text-[var(--ink)]'
                }`}
                stateful
              >
                {cls === 'All' ? 'All Classes' : cls}
              </Btn>
            ))}
          </div>
        </div>
        <div className="text-xs text-[var(--muted)]">
          Showing {filteredChapters.length} chapters
        </div>
      </div>

      {/* Subject filters dynamically scoped to active exam */}
      <div className="flex flex-wrap items-center gap-2 pb-2 pt-1 border-b border-[var(--line-soft)] text-xs font-semibold">
        {(['All', ...examSubjects] as const).map((sub) => (
          <Btn variant="ghost"
            key={sub}
            wrap
            onClick={() => setSelectedSubject(sub as SubjectName | 'All')}
            className={`max-w-full px-4 py-2 rounded-xl transition-[color,background-color,border-color,box-shadow,transform,opacity] active:scale-95 min-h-[38px] ${
              selectedSubject === sub
                ? 'bg-[var(--brand-fill)] text-[var(--on-brand)] font-bold shadow-sm'
                : 'bg-[var(--surface)] hover:bg-[var(--surface-2)] text-[var(--muted)] hover:text-[var(--ink)] border border-[var(--line-soft)]'
            }`} stateful>
            {sub === 'All' ? 'All Subjects' : sub}
          </Btn>
        ))}
      </div>

      {/* Empty State when no chapters match filter */}
      {filteredChapters.length === 0 && (
        <div className="card-desk p-8 rounded-2xl border text-center space-y-3">
          <BookOpen className="w-8 h-8 text-[var(--muted)] mx-auto" />
          <h3 className="text-sm font-bold text-[var(--ink-2)]">
            No chapters match {selectedSubject !== 'All' ? selectedSubject : ''} {selectedClass !== 'All' ? `(${selectedClass})` : ''}
          </h3>
          <p className="text-xs text-[var(--muted)] max-w-md mx-auto">
            Try switching class or subject filters to view other available curriculum chapters.
          </p>
          <Btn
            variant="ghost"
            onClick={() => { setSelectedSubject('All'); setSelectedClass('All'); }}
            className="px-4 py-2 bg-[var(--accent-fill)] hover:bg-[var(--brand-fill)] text-[var(--on-brand)] text-xs font-bold rounded-lg"
          >
            Reset Filters
          </Btn>
        </div>
      )}

      {/* Chapters Accordion List - Compact on Mobile */}
      <div className="space-y-3">
        {filteredChapters.map((ch) => {
          const completedCount = ch.topics.filter((t) => t.completed).length;
          const totalInChapter = ch.topics.length;
          // A chapter with no topics would make this 0/0 and render "NaN%".
          const pct = totalInChapter > 0 ? Math.round((completedCount / totalInChapter) * 100) : 0;
          const isExpanded = expandedChapters[ch.id];

          return (
            <div
              key={ch.id}
              className={`rounded-2xl border transition-[color,background-color,border-color,box-shadow,transform,opacity] duration-200 shadow-sm ${
                isExpanded ? 'bg-[var(--surface)] border-[var(--line-2)] ring-1 ring-[var(--brand-soft)]' : 'bg-[var(--surface)]/90 border-[var(--line-soft)] hover:border-[var(--line)]'
              }`}
            >
              {/* Header */}
              <Btn
                variant="ghost"
                stateful
                fullWidth
                align="left"
                wrap
                aria-expanded={!!isExpanded}
                aria-label={`${isExpanded ? 'Collapse' : 'Expand'} ${ch.name}`}
                onClick={() => toggleChapterExpand(ch.id)}
                className="p-3.5 sm:p-4 flex items-center justify-between gap-3 cursor-pointer active:scale-[0.99] transition"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-[var(--brand-fill)]/10 border border-[var(--brand-fill)]/30 flex items-center justify-center text-[var(--brand-ink)] shrink-0">
                    <BookOpen className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-bold px-2 py-0.5 rounded bg-[var(--surface-2)] text-[var(--ink-2)] font-mono">
                        {ch.subject}
                      </span>
                      {ch.standardClass && (
                        <span className="text-xs font-bold px-2 py-0.5 rounded bg-[var(--brand-fill)]/10 text-[var(--brand-ink)] border border-[var(--brand-fill)]/30 font-mono">
                          {ch.standardClass}
                        </span>
                      )}
                      {ch.isHighYield && (
                        <span className="text-xs font-bold px-2 py-0.5 rounded bg-[var(--warn-soft)] text-[var(--warn-ink)] border border-[var(--warn-ink)] font-mono inline-flex items-center gap-1">
                          <Flame className="w-3 h-3 text-[var(--warn-ink)] shrink-0" aria-hidden="true" /> High-Yield
                        </span>
                      )}
                      <span className="text-xs sm:text-sm font-bold text-[var(--ink)] truncate">{ch.name}</span>
                    </div>
                    <div className="flex items-center gap-2 text-xs text-[var(--muted)] mt-1">
                      <span className="text-[var(--warn-ink)] font-semibold">{ch.weightagePercent ?? '—'}% wt{ch.expectedQuestions != null ? ` (${ch.expectedQuestions} Qs)` : ''}</span>
                      <span>•</span>
                      <span>{completedCount}/{totalInChapter} topics</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  {/* Compact percentage pill on mobile */}
                  <div className="text-right">
                    <span className="font-mono font-bold text-xs text-[var(--brand-ink)] block">{pct}%</span>
                    <div className="w-16 sm:w-24 bg-[var(--surface-2)] h-1.5 rounded-full overflow-hidden mt-1">
                      <div
                        className="bg-[var(--brand-fill)] h-full rounded-full transition-[width] duration-300 shadow-sm shadow-indigo-500/50"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>

                  <div className="w-7 h-7 rounded-lg bg-[var(--surface-2)] flex items-center justify-center text-[var(--muted)]">
                    {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                  </div>
                </div>
              </Btn>

              {/* Topics Breakdown */}
              {isExpanded && (
                <div className="p-4 bg-[var(--surface-2)]/60 border-t border-[var(--line-soft)] space-y-2.5">
                  {/* Chapter status — a real control, not a badge. Ticking every
                      topic can only ever compute Not Started / In Progress /
                      Completed, so "Needs Revision" is something only the student
                      can set, and this is the only place it can be set. */}
                  <div className="flex flex-wrap items-center gap-2 pb-1">
                    <span className="text-xs font-bold uppercase tracking-wider text-[var(--muted)]">
                      Chapter status:
                    </span>
                    {(['Not Started', 'In Progress', 'Completed', 'Needs Revision'] as const).map((st) => (
                      <Btn variant="ghost"
                        key={st}
                        onClick={() => updateChapterStatus(ch.id, st)}
                        aria-pressed={ch.status === st}
                        className={`text-xs font-bold px-2.5 py-1 rounded-full border transition active:scale-95 ${
                          ch.status === st
                            ? st === 'Completed'
                              ? 'bg-[var(--ok-soft)] text-[var(--brand-ink)] border-[var(--brand)]'
                              : st === 'Needs Revision'
                              ? 'bg-[var(--warn-soft)] text-[var(--warn-ink)] border-[var(--warn-ink)]'
                              : st === 'In Progress'
                              ? 'bg-[var(--brand-soft)] text-[var(--brand-ink)] border-[var(--brand-fill)]'
                              : 'bg-[var(--surface-3)] text-[var(--ink-2)] border-[var(--line-2)]'
                            : 'bg-[var(--surface)] text-[var(--muted)] border-[var(--line-soft)] hover:text-[var(--ink-2)] hover:border-[var(--line)]'
                        }`} stateful>
                        {st}
                      </Btn>
                    ))}
                  </div>

                  <ChapterLinks subject={ch.subject} chapter={ch.name} className="mb-3" />

                  <span className="text-xs font-bold uppercase tracking-wider text-[var(--muted)] block mb-1">
                    Micro-Topics Checklist:
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                    {ch.topics.map((topic) => (
                      <Btn
                        variant="ghost"
                        stateful
                        fullWidth
                        align="left"
                        wrap
                        key={topic.id}
                        role="checkbox"
                        aria-checked={topic.completed}
                        onClick={() => toggleTopicCompletion(ch.id, topic.id)}
                        className={`p-3 rounded-lg border flex items-center justify-between cursor-pointer transition ${
                          topic.completed
                            ? 'bg-[var(--ok-soft)] border-[var(--brand)] text-[var(--brand-ink)]'
                            : 'bg-[var(--surface)] border-[var(--line-soft)] text-[var(--ink-2)] hover:border-[var(--line)]'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div
                            className={`w-4 h-4 rounded flex items-center justify-center border shrink-0 ${
                              topic.completed
                                ? 'bg-[var(--brand-fill)] border-[var(--brand)] text-[var(--on-brand)]'
                                : 'border-[var(--line-2)] bg-[var(--surface-2)]'
                            }`}
                          >
                            {topic.completed && <CheckCircle2 className="w-3.5 h-3.5" />}
                          </div>
                          <span className={`truncate ${topic.completed ? 'line-through opacity-80' : ''}`}>
                            {topic.name}
                          </span>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0 ml-2 flex-wrap">
                          {topic.syllabusStatus === 'reduced' && (
                            <span className="text-xs font-bold px-1.5 py-0.5 rounded bg-[var(--warn-soft)] text-[var(--warn-ink)] border border-[var(--warn-ink)] font-mono" title="Reduced from latest exam syllabus">
                              ⚠️ Reduced
                            </span>
                          )}
                          {topic.syllabusStatus === 'out' && (
                            <span className="text-xs font-bold px-1.5 py-0.5 rounded bg-[var(--accent-fill)]/20 text-[var(--danger-ink)] border border-[var(--danger)] font-mono" title="Out of exam syllabus">
                              ⚠️ Out of Syllabus
                            </span>
                          )}
                          {topic.difficulty && (
                            <span
                              className={`text-xs font-bold px-1.5 py-0.5 rounded border font-mono ${
                                topic.difficulty === 'Hard'
                                  ? 'bg-[var(--accent-soft)] text-[var(--danger-ink)] border-[var(--danger)]'
                                  : topic.difficulty === 'Easy'
                                  ? 'bg-[var(--ok-soft)] text-[var(--brand-ink)] border-[var(--brand)]'
                                  : 'bg-[var(--warn-soft)] text-[var(--warn-ink)] border-[var(--warn-ink)]'
                              }`}
                            >
                              {topic.difficulty}
                            </span>
                          )}
                          {topic.confidenceLevel && (
                            <span className="text-xs text-[var(--muted)] font-mono">
                              {topic.confidenceLevel}
                            </span>
                          )}
                        </div>
                      </Btn>
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
                    <Btn variant="ghost"
                      onClick={async () => {
                        setChatError(null);
                        let res: Awaited<ReturnType<typeof openChatWithTeacher>>;
                        try {
                          res = await openChatWithTeacher(
                          ch.subject,
                          undefined,
                          `Ma'am/Sir, I have a doubt in chapter ${ch.name}. Could you please guide me on the high-yield topics?`
                        );
                        } catch (err) {
                          // A throw here left the button doing nothing at all.
                          setChatError(userFacingMessage(String((err as Error)?.message || err), 'Chat khul nahi paya — connection check karke dobara try karein.'));
                          return;
                        }
                        if (!res.ok) setChatError(res.message);
                      }}
                      className="text-xs text-[var(--brand-ink)] hover:text-[var(--brand-ink)] font-semibold flex items-center gap-1 bg-[var(--brand-soft)] px-2.5 py-1 rounded-lg border border-[var(--line)]"
                    >
                      <MessageSquare className="w-3.5 h-3.5" />
                      <span>Ask Faculty Doubt on {ch.name}</span>
                    </Btn>

                    <Btn variant="ghost"
                      onClick={() => triggerAIQuickPrompt(`Generate a 5-question diagnostic test on chapter: ${ch.name}`)}
                      className="text-xs text-[var(--brand-ink)] hover:text-[var(--brand-ink)] font-semibold flex items-center gap-1 bg-[var(--brand-fill)]/10 px-2.5 py-1 rounded-lg border border-[var(--line)]"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>Take Chapter AI Diagnostic</span>
                    </Btn>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
