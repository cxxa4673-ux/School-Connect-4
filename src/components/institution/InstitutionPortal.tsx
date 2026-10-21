import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { BookOpen, Compass, Sparkles, Store } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { AppView } from '../../context/AppContext';
import { DESIGNATION_LABELS, hasCampusCap, viewsForDesignation } from '../../lib/designations';
import type { CampusCap } from '../../lib/designations';
import InstitutionPortalShell, {
  type InstitutionNotification,
  type InstitutionRailItem,
  type InstitutionTab,
} from './InstitutionPortalShell';
import InstitutionOverview from './InstitutionOverview';
import InstitutionStudents from './InstitutionStudents';
import InstitutionFaculty from './InstitutionFaculty';
import InstitutionBatches from './InstitutionBatches';
import InstitutionTests from './InstitutionTests';
import InstitutionAttendance from './InstitutionAttendance';
import InstitutionTimetable from './InstitutionTimetable';
import InstitutionPublicProfile from './InstitutionPublicProfile';
import InstitutionJoinRequests from './InstitutionJoinRequests';
import InstitutionSettings from './InstitutionSettings';
import InstitutionAudit from './InstitutionAudit';
import '../../styles/institutionPortal.css';
import '../../styles/institutionPortalExtras.css';

/**
 * The campus console.
 *
 * This file is deliberately thin: it owns the open tab, the rail's counts and
 * the two pieces of cross-tab state (the roster search handed over by the topbar,
 * and the student whose sheet is open). Every screen below is its own module, so
 * a change to the timetable cannot accidentally repaint the roster.
 *
 * It replaces `InstitutionDashboard.tsx`, which had grown to 2 097 lines of
 * tab-switching JSX in a dark Tailwind shell. The behaviour it owned moved with
 * it: cap-filtered tabs, the deep-link fallback to the overview, and the batch
 * form's validation. What is gone is the styling that fought the school's own
 * template.
 */
export interface InstitutionPortalProps {
  initialTab?: InstitutionTab;
}

const tabFromView = (view: string): InstitutionTab => {
  switch (view) {
    case 'institution-batches':
      return 'batches';
    case 'institution-students':
      return 'students';
    case 'institution-faculty':
      return 'faculty';
    case 'institution-tests':
      return 'tests';
    case 'institution-attendance':
      return 'attendance';
    case 'institution-timetable':
      return 'timetable';
    case 'institution-settings':
      return 'settings';
    case 'institution-public-profile':
      return 'public-profile';
    case 'institution-join-requests':
      return 'join-requests';
    default:
      return 'overview';
  }
};

export const InstitutionPortal: React.FC<InstitutionPortalProps> = ({ initialTab = 'overview' }) => {
  const { institution, currentUser, tests } = useApp();
  const [tab, setTab] = useState<InstitutionTab>(initialTab);
  const [studentQuery, setStudentQuery] = useState('');
  const [studentBatchId, setStudentBatchId] = useState('');
  /** Set when the papers tab is opened from a student's sheet. */
  const [testStudentId, setTestStudentId] = useState<string | null>(null);
  const [openStudentId, setOpenStudentId] = useState<string | null>(null);

  // A different deep link (or a role change) re-opens the right tab instead of
  // leaving the console on whatever the previous screen was.
  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  const pendingJoinRequests = useMemo(
    () => (institution.joinRequests || []).filter((request) => request.status === 'pending'),
    [institution.joinRequests],
  );

  const draftPapers = useMemo(
    () => (tests || []).filter((test) => (test.status || 'draft') === 'draft').length,
    [tests],
  );

  // A deep link (or a designation change) can leave the console on a tab this
  // account may not open. Fall back to the overview rather than render a screen
  // the rail would not offer — the same rule the old dashboard followed.
  const capForTab = (id: InstitutionTab): CampusCap | null =>
    ({
      overview: null,
      students: 'C2',
      faculty: 'C4',
      batches: 'C1',
      tests: 'C3',
      attendance: null,
      timetable: null,
      'public-profile': 'C5',
      'join-requests': 'C5',
      settings: 'C6',
      audit: 'C6',
    } as Record<InstitutionTab, CampusCap | null>)[id];

  useEffect(() => {
    const cap = capForTab(tab);
    if (!cap || hasCampusCap(currentUser, cap)) return;
    setTab('overview');
  }, [tab, currentUser]);

  /**
   * The shared screens the rail offers after the campus groups.
   *
   * Filtered through the designation matrix rather than assumed: a warden who
   * may not open the store must not be handed a link that bounces them back to
   * the dashboard with a refusal notice.
   */
  const schoolTools = useMemo(() => {
    const allowed = new Set(viewsForDesignation(currentUser));
    return [
      { id: 'library', label: 'Library', icon: BookOpen, view: 'ncert' as AppView },
      { id: 'book-store', label: 'Book store', icon: Store, view: 'book-store' as AppView },
      { id: 'ai-tools', label: 'AI tools', icon: Sparkles, view: 'ai-tools' as AppView },
      { id: 'institutes', label: 'Explore institutes', icon: Compass, view: 'institutes' as AppView },
    ].filter((tool) => allowed.has(tool.view));
  }, [currentUser]);

  const items: InstitutionRailItem[] = useMemo(
    () => [
      { id: 'overview', label: 'Dashboard', cap: null },
      { id: 'students', label: 'Students', count: (institution.enrolledStudents || []).length, cap: 'C2' },
      { id: 'faculty', label: 'Faculty', count: (institution.enrolledTeachers || []).length, cap: 'C4' },
      { id: 'batches', label: 'Batches', count: (institution.batches || []).length, cap: 'C1' },
      { id: 'tests', label: 'Examinations', count: (tests || []).length, cap: 'C3' },
      { id: 'attendance', label: 'Attendance', cap: null },
      { id: 'timetable', label: 'Timetable', cap: null },
      { id: 'public-profile', label: 'Public profile', cap: 'C5' },
      { id: 'join-requests', label: 'Join requests', count: pendingJoinRequests.length, cap: 'C5' },
      { id: 'settings', label: 'Settings', cap: 'C6' },
      { id: 'audit', label: 'Activity log', cap: 'C6' },
    ],
    [institution, tests, pendingJoinRequests.length],
  );

  const notifications: InstitutionNotification[] = useMemo(() => {
    const notes: InstitutionNotification[] = [];
    if (pendingJoinRequests.length) {
      notes.push({
        id: 'join',
        title: `${pendingJoinRequests.length} student${pendingJoinRequests.length === 1 ? '' : 's'} waiting to join`,
        meta: 'Join requests',
        tone: 'warning',
        tab: 'join-requests',
      });
    }
    if (draftPapers) {
      notes.push({
        id: 'drafts',
        title: `${draftPapers} paper${draftPapers === 1 ? '' : 's'} still in draft`,
        meta: 'Examinations',
        tone: 'info',
        tab: 'tests',
      });
    }
    if ((institution.enrolledTeachers || []).length === 0) {
      notes.push({
        id: 'faculty',
        title: 'No faculty on the roster yet',
        meta: 'Add by School-Connect ID',
        tone: 'primary',
        tab: 'faculty',
      });
    }
    if ((institution.batches || []).length === 0) {
      notes.push({
        id: 'batches',
        title: 'No batches — students have nothing to enrol into',
        meta: 'Batches',
        tone: 'danger',
        tab: 'batches',
      });
    }
    return notes;
  }, [pendingJoinRequests.length, draftPapers, institution.enrolledTeachers, institution.batches]);

  const openStudent = useCallback((studentId: string | null) => {
    setOpenStudentId(studentId);
    if (studentId) setTab('students');
  }, []);

  const search = useCallback((query: string) => {
    setStudentQuery(query);
    setStudentBatchId('');
    setOpenStudentId(null);
    setTab('students');
  }, []);

  const signedIn = currentUser || ({} as typeof currentUser);
  const initials = String(signedIn.name || 'Campus')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('');

  return (
    <InstitutionPortalShell
      activeTab={tab}
      onTabChange={(next: InstitutionTab) => {
        setTab(next);
        if (next !== 'students') setOpenStudentId(null);
      }}
      institutionName={institution.name || 'Campus'}
      institutionCode={institution.schoolConnectId || ''}
      roleLabel={
        DESIGNATION_LABELS[(currentUser?.instituteDesignation || 'principal') as keyof typeof DESIGNATION_LABELS] ||
        'Campus admin'
      }
      person={{
        name: signedIn.name || 'Campus admin',
        email: signedIn.email || '',
        avatar: signedIn.avatar || undefined,
        initials: initials || 'CA',
      }}
      sessionLabel={`${institution.city ? `${institution.city} · ` : ''}${institution.type || 'Campus'}`}
      items={items}
      notifications={notifications}
      onSearch={search}
      tools={schoolTools}
      showTeachingSwitch
    >
      {tab === 'overview' ? (
        <InstitutionOverview onTabChange={setTab} onOpenStudent={openStudent} />
      ) : null}
      {tab === 'students' ? (
        <InstitutionStudents
          initialQuery={studentQuery}
          initialBatchId={studentBatchId}
          openStudentId={openStudentId}
          onOpenStudent={setOpenStudentId}
          onOpenTests={(id) => {
            setTestStudentId(id);
            setTab('tests');
          }}
        />
      ) : null}
      {tab === 'faculty' ? <InstitutionFaculty onOpenBatches={() => setTab('batches')} /> : null}
      {tab === 'batches' ? (
        <InstitutionBatches
          onOpenStudents={(batchId) => {
            setStudentQuery('');
            setStudentBatchId(batchId);
            setOpenStudentId(null);
            setTab('students');
          }}
        />
      ) : null}
      {tab === 'tests' ? (
        <InstitutionTests studentId={testStudentId} onClearScope={() => setTestStudentId(null)} />
      ) : null}
      {tab === 'attendance' ? <InstitutionAttendance /> : null}
      {tab === 'timetable' ? <InstitutionTimetable /> : null}
      {tab === 'public-profile' ? <InstitutionPublicProfile /> : null}
      {tab === 'join-requests' ? <InstitutionJoinRequests /> : null}
      {tab === 'settings' ? <InstitutionSettings /> : null}
      {tab === 'audit' ? <InstitutionAudit /> : null}
    </InstitutionPortalShell>
  );
};

export { tabFromView };
export default InstitutionPortal;
