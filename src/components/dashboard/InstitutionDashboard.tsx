import { AffiliationPanel } from '../institution/AffiliationPanel';
import React, { useState, useEffect, useMemo } from 'react';
import { useApp } from '../../context/AppContext';
import { hasTeachCap, hasCampusCap } from '../../lib/designations';
import type { CampusCap } from '../../lib/designations';
import { facultyRosterWithOwner, ownerFacultyKey as ownerFacultyKeyOf } from '../../lib/faculty';
import { Users, Plus, CircleCheck as CheckCircle2, Star, Award, CircleAlert as AlertCircle, Settings, History, Building2, Search, Globe, ArrowRight, UserPlus, GraduationCap, ChartBar as BarChart3 } from 'lucide-react';
import { PublicProfilePanel } from './PublicProfilePanel';
import { JoinRequestsPanel } from './JoinRequestsPanel';
import { validateLinkedId } from '../../lib/validate';
import { seesClassroomTests } from '../../lib/trackRules';
import {
  STUDENT_PARENT_DIRECTORY,
  CLASSMATE_DIRECTORY,
  DEV_INSTITUTION_ACTIVITY,
} from '../../data/mockData';
import { isDemoUser } from '../../lib/userScope';
import { avatarSrc } from '../../lib/avatar';
import { ExamClassManager } from '../admin/ExamClassManager';
import { SyllabusStudio } from '../admin/SyllabusStudio';
import { BulkContentUpload } from '../admin/BulkContentUpload';
import { QuestionBankManager } from '../admin/QuestionBankManager';
import { PortalSwitcher } from './PortalSwitcher';
import { fetchCollection } from '../../services/dataService';
import {
  PageLoadFade,
  AnimatedCard,
  StaggerList,
  StaggerItem,
  staggerItemVariants,
} from '../ui/animations';
import { motion } from 'motion/react';
// Shared button vocabulary: five colour variants, one geometry (issue 3).
import { Button } from '../ui/Button';
import { Chip } from '../ui/Chip';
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

/** The tabs the portal can open on. `overview` is the campus summary. */
type InstitutionTab = 'overview' | 'batches' | 'students' | 'faculty' | 'tests' | 'settings' | 'audit' | 'public-profile' | 'join-requests';

interface InstitutionDashboardProps {
  initialTab?: InstitutionTab;
}

export const InstitutionDashboard: React.FC<InstitutionDashboardProps> = ({ initialTab = 'overview' }) => {
  const {
    institution,
    updateInstitution,
    addStudentToInstitution,
    addTeacherToInstitution,
    removeTeacherFromInstitution,
    removeStudentFromInstitution,
    moveStudentToBatch,
    logInstitutionEvent,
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
  /**
   * The batch an enrol actually targets. `selectedBatch` is seeded once on
   * mount, so an institution that started with no batches kept the empty value
   * after the admin created one — every enrol then failed with an internal
   * "Please choose a valid batch first" that the UI never surfaced.
   */
  const effectiveBatch = institution.batches.some((b) => b.id === selectedBatch)
    ? selectedBatch
    : institution.batches[0]?.id || '';
  const [enrollMsg, setEnrollMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [isEnrolling, setIsEnrolling] = useState(false);

  // Roster controls: search, batch filter, paging and the (previously missing)
  // unenrol flow.
  const [studentQuery, setStudentQuery] = useState('');
  const [rosterBatchFilter, setRosterBatchFilter] = useState('');
  /** Roster sort: a 400-row table with no sortable columns was unnavigable. */
  const [rosterSort, setRosterSort] = useState<{ key: string; dir: 'asc' | 'desc' }>({
    key: 'name',
    dir: 'asc',
  });
  const toggleRosterSort = (key: string) =>
    setRosterSort((prev) =>
      prev.key === key ? { key, dir: prev.dir === 'asc' ? 'desc' : 'asc' } : { key, dir: 'asc' }
    );
  const sortValue = (row: Record<string, unknown>, key: string): string | number | null => {
    switch (key) {
      case 'accuracy':
        return (row.accuracyValue as number | null) ?? null;
      case 'tests':
        return (row.testsValue as number | null) ?? null;
      case 'lastActive':
        return String(row.lastActiveTs || '');
      case 'enrolled':
        return String(row.enrolledTs || '');
      case 'batch':
        return String(row.batch || '').toLowerCase();
      default:
        return String(row.name || '').toLowerCase();
    }
  };
  const [rosterPage, setRosterPage] = useState(0);
  const [rosterMsg, setRosterMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pendingUnenroll, setPendingUnenroll] = useState<{ id: string; name: string; batch: string } | null>(null);
  const ROSTER_PAGE_SIZE = 25;
  /** Batch names are shown on cards, dropdowns and roster rows — a 500-character
   *  name tore all three apart, so the field is capped and the guard repeats
   *  server-side-style validation here (a paste can bypass maxLength). */
  const BATCH_NAME_MAX = 60;

  // Batch-scoped navigation (M7). The batch card used to fire
  // `setCurrentView('test-series')` / `setCurrentView('history')`, which opened
  // a platform-wide screen and silently dropped which batch was pressed. These
  // two ids keep the context: `reportBatchId` scopes the tests tab to one
  // batch's students, `assignBatchId` puts that tab into assign mode.
  const [reportBatchId, setReportBatchId] = useState<string | null>(null);
  const [assignBatchId, setAssignBatchId] = useState<string | null>(null);
  // Student-scoped view: a roster row's "View tests" used to open the same
  // campus-wide tab for every student (M4).
  const [reportStudentId, setReportStudentId] = useState<string | null>(null);
  /** Roster row whose "Move" picker is open. */
  const [movingStudentId, setMovingStudentId] = useState<string | null>(null);
  const [movingBusy, setMovingBusy] = useState(false);

  /** Open the tests tab filtered to one student's attempts. */
  const openStudentReport = (studentId: string) => {
    setReportStudentId(studentId);
    setReportBatchId(null);
    setAssignBatchId(null);
    setActiveTab('tests');
  };

  const confirmMoveStudent = async (studentId: string, toBatchId: string) => {
    setMovingBusy(true);
    const res = await moveStudentToBatch(studentId, toBatchId);
    setMovingBusy(false);
    setMovingStudentId(null);
    setRosterMsg({ ok: res.ok, text: res.message });
    setTimeout(() => setRosterMsg(null), 4000);
  };

  /** Open the roster, optionally scoped to one batch. */
  const openRoster = (batchId?: string) => {
    setRosterBatchFilter(batchId || '');
    setRosterPage(0);
    setActiveTab('students');
  };
  /** Open the tests tab scoped to one batch's attempts. */
  const openBatchReport = (batchId: string) => {
    setReportBatchId(batchId);
    setAssignBatchId(null);
    setActiveTab('tests');
  };
  /** Open the tests tab in "assign this test to the batch" mode. */
  const openAssignMode = (batchId: string) => {
    setAssignBatchId(batchId);
    setReportBatchId(null);
    setActiveTab('tests');
  };
  /** Add/remove one test from a batch's assignment list (persisted). */
  const toggleTestAssignment = (batchId: string, testId: string) => {
    const batch = institution.batches.find((b) => b.id === batchId);
    if (!batch) return;
    const assigned = new Set(batch.assignedTests || []);
    const wasAssigned = assigned.has(testId);
    if (wasAssigned) assigned.delete(testId);
    else assigned.add(testId);
    updateInstitution({
      batches: institution.batches.map((b) =>
        b.id === batchId ? { ...b, assignedTests: Array.from(assigned) } : b
      ),
    });
    setTestMsg({
      ok: true,
      text: wasAssigned
        ? `Test unassigned from “${batch.name}”.`
        : `Test assigned to “${batch.name}” (${batchStudentCount(batchId)} student${batchStudentCount(batchId) === 1 ? '' : 's'}).`,
    });
    setTimeout(() => setTestMsg(null), 3500);
  };

  const confirmUnenroll = () => {
    if (!pendingUnenroll) return;
    const res = removeStudentFromInstitution(pendingUnenroll.id);
    setRosterMsg({ ok: res.ok, text: res.message });
    setPendingUnenroll(null);
    setTimeout(() => setRosterMsg(null), 4000);
  };

  // Create-batch form state (real, persisted via updateInstitution).
  const [showCreateBatch, setShowCreateBatch] = useState(false);
  const [batchName, setBatchName] = useState('');
  const [batchExam, setBatchExam] = useState<'JEE Main' | 'JEE Advanced' | 'NEET UG' | 'CBSE Class 12'>('JEE Main');
  const [batchClass, setBatchClass] = useState('Class 12');
  const [batchSchedule, setBatchSchedule] = useState('Mon/Wed/Fri · 5-7 PM');
  /* batch→teacher assignment. Before this, creating a
   * batch silently stamped the ADMIN as its teacher and there was no way to
   * put a real faculty member on it — while every teacher's dashboard showed
   * the whole campus as "Assigned". '' = unassigned (visible to all faculty
   * until the admin picks someone). */
  const [batchTeacherId, setBatchTeacherId] = useState('');
  /** Institute Discovery: what this batch costs / how many seats it runs.
   * Optional — empty means "not published", never ₹0 or 0 seats. */
  const [batchFees, setBatchFees] = useState('');
  const [batchSeats, setBatchSeats] = useState('');
  const [batchMsg, setBatchMsg] = useState<string | null>(null);
  /** Batch awaiting delete confirmation (batches were create-only before). */
  const [pendingDeleteBatch, setPendingDeleteBatch] = useState<string | null>(null);
  /** Batch being renamed/edited (M3 — a batch could be created but never fixed). */
  const [editingBatchId, setEditingBatchId] = useState<string | null>(null);
  const [editBatchDraft, setEditBatchDraft] = useState({
    name: '',
    targetExam: 'JEE Main' as 'JEE Main' | 'JEE Advanced' | 'NEET UG' | 'CBSE Class 12',
    standardClass: '',
    schedule: '',
    teacherId: '',
  });

  const startEditBatch = (batch: (typeof institution.batches)[number]) => {
    setPendingDeleteBatch(null);
    setEditingBatchId(batch.id);
    setEditBatchDraft({
      name: batch.name,
      targetExam: batch.targetExam as typeof editBatchDraft.targetExam,
      standardClass: batch.standardClass,
      schedule: batch.schedule,
      teacherId: batch.teacherId || '',
    });
  };

  const saveEditBatch = (batchId: string) => {
    const name = editBatchDraft.name.trim();
    if (!name) {
      setBatchMsg('A batch needs a name.');
      setTimeout(() => setBatchMsg(null), 3000);
      return;
    }
    const clash = institution.batches.find(
      (b) => b.id !== batchId && b.name.trim().toLowerCase() === name.toLowerCase()
    );
    if (clash) {
      setBatchMsg(`A batch called "${name}" already exists.`);
      setTimeout(() => setBatchMsg(null), 3500);
      return;
    }
    if (name.length > BATCH_NAME_MAX) {
      setBatchMsg(`Keep the batch name under ${BATCH_NAME_MAX} characters.`);
      setTimeout(() => setBatchMsg(null), 3500);
      return;
    }
    const before = institution.batches.find((b) => b.id === batchId);
    logInstitutionEvent('rename_batch', institution.id, before, {
      ...before,
      name,
      targetExam: editBatchDraft.targetExam,
      standardClass: editBatchDraft.standardClass.trim() || before?.standardClass,
      schedule: editBatchDraft.schedule.trim() || before?.schedule,
      teacherId: editBatchDraft.teacherId,
      teacherName: resolveTeacherLabel(editBatchDraft.teacherId),
    });
    updateInstitution({
      batches: institution.batches.map((b) =>
        b.id === batchId
          ? {
              ...b,
              name,
              targetExam: editBatchDraft.targetExam,
              standardClass: editBatchDraft.standardClass.trim() || b.standardClass,
              schedule: editBatchDraft.schedule.trim() || b.schedule,
              teacherId: editBatchDraft.teacherId,
              teacherName: resolveTeacherLabel(editBatchDraft.teacherId),
            }
          : b
      ),
      // Roster rows cache the batch name, so a rename has to follow through or
      // the students' table keeps showing the old one.
      enrolledStudents: (institution.enrolledStudents || []).map((r) =>
        r.batchId === batchId ? { ...r, batchName: name } : r
      ),
    });
    setEditingBatchId(null);
    setBatchMsg(`Batch renamed to "${name}".`);
    setTimeout(() => setBatchMsg(null), 3500);
  };

  const confirmDeleteBatch = (batchId: string) => {
    const enrolled = batchStudentCount(batchId);
    const batch = institution.batches.find((b) => b.id === batchId);
    if (!batch) return;
    if (enrolled > 0) {
      setBatchMsg(
        `“${batch.name}” still has ${enrolled} enrolled student${enrolled === 1 ? '' : 's'} — remove them first.`
      );
      setTimeout(() => setBatchMsg(null), 4000);
      setPendingDeleteBatch(null);
      return;
    }
    updateInstitution({ batches: institution.batches.filter((b) => b.id !== batchId) });
    logInstitutionEvent('delete_batch', institution.id, batch, undefined);
    setPendingDeleteBatch(null);
    setBatchMsg(`Batch “${batch.name}” deleted.`);
    setTimeout(() => setBatchMsg(null), 3500);
  };

  /**
   * THE OWNER IS FACULTY TOO.
   *
   * A tuition that one person runs has exactly one teacher — the owner. Until
   * now the owner was not on the roster at all, so a brand-new tuition showed
   * "0 faculty members", its public page advertised nobody, and a batch could
   * not be assigned to the person who actually teaches it. The owner is
   * therefore part of the faculty list, derived (not stored) so they can never
   * be "removed" from their own institute.
   */
  const ownerTeaches = hasTeachCap(currentUser, 'T1');
  /** The key the owner's own entry is filed under (their School-Connect ID). */
  const ownerFacultyKey = ownerFacultyKeyOf(currentUser);

  /**
   * The faculty of this campus — the hired teachers AND the owner (when they
   * teach). One derivation, so the picker, the faculty tab, the public page
   * and the count can never disagree.
   */
  const facultyRoster = useMemo(
    () => facultyRosterWithOwner(institution, currentUser),
    [institution, currentUser]
  );

  /** Distinct faculty rows this admin can assign a batch to (roster order). */
  const facultyPickerOptions = useMemo(() => {
    const seen = new Map<string, string>();
    for (const row of facultyRoster) {
      if (row.id && !seen.has(row.id)) {
        seen.set(row.id, row.isOwner ? `${row.name} (You)` : row.name || row.id);
      }
    }
    return [...seen.entries()].map(([id, name]) => ({ id, name }));
  }, [facultyRoster]);
  const resolveTeacherLabel = (tid: string) => {
    if (!tid) return 'Unassigned';
    // The owner may be filed under their account id (older rows) or their
    // School-Connect ID (the roster's key) — both are the same person.
    if (tid === currentUser.id || tid === ownerFacultyKey) return `${currentUser.name} (You)`;
    return facultyPickerOptions.find((f) => f.id === tid)?.name || 'Former faculty';
  };

  /**
   * A one-person tuition teaches its own batch.
   *
   * The "Class teacher" select opens on the owner instead of "— Unassigned —"
   * when the owner teaches, because a batch with nobody assigned is the one
   * thing a single-person institute always gets wrong. Anyone else on the
   * roster can still be picked.
   */
  React.useEffect(() => {
    if (batchTeacherId) return;
    if (ownerTeaches && ownerFacultyKey) setBatchTeacherId(ownerFacultyKey);
  }, [ownerTeaches, ownerFacultyKey, batchTeacherId]);

  const handleCreateBatch = (e: React.FormEvent) => {
    e.preventDefault();
    // F7: the bare `return` left an empty submit looking broken-but-silent.
    // main's PR #67 refactored this to trim once into `name` (reused by its new
    // length and duplicate-name checks below), same message either way.
    const name = batchName.trim();
    if (!name) {
      setBatchMsg('⚠️ Enter a batch name first.');
      setTimeout(() => setBatchMsg(null), 3500);
      return;
    }
    if (name.length > BATCH_NAME_MAX) {
      setBatchMsg(`Keep the batch name under ${BATCH_NAME_MAX} characters.`);
      setTimeout(() => setBatchMsg(null), 3500);
      return;
    }
    // Duplicate names make the enrol dropdown impossible to read and let an
    // admin create the same batch twice by accident.
    if (institution.batches.some((b) => b.name.trim().toLowerCase() === name.toLowerCase())) {
      setBatchMsg(`A batch called "${name}" already exists.`);
      setTimeout(() => setBatchMsg(null), 3500);
      return;
    }

    const newBatch = {
      id: `batch_fac_${Date.now()}`,
      institutionId: institution.id,
      name,
      targetExam: batchExam,
      standardClass: batchClass.trim() || 'Class 12',
      teacherName: resolveTeacherLabel(batchTeacherId),
      teacherId: batchTeacherId,
      studentCount: 0,
      schedule: batchSchedule.trim() || 'Mon - Fri 09:00 AM',
      // Institute Discovery: published only when the admin types them.
      ...(batchFees.trim() ? { fees: batchFees.trim() } : {}),
      ...(batchSeats.trim() ? { totalSeats: Math.max(1, Math.round(Number(batchSeats))) } : {}),
    };
    updateInstitution({ batches: [...institution.batches, newBatch] });
    logInstitutionEvent('create_batch', institution.id, undefined, newBatch);
    setBatchMsg(`✅ Batch "${name}" created.`);
    setBatchName('');
    setBatchTeacherId('');
    setBatchFees('');
    setBatchSeats('');
    setShowCreateBatch(false);
    setTimeout(() => setBatchMsg(null), 3500);
  };

  const [activeTab, setActiveTab] = useState<InstitutionTab>(initialTab);

  // Audit log: fetch recent entries when the Activity Log tab is opened, and
  // again every time Refresh is pressed (`auditNonce` changes).
  const [auditLogs, setAuditLogs] = useState<AuditEntry[]>([]);
  const [auditLoading, setAuditLoading] = useState(false);
  const [auditNonce, setAuditNonce] = useState(0);
  useEffect(() => {
    if (activeTab !== 'audit') return;
    let cancelled = false;
    setAuditLoading(true);
    (async () => {
      try {
        const rows = await fetchCollection<AuditEntry>('auditLogs');
        if (!cancelled) {
          const devFallback = import.meta.env.DEV && isDemoUser(currentUser)
            ? DEV_INSTITUTION_ACTIVITY.map((entry) => ({
                ...entry,
                actorRole: entry.role,
                afterData: { detail: entry.detail },
              }))
            : [];
          setAuditLogs((rows.length > 0 ? rows : devFallback).slice(0, 50));
        }
      } catch {
        if (!cancelled) {
          setAuditLogs(
            import.meta.env.DEV && isDemoUser(currentUser)
              ? DEV_INSTITUTION_ACTIVITY.map((entry) => ({
                  ...entry,
                  actorRole: entry.role,
                  afterData: { detail: entry.detail },
                }))
              : []
          );
        }
      } finally {
        if (!cancelled) setAuditLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [activeTab, auditNonce]);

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
      const res = await addStudentToInstitution(studentIdInput.toUpperCase(), effectiveBatch);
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
      avatar: '',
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
      avatar: '',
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
      avatar: '',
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
      batchId: r.batchId,
      batch: r.batchName || r.batchId,
      accuracy: mine.length > 0 && attQ > 0 ? `${Math.round((corQ / attQ) * 100)}%` : '—',
      // Raw values for sorting: "—" must sort last, and a formatted date like
      // "5 Sep" cannot be compared chronologically.
      accuracyValue: attQ > 0 ? Math.round((corQ / attQ) * 100) : null,
      testsTaken: mine.length > 0 ? mine.length : '—',
      testsValue: mine.length > 0 ? mine.length : null,
      lastActive: last ? new Date(last).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) : '—',
      lastActiveTs: last || '',
      status: r.enrolledAt
        ? new Date(r.enrolledAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: '2-digit' })
        : '—',
      enrolledTs: r.enrolledAt || '',
      canRemove: true,
    };
  });
  const visibleStudents = [
    ...realEnrollments,
    ...(isDemoUser(currentUser)
      ? sampleEnrolledStudents
        .filter((sample) => !realEnrollments.some((row) => row.id === sample.id))
        .map((s) => ({
          ...s,
          batchId: '',
          canRemove: false,
          accuracyValue: Number.parseInt(String(s.accuracy), 10) || null,
          status: 'Showcase',
          enrolledTs: '',
          testsValue: typeof s.testsTaken === 'number' ? s.testsTaken : null,
          lastActiveTs: '',
        }))
      : []),
  ];

  // Search + paging over the roster (a real institution can have thousands of
  // rows; rendering them all in one table made the tab unusable).
  const query = studentQuery.trim().toLowerCase();
  const filteredStudents = visibleStudents.filter((s) => {
    // Batch filter comes from the batch card's "Roster" button (M7). Real rows
    // carry `batchId`; the seeded showcase rows only know the batch name.
    if (rosterBatchFilter) {
      const batchName =
        institution.batches.find((b) => b.id === rosterBatchFilter)?.name || '';
      const inBatch =
        (s.batchId || '') === rosterBatchFilter ||
        (!s.batchId && String(s.batch) === batchName);
      if (!inBatch) return false;
    }
    if (!query) return true;
    return (
      s.name.toLowerCase().includes(query) ||
      String(s.id).toLowerCase().includes(query) ||
      String(s.batch).toLowerCase().includes(query)
    );
  });
  const sortedStudents = [...filteredStudents].sort((a, b) => {
    const dir = rosterSort.dir === 'asc' ? 1 : -1;
    const av = sortValue(a as unknown as Record<string, unknown>, rosterSort.key);
    const bv = sortValue(b as unknown as Record<string, unknown>, rosterSort.key);
    // Rows with no value ("—") always sink to the bottom, whichever way the
    // column is sorted — otherwise the empty half of the roster came first.
    if (av === null || av === '' ) return 1;
    if (bv === null || bv === '') return -1;
    if (typeof av === 'number' && typeof bv === 'number') return (av - bv) * dir;
    return String(av).localeCompare(String(bv)) * dir;
  });
  const totalPages = Math.max(1, Math.ceil(sortedStudents.length / ROSTER_PAGE_SIZE));
  const safePage = Math.min(rosterPage, totalPages - 1);
  const pageStudents = sortedStudents.slice(safePage * ROSTER_PAGE_SIZE, safePage * ROSTER_PAGE_SIZE + ROSTER_PAGE_SIZE);

  // A batch may only be deleted once it is empty — deleting one that still
  // holds students would orphan every roster row pointing at it.
  const batchStudentCount = (batchId: string) =>
    (institution.enrolledStudents || []).filter((r) => r.batchId === batchId).length;

  // Attempt rows only carry the student's code, so scope the tests tab by the
  // codes it is allowed to count:
  //   • a roster row's "View tests" → that one student (M4);
  //   • a batch card's "Report"     → every student in that batch (M7);
  //   • otherwise                   → the whole campus (no filter).
  const scopedStudentCodes: Set<string> | null = reportStudentId
    ? new Set([reportStudentId.trim().toUpperCase()])
    : reportBatchId
      ? new Set(
          (institution.enrolledStudents || [])
            .filter((r) => r.batchId === reportBatchId)
            .map((r) => (r.studentId || '').toUpperCase())
        )
      : null;
  const scopedStudentName =
    reportStudentId
      ? (institution.enrolledStudents || []).find(
          (r) => (r.studentId || '').toUpperCase() === reportStudentId.toUpperCase()
        )?.studentName || reportStudentId
      : null;
  /**
   * The count a batch card should show. `batch.studentCount` is maintained by
   * hand and drifts the moment a roster row is written any other way, so the
   * real roster wins; only the demo seed (which has no roster rows) keeps its
   * showcase number.
   */
  const displayBatchCount = (batch: (typeof institution.batches)[number]): number => {
    const derived = batchStudentCount(batch.id);
    if (isDemoUser(currentUser)) return derived > 0 ? derived : batch.studentCount || 0;
    return derived;
  };

  /** Batches a test is currently assigned to. */
  const batchesForTest = (testId: string) =>
    institution.batches.filter((b) => (b.assignedTests || []).includes(testId));

  // --- Campus overview numbers ---------------------------------------------
  // Every figure here is derived from state that actually exists: nothing is a
  // plausible-looking constant, and anything unknown renders as "—".
  const rosterCodes = new Set(
    (institution.enrolledStudents || []).map((r) => (r.studentId || '').toUpperCase())
  );
  const campusAttempts = (testAttempts || []).filter((a) => {
    // Demo sessions have no verified roster, so their seeded attempts stand in.
    if (isDemoUser(currentUser)) return true;
    return rosterCodes.has((a.userSchoolConnectId || '').toUpperCase());
  });
  const attemptedQ = campusAttempts.reduce((s, a) => s + (a.attemptedQuestions || 0), 0);
  const correctQ = campusAttempts.reduce((s, a) => s + (a.correctAnswers || 0), 0);
  const campusAccuracy = attemptedQ > 0 ? `${Math.round((correctQ / attemptedQ) * 100)}%` : '—';
  const activeAspirants = new Set(
    campusAttempts.map((a) => (a.userSchoolConnectId || a.userName || '').toUpperCase())
  ).size;
  // Enrolled students who have not sat a single test yet.
  const noActivity = realEnrollments.filter((s) => {
    const code = String(s.id).toUpperCase();
    return !campusAttempts.some((a) => (a.userSchoolConnectId || '').toUpperCase() === code);
  });

  /** Two-letter monogram used when a faculty member has no avatar. */
  const initialsOf = (name: string) =>
    (name || '?')
      .split(/\s+/)
      .filter(Boolean)
      .map((w) => w[0])
      .join('')
      .slice(0, 2)
      .toUpperCase();

  // Headline count: demo keeps the seeded 480-student showcase; real admins
  // see their true roster size instead of a fake baseline.
  const rosterCount = isDemoUser(currentUser) ? institution.totalStudents : realEnrollments.length;
  // Real faculty rows come from actual onboarding (this admin's own data); the
  // seeded showcase profiles are dev/demo-only content on top.
  // The faculty tab: the real rows (the hired teachers AND the owner, when
  // they teach — a one-person tuition is not "0 teachers").
  const realFaculty = facultyRoster.map((r) => ({
    id: r.id,
    name: r.name,
    subject: r.subject,
    qualifications: r.qualifications,
    experience: r.experience,
    rating: '—' as string | number,
    reviews: 0,
    // No external avatar service: a blocked/offline network rendered a broken
    // image for every faculty member, so the fallback is drawn locally.
    avatar: r.avatar || '',
    specialty: r.specialty,
    isReal: r.isReal,
    isOwner: r.isOwner,
  }));
  const visibleFaculty = [
    ...realFaculty,
    ...(isDemoUser(currentUser)
      ? facultyProfiles
        .filter((profile) => !realFaculty.some((row) => row.id === profile.id))
        .map((f) => ({ ...f, isReal: false }))
      : []),
  ];
  const pendingJoinRequests = (institution.joinRequests || []).filter((request) => request.status === 'pending');
  const firstName = (currentUser.name || 'there').trim().split(/\s+/)[0] || 'there';
  const listingStatus = institution.listingStatus || 'off';
  const listingLabel = listingStatus === 'approved'
    ? 'Public profile is live'
    : listingStatus === 'pending'
      ? 'Profile awaiting review'
      : listingStatus === 'rejected'
        ? 'Profile needs an update'
        : 'Profile is private';
  const dashboardMetrics = [
    { label: 'Students enrolled', value: rosterCount.toLocaleString('en-IN'), detail: 'On your roster', icon: Users, tone: 'blue' },
    { label: 'Active batches', value: String(institution.batches.length), detail: 'Learning groups', icon: Building2, tone: 'amber' },
    { label: 'Faculty members', value: String(visibleFaculty.length), detail: 'On your team', icon: GraduationCap, tone: 'violet' },
    { label: 'Published tests', value: String(tests.length), detail: `${campusAttempts.length} attempts recorded`, icon: Award, tone: 'blue' },
    { label: 'Campus accuracy', value: campusAccuracy, detail: `${activeAspirants} learner${activeAspirants === 1 ? '' : 's'} with attempts`, icon: BarChart3, tone: 'emerald' },
  ];
  const batchFormVisible = showCreateBatch && (activeTab === 'overview' || activeTab === 'batches');
  /**
   * THE TABS FOLLOW THE DESIGNATION.
   *
   * A coordinator runs batches, students and tests — they are not shown the
   * faculty roster, the public listing or the audit log, because they may not
   * open them, and a visible-but-dead tab is worse than an absent one. The
   * same rule the sidebar follows.
   */
  const allInstitutionSections: Array<{ id: InstitutionTab; label: string; icon: React.ElementType; cap: CampusCap | null }> = [
    { id: 'overview', label: 'Campus Overview', icon: Building2, cap: null },
    { id: 'batches', label: `Active Batches (${institution.batches.length})`, icon: Building2, cap: 'C1' },
    { id: 'students', label: `Enrolled Students (${rosterCount}) · Requests (${pendingJoinRequests.length})`, icon: Users, cap: 'C2' },
    { id: 'faculty', label: `Showcase Faculty (${visibleFaculty.length})`, icon: GraduationCap, cap: 'C4' },
    { id: 'tests', label: 'Institute CBT Exams & Ranks', icon: Award, cap: 'C3' },
    { id: 'public-profile', label: 'Public Profile', icon: Globe, cap: 'C5' },
    { id: 'join-requests', label: `Join Requests (${pendingJoinRequests.length})`, icon: UserPlus, cap: 'C5' },
    { id: 'settings', label: 'Exams & Classes', icon: Settings, cap: 'C6' },
    { id: 'audit', label: 'Activity Log', icon: History, cap: 'C6' },
  ];
  const institutionSections = useMemo(
    () => allInstitutionSections.filter((section) => !section.cap || hasCampusCap(currentUser, section.cap)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [currentUser.role, currentUser.instituteDesignation, institution.batches.length, visibleFaculty.length, rosterCount, pendingJoinRequests.length]
  );
  // A deep link (or a designation change) can leave the console on a tab this
  // account may not open — fall back to the overview rather than render a
  // screen the guard would bounce.
  useEffect(() => {
    if (institutionSections.some((section) => section.id === activeTab)) return;
    setActiveTab('overview');
  }, [institutionSections, activeTab]);
  const sectionPageTitles: Record<InstitutionTab, string> = {
    overview: 'Campus dashboard',
    batches: 'Manage batches',
    students: 'Student roster',
    faculty: 'Faculty & team',
    tests: 'Tests & performance',
    settings: 'Exams & classes',
    audit: 'Activity log',
    'public-profile': 'Public profile',
    'join-requests': 'Join requests',
  };

  return (
    <PageLoadFade>
    <div className="space-y-6 max-w-7xl mx-auto pb-10">
      {/* Demo/sample data is disclosed; real accounts are never shown seeded metrics. */}
      {isDemoUser(currentUser) ? (
        <div className="flex items-start gap-3 rounded-xl border border-amber-500/25 bg-amber-500/5 px-4 py-3 text-sm">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" aria-hidden="true" />
          <p className="min-w-0 text-xs leading-relaxed text-amber-100/90">
            <strong className="font-semibold text-amber-200">Demo campus.</strong>{' '}
            The connected sample includes {institution.totalStudents} students and {institution.totalTeachers} faculty members. Your own institution will show only its real data.
          </p>
        </div>
      ) : realEnrollments.length === 0 && institution.batches.length === 0 ? (
        <div className="flex items-start gap-3 rounded-xl border border-blue-500/25 bg-blue-500/5 px-4 py-3 text-sm">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-blue-400" aria-hidden="true" />
          <p className="min-w-0 text-xs leading-relaxed text-blue-100/90">
            <strong className="font-semibold text-blue-200">Your campus is ready to set up.</strong>{' '}
            Create a batch first, then invite students with their School-Connect ID. Only verified activity is included in these numbers.
          </p>
        </div>
      ) : null}

      {/* Campus identity and the two most common actions. */}
      <section className="relative isolate overflow-hidden rounded-3xl border border-amber-500/20 bg-gradient-to-br from-slate-900 via-slate-900 to-amber-950/40 p-5 shadow-lg sm:p-7">
        <div className="relative grid min-w-0 gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(250px,0.72fr)] lg:items-center">
          <div className="flex min-w-0 items-start gap-4 sm:gap-5">
            <div className="grid h-14 w-14 shrink-0 place-items-center overflow-hidden rounded-2xl border border-amber-400/30 bg-slate-800/90 p-1 sm:h-16 sm:w-16">
              {avatarSrc(institution.logo) ? (
                <img src={avatarSrc(institution.logo)} alt={`${institution.name} logo`} className="h-full w-full rounded-xl object-cover" />
              ) : (
                <Building2 className="h-7 w-7 text-amber-300" aria-hidden="true" />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full border border-amber-400/25 bg-amber-400/10 px-2.5 py-1 text-xs font-semibold text-amber-200">
                  {institution.type || 'Institution'}
                </span>
                {institution.schoolConnectId && (
                  <span className="max-w-full break-all rounded-full border border-slate-700/80 bg-slate-950/30 px-2.5 py-1 font-mono text-xs text-slate-300">
                    {institution.schoolConnectId}
                  </span>
                )}
              </div>
              <p className="mt-4 text-xs font-semibold text-amber-200/80">Welcome back, {firstName}</p>
              <h1 className="mt-1 break-words text-2xl font-black tracking-tight text-white sm:text-3xl">{sectionPageTitles[activeTab]}</h1>
              <p className="mt-2 max-w-2xl break-words text-sm leading-relaxed text-slate-300">
                {institution.name || 'Your institution'}{' • '}{institution.city || 'Location not set'}{' • Estd. '}{institution.establishedYear || '—'}{' • '}{rosterCount.toLocaleString('en-IN')} Enrolled Students. Manage your batches, people and learning activity from one place.
              </p>
              <div className="mt-5 flex flex-wrap gap-2">
                <Button
                  variant="primary"
                  onClick={() => {
                    if (activeTab !== 'overview' && activeTab !== 'batches') {
                      setActiveTab('batches');
                      setShowCreateBatch(true);
                    } else {
                      setShowCreateBatch((value) => !value);
                    }
                  }}
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  {batchFormVisible ? 'Close batch form' : 'Create New Batch'}
                </Button>
                <Button variant="secondary" onClick={() => setActiveTab('students')}>
                  <Users className="h-4 w-4" aria-hidden="true" />
                  Manage students
                </Button>
              </div>
              {/* A founder (an admin who also teaches) has a SECOND portal —
                  their teaching desk, where the papers and doubts live. The
                  switch renders nothing for a plain admin. */}
              <div className="mt-4">
                <PortalSwitcher active="campus" />
              </div>
            </div>
          </div>

          <div className="grid min-w-0 gap-3 sm:grid-cols-2 lg:grid-cols-1">
            <div className="min-w-0 rounded-2xl border border-slate-700/70 bg-slate-950/45 p-4">
              <div className="flex min-w-0 items-start gap-3">
                <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl border ${listingStatus === 'approved' ? 'border-emerald-400/20 bg-emerald-400/10 text-emerald-300' : listingStatus === 'pending' ? 'border-amber-400/20 bg-amber-400/10 text-amber-300' : 'border-slate-700 bg-slate-800 text-slate-300'}`}>
                  <Globe className="h-5 w-5" aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold text-slate-400">Directory listing</p>
                  <p className="mt-1 break-words text-sm font-bold text-white">{listingLabel}</p>
                </div>
              </div>
              <Button variant="ghost" className="mt-3" onClick={() => setActiveTab('public-profile')}>
                Manage public profile <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Button>
            </div>
            <div className="min-w-0 rounded-2xl border border-slate-700/70 bg-slate-950/45 p-4">
              <div className="flex min-w-0 items-start gap-3">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-blue-400/20 bg-blue-400/10 text-blue-300">
                  <UserPlus className="h-5 w-5" aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold text-slate-400">Join requests</p>
                  <p className="mt-1 text-sm font-bold text-white">
                    {pendingJoinRequests.length ? `${pendingJoinRequests.length} waiting for review` : 'You’re all caught up'}
                  </p>
                </div>
              </div>
              <Button variant="ghost" className="mt-3" onClick={() => setActiveTab('join-requests')}>
                Review requests <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Button>
            </div>
          </div>
        </div>
      </section>

      {/* Create-batch form stays on the dashboard when launched as a quick action. */}
      {showCreateBatch && (activeTab === 'overview' || activeTab === 'batches') && (
        <form onSubmit={handleCreateBatch} className="space-y-4 rounded-2xl border border-slate-700 bg-slate-900 p-4 sm:p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-white">Create a batch</h2>
              <p className="mt-1 text-xs text-slate-400">Set up a learning group and optionally assign a faculty member.</p>
            </div>
            <Button variant="secondary" type="button" onClick={() => setShowCreateBatch(false)}>Cancel</Button>
          </div>
          <div className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label htmlFor="ib-batch-name" className="mb-1 block text-xs font-medium text-slate-300">Batch name</label>
              <input
                id="ib-batch-name"
                type="text"
                value={batchName}
                onChange={(e) => setBatchName(e.target.value)}
                placeholder="e.g. JEE 2027 Target 99+ Alpha"
                maxLength={BATCH_NAME_MAX}
                className="w-full min-w-0 rounded-lg border border-slate-700 bg-slate-800 px-3 py-2.5 text-sm text-white placeholder-slate-500 focus:border-amber-500 focus:outline-none"
                required
              />
            </div>
            <div>
              <label htmlFor="ib-batch-exam" className="mb-1 block text-xs font-medium text-slate-300">Target exam</label>
              <select id="ib-batch-exam" value={batchExam} onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setBatchExam(e.target.value as typeof batchExam)} className="w-full min-w-0 rounded-lg border border-slate-700 bg-slate-800 px-3 py-2.5 text-sm text-slate-200">
                <option>JEE Main</option>
                <option>JEE Advanced</option>
                <option>NEET UG</option>
                <option>CBSE Class 12</option>
              </select>
            </div>
            <div>
              <label htmlFor="ib-batch-class" className="mb-1 block text-xs font-medium text-slate-300">Class</label>
              <input id="ib-batch-class" type="text" maxLength={40} value={batchClass} onChange={(e) => setBatchClass(e.target.value)} className="w-full min-w-0 rounded-lg border border-slate-700 bg-slate-800 px-3 py-2.5 text-sm text-white focus:border-amber-500 focus:outline-none" />
            </div>
            <div>
              <label htmlFor="ib-batch-schedule" className="mb-1 block text-xs font-medium text-slate-300">Schedule</label>
              <input id="ib-batch-schedule" type="text" maxLength={80} value={batchSchedule} onChange={(e) => setBatchSchedule(e.target.value)} className="w-full min-w-0 rounded-lg border border-slate-700 bg-slate-800 px-3 py-2.5 text-sm text-white focus:border-amber-500 focus:outline-none" />
            </div>
            <div>
              <label htmlFor="ib-batch-teacher" className="mb-1 block text-xs font-medium text-slate-300">Class teacher</label>
              <select id="ib-batch-teacher" value={batchTeacherId} onChange={(e) => setBatchTeacherId(e.target.value)} className="w-full min-w-0 rounded-lg border border-slate-700 bg-slate-800 px-3 py-2.5 text-sm text-slate-200">
                <option value="">— Unassigned —</option>
                {facultyPickerOptions.map((f) => (
                  <option key={f.id} value={f.id}>{f.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="ib-batch-fees" className="mb-1 block text-xs font-medium text-slate-300">Fees (optional, public)</label>
              <input id="ib-batch-fees" type="text" maxLength={24} value={batchFees} onChange={(e) => setBatchFees(e.target.value)} placeholder="e.g. ₹4500/mo" className="w-full min-w-0 rounded-lg border border-slate-700 bg-slate-800 px-3 py-2.5 text-sm text-white placeholder-slate-500 focus:border-amber-500 focus:outline-none" />
            </div>
            <div>
              <label htmlFor="ib-batch-seats" className="mb-1 block text-xs font-medium text-slate-300">Total seats (optional, public)</label>
              <input id="ib-batch-seats" type="text" inputMode="numeric" maxLength={4} value={batchSeats} onChange={(e) => setBatchSeats(e.target.value.replace(/\D/g, ''))} placeholder="e.g. 40" className="w-full min-w-0 rounded-lg border border-slate-700 bg-slate-800 px-3 py-2.5 text-sm text-white placeholder-slate-500 focus:border-amber-500 focus:outline-none" />
            </div>
          </div>
          <Button variant="primary" type="submit">Create Batch</Button>
        </form>
      )}

      {batchMsg && (
        <div role="status" className="flex min-w-0 items-start gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm text-emerald-200">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span className="min-w-0 break-words">{batchMsg}</span>
        </div>
      )}

      {/* Quick invite on the overview and the roster: consent still belongs to the student. */}
      {(activeTab === 'overview' || activeTab === 'students') && (
        <section className="grid min-w-0 gap-4 rounded-2xl border border-slate-800 bg-slate-900/75 p-4 sm:p-5 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:items-center">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-blue-500/10 text-blue-300">
                <UserPlus className="h-4 w-4" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <h2 className="text-sm font-bold text-white">Invite a student</h2>
                <p className="text-xs text-slate-400">They join only after approving your invite.</p>
              </div>
            </div>
          </div>
          {institution.batches.length === 0 ? (
            <div className="flex min-w-0 flex-wrap items-center gap-3">
              <p className="min-w-0 flex-1 text-xs text-amber-200">Create a batch first; every student invite is linked to a batch.</p>
              <Button variant="primary" className="shrink-0" onClick={() => { setActiveTab('batches'); setShowCreateBatch(true); }}>
                <Plus className="h-4 w-4" aria-hidden="true" /> Create a batch
              </Button>
            </div>
          ) : (
            <form onSubmit={handleEnrollStudent} className="grid min-w-0 grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]">
              <input
                id="ib-student-id"
                type="text"
                aria-label="Student School-Connect ID"
                placeholder="Student ID (e.g. SC-STU-4821)"
                maxLength={24}
                value={studentIdInput}
                onChange={(e) => setStudentIdInput(e.target.value)}
                className="w-full min-w-0 rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm font-mono uppercase text-white placeholder-slate-500 focus:border-blue-500 focus:outline-none"
              />
              <select
                id="ib-enrol-batch"
                value={effectiveBatch}
                onChange={(e) => setSelectedBatch(e.target.value)}
                aria-label="Batch to enrol into"
                className="w-full min-w-0 rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-slate-200"
              >
                {institution.batches.map((b) => (
                  <option key={b.id} value={b.id}>{b.name}</option>
                ))}
              </select>
              <Button variant="primary" className="w-full shrink-0 sm:col-span-2 xl:col-span-1" type="submit" disabled={isEnrolling}>
                {isEnrolling ? 'Verifying…' : 'Send Invite'}
              </Button>
            </form>
          )}
          {enrollMsg && (
            <p role="status" className={`lg:col-span-2 flex min-w-0 items-start gap-2 text-xs ${enrollMsg.ok ? 'text-emerald-300' : 'text-rose-300'}`}>
              {enrollMsg.ok ? <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" /> : <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />}
              <span className="min-w-0 break-words">{enrollMsg.text}</span>
            </p>
          )}
        </section>
      )}

      <nav aria-label="Campus management sections" className="rounded-2xl border border-slate-800 bg-slate-900/60 p-3 sm:p-4">
        <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-white">Workspace</h2>
            <p className="mt-0.5 text-xs text-slate-400">Choose an area to manage your campus.</p>
          </div>
          <span className="text-xs text-slate-500">{institutionSections.find((section) => section.id === activeTab)?.label.split(' (')[0]}</span>
        </div>
        <div className="grid min-w-0 grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
          {institutionSections.map((section) => {
            const Icon = section.icon;
            const selected = activeTab === section.id;
            return (
              <Button
                key={section.id}
                variant={selected ? 'primary' : 'secondary'}
                fullWidth
                align="left"
                wrap
                aria-pressed={selected}
                onClick={() => setActiveTab(section.id)}
                className="h-full min-w-0 gap-2 text-left"
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="min-w-0 flex-1">{section.label}</span>
              </Button>
            );
          })}
        </div>
      </nav>

      {/* Tab: Institute Discovery — public listing curator */}
      {activeTab === 'public-profile' && <PublicProfilePanel />}

      {/* Tab: Institute Discovery — incoming student/parent join requests */}
      {activeTab === 'join-requests' && <JoinRequestsPanel />}

      {/* Tab: Activity Log (admin audit trail) */}
      {activeTab === 'audit' && (
        <div className="space-y-3">
          <div className="flex min-w-0 flex-col justify-between gap-3 rounded-xl border border-slate-800 bg-slate-900 p-4 sm:flex-row sm:items-center sm:p-5">
            <div className="min-w-0">
              <h2 className="text-base font-bold text-white">Admin Activity Log</h2>
              <p className="break-words text-xs text-slate-400">
                Records of destructive/sensitive actions (delete test, remove item, remove exam/class). Append-only.
              </p>
            </div>
            {/* Used to call setActiveTab('audit') — a no-op once you are already
                on this tab, so the button did nothing at all. */}
            <Button variant="secondary" onClick={() => setAuditNonce((n) => n + 1)}>
              Refresh
            </Button>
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
            <StaggerList className="space-y-2">
              {auditLogs.map((entry) => (
                <StaggerItem key={entry.id} className="flex min-w-0 flex-col justify-between gap-2 rounded-xl border border-slate-800 bg-slate-900 p-3 text-xs sm:flex-row sm:items-start sm:gap-3">
                  <div className="min-w-0">
                    <span className="font-bold text-white">{entry.action || 'action'}</span>
                    <span className="text-slate-400"> on {entry.targetTable} → {entry.targetId}</span>
                    {typeof (entry.afterData as { detail?: unknown } | undefined)?.detail === 'string' && (
                      <p className="mt-1 text-slate-300">
                        {(entry.afterData as { detail: string }).detail}
                      </p>
                    )}
                  </div>
                    <div className="max-w-full break-words font-mono text-slate-500 sm:shrink-0 sm:text-right">
                      {entry.actorRole || '?'} · {entry.createdAt ? new Date(entry.createdAt).toLocaleString() : ''}
                    </div>
                </StaggerItem>
              ))}
            </StaggerList>
          )}
        </div>
      )}

      {/* Tab: Campus Overview — the institution home dashboard. */}
      {activeTab === 'overview' && (
        <div className="space-y-5">
          <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4 sm:p-5">
            <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
              <div>
                <h2 className="flex items-center gap-2 text-base font-bold text-white">
                  <Building2 className="h-4 w-4 text-amber-300" aria-hidden="true" />
                  Campus at a glance
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-slate-400">
                  A live summary from your institution’s roster and recorded learning activity.
                </p>
              </div>
              <span className="text-xs text-slate-500">Updated from your campus data</span>
            </div>

            <StaggerList className="grid min-w-0 grid-cols-2 gap-3 sm:grid-cols-3 2xl:grid-cols-5">
              {dashboardMetrics.map((metric) => {
                const Icon = metric.icon;
                const toneClass = metric.tone === 'amber'
                  ? 'border-amber-500/20 bg-amber-500/10 text-amber-300'
                  : metric.tone === 'violet'
                    ? 'border-violet-500/20 bg-violet-500/10 text-violet-300'
                    : metric.tone === 'emerald'
                      ? 'border-emerald-500/20 bg-emerald-500/10 text-emerald-300'
                      : 'border-blue-500/20 bg-blue-500/10 text-blue-300';
                return (
                  <StaggerItem key={metric.label}>
                    <AnimatedCard className="h-full min-w-0 rounded-xl border border-slate-800 bg-slate-950/40 p-3.5 sm:p-4">
                      <div className="flex min-w-0 items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="break-words text-xs font-medium text-slate-400">{metric.label}</p>
                          <p className="mt-2 break-words text-2xl font-black tracking-tight text-white">{metric.value}</p>
                        </div>
                        <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl border ${toneClass}`}>
                          <Icon className="h-4 w-4" aria-hidden="true" />
                        </span>
                      </div>
                      <p className="mt-2 break-words text-xs text-slate-500">{metric.detail}</p>
                    </AnimatedCard>
                  </StaggerItem>
                );
              })}
            </StaggerList>
          </section>

          <div className="grid min-w-0 gap-4 xl:grid-cols-[minmax(0,1.35fr)_minmax(270px,0.85fr)]">
            <section className="min-w-0 rounded-2xl border border-slate-800 bg-slate-900/70 p-4 sm:p-5">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-bold text-white">Your batches</h2>
                  <p className="mt-1 text-xs text-slate-400">A quick look at each learning group.</p>
                </div>
                <Button variant="ghost" onClick={() => setActiveTab('batches')}>
                  All batches <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Button>
              </div>

              {institution.batches.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-700 bg-slate-950/30 px-4 py-7 text-center">
                  <Building2 className="mx-auto h-8 w-8 text-slate-500" aria-hidden="true" />
                  <p className="mt-2 text-sm font-semibold text-white">No batches yet</p>
                  <p className="mx-auto mt-1 max-w-sm text-xs leading-relaxed text-slate-400">Create a batch to organise students, assign faculty and publish tests.</p>
                  <Button variant="primary" className="mt-4" onClick={() => setShowCreateBatch(true)}>
                    <Plus className="h-4 w-4" aria-hidden="true" /> Create your first batch
                  </Button>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {institution.batches.slice(0, 3).map((batch) => {
                    const learnerCount = displayBatchCount(batch);
                    return (
                      <article key={batch.id} className="grid min-w-0 gap-3 rounded-xl border border-slate-800 bg-slate-950/35 p-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center sm:p-4">
                        <div className="min-w-0">
                          <div className="flex min-w-0 flex-wrap items-center gap-2">
                            <h3 className="min-w-0 break-words text-sm font-bold text-white">{batch.name}</h3>
                            <span className="max-w-full break-words rounded-full border border-blue-500/20 bg-blue-500/10 px-2 py-0.5 text-xs font-semibold text-blue-200">{batch.targetExam}</span>
                          </div>
                          <p className="mt-1 break-words text-xs text-slate-400">
                            {batch.standardClass || 'Class not set'} · {batch.schedule || 'Schedule not set'}
                          </p>
                          <p className="mt-1 break-words text-xs text-slate-500">
                            Faculty: {batch.teacherName || 'Not assigned'} · {(batch.assignedTests || []).length} test{(batch.assignedTests || []).length === 1 ? '' : 's'} assigned
                          </p>
                        </div>
                        <div className="flex min-w-0 flex-wrap items-center gap-2 sm:justify-end">
                          <span className="rounded-lg bg-slate-800 px-2.5 py-1.5 text-xs font-semibold text-slate-200">
                            {learnerCount} student{learnerCount === 1 ? '' : 's'}
                          </span>
                          <Button variant="secondary" onClick={() => openRoster(batch.id)} aria-label={`Open roster for ${batch.name}`}>
                            View roster
                          </Button>
                        </div>
                      </article>
                    );
                  })}
                  {institution.batches.length > 3 && (
                    <p className="pt-1 text-center text-xs text-slate-500">
                      Showing 3 of {institution.batches.length} batches. Use “All batches” to see the rest.
                    </p>
                  )}
                </div>
              )}
            </section>

            <section className="min-w-0 rounded-2xl border border-slate-800 bg-slate-900/70 p-4 sm:p-5">
              <div className="mb-4">
                <h2 className="text-base font-bold text-white">Needs attention</h2>
                <p className="mt-1 text-xs text-slate-400">Small follow-ups to keep your campus moving.</p>
              </div>

              <div className="space-y-3">
                <div className={`rounded-xl border p-3 ${pendingJoinRequests.length ? 'border-amber-500/25 bg-amber-500/5' : 'border-emerald-500/20 bg-emerald-500/5'}`}>
                  <div className="flex min-w-0 items-start gap-2.5">
                    <UserPlus className={`mt-0.5 h-4 w-4 shrink-0 ${pendingJoinRequests.length ? 'text-amber-300' : 'text-emerald-300'}`} aria-hidden="true" />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-semibold text-white">Student join requests</p>
                      <p className="mt-1 break-words text-xs text-slate-400">
                        {pendingJoinRequests.length ? `${pendingJoinRequests.length} request${pendingJoinRequests.length === 1 ? '' : 's'} need your review.` : 'No requests waiting for review.'}
                      </p>
                    </div>
                  </div>
                  <Button variant="ghost" className="mt-2" onClick={() => setActiveTab('join-requests')}>
                    Review requests <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Button>
                </div>

                <div className="rounded-xl border border-slate-800 bg-slate-950/35 p-3">
                  <div className="flex min-w-0 items-start gap-2.5">
                    <Award className="mt-0.5 h-4 w-4 shrink-0 text-blue-300" aria-hidden="true" />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-semibold text-white">Test activity</p>
                      {realEnrollments.length === 0 ? (
                        <p className="mt-1 text-xs leading-relaxed text-slate-400">No verified students yet. Invite a student to see their test activity here.</p>
                      ) : noActivity.length === 0 ? (
                        <p className="mt-1 text-xs text-emerald-300">Every enrolled student has at least one recorded attempt.</p>
                      ) : (
                        <p className="mt-1 text-xs leading-relaxed text-slate-400">
                          {noActivity.length} enrolled student{noActivity.length === 1 ? '' : 's'} {noActivity.length === 1 ? 'has' : 'have'} no test attempts yet.
                        </p>
                      )}
                    </div>
                  </div>
                  {noActivity.length > 0 && (
                    <ul className="mt-3 space-y-2 border-t border-slate-800 pt-3">
                      {noActivity.slice(0, 4).map((student) => (
                        <li key={student.id} className="flex min-w-0 items-start justify-between gap-2 text-xs">
                          <span className="min-w-0 break-words text-slate-200">
                            {student.name}
                            <span className="mt-0.5 block break-all font-mono text-xs text-slate-500">{student.id}</span>
                          </span>
                          <span className="max-w-[45%] shrink-0 break-words text-right text-xs text-slate-500">{student.batch}</span>
                        </li>
                      ))}
                      {noActivity.length > 4 && <li className="text-xs text-slate-500">And {noActivity.length - 4} more</li>}
                    </ul>
                  )}
                  <Button variant="ghost" className="mt-2" onClick={() => setActiveTab('students')}>
                    Open student roster <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Button>
                </div>
              </div>
            </section>
          </div>
        </div>
      )}

      {/* Tab: Manage Exams & Classes & Bulk Upload Studio */}
      {activeTab === 'settings' && (
        <div className="space-y-8">
          <ExamClassManager />
          {/* Curriculum authoring: the admin portal could configure which
              classes/exams EXIST but had no way to publish a syllabus for
              them — the tracker shows admins a privacy notice instead. */}
          <div className="pt-6 border-t border-slate-800">
            <SyllabusStudio />
          </div>
          <div className="pt-6 border-t border-slate-800">
            <BulkContentUpload />
          </div>
        </div>
      )}

      {/* Tab: Institute Tests & Ranks */}
      {activeTab === 'tests' && (
        <div className="space-y-4">
          <div className="flex min-w-0 flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <h2 className="flex min-w-0 items-start gap-2 break-words text-sm font-bold uppercase tracking-wide text-white">
              <Award className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
              <span className="min-w-0 break-words">Institutional Mock Test Series & Batch Leaderboard</span>
            </h2>
            {/* Honest label: this opens the Test Series, where institute CBT
                tests are authored. It used to read "+ Schedule Institute Test"
                and then dump the admin on a platform-wide screen with no way
                back to the campus report. */}
            {seesClassroomTests(currentUser) && (
              <Button variant="primary" onClick={() => setCurrentView('test-series')} title="Opens the Test Series — publish the test there and it appears in this campus report">
                + Open Test Series
              </Button>
            )}
          </div>

          {/* Ready-made papers (official JEE Main PYQs with solutions, NEET
              practice sets) — installs once for the whole platform. */}
          <QuestionBankManager />

          {pendingDeleteTest && (
            <div className="flex min-w-0 flex-col justify-between gap-3 rounded-xl border border-rose-500/40 bg-rose-950/40 p-3.5 sm:flex-row sm:items-center">
              <p className="min-w-0 break-words text-xs text-rose-300">
                Remove “{tests.find((t) => t.id === pendingDeleteTest)?.title}” from the catalog? Recorded attempts stay in the audit log.
              </p>
              <div className="flex flex-wrap gap-2 sm:shrink-0">
                <Button variant="danger" onClick={() => confirmDeleteTest(pendingDeleteTest)}>
                  Yes, delete
                </Button>
                <Button variant="secondary" onClick={() => setPendingDeleteTest(null)}>
                  Cancel
                </Button>
              </div>
            </div>
          )}

          {/* Batch scope (M7): a batch card's Report / Assign buttons land
              here, and the numbers below follow the batch they picked. */}
          {(reportBatchId || assignBatchId || reportStudentId) && (
            <div className="p-3 rounded-xl bg-blue-950/40 border border-blue-500/40 flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs text-blue-200">
                {assignBatchId ? (
                  <>
                    Assigning to <strong>{institution.batches.find((b) => b.id === assignBatchId)?.name}</strong> —
                    press <em>Assign</em> on a test card to add or remove it for this batch.
                  </>
                ) : reportStudentId ? (
                  <>
                    Showing <strong>{scopedStudentName}</strong> ({reportStudentId}) only — every number below is
                    this student’s own attempts.
                  </>
                ) : (
                  <>
                    Showing <strong>{institution.batches.find((b) => b.id === reportBatchId)?.name}</strong> only
                    {' '}({batchStudentCount(reportBatchId || '')} enrolled student
                    {batchStudentCount(reportBatchId || '') === 1 ? '' : 's'}).
                  </>
                )}
              </p>
              <Button variant="secondary" type="button" onClick={() => { setReportBatchId(null); setAssignBatchId(null); setReportStudentId(null); }}>
                {assignBatchId ? 'Done' : 'Clear filter'}
              </Button>
            </div>
          )}

          {testMsg && (
            <p className={`text-xs font-medium ${testMsg.ok ? 'text-emerald-300' : 'text-rose-300'}`}>{testMsg.text}</p>
          )}

          {tests.length === 0 ? (
            <div className="p-8 text-center bg-slate-900 border border-slate-800 rounded-xl space-y-2">
              <Award className="w-8 h-8 text-slate-500 mx-auto" />
              <p className="text-sm font-bold text-white">No institute tests yet</p>
              <p className="text-xs text-slate-400">Schedule one from the Test Series — stats here are computed from real student attempts.</p>
            </div>
          ) : (
          <StaggerList className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {tests.map((t) => {
              // Real per-test stats from recorded attempts (never placeholders).
              // When a batch Report is open the rows are limited to the students
              // enrolled in that batch (M7) — otherwise this is campus-wide.
              const rows = (testAttempts || []).filter((a) => {
                if (a.testId !== t.id) return false;
                if (!scopedStudentCodes) return true;
                return scopedStudentCodes.has(
                  (a.userSchoolConnectId || a.userId || '').toUpperCase()
                );
              });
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
                <div className="flex min-w-0 flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <span className="max-w-full break-words rounded border border-blue-500/30 bg-blue-500/20 px-2 py-0.5 text-xs font-semibold text-blue-300">
                      {t.targetExam} • {t.testType}
                    </span>
                    <h3 className="mt-1.5 break-words text-sm font-bold text-white">{t.title}</h3>
                  </div>
                  <div className="flex min-w-0 flex-wrap items-start gap-2">
                    <span className="break-words text-xs font-mono text-slate-400">Duration: {t.durationMinutes} mins</span>
                    <Button variant="danger" onClick={() => setPendingDeleteTest(t.id)} title="Remove this test from the institutional catalog">
                      Delete
                    </Button>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2 py-2 border-y border-slate-800 text-xs">
                  <div>
                    <span className="text-slate-400 block text-xs">Appeared</span>
                    <strong className="text-white">{rows.length} Aspirant{rows.length === 1 ? '' : 's'}</strong>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-xs">Campus Avg</span>
                    <strong className="text-emerald-400">{avg === null ? '—' : max ? `${avg} / ${max}` : `${avg}`}</strong>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-xs">Campus Top Score</span>
                    <strong className="text-purple-400">{top === null ? '—' : max ? `${top} / ${max}` : `${top}`}</strong>
                  </div>
                </div>

                {leaders.length > 0 ? (
                  <div className="space-y-1 pt-1">
                    <p className="text-xs font-bold text-slate-400 uppercase tracking-wide">
                      {reportStudentId ? 'This student’s attempts' : reportBatchId ? 'Batch Top 5' : 'Campus Top 5'}
                    </p>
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
                  <p className="text-xs text-slate-500 pt-1">
                    {reportBatchId
                      ? 'No attempts from this batch for this test yet.'
                      : reportStudentId
                        ? 'This student has not attempted this test yet.'
                        : 'No attempts recorded for this test yet.'}
                  </p>
                )}

                {/* Batch assignment (M7): the batch card's "Assign CBT Test"
                    button brings the admin here with the batch in context. */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <span className="text-xs text-slate-400">
                    {batchesForTest(t.id).length > 0
                      ? `Assigned to: ${batchesForTest(t.id).map((b) => b.name).join(', ')}`
                      : 'Not assigned to any batch yet'}
                  </span>
                  {assignBatchId && (
                    <Chip selected={(institution.batches.find((b) => b.id === assignBatchId)?.assignedTests || []).includes(t.id)} type="button" onClick={() => toggleTestAssignment(assignBatchId, t.id)} aria-label={`${(institution.batches.find((b) => b.id === assignBatchId)?.assignedTests || []).includes(t.id) ? 'Unassign' : 'Assign'} test ${t.title} ${' '}${
                        institution.batches.find((b) => b.id === assignBatchId)?.name || ''
                      }`}>
                      {(institution.batches.find((b) => b.id === assignBatchId)?.assignedTests || []).includes(t.id)
                        ? 'Assigned ✓'
                        : 'Assign'}
                    </Chip>
                  )}
                </div>
              </AnimatedCard>
              </StaggerItem>
              );
            })}
          </StaggerList>
          )}
        </div>
      )}

      {/* Tab 1: Active Batches */}
      {activeTab === 'batches' && (
        <StaggerList className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {institution.batches.map((batch) => (
            <StaggerItem key={batch.id}>
            <AnimatedCard className="p-4 rounded-xl bg-slate-900 border border-slate-800 space-y-3">
              <div className="flex min-w-0 flex-wrap items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <span className="max-w-full break-words rounded border border-blue-500/30 bg-blue-500/20 px-2 py-0.5 text-xs font-semibold text-blue-300">
                    {batch.targetExam}
                  </span>
                  <h3 className="mt-1.5 break-words text-sm font-bold text-white">{batch.name}</h3>
                </div>
                <span className="break-words text-xs font-mono font-bold text-slate-400">
                  {displayBatchCount(batch)} Student{displayBatchCount(batch) === 1 ? '' : 's'}
                </span>
              </div>

              {editingBatchId === batch.id ? (
                <form
                  onSubmit={(e) => { e.preventDefault(); saveEditBatch(batch.id); }}
                  className="text-xs text-slate-300 space-y-2 pt-1 border-t border-slate-800"
                >
                  <label className="block">
                    <span className="text-slate-400">Batch name</span>
                    <input
                      type="text"
                      value={editBatchDraft.name}
                      onChange={(e) => setEditBatchDraft((d) => ({ ...d, name: e.target.value }))}
                      aria-label={`Rename batch ${batch.name}`}
                      maxLength={BATCH_NAME_MAX}
                      className="mt-0.5 w-full px-2 py-1 rounded bg-slate-800 border border-slate-700 text-white text-xs focus:outline-none focus:border-amber-500"
                    />
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <label className="block">
                      <span className="text-slate-400">Target exam</span>
                      <select
                        value={editBatchDraft.targetExam}
                        onChange={(e) =>
                          setEditBatchDraft((d) => ({
                            ...d,
                            targetExam: e.target.value as typeof editBatchDraft.targetExam,
                          }))
                        }
                        aria-label={`Target exam for batch ${batch.name}`}
                        className="mt-0.5 w-full px-2 py-1 rounded bg-slate-800 border border-slate-700 text-white text-xs"
                      >
                        <option value="JEE Main">JEE Main</option>
                        <option value="JEE Advanced">JEE Advanced</option>
                        <option value="NEET UG">NEET UG</option>
                        <option value="CBSE Class 12">CBSE Class 12</option>
                      </select>
                    </label>
                    <label className="block">
                      <span className="text-slate-400">Class</span>
                      <input
                        type="text"
                        maxLength={40} value={editBatchDraft.standardClass}
                        onChange={(e) => setEditBatchDraft((d) => ({ ...d, standardClass: e.target.value }))}
                        aria-label={`Class for batch ${batch.name}`}
                        className="mt-0.5 w-full px-2 py-1 rounded bg-slate-800 border border-slate-700 text-white text-xs"
                      />
                    </label>
                  </div>
                  <label className="block">
                    <span className="text-slate-400">Schedule</span>
                    <input
                      type="text"
                      maxLength={80} value={editBatchDraft.schedule}
                      onChange={(e) => setEditBatchDraft((d) => ({ ...d, schedule: e.target.value }))}
                      aria-label={`Schedule for batch ${batch.name}`}
                      className="mt-0.5 w-full px-2 py-1 rounded bg-slate-800 border border-slate-700 text-white text-xs"
                    />
                  </label>
                  <label className="block">
                    <span className="text-slate-400">Class teacher</span>
                    <select
                      value={editBatchDraft.teacherId}
                      onChange={(e) => setEditBatchDraft((d) => ({ ...d, teacherId: e.target.value }))}
                      aria-label={`Assign a class teacher to batch ${batch.name}`}
                      className="mt-0.5 w-full px-2 py-1 rounded bg-slate-800 border border-slate-700 text-white text-xs"
                    >
                      <option value="">— Unassigned —</option>
                      {facultyPickerOptions.map((f) => (
                        <option key={f.id} value={f.id}>{f.name}</option>
                      ))}
                    </select>
                  </label>
                  <div className="flex items-center gap-2 pt-1">
                    <Button variant="success" type="submit">
                      Save
                    </Button>
                    <Button variant="secondary" type="button" onClick={() => setEditingBatchId(null)}>
                      Cancel
                    </Button>
                  </div>
                </form>
              ) : (
              <div className="text-xs text-slate-300 space-y-1 pt-1 border-t border-slate-800">
                <p>
                  <span className="text-slate-400">Lead Faculty:</span> <strong>{batch.teacherName}</strong>
                </p>
                <p>
                  <span className="text-slate-400">Class:</span> {batch.standardClass}
                </p>
                <p className="text-xs text-slate-400 font-mono">{batch.schedule}</p>
              </div>
              )}

              <div className="flex flex-wrap items-center gap-2 pt-2">
                {editingBatchId === batch.id ? null : (
                <>
                {/* Batch-scoped actions (M7): every one of these keeps the
                    batch it was pressed on — the previous versions opened a
                    platform-wide screen and dropped the batch entirely. */}
                <Button variant="secondary" className="flex-1" onClick={() => openAssignMode(batch.id)} title={`Assign institute CBT tests to ${batch.name}`} aria-label={`Assign CBT tests to batch ${batch.name}`}>
                  Assign CBT Test{(batch.assignedTests || []).length > 0 ? ` (${batch.assignedTests!.length})` : ''}
                </Button>
                <Button variant="secondary" onClick={() => openRoster(batch.id)} title={`Show only the students enrolled in ${batch.name}`} aria-label={`Show roster for batch ${batch.name}`}>
                  Roster
                </Button>
                <Button variant="secondary" onClick={() => openBatchReport(batch.id)} title={`Show test performance for ${batch.name} only`} aria-label={`Show report for batch ${batch.name}`}>
                  Report
                </Button>
                {pendingDeleteBatch === batch.id ? (
                  <div className="flex items-center gap-1">
                    <Button variant="danger" type="button" onClick={() => confirmDeleteBatch(batch.id)}>
                      Confirm
                    </Button>
                    <Button variant="secondary" type="button" onClick={() => setPendingDeleteBatch(null)}>
                      Cancel
                    </Button>
                  </div>
                ) : (
                  <Button variant="danger" type="button" onClick={() => setPendingDeleteBatch(batch.id)} title="Delete this batch (only when no student is enrolled in it)" aria-label={`Delete batch ${batch.name}`}>
                    Delete
                  </Button>
                )}
                <Button variant="secondary" type="button" onClick={() => startEditBatch(batch)} title="Rename this batch or change its exam / class / schedule" aria-label={`Edit batch ${batch.name}`}>
                  Edit
                </Button>
                </>
                )}
              </div>
            </AnimatedCard>
            </StaggerItem>
          ))}
        </StaggerList>
      )}

      {/* Tab 2: Enrolled Students */}
      {activeTab === 'students' && (
        <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 space-y-3">
          <AffiliationPanel />
          {rosterMsg && (
            <p role="status" className={`text-xs ${rosterMsg.ok ? 'text-emerald-300' : 'text-amber-300'}`}>
              {rosterMsg.text}
            </p>
          )}

          {visibleStudents.length === 0 ? (
            <div className="py-10 text-center space-y-2">
              <Users className="w-8 h-8 text-slate-500 mx-auto" />
              <p className="text-sm font-bold text-white">No students enrolled yet</p>
              <p className="text-xs text-slate-400">Use the “Invite a student” form above. Their ID is verified, and they join only after approving the invite.</p>
            </div>
          ) : filteredStudents.length === 0 ? (
            <div className="py-10 text-center space-y-3">
              <Search className="w-8 h-8 text-slate-500 mx-auto" />
              <p className="text-sm font-bold text-white">No students match this filter</p>
              <p className="text-xs text-slate-400">
                {rosterBatchFilter
                  ? 'This batch has no enrolled students, or no enrolled student matches the search text.'
                  : 'No enrolled student matches the search text.'}
              </p>
              <Button variant="secondary" type="button" onClick={() => { setStudentQuery(''); setRosterBatchFilter(''); setRosterPage(0); }}>
                Clear filters
              </Button>
            </div>
          ) : (
            <>
              {/* Search: without this a 400-student roster was unnavigable. */}
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="search"
                  value={studentQuery}
                  onChange={(e) => { setStudentQuery(e.target.value); setRosterPage(0); }}
                  placeholder="Search by name or School-Connect ID…"
                  aria-label="Search enrolled students"
                  className="w-full min-w-0 flex-1 rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-blue-500 focus:outline-none sm:min-w-[200px]"
                />
                {/* Batch filter: also how a batch card's "Roster" button lands
                    (M7) — the admin sees only that batch's students. */}
                <select
                  value={rosterBatchFilter}
                  onChange={(e) => { setRosterBatchFilter(e.target.value); setRosterPage(0); }}
                  aria-label="Filter roster by batch"
                  className="w-full min-w-0 max-w-full rounded-lg border border-slate-700 bg-slate-800 px-2 py-2 text-sm text-white focus:border-blue-500 focus:outline-none sm:w-auto sm:max-w-[18rem]"
                >
                  <option value="">All batches</option>
                  {institution.batches.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name} ({batchStudentCount(b.id)})
                    </option>
                  ))}
                </select>
                <span className="text-xs text-slate-400">
                  {filteredStudents.length} of {visibleStudents.length} shown
                </span>
              </div>

              {pendingUnenroll && (
                <div className="p-3 rounded-lg bg-rose-950/40 border border-rose-500/40 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <p className="text-xs text-rose-300">
                    Remove <strong>{pendingUnenroll.name}</strong> ({pendingUnenroll.id}) from{' '}
                    {pendingUnenroll.batch}? Their recorded attempts are kept.
                  </p>
                  <div className="flex gap-2 shrink-0">
                    <Button variant="danger" type="button" onClick={confirmUnenroll}>
                      Yes, remove
                    </Button>
                    <Button variant="secondary" type="button" onClick={() => setPendingUnenroll(null)}>
                      Cancel
                    </Button>
                  </div>
                </div>
              )}

              {/* Compact cards fit a phone; the sortable table appears only when there is room. */}
              <div className="space-y-2.5 xl:hidden" aria-label="Student roster">
                {pageStudents.map((stu, idx) => (
                  <motion.article
                    key={stu.id}
                    variants={staggerItemVariants}
                    initial="hidden"
                    animate="show"
                    transition={{ delay: Math.min(idx, 10) * 0.04 }}
                    className="min-w-0 rounded-xl border border-slate-800 bg-slate-950/40 p-3.5"
                  >
                    <div className="flex min-w-0 items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h3 className="break-words text-sm font-bold text-white">{stu.name}</h3>
                        <p className="mt-0.5 break-all font-mono text-xs text-blue-300">{stu.id}</p>
                      </div>
                      <span className="max-w-[45%] shrink-0 break-words rounded-full border border-slate-700 bg-slate-800 px-2 py-1 text-right text-xs text-slate-300">
                        {stu.status === 'Showcase' ? 'Showcase' : `Joined ${stu.status}`}
                      </span>
                    </div>
                    <dl className="mt-3 grid min-w-0 grid-cols-2 gap-x-3 gap-y-2 border-t border-slate-800 pt-3 text-xs">
                      <div className="min-w-0">
                        <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">Batch</dt>
                        <dd className="mt-0.5 break-words text-slate-200">{stu.batch}</dd>
                      </div>
                      <div>
                        <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">Accuracy</dt>
                        <dd className="mt-0.5 font-bold text-emerald-300">{stu.accuracy}</dd>
                      </div>
                      <div>
                        <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">Tests taken</dt>
                        <dd className="mt-0.5 font-mono text-purple-300">{stu.testsTaken}</dd>
                      </div>
                      <div>
                        <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">Last active</dt>
                        <dd className="mt-0.5 break-words text-slate-300">{stu.lastActive}</dd>
                      </div>
                    </dl>
                    <div className="mt-3 flex min-w-0 flex-wrap items-center gap-2 border-t border-slate-800 pt-3">
                      <Button variant="secondary" onClick={() => openStudentReport(stu.id)} title={`Show only ${stu.name}’s attempts`} aria-label={`View tests for ${stu.name}`}>
                        View Tests
                      </Button>
                      {stu.canRemove && institution.batches.length > 1 && (
                        movingStudentId === stu.id ? (
                          <div className="flex min-w-0 flex-wrap items-center gap-2">
                            <select
                              aria-label={`Move ${stu.name} to another batch`}
                              defaultValue=""
                              disabled={movingBusy}
                              onChange={(e) => {
                                if (e.target.value) void confirmMoveStudent(stu.id, e.target.value);
                                else setMovingStudentId(null);
                              }}
                              className="max-w-full min-w-0 rounded-lg border border-slate-700 bg-slate-800 px-2 py-1.5 text-xs text-white"
                            >
                              <option value="">Move to…</option>
                              {institution.batches.filter((batch) => batch.name !== stu.batch).map((batch) => (
                                <option key={batch.id} value={batch.id}>{batch.name}</option>
                              ))}
                            </select>
                            <Button variant="secondary" type="button" onClick={() => setMovingStudentId(null)}>Cancel</Button>
                          </div>
                        ) : (
                          <Button variant="secondary" type="button" onClick={() => setMovingStudentId(stu.id)} title={`Move ${stu.name} to another batch`}>Move</Button>
                        )
                      )}
                      {stu.canRemove && (
                        <Button variant="danger" type="button" onClick={() => setPendingUnenroll({ id: stu.id, name: stu.name, batch: stu.batch })} title="Remove this student from the batch">Remove</Button>
                      )}
                    </div>
                  </motion.article>
                ))}
              </div>

              <div className="hidden min-w-0 xl:block">
                <table className="w-full table-fixed text-left text-xs">
                  <colgroup>
                    <col style={{ width: '20%' }} />
                    <col style={{ width: '17%' }} />
                    <col style={{ width: '11%' }} />
                    <col style={{ width: '9%' }} />
                    <col style={{ width: '11%' }} />
                    <col style={{ width: '10%' }} />
                    <col style={{ width: '22%' }} />
                  </colgroup>
                  <thead>
                    <tr className="border-b border-slate-800 text-xs uppercase text-slate-400">
                      {[
                        { key: 'name', label: 'Student Name & ID' },
                        { key: 'batch', label: 'Assigned Batch' },
                        { key: 'accuracy', label: 'Avg Accuracy' },
                        { key: 'tests', label: 'Tests Taken' },
                        { key: 'lastActive', label: 'Last Active' },
                        { key: 'enrolled', label: 'Enrolled' },
                      ].map((col) => {
                        const active = rosterSort.key === col.key;
                        return (
                          <th key={col.key} scope="col" className="min-w-0 px-1.5 py-2" aria-sort={active ? (rosterSort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}>
                            <Button variant="ghost" size="sm" wrap className="min-w-0 gap-1 text-left" type="button" onClick={() => toggleRosterSort(col.key)} title={`Sort by ${col.label}`} aria-label={`Sort by ${col.label}`}>
                              {col.label}
                              <span aria-hidden="true" className="shrink-0 text-xs">{active ? (rosterSort.dir === 'asc' ? '▲' : '▼') : '↕'}</span>
                            </Button>
                          </th>
                        );
                      })}
                      <th scope="col" className="px-1.5 py-2">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60">
                    {pageStudents.map((stu, idx) => (
                      <motion.tr
                        key={stu.id}
                        variants={staggerItemVariants}
                        initial="hidden"
                        animate="show"
                        transition={{ delay: Math.min(idx, 10) * 0.04 }}
                        className="hover:bg-slate-800/40 transition"
                      >
                        <td className="min-w-0 break-words px-2 py-3">
                          <div className="break-words font-bold text-white">{stu.name}</div>
                          <div className="break-all font-mono text-xs text-blue-400">{stu.id}</div>
                        </td>
                        <td className="break-words px-2 py-3 text-slate-300">{stu.batch}</td>
                        <td className="break-words px-2 py-3 font-bold text-emerald-400">{stu.accuracy}</td>
                        <td className="break-words px-2 py-3 font-mono text-purple-400">{stu.testsTaken}</td>
                        <td className="break-words px-2 py-3 text-slate-300">{stu.lastActive}</td>
                        <td className="break-words px-2 py-3 text-xs text-slate-400">{stu.status}</td>
                        <td className="min-w-0 px-1.5 py-3">
                          <div className="flex min-w-0 flex-wrap items-center gap-1">
                            <Button variant="secondary" size="sm" onClick={() => openStudentReport(stu.id)} title={`Show only ${stu.name}’s attempts`} aria-label={`View tests for ${stu.name}`}>
                              View Tests
                            </Button>
                            {stu.canRemove && institution.batches.length > 1 && (
                              movingStudentId === stu.id ? (
                                <div className="flex min-w-0 flex-wrap items-center gap-1">
                                  <select
                                    aria-label={`Move ${stu.name} to another batch`}
                                    defaultValue=""
                                    disabled={movingBusy}
                                    onChange={(e) => {
                                      if (e.target.value) void confirmMoveStudent(stu.id, e.target.value);
                                      else setMovingStudentId(null);
                                    }}
                                    className="max-w-full min-w-0 rounded-lg border border-slate-700 bg-slate-800 px-1.5 py-1 text-xs text-white"
                                  >
                                    <option value="">Move to…</option>
                                    {institution.batches.filter((batch) => batch.name !== stu.batch).map((batch) => (
                                      <option key={batch.id} value={batch.id}>{batch.name}</option>
                                    ))}
                                  </select>
                                  <Button variant="secondary" size="sm" type="button" onClick={() => setMovingStudentId(null)}>Cancel</Button>
                                </div>
                              ) : (
                                <Button variant="secondary" size="sm" type="button" onClick={() => setMovingStudentId(stu.id)} title={`Move ${stu.name} to another batch`}>Move</Button>
                              )
                            )}
                            {stu.canRemove && (
                              <Button variant="danger" size="sm" type="button" onClick={() => setPendingUnenroll({ id: stu.id, name: stu.name, batch: stu.batch })} title="Remove this student from the batch">Remove</Button>
                            )}
                          </div>
                        </td>
                      </motion.tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Pagination: a real roster can hold thousands of rows. */}
              {totalPages > 1 && (
                <div className="flex items-center justify-between gap-2 pt-1">
                  <Button variant="secondary" type="button" disabled={rosterPage === 0} onClick={() => setRosterPage((p) => Math.max(0, p - 1))}>
                    ← Previous
                  </Button>
                  <span className="text-xs text-slate-400 font-mono">
                    Page {rosterPage + 1} / {totalPages}
                  </span>
                  <Button variant="secondary" type="button" disabled={rosterPage>= totalPages - 1} onClick={() => setRosterPage((p) => Math.min(totalPages - 1, p + 1))}>
                    Next →
                  </Button>
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* Tab 3: Faculty Showcase */}
      {activeTab === 'faculty' && (
        <div className="space-y-4">
          <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-xs font-bold text-slate-300 uppercase tracking-wide flex items-center gap-2">
                <Users className="w-4 h-4 text-purple-400" />
                <span>Faculty Onboarding</span>
              </h2>
              <Button variant="primary" onClick={() => setShowAddFaculty((v) => !v)}>
                {showAddFaculty ? 'Cancel' : '+ Add Faculty'}
              </Button>
            </div>

            {showAddFaculty && (
              <form onSubmit={handleAddFaculty} className="space-y-2.5">
                <p className="text-xs text-slate-400">
                  Enter the School-Connect ID of a registered teacher. They are verified against the account registry and
                  added to this institution’s faculty roster.
                </p>
                <div className="flex min-w-0 flex-wrap gap-2">
                  <input
                    value={facultyIdInput}
                    onChange={(e) => setFacultyIdInput(e.target.value)}
                    placeholder="e.g. SC-TCH-4412"
                    className="w-full min-w-0 flex-1 rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-mono text-white focus:border-purple-500 focus:outline-none sm:w-auto"
                    aria-label="Faculty School-Connect ID"
                  />
                  <Button variant="primary" type="submit" disabled={isAddingFaculty || !facultyIdInput.trim()}>
                    {isAddingFaculty ? 'Adding…' : 'Add to Roster'}
                  </Button>
                </div>
              </form>
            )}

            {facultyMsg && (
              <p className={`text-xs font-medium ${facultyMsg.ok ? 'text-emerald-300' : 'text-amber-300'}`}>{facultyMsg.text}</p>
            )}
          </div>

        {visibleFaculty.length === 0 ? (
          <div className="py-10 text-center space-y-2 rounded-xl bg-slate-900 border border-slate-800">
            <Users className="w-8 h-8 text-slate-500 mx-auto" />
            <p className="text-sm font-bold text-white">No faculty on the roster yet</p>
            <p className="text-xs text-slate-400">
              Press “+ Add Faculty” and enter the teacher’s School-Connect ID — it is verified before anything is written.
            </p>
          </div>
        ) : (
        <StaggerList className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {visibleFaculty.map((fac) => (
            <StaggerItem key={fac.id}>
            <AnimatedCard className="p-4 rounded-xl bg-slate-900 border border-slate-800 space-y-3">
              <div className="flex items-center gap-3">
                {avatarSrc(fac.avatar) ? (
                  <img
                    src={avatarSrc(fac.avatar)}
                    alt={fac.name}
                    className="w-12 h-12 rounded-full object-cover border border-purple-500/40"
                  />
                ) : (
                  <div
                    aria-hidden="true"
                    className="w-12 h-12 shrink-0 rounded-full border border-purple-500/40 bg-purple-600/25 text-purple-300 flex items-center justify-center text-sm font-black"
                  >
                    {initialsOf(fac.name)}
                  </div>
                )}
                <div>
                  <h3 className="text-sm font-bold text-white">{fac.name}</h3>
                  <p className="text-xs text-purple-400 font-medium">{fac.subject}</p>
                  <span className="text-xs font-mono text-slate-400">{fac.id}</span>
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
                    <Button variant="primary" onClick={() =>
                        void runPeopleAction(
                          fac.id,
                          () => openDirectChat(fac.id, fac.name, `Hello ${fac.name}, this is ${currentUser.name} from ${institution.name}.`)
                        )
                      } disabled={peopleBusy === fac.id}>
                      {peopleBusy === fac.id ? 'Opening…' : 'Message'}
                    </Button>
                    <span className="text-xs px-2 py-0.5 rounded bg-purple-500/20 text-purple-300 font-semibold">
                      On Your Roster
                    </span>
                    <Button variant="danger" onClick={async () => {
                        const res = await removeTeacherFromInstitution(fac.id);
                        setFacultyMsg({ ok: res.ok, text: res.message });
                      }} title="Remove this teacher from the faculty roster">
                      Remove
                    </Button>
                  </div>
                ) : (
                  <>
                    <div className="flex items-center gap-1 text-amber-400 font-bold">
                      <Star className="w-3.5 h-3.5 fill-amber-400" />
                      <span>{fac.rating}</span>
                      <span className="text-xs text-slate-400 font-normal">({fac.reviews} reviews)</span>
                    </div>
                    <span className="text-xs px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 font-semibold">
                      Showcase Faculty
                    </span>
                  </>
                )}
              </div>
            </AnimatedCard>
            </StaggerItem>
          ))}
        </StaggerList>
        )}
        </div>
      )}
    </div>
    </PageLoadFade>
  );
};
