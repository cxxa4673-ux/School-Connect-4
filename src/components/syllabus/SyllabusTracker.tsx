import { getParentChild, rememberParentChild } from '../../lib/parentActiveChild';
import { peekParentSyllabusChild, takeParentSyllabusChild } from '../../lib/parentSyllabusHandoff';
import { mergeChapterProgress } from '../../lib/syllabusProgress';
import React, { useEffect, useMemo, useState } from 'react';
import { userFacingMessage } from '../../lib/userFacingError';
import { getStorageMode } from '../../lib/config';
import { useApp } from '../../context/AppContext';
import { ExamType, SubjectName, SyllabusChapter, SyllabusTopic } from '../../types';
import { examTargetLabel } from '../../lib/examSchedule';
import { subjectsForExam } from '../../lib/subjectScope';
import { examMatches } from '../../lib/pyqExamMatch';
import { BookOpen, CircleCheck as CheckCircle2, Sparkles, Layers, ChevronDown, ChevronUp, User, Users, Heart, GraduationCap, MessageSquare, ShieldAlert, ArrowRight, RefreshCw, Search, Plus, Trash2, Edit2, X, FileText, Check, Flame } from 'lucide-react';
import { ChapterLibraryStrip } from '../study/ChapterLibraryStrip';
import { primarySubject } from '../../lib/teacherSubject';
import { ChapterLinks } from '../study/ChapterLinks';
import { Button } from '../ui/Button';
import { isDemoUser } from '../../lib/userScope';
import { currentDemoSchool } from '../../lib/demoLocalStore';

export const SyllabusTracker: React.FC = () => {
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
  const [selectedChildId, setSelectedChildId] = useState<string>(() => {
    const accepted = (currentUser.sentChildRequests || []).filter(r => r.status === 'accepted').map(r => r.studentSchoolConnectId || r.childId || '');
    const allowed = [...(currentUser.linkedChildIds || []), ...accepted];
    return currentUser.role === 'parent' ? peekParentSyllabusChild(currentUser.id, allowed) || getParentChild(currentUser.id, allowed) || allowed[0] || '' : '';
  });
  useEffect(() => {
    if (currentUser.role === 'parent') {
      const accepted = (currentUser.sentChildRequests || []).filter(r => r.status === 'accepted').map(r => r.studentSchoolConnectId || r.childId || '');
      takeParentSyllabusChild(currentUser.id, [...(currentUser.linkedChildIds || []), ...accepted]);
    }
  }, [currentUser.id, currentUser.role]);
  // Keep the highlight truthful when the roster changes after mount (a link
  // accepted while this screen is open used to leave `selectedChildId` stale
  // at '' with no button highlighted — M4).
  useEffect(() => {
    if (currentUser.role !== 'parent') return;
    const accepted = (currentUser.sentChildRequests || []).filter(r => r.status === 'accepted').map(r => r.studentSchoolConnectId || r.childId || '');
    const codes = [...(currentUser.linkedChildIds || []), ...accepted].map((c) => (c || '').trim().toUpperCase());
    setSelectedChildId((prev) =>
      prev && codes.includes(prev.trim().toUpperCase()) ? prev : codes[0] || ''
    );
  }, [currentUser.role, currentUser.linkedChildIds, currentUser.sentChildRequests]);

  // For Teacher View: selected student for deep inspect (empty = first record)
  const [selectedStudentForTeacher, setSelectedStudentForTeacher] = useState<string>('');

  // Chat-button failures (unknown ID, no network) surface here — never silent.
  const [chatError, setChatError] = useState<string | null>(null);

  // Teacher portal subject override (a department that is not one of the four
  // subjects must not silently become Physics — the teacher picks instead).
  const [teacherSubjectPick, setTeacherSubjectPick] = useState<SubjectName | ''>('');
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
  /**
   * The student's OWN progress lives on their record, not on the shared
   * curriculum: `syllabus_chapters` is the published platform syllabus (every
   * topic `completed: false`), and each student's ticks are stored per student.
   * The tracker used to count the shared rows alone, so a student with 40
   * finished topics still read "0% · 0/N".
   */
  const ownSyllabusRecord = useMemo(() => {
    if (currentUser.role !== 'student') return null;
    const byId = studentSyllabusRecords.find((rec) => rec.studentId === currentUser.id);
    if (byId) return byId;
    const code = (currentUser.schoolConnectId || '').trim().toUpperCase();
    return code
      ? studentSyllabusRecords.find((rec) => (rec.schoolConnectId || '').trim().toUpperCase() === code) || null
      : null;
  }, [currentUser.id, currentUser.role, currentUser.schoolConnectId, studentSyllabusRecords]);
  const ownChaptersByKey = useMemo(() => {
    const map = new Map<string, SyllabusChapter>();
    for (const chapter of ownSyllabusRecord?.chapters || []) {
      map.set(`${chapter.standardClass}|${chapter.subject}|${chapter.name}`, chapter);
    }
    return map;
  }, [ownSyllabusRecord]);
  const withOwnProgress = (chapter: SyllabusChapter): SyllabusChapter => {
    const own = ownChaptersByKey.get(`${chapter.standardClass}|${chapter.subject}|${chapter.name}`);
    return own ? mergeChapterProgress(chapter, own) : chapter;
  };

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
        <div className="p-8 rounded-2xl bg-slate-900 border border-slate-800 text-center space-y-4 shadow-xl">
          <div className="w-16 h-16 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-400 mx-auto">
            <ShieldAlert className="w-8 h-8" />
          </div>
          <div className="space-y-2">
            <span className="text-xs font-bold uppercase tracking-wider px-3 py-1 rounded bg-amber-500/20 text-amber-300 border border-amber-500/30">
              Access & Privacy Policy Enforced
            </span>
            <h2 className="text-2xl font-black text-white">Student Syllabus Micro-Tracking Restricted</h2>
            <p className="text-sm text-slate-300 max-w-xl mx-auto leading-relaxed">
              As per the School-Connect visibility and communication blueprint, individual chapter-by-chapter and topic micro-trackers are confidential and visible strictly to the <strong>Student</strong>, their <strong>Linked Parent</strong>, and their respective <strong>Subject Faculty</strong>.
            </p>
          </div>

          <div className="p-4 rounded-xl bg-slate-950 border border-slate-800/80 text-left max-w-lg mx-auto space-y-2 text-xs text-slate-400">
            <div className="flex items-center gap-2 text-indigo-400 font-bold">
              <Layers className="w-4 h-4" />
              <span>Institutional Aggregate Dashboard</span>
            </div>
            <p>
              School Administrators can view cohort-level analytics, batch pass rates, and teacher syllabus completion milestones from the main Institution Portal.
            </p>
            <p className="pt-1 text-slate-300">
              Naya chapter publish karne ke liye Institution Portal ke <strong>Curriculum &amp; Exams</strong>{' '}
              tab me <strong>Syllabus Studio</strong> use karein — wahan se kisi bhi class/exam ka syllabus
              add hota hai.
            </p>
          </div>

          <div className="pt-2">
            <Button variant="ghost"
              onClick={() => setCurrentView('institution-portal')}
              className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-bold transition shadow-lg shadow-indigo-600/30 inline-flex items-center gap-2"
            >
              <span>Go to Institution Portal</span>
              <ArrowRight className="w-4 h-4" />
            </Button>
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
        const recordName = studentSyllabusRecords.find(r => (r.schoolConnectId || '').trim().toUpperCase() === code)?.studentName;
        const demoName = isDemoUser(currentUser) ? currentDemoSchool()?.profiles.find(p => p.role === 'student' && p.schoolConnectId?.trim().toUpperCase() === code)?.name : undefined;
        out.push({ code, name: (name || recordName || demoName || '').trim() || code });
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
    const activeChildRecord = studentSyllabusRecords.find(
      (r) => (r.schoolConnectId || '').trim().toUpperCase() === activeCode
    );

    // NH1: local mode reads the LINKED CHILD's on-device bucket (childMirror),
    // exactly like ParentDashboard — the old `|| syllabus` fallback rendered
    // the PARENT's own curriculum under the child's name. No record + no mirror
    // rows = honest empty list, never someone else's chapters.
    const mirrorChapters = activeCode ? childMirror[activeCode]?.syllabus || [] : [];
    /**
     * A DEMO parent monitors the demo CHILD's chapters.
     *
     * The device mirror is empty for a persona (the child never signed in on
     * this device) — and the demo school ships a full record for every
     * classmate. Without this fallback the parent's tracker said "0/0 — no
     * chapters to show yet" while the child's record sat right next to it.
     */
    const childChapters =
      isLocalMirror && mirrorChapters.length === 0 && isDemoUser(currentUser)
        ? activeChildRecord?.chapters || []
        : isLocalMirror
        ? mirrorChapters
        : activeChildRecord?.chapters || [];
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
    const displayChildName = (activeRosterName && activeRosterName !== activeCode ? activeRosterName : '') || activeChildRecord?.studentName || (activeCode || 'No child linked');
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
        <div className="p-5 sm:p-6 rounded-2xl bg-gradient-to-r from-emerald-950/80 via-slate-900 to-slate-900 border border-emerald-500/30 text-white shadow-xl flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold uppercase tracking-wider px-2.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 flex items-center gap-1">
                <Heart className="w-3 h-3 text-emerald-400" />
                <span>Child Syllabus Progress</span>
              </span>
              <span
                className="text-xs text-emerald-400 font-mono flex items-center gap-1"
                title={getStorageMode() === 'supabase' ? 'Syllabus rows synced from the server' : 'Same-device mirror — your child’s progress on this device'}
              >
                <RefreshCw className="w-3 h-3" />
                <span>{getStorageMode() === 'supabase' ? 'Server synced' : 'On-device mirror'}</span>
              </span>
            </div>
            <h1 className="text-xl sm:text-2xl font-black text-white mt-1">
              {displayChildName}'s Academic Syllabus Tracker
            </h1>
            <p className="text-xs text-slate-300">
              Chapter completion, micro-topic milestones and subject preparedness{activeChildRecord?.targetExam ? ` for ${activeChildRecord.targetExam}` : ''}.
            </p>
          </div>

          <div className="flex items-center gap-4 bg-slate-800/80 p-3.5 rounded-xl border border-slate-700">
            <div className="text-right">
              <span className="text-xs text-slate-400 block">Total Completed</span>
              <span className="text-2xl font-black text-emerald-400">{childSyllabusPercent}%</span>
            </div>
            <div className="parent-syllabus-count w-12 h-12 rounded-full border-4 border-emerald-500 flex items-center justify-center font-bold text-xs text-white">
              {completedTopics}/{totalTopics}
            </div>
          </div>
        </div>

        {/* NH1: unlinked parents get a link prompt, never the parent's own curriculum. */}
        {roster.length === 0 && (
          <div className="flex flex-wrap items-center gap-2 bg-amber-500/10 border border-amber-500/30 text-amber-200 text-xs rounded-xl px-4 py-3">
            <span className="font-semibold">No child linked yet —</span>
            <Button variant="ghost"
              onClick={() => setCurrentView('parent-link')}
              className="font-bold underline underline-offset-2 hover:text-amber-100"
            >
              Link your child
            </Button>
            <span>to start monitoring their syllabus progress.</span>
          </div>
        )}

        {/* Child Selector & Quick Actions */}
        <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-900/80 p-3.5 rounded-xl border border-slate-800">
          <div className="parent-child-select flex items-center gap-2">
            <span className="text-xs font-bold text-slate-400">Monitoring Student:</span>
            <div className="parent-child-choices flex items-center gap-2">
              {roster.length === 0 ? (
                <Button variant="ghost"
                  onClick={() => setCurrentView('parent-link')}
                  className="px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-2 transition bg-emerald-600 text-white shadow-sm hover:bg-emerald-500"
                >
                  <User className="w-3.5 h-3.5" />
                  <span>Link a child</span>
                </Button>
              ) : (
                roster.map((child) => (
                  <Button variant="ghost"
                    key={child.code}
                    onClick={() => { setSelectedChildId(child.code); rememberParentChild(currentUser.id, child.code); }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-2 transition ${
                      activeCode === child.code
                        ? 'bg-emerald-600 text-white shadow-sm'
                        : 'bg-slate-800 text-slate-400 hover:text-slate-200'
                    }`} stateful>
                    <User className="w-3.5 h-3.5" />
                    <span>{child.name === child.code ? child.code : `${child.name} (${child.code})`}</span>
                  </Button>
                ))
              )}
            </div>
          </div>

          <div className="flex flex-col items-end gap-1">
            <Button variant="ghost"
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
              className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-bold flex items-center gap-2 shadow transition"
            >
              <MessageSquare className="w-4 h-4" />
              <span>Chat with {displayChildFirst}</span>
            </Button>
            {chatError && <span className="text-xs text-rose-300">{chatError}</span>}
          </div>
        </div>

        {/* Subject Cards Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {(['Physics', 'Chemistry', 'Mathematics', 'Biology'] as const).map((sub) => {
            // NH1: local cards derive from the child's mirrored chapters — the
            // record's subjectProgress only exists with a live server.
            const local = isLocalMirror ? localSubjectStats(sub) : null;
            const subData = activeChildRecord?.subjectProgress?.[sub];
            const pct = local ? local.pct : subData?.percentage || 0;
            const doneCount = local ? local.done : subData?.completedTopics || 0;
            const totalCount = local ? local.total : subData?.totalTopics || 0;
            return (
              <div key={sub} className="p-4 rounded-xl bg-slate-900 border border-slate-800 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-white">{sub}</span>
                  <span className="text-xs font-mono font-bold text-emerald-400">{pct}%</span>
                </div>
                <div className="w-full bg-slate-800 h-2 rounded-full overflow-hidden">
                  <div
                    className="bg-emerald-500 h-full rounded-full transition-[width] duration-300"
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <div className="flex justify-between text-xs text-slate-400 pt-1">
                  <span>{doneCount} of {totalCount} topics</span>
                  <span className="text-slate-500">{subData?.lastActiveDate ? `Active: ${subData.lastActiveDate}` : 'Not started yet'}</span>
                </div>
              </div>
            );
          })}
        </div>

        {/* Subject Filter Tabs */}
        <div className="flex flex-wrap items-center gap-2 border-b border-slate-800 pb-2 text-xs font-semibold">
          {(['All', 'Physics', 'Chemistry', 'Mathematics', 'Biology'] as const).map((sub) => (
            <Button variant="ghost"
              key={sub}
              wrap
              onClick={() => setSelectedSubject(sub)}
              className={`max-w-full px-3.5 py-1.5 rounded-lg transition ${
                selectedSubject === sub ? 'bg-emerald-600 text-white font-bold' : 'text-slate-400 hover:text-slate-200'
              }`} stateful>
              {sub}
            </Button>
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
                className="rounded-xl bg-slate-900 border border-slate-800 overflow-hidden shadow-sm transition"
              >
                <Button
                  variant="ghost"
                  stateful
                  fullWidth
                  align="left"
                  wrap
                  aria-expanded={!!isExpanded}
                  aria-label={`${isExpanded ? 'Collapse' : 'Expand'} ${ch.name}`}
                  onClick={() => toggleChapterExpand(ch.id)}
                  className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 cursor-pointer hover:bg-slate-800/50 transition"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-lg bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shrink-0">
                      <BookOpen className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs font-bold px-2 py-0.5 rounded bg-slate-800 text-slate-300 font-mono">
                          {ch.subject}
                        </span>
                        {ch.standardClass && (
                          <span className="text-xs font-bold px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-300 border border-emerald-500/30 font-mono">
                            {ch.standardClass}
                          </span>
                        )}
                        {ch.isHighYield && (
                          <span className="text-xs font-bold px-2 py-0.5 rounded bg-amber-500/10 text-amber-300 border border-amber-500/30 font-mono inline-flex items-center gap-1">
                            <Flame className="w-3 h-3 text-amber-400 shrink-0" aria-hidden="true" /> High-Yield
                          </span>
                        )}
                        <span className="text-xs font-bold text-white">{ch.name}</span>
                      </div>
                      <div className="flex items-center gap-2 text-xs text-slate-400 mt-0.5">
                        <span>Weightage: <strong className="text-amber-400">{ch.weightagePercent ?? '—'}%{ch.expectedQuestions != null ? ` (${ch.expectedQuestions} Qs)` : ''}</strong></span>
                        <span>•</span>
                        <span>{completedCount}/{totalInChapter} topics completed by {displayChildFirst}</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-4">
                    <div className="w-32 hidden sm:block">
                      <div className="flex justify-between text-xs text-slate-400 mb-1">
                        <span>Progress</span>
                        <span className="font-mono font-bold text-emerald-400">{pct}%</span>
                      </div>
                      <div className="w-full bg-slate-800 h-1.5 rounded-full overflow-hidden">
                        <div
                          className="bg-emerald-500 h-full rounded-full transition-[width] duration-300"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>

                    <span
                      className={`text-xs font-bold px-2 py-0.5 rounded border ${
                        ch.status === 'Completed'
                          ? 'bg-emerald-500/10 text-emerald-300 border-emerald-500/30'
                          : ch.status === 'Needs Revision'
                          ? 'bg-amber-500/10 text-amber-300 border-amber-500/30'
                          : 'bg-blue-500/10 text-blue-300 border-blue-500/30'
                      }`}
                    >
                      {ch.status}
                    </span>

                    {isExpanded ? <ChevronUp className="w-4 h-4 text-slate-400" /> : <ChevronDown className="w-4 h-4 text-slate-400" />}
                  </div>
                </Button>

                {isExpanded && (
                  <div className="p-4 bg-slate-950/60 border-t border-slate-800 space-y-2.5">
                    <span className="text-xs font-bold uppercase tracking-wider text-slate-400 block mb-1">
                      Live Student Checklist Status:
                    </span>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                      {ch.topics.map((topic) => (
                        <div
                          key={topic.id}
                          className={`p-3 rounded-lg border flex items-center justify-between ${
                            topic.completed
                              ? 'bg-emerald-950/20 border-emerald-500/30 text-emerald-200'
                              : 'bg-slate-900 border-slate-800 text-slate-400'
                          }`}
                        >
                          <div className="flex items-center gap-2.5">
                            <div
                              className={`w-4 h-4 rounded flex items-center justify-center border ${
                                topic.completed
                                  ? 'bg-emerald-500 border-emerald-500 text-white'
                                  : 'border-slate-600 bg-slate-800'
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
                              <span className="text-emerald-400 font-bold">Done</span>
                            ) : (
                              <span className="text-amber-400">Pending</span>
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
            <div className="rounded-xl bg-slate-900 border border-slate-800 px-4 py-8 text-center">
              <BookOpen className="w-6 h-6 text-slate-600 mx-auto mb-2" />
              <p className="text-sm font-bold text-slate-300">
                {roster.length === 0
                  ? 'No child linked yet'
                  : `No ${selectedSubject === 'All' ? '' : `${selectedSubject} `}chapters to show yet`}
              </p>
              <p className="text-xs text-slate-500 mt-1">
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
        <div className="p-5 sm:p-6 rounded-2xl bg-gradient-to-r from-blue-950/80 via-slate-900 to-slate-900 border border-blue-500/30 text-white shadow-xl flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold uppercase tracking-wider px-2.5 py-0.5 rounded bg-blue-500/20 text-blue-300 border border-blue-500/30 flex items-center gap-1">
                <GraduationCap className="w-3 h-3 text-blue-400" />
                <span>Subject Faculty Syllabus Portal</span>
              </span>
              <span className="text-xs text-blue-300 font-mono font-bold">
                {teacherSubject} Portal{currentUser.standardClass ? ` • ${currentUser.standardClass}` : ''}
              </span>
            </div>
            <h1 className="text-xl sm:text-2xl font-black text-white mt-1">
              {teacherSubject} Curriculum, Chapter Studio &amp; Student Matrix
            </h1>
            <p className="text-xs text-slate-300">
              Add or edit {teacherSubject} chapters and micro-topics, track enrolled students&apos; completion, and clear topic doubts.
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <label className="flex items-center gap-1.5 text-xs text-slate-300 mr-2">
              <span className="font-semibold">Subject:</span>
              <select
                value={teacherSubject}
                onChange={(e) => {
                  const picked = e.target.value as SubjectName;
                  setTeacherSubjectPick(picked);
                  updateUserProfile({ department: picked });
                }}
                className="px-2.5 py-1.5 rounded-xl bg-slate-800 border border-slate-700 text-xs font-bold text-white focus:outline-none focus:border-blue-500"
              >
                {(['Physics', 'Chemistry', 'Mathematics', 'Biology', 'Science'] as const).map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </label>
            <Button
              variant="primary"
              onClick={openAddChapterModal}
              title="Add a new chapter to the curriculum"
              className="px-3.5 py-2 flex items-center gap-1.5 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-bold text-xs rounded-xl shadow-md"
            >
              <Plus className="w-4 h-4" />
              <span>+ Add Chapter</span>
            </Button>
            <Button
              variant="ghost"
              onClick={() => setCurrentView('teacher-doubts')}
              title="Open the teacher doubt-resolution queue"
              className="px-3.5 py-2 flex items-center gap-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs rounded-xl border border-slate-700"
            >
              <MessageSquare className="w-4 h-4 text-cyan-400" />
              <span>Doubt Queue</span>
            </Button>
          </div>
        </div>

        {/* Tab Switcher for Teacher */}
        <div className="flex items-center gap-2 border-b border-slate-800 pb-2">
          <Button
            variant="ghost"
            onClick={() => setTeacherTab('roster')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition ${
              teacherTab === 'roster'
                ? 'bg-blue-600 text-white shadow-md shadow-blue-500/20'
                : 'bg-slate-900 text-slate-400 hover:text-slate-200 border border-slate-800'
            }`}
          >
            <Users className="w-3.5 h-3.5 mr-1.5 inline" />
            Enrolled Students Roster ({enrolledRecords.length})
          </Button>
          <Button
            variant="ghost"
            onClick={() => setTeacherTab('curriculum')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition ${
              teacherTab === 'curriculum'
                ? 'bg-blue-600 text-white shadow-md shadow-blue-500/20'
                : 'bg-slate-900 text-slate-400 hover:text-slate-200 border border-slate-800'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5 mr-1.5 inline" />
            Manage {teacherSubject} Curriculum ({teacherChapters.length} Chapters)
          </Button>
        </div>

        {/* Tab 1: Enrolled Students Roster */}
        {teacherTab === 'roster' && (
          <div className="space-y-4">
            {/* Enrolled Students Row */}
            <div className="space-y-3 bg-slate-900/90 p-4 rounded-2xl border border-slate-800">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Users className="w-4 h-4 text-blue-400" />
                  <h3 className="text-xs font-bold uppercase tracking-wider text-white">
                    Enrolled Students in {teacherSubject} ({enrolledRecords.length})
                  </h3>
                </div>
                <div className="relative w-full sm:w-64">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder="Search enrolled student..."
                    aria-label="Search enrolled student"
                    value={teacherSearch}
                    onChange={(e) => setTeacherSearch(e.target.value)}
                    className="w-full pl-8 pr-3 py-1.5 bg-slate-950 border border-slate-700 rounded-lg text-xs text-white"
                  />
                </div>
              </div>

              {enrolledRecords.length === 0 ? (
                <p className="text-xs text-slate-400 pt-1">
                  No students in your batches yet. Records appear here once your institution enrolls students into your batches.
                </p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                  {enrolledRecords.map((stu) => {
                    const isSelected = stu.studentId === activeStudent?.studentId;
                    const stuProgress = stu.subjectProgress[teacherSubject]?.percentage || 0;

                    return (
                      <Button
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
                            ? 'bg-blue-600/20 border-blue-500 shadow-md'
                            : 'bg-slate-950/60 border-slate-800 hover:border-slate-700'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-9 h-9 rounded-lg bg-blue-600/30 border border-blue-500/40 flex items-center justify-center font-bold text-xs text-blue-300 shrink-0">
                            {stu.studentName.charAt(0)}
                          </div>
                          <div className="min-w-0">
                            <h4 className="text-xs font-bold text-white truncate">{stu.studentName}</h4>
                            <span className="text-xs text-slate-400 font-mono block">
                              {stu.studentId} • {stu.enrolledBatchName || stu.standardClass}
                            </span>
                          </div>
                        </div>

                        <div className="text-right shrink-0">
                          <span className="text-xs font-bold font-mono text-blue-300">{stuProgress}%</span>
                          <span className="text-xs text-slate-500 block">Syllabus</span>
                        </div>
                      </Button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Selected Student Chapter Breakdown */}
            {activeStudent && (
              <div className="space-y-4 bg-slate-900/60 p-4 rounded-2xl border border-slate-800">
                <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                  <div>
                    <h3 className="text-sm font-bold text-white flex items-center gap-2">
                      <span>{activeStudent.studentName}&apos;s {teacherSubject} Checklist</span>
                      <span className="text-xs font-mono text-blue-400 bg-blue-500/10 px-2 py-0.5 rounded border border-blue-500/30">
                        {subjectPercent}% Complete
                      </span>
                    </h3>
                    <p className="text-xs text-slate-400">
                      You can inspect or toggle topics completed in class sessions.
                    </p>
                  </div>

                  <div className="flex flex-col items-end gap-1">
                    <Button variant="ghost"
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
                      className="px-3 py-1.5 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-xs font-bold flex items-center gap-1.5 transition"
                    >
                      <MessageSquare className="w-3.5 h-3.5" />
                      <span>Message Student</span>
                    </Button>
                    {chatError && <span className="text-xs text-rose-300">{chatError}</span>}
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
                        className="rounded-xl bg-slate-950 border border-slate-800 overflow-hidden shadow-sm"
                      >
                        <Button
                          variant="ghost"
                          stateful
                          fullWidth
                          align="left"
                          wrap
                          aria-expanded={!!expandedChapters[ch.id]}
                          aria-label={`${expandedChapters[ch.id] ? 'Collapse' : 'Expand'} ${ch.name}`}
                          onClick={() => toggleChapterExpand(ch.id)}
                          className="p-3.5 flex items-center justify-between cursor-pointer hover:bg-slate-900/50 transition"
                        >
                          <div className="flex items-center gap-3">
                            <div className="w-7 h-7 rounded-lg bg-blue-500/10 border border-blue-500/30 flex items-center justify-center text-blue-400 shrink-0">
                              <BookOpen className="w-3.5 h-3.5" />
                            </div>
                            <div>
                              <span className="text-xs font-bold text-white">{ch.name}</span>
                              <span className="text-xs text-slate-400 ml-2 font-mono">
                                ({completedCount}/{totalInChapter} completed)
                              </span>
                            </div>
                          </div>

                          <div className="flex items-center gap-3">
                            <span className="text-xs font-bold font-mono text-blue-400">{pct}%</span>
                            {isExpanded ? (
                              <ChevronUp className="w-4 h-4 text-slate-400" />
                            ) : (
                              <ChevronDown className="w-4 h-4 text-slate-400" />
                            )}
                          </div>
                        </Button>

                        {isExpanded && (
                          <div className="p-3.5 bg-slate-900/60 border-t border-slate-800 space-y-2">
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                              {ch.topics.map((topic) => (
                                <Button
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
                                      ? 'bg-emerald-950/20 border-emerald-500/30 text-emerald-200'
                                      : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-700'
                                  }`}
                                >
                                  <div className="flex items-center gap-2">
                                    <div
                                      className={`w-3.5 h-3.5 rounded flex items-center justify-center border ${
                                        topic.completed
                                          ? 'bg-emerald-500 border-emerald-500 text-white'
                                          : 'border-slate-600 bg-slate-800'
                                      }`}
                                    >
                                      {topic.completed && <CheckCircle2 className="w-3 h-3" />}
                                    </div>
                                    <span className={topic.completed ? 'line-through opacity-80' : ''}>
                                      {topic.name}
                                    </span>
                                  </div>
                                  <span className="text-xs text-slate-500">
                                    {topic.completed ? 'Mastered' : 'Pending'}
                                  </span>
                                </Button>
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
            <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <BookOpen className="w-4 h-4 text-blue-400" />
                  <span>{teacherSubject} Chapters &amp; Micro-Topics Catalog</span>
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Manage the chapters and topics your enrolled students study. Publish karte hi chapter sabhi
                  students ke syllabus me chala jata hai.
                </p>
              </div>
              <Button
                variant="primary"
                onClick={openAddChapterModal}
                className="px-4 py-2 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-bold text-xs rounded-xl shadow-md flex items-center gap-1.5"
              >
                <Plus className="w-4 h-4" />
                <span>+ Add New Chapter</span>
              </Button>
            </div>

            {teacherChapters.length === 0 ? (
              <div className="p-8 text-center bg-slate-900 rounded-2xl border border-slate-800 space-y-3">
                <BookOpen className="w-8 h-8 text-slate-600 mx-auto" />
                <p className="text-sm font-bold text-slate-300">No chapters found for {teacherSubject}.</p>
                <p className="text-xs text-slate-500 max-w-sm mx-auto">
                  Click the &quot;+ Add New Chapter&quot; button above to create your first curriculum chapter with micro-topics.
                </p>
                <Button
                  variant="primary"
                  onClick={openAddChapterModal}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold rounded-lg"
                >
                  Create Chapter Now
                </Button>
              </div>
            ) : (
              <div className="space-y-3">
                {teacherChapters.map((ch) => (
                  <div key={ch.id} className="p-4 rounded-xl bg-slate-900/90 border border-slate-800 space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs font-bold text-white">{ch.name}</span>
                        {ch.standardClass && (
                          <span className="text-xs font-mono font-bold px-2 py-0.5 rounded bg-blue-500/10 text-blue-300 border border-blue-500/30">
                            {ch.standardClass}
                          </span>
                        )}
                        {ch.targetExam && (
                          <span className="text-xs font-mono px-2 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700">
                            {ch.targetExam}
                          </span>
                        )}
                        {ch.isHighYield && (
                          <span className="text-xs font-mono font-bold px-2 py-0.5 rounded bg-amber-500/10 text-amber-300 border border-amber-500/30 inline-flex items-center gap-1">
                            <Flame className="w-3 h-3 text-amber-400 shrink-0" aria-hidden="true" /> High-Yield
                          </span>
                        )}
                        <span className="text-xs font-mono text-amber-300 font-semibold">
                          {ch.weightagePercent}% wt ({ch.expectedQuestions || 1} Qs)
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        <Button
                          variant="ghost"
                          onClick={() => openEditChapterModal(ch)}
                          className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold rounded-lg border border-slate-700 flex items-center gap-1.5"
                        >
                          <Edit2 className="w-3.5 h-3.5 text-blue-400" />
                          <span>Edit</span>
                        </Button>
                        <Button
                          variant="ghost"
                          onClick={() => {
                            if (window.confirm(`Delete "${ch.name}" from ${teacherSubject} curriculum?`)) {
                              deleteSyllabusChapter(ch.id);
                            }
                          }}
                          className="px-3 py-1.5 bg-rose-950/40 hover:bg-rose-900/60 text-rose-300 text-xs font-bold rounded-lg border border-rose-800/50 flex items-center gap-1.5"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Delete</span>
                        </Button>
                      </div>
                    </div>

                    {/* Micro-Topics Preview */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2 pt-1 border-t border-slate-800/60">
                      {ch.topics.map((tp) => (
                        <div
                          key={tp.id}
                          className="p-2 rounded-lg bg-slate-950/80 border border-slate-800 text-xs flex items-center justify-between gap-2"
                        >
                          <span className="truncate text-slate-300">{tp.name}</span>
                          <div className="flex items-center gap-1 shrink-0">
                            <Button
                              variant="ghost"
                              size="sm"
                              type="button"
                              stateful
                              onClick={() => handleTeacherInlineToggleStatus(ch, tp.id)}
                              title="Click to toggle status"
                              className={`text-xs font-mono px-1 py-0.5 rounded border min-h-0 h-auto ${
                                tp.syllabusStatus === 'reduced'
                                  ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                                  : tp.syllabusStatus === 'out'
                                  ? 'bg-rose-500/20 text-rose-300 border-rose-500/40'
                                  : 'bg-emerald-950/60 text-emerald-300 border-emerald-800'
                              }`}
                            >
                              {tp.syllabusStatus === 'reduced' ? '⚠️ Red' : tp.syllabusStatus === 'out' ? '🚫 Out' : '✓ In'}
                            </Button>
                            {tp.difficulty && (
                              <span
                                className={`text-xs font-mono px-1.5 py-0.5 rounded border ${
                                  tp.difficulty === 'Hard'
                                    ? 'bg-rose-950/60 text-rose-300 border-rose-800'
                                    : tp.difficulty === 'Easy'
                                    ? 'bg-emerald-950/60 text-emerald-300 border-emerald-800'
                                    : 'bg-amber-950/60 text-amber-300 border-amber-800'
                                }`}
                              >
                                {tp.difficulty}
                              </span>
                            )}
                            <Button
                              variant="ghost"
                              size="sm"
                              type="button"
                              onClick={() => handleTeacherInlineDeleteTopic(ch, tp.id)}
                              aria-label={`Remove topic ${tp.name}`}
                              className="p-0.5 text-slate-500 hover:text-rose-400 min-h-0 h-auto"
                            >
                              <Trash2 className="w-3 h-3" />
                            </Button>
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* Inline Quick-Add Topic for Teachers */}
                    <div className="pt-2 border-t border-slate-800/40 flex items-center gap-1.5 flex-wrap sm:flex-nowrap">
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
                        className="flex-1 min-w-[160px] py-1 px-2.5 bg-slate-950 border border-slate-700 rounded-lg text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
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
                        className="py-1 px-2 bg-slate-950 border border-slate-700 rounded-lg text-xs text-white shrink-0"
                      >
                        <option value="Easy">Easy</option>
                        <option value="Medium">Medium</option>
                        <option value="Hard">Hard</option>
                      </select>
                      <Button
                        variant="primary"
                        size="sm"
                        type="button"
                        onClick={() => handleTeacherInlineQuickAddTopic(ch)}
                        disabled={!teacherQuickTopics[ch.id]?.name?.trim()}
                        className="text-xs px-2.5 py-1 shrink-0"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add</span>
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Add / Edit Chapter Modal */}
        {isChapterModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm overflow-y-auto">
            <div className="w-full max-w-2xl bg-slate-900 border border-slate-700 rounded-2xl p-6 space-y-4 shadow-2xl my-8">
              <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <div className="flex items-center gap-2">
                  <BookOpen className="w-5 h-5 text-blue-400" />
                  <h3 className="text-base font-bold text-white">
                    {editingChapterId ? `Edit ${teacherSubject} Chapter` : `Add New ${teacherSubject} Chapter`}
                  </h3>
                </div>
                {/* A raw button element here failed the zero-budget button
                    ratchet and had no accessible name; the shared Button fixes
                    both. */}
                <Button
                  variant="ghost"
                  size="sm"
                  type="button"
                  onClick={() => setIsChapterModalOpen(false)}
                  aria-label="Close chapter dialog"
                >
                  <X className="w-5 h-5" />
                </Button>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="text-xs font-semibold text-slate-300 block mb-1">Chapter Name *</label>
                  <input
                    type="text"
                    value={chapterForm.name}
                    onChange={(e) => setChapterForm({ ...chapterForm, name: e.target.value })}
                    placeholder="e.g. Electromagnetic Induction & Alternating Current"
                    className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-700 rounded-xl text-sm text-white focus:outline-none focus:border-blue-500"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-semibold text-slate-300 block mb-1">Standard Class</label>
                    {/* Class list comes from the LIVE catalog (admin-managed +
                        Class 1…12 defaults) instead of a hardcoded five, and
                        never loses a value a chapter was authored with. */}
                    <select
                      value={chapterForm.standardClass}
                      onChange={(e) => setChapterForm({ ...chapterForm, standardClass: e.target.value })}
                      className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-700 rounded-xl text-sm text-white focus:outline-none focus:border-blue-500"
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
                    <label className="text-xs font-semibold text-slate-300 block mb-1">Target Exam</label>
                    <select
                      value={chapterForm.targetExam}
                      onChange={(e) => setChapterForm({ ...chapterForm, targetExam: e.target.value })}
                      className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-700 rounded-xl text-sm text-white focus:outline-none focus:border-blue-500"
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
                    <label className="text-xs font-semibold text-slate-300 block mb-1">Weightage (%)</label>
                    <input
                      type="number"
                      min="1"
                      max="100"
                      value={chapterForm.weightagePercent}
                      onChange={(e) => setChapterForm({ ...chapterForm, weightagePercent: Number(e.target.value) || 0 })}
                      className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-700 rounded-xl text-sm text-white focus:outline-none focus:border-blue-500"
                    />
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-slate-300 block mb-1">Expected Questions</label>
                    <input
                      type="number"
                      min="1"
                      max="20"
                      value={chapterForm.expectedQuestions}
                      onChange={(e) => setChapterForm({ ...chapterForm, expectedQuestions: Number(e.target.value) || 1 })}
                      className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-700 rounded-xl text-sm text-white focus:outline-none focus:border-blue-500"
                    />
                  </div>

                  <div className="flex items-center pt-6">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={chapterForm.isHighYield}
                        onChange={(e) => setChapterForm({ ...chapterForm, isHighYield: e.target.checked })}
                        className="w-4 h-4 rounded text-blue-600 focus:ring-blue-500"
                      />
                      <span className="text-xs font-bold text-amber-300 inline-flex items-center gap-1">
                        <Flame className="w-3.5 h-3.5 text-amber-400 shrink-0" aria-hidden="true" /> Mark as High-Yield
                      </span>
                    </label>
                  </div>
                </div>

                {/* Micro-topics checklist builder */}
                <div className="space-y-2 pt-2 border-t border-slate-800">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <label className="text-xs font-bold text-slate-200 uppercase tracking-wide">
                      Micro-Topics Checklist ({chapterForm.topics.length})
                    </label>
                    <div className="flex items-center gap-2">
                      <Button
                        variant="ghost"
                        type="button"
                        onClick={() => setTeacherShowBulkPaste(!teacherShowBulkPaste)}
                        className="px-2.5 py-1 text-xs text-indigo-300 hover:text-indigo-200 border border-indigo-500/30 rounded-lg"
                      >
                        <FileText className="w-3.5 h-3.5 inline mr-1" />
                        <span>{teacherShowBulkPaste ? 'Hide Bulk Paste' : '📋 Bulk Paste'}</span>
                      </Button>
                      <Button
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
                        className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-blue-300 text-xs font-bold rounded-lg border border-slate-700 flex items-center gap-1"
                      >
                        <Plus className="w-3 h-3" />
                        <span>Add Topic</span>
                      </Button>
                    </div>
                  </div>

                  {teacherShowBulkPaste && (
                    <div className="p-3 rounded-lg bg-slate-950 border border-indigo-500/30 space-y-2">
                      <p className="text-xs text-slate-400">
                        Book ya notes se topics copy karke yahan paste karein (har line me ek topic):
                      </p>
                      <textarea
                        value={teacherBulkPasteText}
                        onChange={(e) => setTeacherBulkPasteText(e.target.value)}
                        rows={3}
                        placeholder={`1. Magnetic Flux and Faraday's Law\n2. Lenz's Law and Energy Conservation\n3. Eddy Currents (Reduced)`}
                        className="w-full p-2 rounded-lg bg-slate-900 border border-slate-700 text-xs text-slate-200 font-mono"
                      />
                      <div className="flex justify-end gap-2">
                        <Button variant="secondary" size="sm" type="button" onClick={() => setTeacherShowBulkPaste(false)}>
                          Cancel
                        </Button>
                        <Button variant="primary" size="sm" type="button" onClick={handleTeacherBulkPaste}>
                          <Check className="w-3.5 h-3.5" /> Convert to Topics
                        </Button>
                      </div>
                    </div>
                  )}

                  <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                    {chapterForm.topics.map((tp, idx) => (
                      <div key={tp.id} className="flex items-center gap-2 p-2 bg-slate-950 rounded-xl border border-slate-800">
                        <span className="text-xs font-mono text-slate-500 w-5">{idx + 1}.</span>
                        <input
                          type="text"
                          placeholder="Topic name (e.g. Faraday Law & Induced EMF)"
                          value={tp.name}
                          onChange={(e) => {
                            const updated = [...chapterForm.topics];
                            updated[idx].name = e.target.value;
                            setChapterForm({ ...chapterForm, topics: updated });
                          }}
                          className="flex-1 px-2.5 py-1.5 bg-slate-900 border border-slate-700 rounded-lg text-xs text-white focus:outline-none focus:border-blue-500"
                        />
                        <select
                          value={tp.difficulty}
                          onChange={(e) => {
                            const updated = [...chapterForm.topics];
                            updated[idx].difficulty = e.target.value as 'Easy' | 'Medium' | 'Hard';
                            setChapterForm({ ...chapterForm, topics: updated });
                          }}
                          className="px-2 py-1.5 bg-slate-900 border border-slate-700 rounded-lg text-xs font-mono text-slate-300"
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
                          className="px-2 py-1.5 bg-slate-900 border border-slate-700 rounded-lg text-xs font-mono text-slate-300"
                        >
                          <option value="in">Included</option>
                          <option value="reduced">Reduced</option>
                          <option value="out">Out of Syllabus</option>
                        </select>
                        {chapterForm.topics.length > 1 && (
                          <Button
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
                          </Button>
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
                      ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-300'
                      : 'bg-amber-500/10 border-amber-500/40 text-amber-200'
                  }`}
                >
                  {chapterMsg.text}
                </p>
              )}
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-800">
                <Button
                  variant="ghost"
                  type="button"
                  onClick={() => setIsChapterModalOpen(false)}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold rounded-xl"
                >
                  Cancel
                </Button>
                <Button
                  variant="primary"
                  type="button"
                  disabled={chapterBusy}
                  onClick={handleSaveChapter}
                  className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl shadow-md"
                >
                  {chapterBusy ? 'Publishing…' : editingChapterId ? 'Save Changes' : 'Publish Chapter'}
                </Button>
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
        <div className="p-8 rounded-2xl bg-slate-900 border border-slate-800 text-center">
          <BookOpen className="w-10 h-10 text-slate-600 mx-auto mb-3" />
          <h2 className="text-lg font-bold text-slate-200">Syllabus Tracker khali hai</h2>
          <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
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
  const filteredChapters = syllabus.map(withOwnProgress).filter((ch) => {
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
      <div className="p-5 rounded-2xl bg-gradient-to-r from-indigo-950/70 via-slate-900 to-slate-900 border border-indigo-500/30 text-white shadow-lg flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-xs font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
              Personal Syllabus Tracker
            </span>
            <div className="flex items-center gap-1.5 bg-slate-800 px-2 py-0.5 rounded border border-slate-700">
              <span className="text-xs text-slate-400 font-mono">Exam:</span>
              <select
                aria-label="Target Exam"
                value={currentExam}
                onChange={(e) => {
                  setCurrentExam(e.target.value as any);
                  setSelectedSubject('All');
                }}
                className="text-xs bg-transparent text-indigo-300 font-mono font-bold cursor-pointer focus:outline-none"
              >
                {/* Same catalogue as the navbar/profile — a hardcoded legacy list
                    showed "JEE Main" for a Boards student and wrote CBSE-era
                    labels back into the profile. */}
                {(availableExams.includes(currentExam) ? availableExams : [currentExam, ...availableExams]).map((ex) => (
                  <option key={ex} value={ex} className="bg-slate-900 text-slate-200">{ex}</option>
                ))}
              </select>
            </div>
            {currentUser.standardClass && (
              <span className="text-xs text-indigo-300 font-mono font-bold bg-slate-800 px-2 py-0.5 rounded border border-slate-700">
                {currentUser.standardClass}
              </span>
            )}
          </div>
          <h1 className="text-xl sm:text-2xl font-black text-white mt-1">
            Complete Syllabus & Topic Completion Tracker
          </h1>
          <p className="text-xs text-slate-300">
            Track micro-topic coverage, high-yield exam weightage, and spaced revision statuses customized to your class & exam.
          </p>
        </div>

        {/* Big Percentage Widget */}
        <div className="flex items-center gap-4 bg-slate-800/80 p-3.5 rounded-xl border border-slate-700">
          <div className="text-right">
            <span className="text-xs text-slate-400 block">
              {selectedClass !== 'All' || selectedSubject !== 'All' ? 'Filtered Preparedness' : 'Overall Preparedness'}
            </span>
            <span className="text-2xl font-black text-blue-300">{syllabusPercent}%</span>
          </div>
          <div className="w-12 h-12 rounded-full border-4 border-blue-500 flex items-center justify-center font-bold text-xs text-white">
            {completedTopics}/{totalTopics}
          </div>
        </div>
      </div>

      {/* Class & Level Selector Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-900/80 p-3.5 rounded-xl border border-slate-800">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-bold text-slate-400">Class Scope:</span>
          <div className="flex flex-wrap items-center gap-1.5">
            {availableClasses.map((cls) => (
              <Button
                variant="ghost"
                key={cls}
                onClick={() => setSelectedClass(cls)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                  selectedClass === cls
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'bg-slate-800 text-slate-400 hover:text-slate-200'
                }`}
                stateful
              >
                {cls === 'All' ? 'All Classes' : cls}
              </Button>
            ))}
          </div>
        </div>
        <div className="text-xs text-slate-500">
          Showing {filteredChapters.length} chapters
        </div>
      </div>

      {/* Subject filters dynamically scoped to active exam */}
      <div className="flex flex-wrap items-center gap-2 pb-2 pt-1 border-b border-slate-800 text-xs font-semibold">
        {(['All', ...examSubjects] as const).map((sub) => (
          <Button variant="ghost"
            key={sub}
            wrap
            onClick={() => setSelectedSubject(sub as SubjectName | 'All')}
            className={`max-w-full px-4 py-2 rounded-xl transition-[color,background-color,border-color,box-shadow,transform,opacity] active:scale-95 min-h-[38px] ${
              selectedSubject === sub
                ? 'bg-blue-600 text-white font-bold shadow-sm'
                : 'bg-slate-900 hover:bg-slate-800 text-slate-400 hover:text-slate-200 border border-slate-800'
            }`} stateful>
            {sub === 'All' ? 'All Subjects' : sub}
          </Button>
        ))}
      </div>

      {/* Empty State when no chapters match filter */}
      {filteredChapters.length === 0 && (
        <div className="p-8 rounded-2xl bg-slate-900 border border-slate-800 text-center space-y-3">
          <BookOpen className="w-8 h-8 text-slate-600 mx-auto" />
          <h3 className="text-sm font-bold text-slate-200">
            No chapters match {selectedSubject !== 'All' ? selectedSubject : ''} {selectedClass !== 'All' ? `(${selectedClass})` : ''}
          </h3>
          <p className="text-xs text-slate-400 max-w-md mx-auto">
            Try switching class or subject filters to view other available curriculum chapters.
          </p>
          <Button
            variant="ghost"
            onClick={() => { setSelectedSubject('All'); setSelectedClass('All'); }}
            className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold rounded-lg"
          >
            Reset Filters
          </Button>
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
                isExpanded ? 'bg-slate-900 border-indigo-500/50 ring-1 ring-indigo-500/20' : 'bg-slate-900/90 border-slate-800 hover:border-slate-700'
              }`}
            >
              {/* Header */}
              <Button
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
                  <div className="w-9 h-9 rounded-xl bg-indigo-500/10 border border-indigo-500/30 flex items-center justify-center text-indigo-400 shrink-0">
                    <BookOpen className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-bold px-2 py-0.5 rounded bg-slate-800 text-slate-300 font-mono">
                        {ch.subject}
                      </span>
                      {ch.standardClass && (
                        <span className="text-xs font-bold px-2 py-0.5 rounded bg-indigo-500/10 text-indigo-300 border border-indigo-500/30 font-mono">
                          {ch.standardClass}
                        </span>
                      )}
                      {ch.isHighYield && (
                        <span className="text-xs font-bold px-2 py-0.5 rounded bg-amber-500/10 text-amber-300 border border-amber-500/30 font-mono inline-flex items-center gap-1">
                          <Flame className="w-3 h-3 text-amber-400 shrink-0" aria-hidden="true" /> High-Yield
                        </span>
                      )}
                      <span className="text-xs sm:text-sm font-bold text-white truncate">{ch.name}</span>
                    </div>
                    <div className="flex items-center gap-2 text-xs text-slate-400 mt-1">
                      <span className="text-amber-300 font-semibold">{ch.weightagePercent ?? '—'}% wt{ch.expectedQuestions != null ? ` (${ch.expectedQuestions} Qs)` : ''}</span>
                      <span>•</span>
                      <span>{completedCount}/{totalInChapter} topics</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  {/* Compact percentage pill on mobile */}
                  <div className="text-right">
                    <span className="font-mono font-bold text-xs text-indigo-400 block">{pct}%</span>
                    <div className="w-16 sm:w-24 bg-slate-800 h-1.5 rounded-full overflow-hidden mt-1">
                      <div
                        className="bg-indigo-500 h-full rounded-full transition-[width] duration-300 shadow-sm shadow-indigo-500/50"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>

                  <div className="w-7 h-7 rounded-lg bg-slate-800 flex items-center justify-center text-slate-400">
                    {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                  </div>
                </div>
              </Button>

              {/* Topics Breakdown */}
              {isExpanded && (
                <div className="p-4 bg-slate-950/60 border-t border-slate-800 space-y-2.5">
                  {/* Chapter status — a real control, not a badge. Ticking every
                      topic can only ever compute Not Started / In Progress /
                      Completed, so "Needs Revision" is something only the student
                      can set, and this is the only place it can be set. */}
                  <div className="flex flex-wrap items-center gap-2 pb-1">
                    <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
                      Chapter status:
                    </span>
                    {(['Not Started', 'In Progress', 'Completed', 'Needs Revision'] as const).map((st) => (
                      <Button variant="ghost"
                        key={st}
                        onClick={() => updateChapterStatus(ch.id, st)}
                        aria-pressed={ch.status === st}
                        className={`text-xs font-bold px-2.5 py-1 rounded-full border transition active:scale-95 ${
                          ch.status === st
                            ? st === 'Completed'
                              ? 'bg-emerald-500/20 text-emerald-200 border-emerald-400/60'
                              : st === 'Needs Revision'
                              ? 'bg-amber-500/20 text-amber-200 border-amber-400/60'
                              : st === 'In Progress'
                              ? 'bg-blue-500/20 text-blue-200 border-blue-400/60'
                              : 'bg-slate-700/60 text-slate-200 border-slate-500/60'
                            : 'bg-slate-900 text-slate-500 border-slate-800 hover:text-slate-300 hover:border-slate-700'
                        }`} stateful>
                        {st}
                      </Button>
                    ))}
                  </div>

                  <ChapterLinks subject={ch.subject} chapter={ch.name} className="mb-3" />

                  <span className="text-xs font-bold uppercase tracking-wider text-slate-400 block mb-1">
                    Micro-Topics Checklist:
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                    {ch.topics.map((topic) => (
                      <Button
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
                            ? 'bg-emerald-950/20 border-emerald-500/30 text-emerald-200'
                            : 'bg-slate-900 border-slate-800 text-slate-300 hover:border-slate-700'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div
                            className={`w-4 h-4 rounded flex items-center justify-center border shrink-0 ${
                              topic.completed
                                ? 'bg-emerald-500 border-emerald-500 text-white'
                                : 'border-slate-600 bg-slate-800'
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
                            <span className="text-xs font-bold px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/40 font-mono" title="Reduced from latest exam syllabus">
                              ⚠️ Reduced
                            </span>
                          )}
                          {topic.syllabusStatus === 'out' && (
                            <span className="text-xs font-bold px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-300 border border-rose-500/40 font-mono" title="Out of exam syllabus">
                              ⚠️ Out of Syllabus
                            </span>
                          )}
                          {topic.difficulty && (
                            <span
                              className={`text-xs font-bold px-1.5 py-0.5 rounded border font-mono ${
                                topic.difficulty === 'Hard'
                                  ? 'bg-rose-950/60 text-rose-300 border-rose-800'
                                  : topic.difficulty === 'Easy'
                                  ? 'bg-emerald-950/60 text-emerald-300 border-emerald-800'
                                  : 'bg-amber-950/60 text-amber-300 border-amber-800'
                              }`}
                            >
                              {topic.difficulty}
                            </span>
                          )}
                          {topic.confidenceLevel && (
                            <span className="text-xs text-slate-500 font-mono">
                              {topic.confidenceLevel}
                            </span>
                          )}
                        </div>
                      </Button>
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
                    <Button variant="ghost"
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
                      className="text-xs text-blue-400 hover:text-blue-300 font-semibold flex items-center gap-1 bg-blue-500/10 px-2.5 py-1 rounded-lg border border-blue-500/20"
                    >
                      <MessageSquare className="w-3.5 h-3.5" />
                      <span>Ask Faculty Doubt on {ch.name}</span>
                    </Button>

                    <Button variant="ghost"
                      onClick={() => triggerAIQuickPrompt(`Generate a 5-question diagnostic test on chapter: ${ch.name}`)}
                      className="text-xs text-indigo-400 hover:text-indigo-300 font-semibold flex items-center gap-1 bg-indigo-500/10 px-2.5 py-1 rounded-lg border border-indigo-500/20"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>Take Chapter AI Diagnostic</span>
                    </Button>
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
