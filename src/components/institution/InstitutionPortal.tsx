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
import InstitutionPayments from './InstitutionPayments';
import InstitutionEmbeddedScreen from './InstitutionEmbeddedScreen';
import { InstituteMobilePortal } from './mobile/InstituteMobilePortal';
import { InstituteMobileShell } from '../layout/instituteMobile/InstituteMobileShell';
import { useIsMobilePortal } from '../layout/studentMobile/useIsMobilePortal';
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
  /**
   * Set when the console is hosting one of the shared "School tools" screens
   * (`?view=ncert`, `?view=book-store`, …). The rail stays, the tab bodies step
   * aside and the tool renders in the same page slot.
   */
  embeddedView?: AppView;
  embeddedContent?: React.ReactNode;
}

/** What the phone's top bar calls each embedded "School tools" screen. */
const TOOL_TITLE: Record<string, string> = {
  ncert: 'School library',
  'book-store': 'Book store',
  'ai-tools': 'AI tools',
  institutes: 'Institutes',
  'institute-profile': 'Institute',
  forum: 'Forum',
};

/** The campus tab that owns each deep link — the inverse of `tabFromView`. */
const viewFromTab: Record<InstitutionTab, AppView> = {
  overview: 'institution-portal',
  students: 'institution-students',
  faculty: 'institution-faculty',
  batches: 'institution-batches',
  tests: 'institution-tests',
  attendance: 'institution-attendance',
  timetable: 'institution-timetable',
  'public-profile': 'institution-public-profile',
  'join-requests': 'institution-join-requests',
  settings: 'institution-settings',
  payments: 'institution-payments',
  audit: 'institution-portal',
};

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
    case 'institution-payments':
      return 'payments';
    case 'institution-public-profile':
      return 'public-profile';
    case 'institution-join-requests':
      return 'join-requests';
    default:
      return 'overview';
  }
};

export const InstitutionPortal: React.FC<InstitutionPortalProps> = ({
  initialTab = 'overview',
  embeddedView,
  embeddedContent,
}) => {
  const { institution, currentUser, tests, setCurrentView } = useApp();
  /**
   * Phone branch (supplied institute designs). Declared with the other hooks;
   * the campus console below is untouched when this is false.
   */
  const isPhoneCampus = useIsMobilePortal();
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
      payments: 'C6',
      audit: 'C6',
    } as Record<InstitutionTab, CampusCap | null>)[id];

  useEffect(() => {
    const cap = capForTab(tab);
    if (!cap || hasCampusCap(currentUser, cap)) return;
    setTab('overview');
  }, [tab, currentUser]);

  // Do not mount a capability-protected screen for even one paint while the
  // effect above redirects a stale/deep-linked tab after a designation change.
  const selectedTabCap = capForTab(tab);
  const visibleTab = selectedTabCap && !hasCampusCap(currentUser, selectedTabCap) ? 'overview' : tab;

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
      { id: 'payments', label: 'Student payments', cap: 'C6' },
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

  /**
   * Leave an embedded tool for a campus tab.
   *
   * The tab bodies are not mounted while a tool is open, so setting `tab` alone
   * would look like a dead click. Navigating to the tab's own `?view=` re-enters
   * the console through the router, which is what the rail links already do.
   */
  const goTab = useCallback(
    (next: InstitutionTab) => {
      if (embeddedView) {
        setCurrentView(viewFromTab[next]);
        return;
      }
      setTab(next);
    },
    [embeddedView, setCurrentView],
  );

  const openStudent = useCallback(
    (studentId: string | null) => {
      setOpenStudentId(studentId);
      if (studentId) goTab('students');
    },
    [goTab],
  );

  const search = useCallback(
    (query: string) => {
      setStudentQuery(query);
      setStudentBatchId('');
      setOpenStudentId(null);
      goTab('students');
    },
    [goTab],
  );

  const signedIn = currentUser || ({} as typeof currentUser);
  const initials = String(signedIn.name || 'Campus')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('');

  /**
   * Below 768px the console is the supplied phone design: one top bar, a bottom
   * bar, and the same campus rows the desktop tabs read. Embedded "School
   * tools" stay on the desktop frame — they are shared screens with their own
   * phone layouts.
   */
  /**
   * A shared "School tools" screen (Library, Book store, AI tools, the
   * directory) keeps the phone frame, exactly like the faculty desk's embedded
   * views: the tool brings its own layout, the console brings the chrome and
   * the way back.
   */
  if (isPhoneCampus && embeddedContent) {
    return (
      <InstituteMobileShell
        eyebrow={institution.name || 'Campus'}
        title={TOOL_TITLE[embeddedView as string] || 'School tools'}
        onBack={() => setCurrentView(viewFromTab[visibleTab])}
        hideNav
      >
        {embeddedContent}
      </InstituteMobileShell>
    );
  }

  if (isPhoneCampus && !embeddedContent) {
    return (
      <InstituteMobilePortal
        initialScreen={
          visibleTab === 'batches'
            ? 'batches'
            : visibleTab === 'students'
            ? 'students'
            : visibleTab === 'attendance'
            ? 'attendance'
            : 'dashboard'
        }
      />
    );
  }

  return (
    <InstitutionPortalShell
      activeTab={visibleTab}
      activeToolView={embeddedView}
      onTabChange={(next: InstitutionTab) => {
        goTab(next);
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
      {embeddedContent ? (
        <InstitutionEmbeddedScreen view={embeddedView}>{embeddedContent}</InstitutionEmbeddedScreen>
      ) : null}

      {embeddedContent ? null : visibleTab === 'overview' ? (
        <InstitutionOverview onTabChange={setTab} onOpenStudent={openStudent} />
      ) : null}
      {embeddedContent ? null : visibleTab === 'students' ? (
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
      {embeddedContent ? null : visibleTab === 'faculty' ? <InstitutionFaculty onOpenBatches={() => setTab('batches')} /> : null}
      {embeddedContent ? null : visibleTab === 'batches' ? (
        <InstitutionBatches
          onOpenStudents={(batchId) => {
            setStudentQuery('');
            setStudentBatchId(batchId);
            setOpenStudentId(null);
            setTab('students');
          }}
        />
      ) : null}
      {embeddedContent ? null : visibleTab === 'tests' ? (
        <InstitutionTests studentId={testStudentId} onClearScope={() => setTestStudentId(null)} />
      ) : null}
      {embeddedContent ? null : visibleTab === 'attendance' ? <InstitutionAttendance /> : null}
      {embeddedContent ? null : visibleTab === 'timetable' ? <InstitutionTimetable /> : null}
      {embeddedContent ? null : visibleTab === 'public-profile' ? <InstitutionPublicProfile /> : null}
      {embeddedContent ? null : visibleTab === 'join-requests' ? <InstitutionJoinRequests /> : null}
      {embeddedContent ? null : visibleTab === 'payments' ? (
        <InstitutionPayments
          onOpenStudent={(studentId) => {
            setOpenStudentId(studentId);
            // Stay on the payments tab — do not navigate away to students.
          }}
        />
      ) : null}
      {embeddedContent ? null : visibleTab === 'settings' ? <InstitutionSettings /> : null}
      {embeddedContent ? null : visibleTab === 'audit' ? <InstitutionAudit /> : null}
    </InstitutionPortalShell>
  );
};

export { tabFromView };
export default InstitutionPortal;
