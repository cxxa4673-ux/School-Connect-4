import React, { useState, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import { Users, Plus, CircleCheck as CheckCircle2, Star, Award, CircleAlert as AlertCircle, Settings, History, Building2 } from 'lucide-react';
import { validateLinkedId } from '../../lib/validate';
import { STUDENT_PARENT_DIRECTORY, CLASSMATE_DIRECTORY } from '../../data/mockData';
import { isDemoUser } from '../../lib/userScope';
import { ExamClassManager } from '../admin/ExamClassManager';
import { fetchCollection } from '../../services/dataService';
// ✨ Animation: shared motion primitives (page fade, spring buttons, lift cards, stagger lists)
import {
  PageLoadFade,
  AnimatedButton,
  AnimatedCard,
  StaggerList,
  StaggerItem,
  staggerItemVariants,
} from '../ui/animations';
// ✨ Animation: motion for <motion.tr> staggered table rows
import { motion } from 'motion/react';
import { isDevPanelEnabled } from '../../lib/devPanel';

interface AuditEntry {
  id: string;
  actorId?: string;
  actorRole?: string;
  action?: string;
  targetTable?: string;
  targetId?: string;
  beforeData?: unknown;
  afterData?: unknown;
  createdAt?: string;
}

interface InstitutionDashboardProps {
  initialTab?: 'batches' | 'students' | 'faculty' | 'tests' | 'settings' | 'audit';
}

export const InstitutionDashboard: React.FC<InstitutionDashboardProps> = ({ initialTab = 'batches' }) => {
  const {
    institution,
    updateInstitution,
    addStudentToInstitution,
    addTeacherToInstitution,
    removeTeacherFromInstitution,
    openDirectChat,
    deleteTest,
    currentUser,
    tests,
    testAttempts,
    setCurrentView,
  } = useApp();

  // --- Real test-catalog deletion (deleteTest enforces owner/admin + audit log) ---
  const [pendingDeleteTest, setPendingDeleteTest] = useState<string | null>(null);
  const [testMsg, setTestMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const confirmDeleteTest = (testId: string) => {
    deleteTest(testId);
    setPendingDeleteTest(null);
    setTestMsg({ ok: true, text: 'Test removed from the catalog. Recorded attempts are kept for the audit trail.' });
    setTimeout(() => setTestMsg(null), 4000);
  };

  // --- Real faculty onboarding (addTeacherToInstitution resolves the profile) ---
  const [showAddFaculty, setShowAddFaculty] = useState(false);
  const [facultyIdInput, setFacultyIdInput] = useState('');
  const [facultyMsg, setFacultyMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [isAddingFaculty, setIsAddingFaculty] = useState(false);

  /** Busy flag for async row actions (chat opening, roster writes). */
  const [peopleBusy, setPeopleBusy] = useState<string | null>(null);
  const runPeopleAction = async (
    key: string,
    fn: () => Promise<{ ok: boolean; message: string }>
  ) => {
    setPeopleBusy(key);
    setFacultyMsg(null);
    try {
      const res = await fn();
      setFacultyMsg({ ok: res.ok, text: res.message });
    } catch {
      setFacultyMsg({ ok: false, text: 'Could not reach the server. Please try again.' });
    } finally {
      setPeopleBusy(null);
    }
  };

  const handleAddFaculty = async (e: React.FormEvent) => {
    e.preventDefault();
    const teacherId = facultyIdInput.trim();
    if (!teacherId) {
      setFacultyMsg({ ok: false, text: 'Enter the faculty member’s School-Connect ID.' });
      return;
    }
    setIsAddingFaculty(true);
    setFacultyMsg(null);
    try {
      const res = await addTeacherToInstitution(teacherId);
      setFacultyMsg({ ok: res.ok, text: res.message });
      if (res.ok) {
        setFacultyIdInput('');
        setShowAddFaculty(false);
      }
    } catch {
      setFacultyMsg({ ok: false, text: 'Could not reach the server. Please try again.' });
    } finally {
      setIsAddingFaculty(false);
    }
  };

  const [studentIdInput, setStudentIdInput] = useState('');
  const [selectedBatch, setSelectedBatch] = useState(institution.batches[0]?.id || '');
  const [enrollMsg, setEnrollMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [isEnrolling, setIsEnrolling] = useState(false);

  // Create-batch form state (real, persisted via updateInstitution).
  const [showCreateBatch, setShowCreateBatch] = useState(false);
  const [batchName, setBatchName] = useState('');
  const [batchExam, setBatchExam] = useState<'JEE Main' | 'JEE Advanced' | 'NEET UG' | 'CBSE Class 12'>('JEE Main');
  const [batchClass, setBatchClass] = useState('Class 12');
  const [batchSchedule, setBatchSchedule] = useState('Mon/Wed/Fri · 5-7 PM');
  const [batchMsg, setBatchMsg] = useState<string | null>(null);

  const handleCreateBatch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!batchName.trim()) return;
    const newBatch = {
      id: `batch_fac_${Date.now()}`,
      institutionId: institution.id,
      name: batchName.trim(),
      targetExam: batchExam,
      standardClass: batchClass,
      teacherName: currentUser.name,
      teacherId: currentUser.id,
      studentCount: 0,
      schedule: batchSchedule,
    };
    updateInstitution({ batches: [...institution.batches, newBatch] });
    setBatchMsg(`✅ Batch "${batchName.trim()}" created.`);
    setBatchName('');
    setShowCreateBatch(false);
    setTimeout(() => setBatchMsg(null), 3500);
  };

  const [activeTab, setActiveTab] = useState<'batches' | 'students' | 'faculty' | 'tests' | 'settings' | 'audit'>(initialTab);

  // Audit log: fetch recent entries when the Activity Log tab is opened.
  const [auditLogs, setAuditLogs] = useState<AuditEntry[]>([]);
  const [auditLoading, setAuditLoading] = useState(false);
  useEffect(() => {
    if (activeTab !== 'audit') return;
    let cancelled = false;
    setAuditLoading(true);
    (async () => {
      try {
        const rows = await fetchCollection<AuditEntry>('auditLogs');
        if (!cancelled) setAuditLogs(rows.slice(0, 50));
      } catch {
        if (!cancelled) setAuditLogs([]);
      } finally {
        if (!cancelled) setAuditLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [activeTab]);

  React.useEffect(() => {
    if (initialTab) {
      setActiveTab(initialTab);
    }
  }, [initialTab]);

  // Known student IDs used to validate an enroll request.
  //
  // This is the seeded demo directory, and `validateLinkedId` treats a non-empty
  // `directory` as an allow-list. Passing it for a real institution meant every
  // genuine student ID was rejected with "This ID does not exist", so a real
  // admin could never enrol anyone. Only demo sessions use the allow-list.
  const knownStudentIds = isDemoUser(currentUser)
    ? [
        ...CLASSMATE_DIRECTORY.map((c) => c.schoolConnectId),
        ...STUDENT_PARENT_DIRECTORY.map((s) => s.studentSchoolConnectId),
      ]
    : [];

  const handleEnrollStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isEnrolling) return;
    const check = validateLinkedId(studentIdInput, { expected: 'STU', directory: knownStudentIds });
    if (!check.valid) {
      setEnrollMsg({ ok: false, text: check.message });
      setTimeout(() => setEnrollMsg(null), 4000);
      return;
    }
    setIsEnrolling(true);
    try {
      const res = await addStudentToInstitution(studentIdInput.toUpperCase(), selectedBatch);
      setEnrollMsg({ ok: res.ok, text: res.message });
      if (res.ok) setStudentIdInput('');
    } finally {
      setIsEnrolling(false);
      setTimeout(() => setEnrollMsg(null), 5000);
    }
  };

  // Demo-only showcase rows (real admins never see these).
  const sampleEnrolledStudents = [
    { id: 'SC-STU-4821', name: 'Aarav Sharma', batch: 'JEE 2026 Pinnacle Alpha', accuracy: '80%', testsTaken: 12, lastActive: 'Today', status: 'Active' },
    { id: 'SC-STU-1092', name: 'Ishaan Verma', batch: 'JEE 2026 Pinnacle Alpha', accuracy: '84%', testsTaken: 9, lastActive: 'Yesterday', status: 'Active' },
    { id: 'SC-STU-3321', name: 'Pooja Iyer', batch: 'NEET 2026 Target AIIMS', accuracy: '88%', testsTaken: 15, lastActive: 'Today', status: 'Active' },
    { id: 'SC-STU-7789', name: 'Rohan Mehra', batch: 'CBSE 12th Board Crash', accuracy: '76%', testsTaken: 6, lastActive: '2 days ago', status: 'Active' },
  ];

  const facultyProfiles = [
    {
      id: 'SC-TCH-3120',
      name: 'Dr. Vandana Rao',
      subject: 'Physics (JEE Advanced / NEET)',
      qualifications: 'Ph.D. Physics (IIT Delhi)',
      experience: '14+ Years',
      rating: 4.9,
      reviews: 184,
      avatar: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=150&auto=format&fit=crop&q=80',
      specialty: 'Optics, Electrodynamics & Modern Physics',
    },
    {
      id: 'SC-TCH-4412',
      name: 'Prof. Alok Mukherjee',
      subject: 'Organic & Inorganic Chemistry',
      qualifications: 'M.Sc. Chemistry (BITS Pilani)',
      experience: '11+ Years',
      rating: 4.8,
      reviews: 142,
      avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80',
      specialty: 'Reaction Mechanisms & Coordination Compounds',
    },
    {
      id: 'SC-TCH-8819',
      name: 'Er. Sandeep Gulati',
      subject: 'Mathematics (Calculus & Algebra)',
      qualifications: 'B.Tech (IIT Bombay)',
      experience: '16+ Years',
      rating: 4.95,
      reviews: 230,
      avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80',
      specialty: 'Calculus, Definite Integrals & 3D Geometry',
    },
  ];

  // Real roster rows come from actual enrollments (this admin's own data);
  // the seeded showcase students are dev/demo-only content on top.
  const realEnrollments = (institution.enrolledStudents || []).map((r) => {
    // Stats come from recorded attempts only — no attendance is tracked yet,
    // so the column shows last test activity instead of a fabricated %.
    const mine = (testAttempts || []).filter(
      (a) => (a.userSchoolConnectId || '').toUpperCase() === r.studentId.toUpperCase()
    );
    const attQ = mine.reduce((s, a) => s + (a.attemptedQuestions || 0), 0);
    const corQ = mine.reduce((s, a) => s + (a.correctAnswers || 0), 0);
    const last = mine
      .map((a) => a.completedAt || a.startedAt)
      .filter(Boolean)
      .sort()
      .pop();
    return {
      id: r.studentId,
      name: r.studentName,
      batch: r.batchName || r.batchId,
      accuracy: mine.length > 0 && attQ > 0 ? `${Math.round((corQ / attQ) * 100)}%` : '—',
      testsTaken: mine.length > 0 ? mine.length : '—',
      lastActive: last ? new Date(last).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) : '—',
      status: r.enrolledAt ? `Enrolled ${new Date(r.enrolledAt).toLocaleDateString()}` : 'Active',
    };
  });
  const visibleStudents = [...realEnrollments, ...(isDemoUser(currentUser) ? sampleEnrolledStudents : [])];
  // Headline count: demo keeps the seeded 480-student showcase; real admins
  // see their true roster size instead of a fake baseline.
  const rosterCount = isDemoUser(currentUser) ? institution.totalStudents : realEnrollments.length;
  // Real faculty rows come from actual onboarding (this admin's own data); the
  // seeded showcase profiles are dev/demo-only content on top.
  const realFaculty = (institution.enrolledTeachers || []).map((r) => ({
    id: r.teacherId,
    name: r.teacherName,
    subject: r.subject || 'Faculty',
    qualifications: r.qualifications || 'Details pending',
    experience: r.experience || '—',
    rating: '—' as string | number,
    reviews: 0,
    avatar:
      r.avatar ||
      `https://api.dicebear.com/7.x/bottts/svg?seed=${encodeURIComponent(r.teacherId || r.teacherName)}`,
    specialty: `Onboarded ${new Date(r.addedAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}`,
    isReal: true,
  }));
  const visibleFaculty = [
    ...realFaculty,
    ...(isDemoUser(currentUser) ? facultyProfiles.map((f) => ({ ...f, isReal: false })) : []),
  ];

  return (
    // ✨ Animation: page load — fade in + slide up (0.5s)
    <PageLoadFade>
    <div className="space-y-6 max-w-7xl mx-auto pb-10">
      {/* Institution Banner */}
      <div className="p-5 rounded-xl bg-gradient-to-r from-amber-950/60 via-slate-900 to-slate-900 border border-amber-500/30 text-white shadow-lg flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-xl bg-slate-800 border border-amber-500/40 p-1 shrink-0 overflow-hidden">
            {institution.logo ? (
              <img src={institution.logo} alt={institution.name} className="w-full h-full object-cover rounded-lg" />
            ) : (
              // A real admin's institution starts with an empty record, so there
              // is no logo URL yet — a bare <img src=""> renders a broken icon.
              <div className="w-full h-full rounded-lg bg-amber-500/20 flex items-center justify-center">
                <Building2 className="w-6 h-6 text-amber-400" />
              </div>
            )}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/30">
                {institution.type}
              </span>
              <span className="text-xs text-slate-400 font-mono">Org ID: {institution.schoolConnectId}</span>
            </div>
            <h1 className="text-xl sm:text-2xl font-black tracking-tight text-white mt-1">
              {institution.name}
            </h1>
            <p className="text-xs text-slate-300">
              {institution.city} • Estd. {institution.establishedYear} • {rosterCount} Enrolled Aspirants
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 w-full md:w-auto">
          {/* ✨ Animation: spring CTA button (hover 1.05 / tap 0.95, stiffness 400) */}
          <AnimatedButton
            onClick={() => setShowCreateBatch((v) => !v)}
            className="flex-1 md:flex-none flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-slate-950 font-bold text-xs shadow-md"
          >
            <Plus className="w-4 h-4" />
            <span>{showCreateBatch ? 'Cancel' : 'Create New Batch'}</span>
          </AnimatedButton>
        </div>
      </div>

      {/* Create-batch form */}
      {showCreateBatch && (
        <form onSubmit={handleCreateBatch} className="p-4 rounded-xl bg-slate-900 border border-slate-700 space-y-3 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="sm:col-span-2">
              {/* FIX(a4): none of these four labels had htmlFor, so the batch
                  form's fields had no accessible name. */}
              <label htmlFor="ib-batch-name" className="block text-slate-400 mb-1">Batch Name</label>
              <input
                id="ib-batch-name"
                type="text"
                value={batchName}
                onChange={(e) => setBatchName(e.target.value)}
                placeholder="e.g. JEE 2027 Target 99+ Alpha"
                className="w-full p-2.5 rounded-lg bg-slate-800 border border-slate-700 text-white focus:outline-none focus:border-amber-500"
                required
              />
            </div>
            <div>
              <label htmlFor="ib-batch-exam" className="block text-slate-400 mb-1">Target Exam</label>
              <select id="ib-batch-exam" value={batchExam} onChange={(e: any) => setBatchExam(e.target.value)} className="w-full p-2.5 rounded-lg bg-slate-800 border border-slate-700 text-slate-200">
                <option>JEE Main</option>
                <option>JEE Advanced</option>
                <option>NEET UG</option>
                <option>CBSE Class 12</option>
              </select>
            </div>
            <div>
              <label htmlFor="ib-batch-class" className="block text-slate-400 mb-1">Class</label>
              <input
                id="ib-batch-class"
                type="text"
                value={batchClass}
                onChange={(e) => setBatchClass(e.target.value)}
                className="w-full p-2.5 rounded-lg bg-slate-800 border border-slate-700 text-white focus:outline-none focus:border-amber-500"
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="ib-batch-schedule" className="block text-slate-400 mb-1">Schedule</label>
              <input
                id="ib-batch-schedule"
                type="text"
                value={batchSchedule}
                onChange={(e) => setBatchSchedule(e.target.value)}
                className="w-full p-2.5 rounded-lg bg-slate-800 border border-slate-700 text-white focus:outline-none focus:border-amber-500"
              />
            </div>
          </div>
          {/* ✨ Animation: spring submit button (hover 1.05 / tap 0.95) */}
          <AnimatedButton type="submit" className="px-4 py-2 rounded-lg bg-amber-600 hover:bg-amber-500 text-slate-950 font-bold text-xs">
            Create Batch
          </AnimatedButton>
        </form>
      )}

      {batchMsg && (
        <div className="p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4" />
          <span>{batchMsg}</span>
        </div>
      )}

      {/* Enroll Student by Unique ID Bar */}
      <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <h2 className="text-xs font-bold text-white uppercase tracking-wide flex items-center gap-2">
            <Users className="w-4 h-4 text-blue-400" />
            <span>Add Student by Unique School-Connect ID</span>
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Instantly sync independent candidate profiles and mock test histories to your institutional batches.
          </p>
        </div>

        <form onSubmit={handleEnrollStudent} className="flex flex-wrap items-center gap-2 w-full md:w-auto">
          <input
            id="ib-student-id"
            type="text"
            aria-label="Student School-Connect ID"
            placeholder="Student ID (e.g. SC-STU-4821)"
            value={studentIdInput}
            onChange={(e) => setStudentIdInput(e.target.value)}
            className="px-3 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-xs font-mono text-white placeholder-slate-500 uppercase focus:outline-none focus:border-blue-500"
          />
          <select
            id="ib-enrol-batch"
            aria-label="Batch to enrol the student into"
            value={selectedBatch}
            onChange={(e) => setSelectedBatch(e.target.value)}
            className="px-3 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-xs text-slate-200 focus:outline-none focus:border-blue-500"
          >
            {institution.batches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>
          {/* ✨ Animation: spring submit button (hover 1.05 / tap 0.95) */}
          <AnimatedButton
            type="submit"
            disabled={isEnrolling}
            className="px-3.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-60 text-white text-xs font-semibold shrink-0"
          >
            {isEnrolling ? 'Verifying…' : 'Enroll Student'}
          </AnimatedButton>
        </form>
      </div>

      {enrollMsg && (
        <div
          className={`p-3 rounded-lg text-xs flex items-center gap-2 border ${
            enrollMsg.ok
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
              : 'bg-rose-500/10 border-rose-500/30 text-rose-300'
          }`}
        >
          {enrollMsg.ok ? <CheckCircle2 className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
          <span>{enrollMsg.text}</span>
        </div>
      )}

      {/* Tabs: Batches | Students | Faculty Showcase | CBT Exams */}
      <div className="flex items-center gap-2 border-b border-slate-800 pb-2 text-xs font-semibold overflow-x-auto">
        {/* ✨ Animation: spring tab button (hover 1.05 / tap 0.95, stiffness 400) */}
        <AnimatedButton
          onClick={() => setActiveTab('batches')}
          className={`px-3.5 py-1.5 rounded-lg ${            activeTab === 'batches' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-slate-200'}`}
        >
          Active Batches ({institution.batches.length})
        </AnimatedButton>
        {/* ✨ Animation: spring tab button (hover 1.05 / tap 0.95, stiffness 400) */}
        <AnimatedButton
          onClick={() => setActiveTab('students')}
          className={`px-3.5 py-1.5 rounded-lg ${            activeTab === 'students' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-slate-200'}`}
        >
          Enrolled Students ({rosterCount})
        </AnimatedButton>
        {/* ✨ Animation: spring tab button (hover 1.05 / tap 0.95, stiffness 400) */}
        <AnimatedButton
          onClick={() => setActiveTab('faculty')}
          className={`px-3.5 py-1.5 rounded-lg ${            activeTab === 'faculty' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-slate-200'}`}
        >
          Showcase Faculty ({visibleFaculty.length})
        </AnimatedButton>
        {/* ✨ Animation: spring tab button (hover 1.05 / tap 0.95, stiffness 400) */}
        <AnimatedButton
          onClick={() => setActiveTab('tests')}
          className={`px-3.5 py-1.5 rounded-lg ${            activeTab === 'tests' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-slate-200'}`}
        >
          Institute CBT Exams & Ranks
        </AnimatedButton>
        {/* ✨ Animation: spring tab button (hover 1.05 / tap 0.95, stiffness 400) */}
        <AnimatedButton
          onClick={() => setActiveTab('settings')}
          className={`px-3.5 py-1.5 rounded-lg ${            activeTab === 'settings' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-slate-200'}`}
        >
          <Settings className="w-3.5 h-3.5 inline mr-1" />
          Exams & Classes
        </AnimatedButton>
        {/* ✨ Animation: spring tab button (hover 1.05 / tap 0.95, stiffness 400) */}
        <AnimatedButton
          onClick={() => setActiveTab('audit')}
          className={`px-3.5 py-1.5 rounded-lg ${            activeTab === 'audit' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-slate-200'}`}
        >
          <History className="w-3.5 h-3.5 inline mr-1" />
          Activity Log
        </AnimatedButton>
      </div>

      {/* Tab: Activity Log (admin audit trail) */}
      {activeTab === 'audit' && (
        <div className="space-y-3">
          <div className="p-5 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-white">Admin Activity Log</h2>
              <p className="text-xs text-slate-400">
                Records of destructive/sensitive actions (delete test, remove item, remove exam/class). Append-only.
              </p>
            </div>
            {/* ✨ Animation: spring button (hover 1.05 / tap 0.95) */}
            <AnimatedButton
              onClick={() => setActiveTab('audit')}
              className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-semibold"
            >
              Refresh
            </AnimatedButton>
          </div>

          {auditLoading ? (
            <div className="p-8 text-center text-slate-400 text-xs">Loading activity log…</div>
          ) : auditLogs.length === 0 ? (
            <div className="p-8 text-center text-slate-400 text-xs">
              {isDevPanelEnabled()
                ? 'No admin actions have been logged yet. Actions appear here once Supabase is configured.'
                : 'No admin actions have been recorded yet. Everything you change here will show up in this log.'}
            </div>
          ) : (
            // ✨ Animation: audit entries stagger in one-by-one (0.1s, slide from left)
            <StaggerList className="space-y-2">
              {auditLogs.map((entry) => (
                <StaggerItem key={entry.id} className="p-3 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-between gap-3 text-xs">
                  <div className="min-w-0">
                    <span className="font-bold text-white">{entry.action || 'action'}</span>
                    <span className="text-slate-400"> on {entry.targetTable} → {entry.targetId}</span>
                  </div>
                  <div className="text-slate-500 shrink-0 font-mono">
                    {entry.actorRole || '?'} · {entry.createdAt ? new Date(entry.createdAt).toLocaleString() : ''}
                  </div>
                </StaggerItem>
              ))}
            </StaggerList>
          )}
        </div>
      )}

      {/* Tab: Manage Exams & Classes */}
      {activeTab === 'settings' && (
        <ExamClassManager />
      )}

      {/* Tab: Institute Tests & Ranks */}
      {activeTab === 'tests' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-white uppercase tracking-wide flex items-center gap-2">
              <Award className="w-4 h-4 text-amber-400" />
              <span>Institutional Mock Test Series & Batch Leaderboard</span>
            </h2>
            {/* ✨ Animation: spring CTA button (hover 1.05 / tap 0.95) */}
            <AnimatedButton
              onClick={() => setCurrentView('test-series')}
              className="px-3.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold"
            >
              + Schedule Institute Test
            </AnimatedButton>
          </div>

          {pendingDeleteTest && (
            <div className="p-3.5 rounded-xl bg-rose-950/40 border border-rose-500/40 flex items-center justify-between gap-3">
              <p className="text-xs text-rose-200">
                Remove “{tests.find((t) => t.id === pendingDeleteTest)?.title}” from the catalog? Recorded attempts stay in the audit log.
              </p>
              <div className="flex gap-2 shrink-0">
                <button
                  onClick={() => confirmDeleteTest(pendingDeleteTest)}
                  className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold transition"
                >
                  Yes, delete
                </button>
                <button
                  onClick={() => setPendingDeleteTest(null)}
                  className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold transition"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}

          {testMsg && (
            <p className={`text-xs font-medium ${testMsg.ok ? 'text-emerald-300' : 'text-rose-300'}`}>{testMsg.text}</p>
          )}

          {tests.length === 0 ? (
            <div className="p-8 text-center bg-slate-900 border border-slate-800 rounded-xl space-y-2">
              <Award className="w-8 h-8 text-slate-600 mx-auto" />
              <p className="text-sm font-bold text-white">No institute tests yet</p>
              <p className="text-xs text-slate-400">Schedule one from the Test Series — stats here are computed from real student attempts.</p>
            </div>
          ) : (
          // ✨ Animation: exam/test cards stagger in + lift on hover (spring 300)
          <StaggerList className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {tests.map((t) => {
              // Real per-test stats from recorded attempts (never placeholders).
              const rows = (testAttempts || []).filter((a) => a.testId === t.id);
              const max = rows[0]?.maxScore;
              const avg = rows.length
                ? Math.round(rows.reduce((s, a) => s + (a.score || 0), 0) / rows.length)
                : null;
              const top = rows.length ? Math.max(...rows.map((a) => a.score || 0)) : null;
              const leaders = [...rows]
                .sort((a, b) => (b.score || 0) - (a.score || 0))
                .slice(0, 5);
              return (
              <StaggerItem key={t.id}>
              <AnimatedCard className="p-4 rounded-xl bg-slate-900 border border-slate-800 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <span className="text-[10px] px-2 py-0.5 rounded bg-blue-500/20 text-blue-300 font-semibold border border-blue-500/30">
                      {t.targetExam} • {t.testType}
                    </span>
                    <h3 className="text-sm font-bold text-white mt-1.5">{t.title}</h3>
                  </div>
                  <div className="flex items-start gap-2 shrink-0">
                    <span className="text-[11px] font-mono text-slate-400">Duration: {t.durationMinutes} mins</span>
                    <button
                      onClick={() => setPendingDeleteTest(t.id)}
                      className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-rose-600 text-slate-400 hover:text-white text-[10px] font-bold transition border border-slate-700"
                      title="Remove this test from the institutional catalog"
                    >
                      Delete
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2 py-2 border-y border-slate-800 text-xs">
                  <div>
                    <span className="text-slate-400 block text-[10px]">Appeared</span>
                    <strong className="text-white">{rows.length} Aspirant{rows.length === 1 ? '' : 's'}</strong>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[10px]">Campus Avg</span>
                    <strong className="text-emerald-400">{avg === null ? '—' : max ? `${avg} / ${max}` : `${avg}`}</strong>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[10px]">Campus Top Score</span>
                    <strong className="text-purple-400">{top === null ? '—' : max ? `${top} / ${max}` : `${top}`}</strong>
                  </div>
                </div>

                {leaders.length > 0 ? (
                  <div className="space-y-1 pt-1">
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wide">Campus Top 5</p>
                    {leaders.map((a, i) => (
                      <div key={a.id} className="flex items-center justify-between text-xs">
                        <span className="text-slate-300 truncate">
                          <span className="font-mono text-slate-500 mr-2">{i + 1}.</span>
                          {a.userName || a.userSchoolConnectId || 'Student'}
                        </span>
                        <span className="font-mono text-emerald-300 font-bold shrink-0">{a.score}{max ? ` / ${max}` : ''}</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-[11px] text-slate-500 pt-1">No attempts recorded for this test yet.</p>
                )}
              </AnimatedCard>
              </StaggerItem>
              );
            })}
          </StaggerList>
          )}
        </div>
      )}

      {/* Tab 1: Active Batches */}
      {/* ✨ Animation: batch cards stagger in 0.1s apart + lift on hover */}
      {activeTab === 'batches' && (
        <StaggerList className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {institution.batches.map((batch) => (
            <StaggerItem key={batch.id}>
            <AnimatedCard className="p-4 rounded-xl bg-slate-900 border border-slate-800 space-y-3">
              <div className="flex items-start justify-between">
                <div>
                  <span className="text-[10px] px-2 py-0.5 rounded bg-blue-500/20 text-blue-300 font-semibold border border-blue-500/30">
                    {batch.targetExam}
                  </span>
                  <h3 className="text-sm font-bold text-white mt-1.5">{batch.name}</h3>
                </div>
                <span className="text-xs font-mono text-slate-400 font-bold">{batch.studentCount} Students</span>
              </div>

              <div className="text-xs text-slate-300 space-y-1 pt-1 border-t border-slate-800">
                <p>
                  <span className="text-slate-400">Lead Faculty:</span> <strong>{batch.teacherName}</strong>
                </p>
                <p>
                  <span className="text-slate-400">Class:</span> {batch.standardClass}
                </p>
                <p className="text-[11px] text-slate-400 font-mono">{batch.schedule}</p>
              </div>

              <div className="flex items-center gap-2 pt-2">
                {/* ✨ Animation: spring action buttons (hover 1.05 / tap 0.95) */}
                <AnimatedButton
                  onClick={() => setCurrentView('test-series')}
                  className="flex-1 py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-200"
                >
                  Assign CBT Test
                </AnimatedButton>
                <AnimatedButton
                  onClick={() => setCurrentView('history')}
                  className="py-1.5 px-2.5 rounded bg-blue-600/20 hover:bg-blue-600/30 text-blue-300 text-xs font-semibold"
                >
                  Report
                </AnimatedButton>
              </div>
            </AnimatedCard>
            </StaggerItem>
          ))}
        </StaggerList>
      )}

      {/* Tab 2: Enrolled Students */}
      {activeTab === 'students' && (
        <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 overflow-x-auto">
          {visibleStudents.length === 0 ? (
            <div className="py-10 text-center space-y-2">
              <Users className="w-8 h-8 text-slate-600 mx-auto" />
              <p className="text-sm font-bold text-white">No students enrolled yet</p>
              <p className="text-xs text-slate-400">Use the “Add Student by Unique School-Connect ID” bar above — the ID is verified before anything is written.</p>
            </div>
          ) : (
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400 uppercase text-[10px]">
                <th className="py-2.5 px-3">Student Name & ID</th>
                <th className="py-2.5 px-3">Assigned Batch</th>
                <th className="py-2.5 px-3">Avg Accuracy</th>
                <th className="py-2.5 px-3">Tests Taken</th>
                <th className="py-2.5 px-3">Last Active</th>
                <th className="py-2.5 px-3">Actions</th>
              </tr>
            </thead>
            {/* ✨ Animation: student rows stagger in one-by-one (0.1s, slide from left) */}
            <tbody className="divide-y divide-slate-800/60">
              {visibleStudents.map((stu, idx) => (
                <motion.tr
                  key={stu.id}
                  variants={staggerItemVariants}
                  initial="hidden"
                  animate="show"
                  transition={{ delay: idx * 0.1 }}
                  className="hover:bg-slate-800/40 transition"
                >
                  <td className="py-3 px-3">
                    <div className="font-bold text-white">{stu.name}</div>
                    <div className="text-[10px] text-blue-400 font-mono">{stu.id}</div>
                  </td>
                  <td className="py-3 px-3 text-slate-300">{stu.batch}</td>
                  <td className="py-3 px-3 font-bold text-emerald-400">{stu.accuracy}</td>
                  <td className="py-3 px-3 font-mono text-purple-400">{stu.testsTaken}</td>
                  <td className="py-3 px-3 text-slate-300">{stu.lastActive}</td>
                  <td className="py-3 px-3">
                    {/* ✨ Animation: spring button (hover 1.05 / tap 0.95) */}
                    <AnimatedButton
                      onClick={() => setActiveTab('tests')}
                      className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-[11px] text-blue-300"
                    >
                      View Institution Tests
                    </AnimatedButton>
                  </td>
                </motion.tr>
              ))}
            </tbody>
          </table>
          )}
        </div>
      )}

      {/* Tab 3: Faculty Showcase */}
      {/* ✨ Animation: faculty cards stagger in + lift on hover */}
      {activeTab === 'faculty' && (
        <div className="space-y-4">
          <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-xs font-bold text-slate-300 uppercase tracking-wide flex items-center gap-2">
                <Users className="w-4 h-4 text-purple-400" />
                <span>Faculty Onboarding</span>
              </h2>
              <AnimatedButton
                onClick={() => setShowAddFaculty((v) => !v)}
                className="px-3 py-1.5 rounded-lg bg-purple-600 hover:bg-purple-500 text-white text-xs font-semibold"
              >
                {showAddFaculty ? 'Cancel' : '+ Add Faculty'}
              </AnimatedButton>
            </div>

            {showAddFaculty && (
              <form onSubmit={handleAddFaculty} className="space-y-2.5">
                <p className="text-[11px] text-slate-400">
                  Enter the School-Connect ID of a registered teacher. They are verified against the account registry and
                  added to this institution’s faculty roster.
                </p>
                <div className="flex gap-2">
                  <input
                    value={facultyIdInput}
                    onChange={(e) => setFacultyIdInput(e.target.value)}
                    placeholder="e.g. SC-TEACH-2025-001"
                    className="flex-1 px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-white text-xs font-mono focus:outline-none focus:border-purple-500"
                    aria-label="Faculty School-Connect ID"
                  />
                  <button
                    type="submit"
                    disabled={isAddingFaculty || !facultyIdInput.trim()}
                    className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold disabled:opacity-50 transition"
                  >
                    {isAddingFaculty ? 'Adding…' : 'Add to Roster'}
                  </button>
                </div>
              </form>
            )}

            {facultyMsg && (
              <p className={`text-xs font-medium ${facultyMsg.ok ? 'text-emerald-300' : 'text-amber-300'}`}>{facultyMsg.text}</p>
            )}
          </div>

        <StaggerList className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {visibleFaculty.map((fac) => (
            <StaggerItem key={fac.id}>
            <AnimatedCard className="p-4 rounded-xl bg-slate-900 border border-slate-800 space-y-3">
              <div className="flex items-center gap-3">
                <img src={fac.avatar} alt={fac.name} className="w-12 h-12 rounded-full object-cover border border-purple-500/40" />
                <div>
                  <h3 className="text-sm font-bold text-white">{fac.name}</h3>
                  <p className="text-[11px] text-purple-400 font-medium">{fac.subject}</p>
                  <span className="text-[10px] font-mono text-slate-400">{fac.id}</span>
                </div>
              </div>

              <p className="text-xs text-slate-300">
                <strong>Education:</strong> {fac.qualifications} ({fac.experience})
              </p>
              <p className="text-xs text-slate-400">
                <strong>Focus:</strong> {fac.specialty}
              </p>

              <div className="flex items-center justify-between pt-2 border-t border-slate-800 text-xs">
                {fac.isReal ? (
                  <div className="flex items-center gap-2 w-full justify-between">
                    <button
                      onClick={() =>
                        void runPeopleAction(
                          fac.id,
                          () => openDirectChat(fac.id, fac.name, `Hello ${fac.name}, this is ${currentUser.name} from ${institution.name}.`)
                        )
                      }
                      disabled={peopleBusy === fac.id}
                      className="px-2.5 py-1 rounded-lg bg-purple-600 hover:bg-purple-500 text-white text-[10px] font-bold transition disabled:opacity-50"
                    >
                      {peopleBusy === fac.id ? 'Opening…' : 'Message'}
                    </button>
                    <span className="text-[10px] px-2 py-0.5 rounded bg-purple-500/20 text-purple-300 font-semibold">
                      On Your Roster
                    </span>
                    <button
                      onClick={() => {
                        const res = removeTeacherFromInstitution(fac.id);
                        setFacultyMsg({ ok: res.ok, text: res.message });
                      }}
                      className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-rose-600 text-slate-400 hover:text-white text-[10px] font-bold transition border border-slate-700"
                      title="Remove this teacher from the faculty roster"
                    >
                      Remove
                    </button>
                  </div>
                ) : (
                  <>
                    <div className="flex items-center gap-1 text-amber-400 font-bold">
                      <Star className="w-3.5 h-3.5 fill-amber-400" />
                      <span>{fac.rating}</span>
                      <span className="text-[10px] text-slate-400 font-normal">({fac.reviews} reviews)</span>
                    </div>
                    <span className="text-[10px] px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 font-semibold">
                      Showcase Faculty
                    </span>
                  </>
                )}
              </div>
            </AnimatedCard>
            </StaggerItem>
          ))}
        </StaggerList>
        </div>
      )}
    </div>
    </PageLoadFade>
  );
};
