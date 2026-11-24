import React, { useState } from 'react';
import { useApp, AppView } from '../../context/AppContext';
import { useStudy } from '../../context/StudyContext';
import { todaysGoals } from '../../lib/dailyGoals';
import { LayoutDashboard, BookOpen, Store, BadgeIndianRupee, RotateCcw, FileQuestionMark as FileQuestion, Timer, Library, MapPin, History, Bookmark, SquareCheck as CheckSquare, Users, Building2, GraduationCap, Sparkles, Circle as HelpCircle, Award, Link2, PanelLeftClose, X, Settings, ChevronDown, Network, BarChart3, UserPlus, MessagesSquare, ListChecks, Compass, Globe, ShieldCheck } from 'lucide-react';
import { seesPYQ, seesClassroomTests } from '../../lib/trackRules';
import { avatarSrc } from '../../lib/avatar';
import { isDemoUser } from '../../lib/userScope';
import { getStorageMode, canSwitchRoles } from '../../lib/config';
import { primarySubject } from '../../lib/teacherSubject';
import { ownSyllabusRecord, topicProgress } from '../../lib/syllabusProgress';
import { isOwnerTeacher, hasCampusCap, hasTeachCap, designationOf, DESIGNATION_LABELS } from '../../lib/designations';
import { Button } from '../ui/Button';
import { parsePriceToPaise } from '../../types.store';
import { DemoSchoolCard } from '../demo/DemoSchoolCard';
import { LEGAL_PAGE_ORDER, LEGAL_VIEW_FOR_DOC, type LegalDocId } from '../../data/legalContent';

/**
 * The bottom-of-rail legal links. Kept short (one word each) because the rail
 * is narrow; the pages themselves carry the full titles.
 */
const LEGAL_SIDEBAR_LABEL: Record<LegalDocId, string> = {
  privacy: 'Privacy',
  terms: 'Terms',
  contact: 'Support',
  refund: 'Refund',
};

const LEGAL_SIDEBAR_LINKS = LEGAL_PAGE_ORDER.map((doc) => ({
  doc,
  view: LEGAL_VIEW_FOR_DOC[doc],
  label: LEGAL_SIDEBAR_LABEL[doc],
}));

interface NavItem {
  id: AppView;
  label: string;
  icon: any;
  badge?: string | number;
  badgeColor?: string;
}

/**
 * One navigation group = one block.
 *
 * the group headings sat only a few pixels from the rows around them,
 * so the label, the hairline that follows it and the first item all read as one
 * crowded cluster. Each group now carries its own divider and real breathing
 * room, and each heading is its own collapse control (audit #14), so a long rail
 * can be folded down to the sections the user actually works in.
 */
const NAV_GROUP = 'space-y-1.5 border-t border-slate-800/70 pt-3';

/**
 * the rail stacks EVERY destination the role can open in one column,
 * so finding one entry means scanning all of them. The groups are therefore
 * disclosures — expanded on first load (navigation must never hide itself) and
 * remembered per device under this key.
 */
const NAV_COLLAPSED_KEY = 'sc-sidebar-collapsed-groups';

export const Sidebar: React.FC = () => {
  const {
    currentView,
    setCurrentView,
    currentUser,
    switchRole,
    bookmarks,
    dailyGoals,
    testAttempts,
    questions,
    isSidebarOpen,
    setIsSidebarOpen,
    setIsProfileModalOpen,
    syllabus,
    studentSyllabusRecords,
    institution,
    marketplaceItems,
    channels,
    childDisplayName,
    childMirror,
    platformAdmin,
    platformAdminPreview,
    demo } = useApp();
  /**
   * Inside a demo lens the rail must not offer the DEVELOPER role switcher.
   *
   * `switchRole` swaps in `INITIAL_PROFILES[role]` — the local mock profile, not
   * the demo persona. Tapping it while wearing the demo's Student lens dropped
   * the visitor out of the demo into a fake account that looked like “my main
   * account”, which is exactly what happened in the walk-through. The demo strip
   * at the top of the window carries the four personas; this control is only for
   * a real local account previewing another role.
   */
  const inDemoLens = Boolean(demo?.activeLens);

  /**
   * Which nav groups the user folded away (audit #14). Seeded from the device so
   * the choice survives a reload; every failure path (private mode, blocked
   * storage, bad JSON) falls back to "all groups open", which is the safe
   * default for navigation.
   */
  const [collapsedGroups, setCollapsedGroups] = useState<string[]>(() => {
    try {
      const raw = window.localStorage.getItem(NAV_COLLAPSED_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed.filter((v) => typeof v === 'string') : [];
    } catch {
      return [];
    }
  });

  const toggleGroup = (id: string) => {
    setCollapsedGroups((prev) => {
      const next = prev.includes(id) ? prev.filter((v) => v !== id) : [...prev, id];
      try {
        window.localStorage.setItem(NAV_COLLAPSED_KEY, JSON.stringify(next));
      } catch {
        /* storage unavailable — the fold just does not persist */
      }
      return next;
    });
  };

  const isGroupCollapsed = (id: string) => collapsedGroups.includes(id);

  // Study-layer badges come from the real saved data (decks, maps, requests,
  // groups, unanswered threads) — never a fixed string.
  const { dueCount, incomingRequests } = useStudy();

  /**
   * every row used to carry a chip — totals for
   * history/bookmarks/maps, "Up to date"/"Done" states, group sizes — so the
   * eye had to filter six numbers before it could pick a destination. A badge
   * now means one thing only: *there is something waiting for you*
   * (unread, behind, due, new request, goals left). The plain totals live on
   * the page the row opens; nothing is lost, only un-shouted.
   */
  // Pending goals for TODAY only — older unfinished goals are not today's debt.
  const activeGoalsCount = todaysGoals(dailyGoals).filter((g) => !g.isDone).length;
  // C6: a local-mode parent's own `testAttempts` are always empty — the badge
  // must count the LINKED CHILD's attempts (Supabase mode already scopes
  // `testAttempts` to the child via RLS, so only local needs the mirror).
  const totalAttempts =
    currentUser.role === 'parent' && getStorageMode() !== 'supabase'
      ? Object.values(childMirror).reduce((n, m) => n + (m.testAttempts?.length || 0), 0)
      : testAttempts.length;

  // -- Real computed badge values (no hardcoded/misleading numbers) --
  // Syllabus completion % from the actual syllabus chapter/topic state.
  /**
   * The badge counts the LEARNER's own ticks, not the shared catalogue.
   *
   * `syllabus_chapters` is the published curriculum and every one of its topics
   * ships `completed: false`; a student's ticks live on their own record. Reading
   * the catalogue alone is why the demo student's rail said "Syllabus Tracker 0%"
   * while their tracker showed 53% — the two numbers are computed from different
   * rows and only one of them is the student's.
   */
  const ownRecord = ownSyllabusRecord(studentSyllabusRecords, currentUser);
  // The record already carries THIS learner's chapters; the shared catalogue
  // spans every published class (11 and 8), so counting it would dilute the
  // student's own percentage with another class's untouched chapters.
  const syllabusProgress = topicProgress(
    ownRecord?.chapters?.length ? ownRecord.chapters : syllabus,
  );
  const totalTopics = syllabusProgress.total;
  const syllabusPct = syllabusProgress.percent;
  const syllabusBadge = totalTopics > 0 ? `${syllabusPct}%` : undefined;

  // Marketplace earnings = sum of real item prices (parses the ₹ amount).
  // Uses the store's own parser instead of a local digit-stripper. The old one
  // glued every digit in the string together, so a range like "₹299 – ₹499"
  // became ₹299499 (and "₹1,499 – ₹1,999" became ₹14991999) in the rail's
  // earnings badge — a made-up number next to real items.
  const marketplaceEarnings = Math.round(
    marketplaceItems.reduce((sum, it) => sum + parsePriceToPaise(it.price), 0) / 100,
  );
  const marketplaceBadge =
    marketplaceEarnings > 0
      ? `₹${marketplaceEarnings >= 1000 ? `${(marketplaceEarnings / 1000).toFixed(1)}k` : marketplaceEarnings}`
      : undefined;

  // FIX(m9) note: the old "My Batches & Students" sidebar badge counted
  // distinct batch names across CHAT CHANNELS while the page counted
  // `institution.batches`. That duplicate entry was consolidated into the
  // single portal item (its overview card now shows the real roster), so the
  // badge and its mismatched count are gone with it.
  // Real unread total across visible channels (tracked in AppContext, cleared
  // on open) — no badge at all when everything is read.
  const chatUnreadTotal = channels.reduce((sum, c) => sum + (c.unreadCount || 0), 0);
  const chatUnreadBadge = chatUnreadTotal > 0 ? (chatUnreadTotal > 99 ? '99+' : `${chatUnreadTotal} new`) : undefined;

  // Doubt queue = doubt threads nobody has resolved yet. Real count from the
  // channel list, so the badge disappears when the queue is actually clear.
  const openDoubtCount = channels.filter((c) => c.isDoubtChannel && !c.isResolved).length;
  const teacherDoubtBadge = openDoubtCount > 0 ? `${openDoubtCount} open` : undefined;

  // Institution counts come straight from the institution state.
  const institutionBatchBadge = institution.batches.length > 0 ? `${institution.batches.length} Active` : undefined;
  const institutionStudentBadge = institution.totalStudents > 0 ? institution.totalStudents.toLocaleString('en-IN') : undefined;
  const institutionTeacherBadge = (institution.totalTeachers || institution.teachers.length) > 0
    ? String(institution.totalTeachers || institution.teachers.length)
    : undefined;

  const handleNavClick = (viewId: AppView) => {
    setCurrentView(viewId);
    // On small screens, close the sidebar overlay when a nav item is chosen
    if (window.innerWidth < 1024) {
      setIsSidebarOpen(false);
    }
  };

  // Escape closes the mobile drawer (matches the backdrop tap + close button).
  React.useEffect(() => {
    if (!isSidebarOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && window.innerWidth < 1024) setIsSidebarOpen(false);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [isSidebarOpen, setIsSidebarOpen]);

  // Student Core Navigation Items
  const studentPrimaryItems: NavItem[] = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'institutes', label: 'Explore Institutes', icon: Compass },
    { id: 'doubt-chat', label: 'Chat', icon: HelpCircle, badge: chatUnreadBadge, badgeColor: 'bg-rose-500/20 text-rose-300 border-rose-500/30' },
    { id: 'syllabus', label: 'Syllabus Tracker', icon: MapPin, badge: syllabusBadge, badgeColor: 'bg-blue-500/20 text-blue-300 border-blue-500/30' },
    { id: 'mind-maps', label: 'Mind Map & Flashcards', icon: Network, badge: dueCount > 0 ? `${dueCount} due` : undefined, badgeColor: 'bg-amber-500/20 text-amber-300 border-amber-500/30' },
    { id: 'revise', label: 'Revise', icon: RotateCcw },
    { id: 'study', label: 'Study', icon: BookOpen },
    ...(seesPYQ(currentUser)
      ? [{ id: 'pyq', label: 'Previous Year Questions (PYQs)', icon: FileQuestion } as NavItem]
      : []),
    ...(seesClassroomTests(currentUser)
      ? [{ id: 'test-series', label: 'Classroom Tests', icon: Timer } as NavItem]
      : []),
    { id: 'ncert', label: 'Library', icon: Library },
    { id: 'book-store', label: 'Book Store', icon: Store },
    { id: 'history', label: 'My Tests History', icon: History },
    { id: 'bookmarks', label: 'Bookmark Questions', icon: Bookmark },
  ];

  const studentCommunityItems: NavItem[] = [
    { id: 'friends', label: 'Friends', icon: UserPlus, badge: incomingRequests.length > 0 ? `${incomingRequests.length} new` : undefined, badgeColor: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30' },
    { id: 'study-groups', label: 'Study Groups', icon: Users },
    { id: 'forum', label: 'Discussion Forum', icon: MessagesSquare },
  ];

  const studentToolsItems: NavItem[] = [
    { id: 'daily-goals', label: 'Daily Goals & Targets', icon: CheckSquare, badge: activeGoalsCount > 0 ? `${activeGoalsCount} Left` : undefined, badgeColor: 'bg-amber-500/20 text-amber-300 border-amber-500/30' },
    { id: 'analytics', label: 'Analytics & Readiness', icon: BarChart3 },
    { id: 'ai-tools', label: 'AI Tools', icon: Sparkles },
  ];

  // Parent Role Navigation Items
  // H6: the old 'Live' / 'Live Sync' badges promised a realtime feed the app
  // does not have (Supabase syncs on load/refresh; local mirrors one device).
  const parentSyncBadge = getStorageMode() === 'supabase' ? 'Sync' : 'Mirror';
  const parentMenuItems: NavItem[] = [
    { id: 'parent-mirror', label: 'Child Live Overview', icon: Users, badge: parentSyncBadge, badgeColor: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30' },
    { id: 'syllabus', label: 'Child Syllabus Progress', icon: MapPin, badge: parentSyncBadge, badgeColor: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30' },
    { id: 'doubt-chat', label: 'Chat', icon: HelpCircle, badge: chatUnreadBadge, badgeColor: 'bg-rose-500/20 text-rose-300 border-rose-500/30' },
    { id: 'parent-reports', label: 'AI Progress Guard Reports', icon: Sparkles },
    { id: 'parent-tests', label: 'CBT Test Scorecards', icon: Award, badge: totalAttempts },
    // Badge shows the REAL number of linked children — the old `|| 1` fallback
    // claimed a link existed even for a parent with no child linked yet.
    { id: 'parent-link', label: 'Linked Child Accounts', icon: Link2, badge: (currentUser.linkedChildIds?.length || 0) > 0 ? currentUser.linkedChildIds!.length : undefined },
    { id: 'ai-tools', label: 'AI Tools', icon: Sparkles },
    { id: 'study-groups', label: 'Study Groups', icon: Users },
    { id: 'forum', label: 'Discussion Forum', icon: MessagesSquare },
    { id: 'institutes', label: 'Explore Institutes', icon: Compass },
  ];

  // Teacher Role Navigation Items
  //
  // Consolidation (2026-10-02): teacher-portal, teacher-batches,
  // teacher-doubts, teacher-create-question, teacher-create-test aur
  // teacher-marketplace — chhah alag sidebar entries asal me EK HI page
  // (TeacherDashboard) ke tabs the. Page par pahunchte hi sab tabs upar hi
  // milte hain, isliye flat list chhoti ki gayi. Baaki views (deep links, role
  // redirect) waise hi zinda hain.
  //
  // Redesign (2026-10-02, part 2): the consolidation was right, but it left
  // ONE flat list of eleven entries headed by "Faculty & Content Creator
  // Portal" — 33 characters, and not the word anybody looks for when they
  // want their home screen. A teacher signing in genuinely could not find a
  // dashboard, because nothing in their sidebar was called one.
  //
  // Two changes, no new entries: the portal item is now "Dashboard" with the
  // student side's LayoutDashboard icon, and the rail is split into the same
  // three titled groups the student has had all along. The five tab aliases
  // stay consolidated away — the page's own tab bar already carries them.
  const teacherPrimaryItems: NavItem[] = [
    { id: 'teacher-portal', label: 'Dashboard', icon: LayoutDashboard, badge: teacherDoubtBadge, badgeColor: 'bg-rose-500/20 text-rose-300 border-rose-500/30' },
    { id: 'doubt-chat', label: 'Chat', icon: HelpCircle, badge: chatUnreadBadge, badgeColor: 'bg-rose-500/20 text-rose-300 border-rose-500/30' },
    // Badge is the teacher's REAL subject (profile) — not a hardcoded "Physics".
    { id: 'syllabus', label: 'Student Syllabus Mastery Matrix', icon: MapPin, badge: primarySubject(currentUser), badgeColor: 'bg-purple-500/20 text-purple-300 border-purple-500/30' },
    { id: 'test-series', label: 'Classroom Tests', icon: ListChecks },
  ];

  // Publishing surfaces. These are genuinely their OWN screens (not aliases of
  // a dashboard tab), which is why they are listed and the composer tabs
  // are not.
  const teacherStudioItems: NavItem[] = [
    { id: 'ncert', label: 'Library', icon: Library },
    { id: 'seller-panel', label: 'Meri Books / Bikri', icon: BadgeIndianRupee, badge: marketplaceBadge, badgeColor: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30' },
    { id: 'book-store', label: 'Book Store', icon: Store },
  ];

  const teacherCommunityItems: NavItem[] = [
    { id: 'study-groups', label: 'Study Groups', icon: Users },
    { id: 'forum', label: 'Discussion Forum', icon: MessagesSquare },
    { id: 'ai-tools', label: 'AI Tools', icon: Sparkles },
    { id: 'institutes', label: 'Explore Institutes', icon: Compass },
  ];

  /**
   * The founder's second group: the teaching desk.
   *
   * Only the entries the campus list does NOT already carry — the library,
   * the store and the seller's panel are in `institutionMenuItems` as well,
   * and listing them twice would put the same destination in two groups. The
   * teaching desk itself (questions, tests, doubts) is the one destination
   * an institute account could not open before, which is exactly what the
   * founder flag adds.
   */
  const founderTeachingItems: NavItem[] = [
    { id: 'teacher-portal', label: 'Teaching Desk', icon: LayoutDashboard, badge: teacherDoubtBadge, badgeColor: 'bg-rose-500/20 text-rose-300 border-rose-300/30' },
    ...(hasTeachCap(currentUser, 'T3')
      ? [{ id: 'doubt-chat', label: 'Chat', icon: HelpCircle, badge: chatUnreadBadge, badgeColor: 'bg-rose-500/20 text-rose-300 border-rose-300/30' } as NavItem]
      : []),
    ...(hasTeachCap(currentUser, 'T2')
      ? [{ id: 'test-series', label: 'Classroom Tests', icon: ListChecks } as NavItem]
      : []),
    ...(hasTeachCap(currentUser, 'T5')
      ? [{ id: 'syllabus', label: 'Student Syllabus Mastery Matrix', icon: MapPin, badge: primarySubject(currentUser), badgeColor: 'bg-purple-500/20 text-purple-300 border-purple-500/30' } as NavItem]
      : []),
  ];

  // Institution Admin Navigation Items
  //
  // DESIGNATION-AWARE (2026-10-15): which campus screens a person sees is
  // decided by their institute designation, not by their role alone. A
  // coordinator runs batches, students and tests — they are not shown the
  // faculty roster or the public listing, because they may not open them, and
  // a visible-but-dead entry is worse than an absent one.
  const institutionMenuItems: NavItem[] = [
    { id: 'institution-portal', label: 'Campus Overview', icon: LayoutDashboard, badge: institution.type, badgeColor: 'bg-amber-500/20 text-amber-300 border-amber-500/30' },
    ...(hasCampusCap(currentUser, 'C1')
      ? [{ id: 'institution-batches', label: 'Active Batches', icon: Building2, badge: institutionBatchBadge, badgeColor: 'bg-amber-500/20 text-amber-300 border-amber-500/30' } as NavItem]
      : []),
    ...(hasCampusCap(currentUser, 'C2')
      ? [{ id: 'institution-students', label: 'Enrolled Students', icon: Users, badge: institutionStudentBadge, badgeColor: 'bg-blue-500/20 text-blue-300 border-blue-500/30' } as NavItem]
      : []),
    ...(hasCampusCap(currentUser, 'C3')
      ? [{ id: 'institution-tests', label: 'Campus CBT Exams & Ranks', icon: Award } as NavItem]
      : []),
    ...(hasCampusCap(currentUser, 'C4')
      ? [{ id: 'institution-faculty', label: 'Faculty Showcase', icon: GraduationCap, badge: institutionTeacherBadge, badgeColor: 'bg-purple-500/20 text-purple-300 border-purple-500/30' } as NavItem]
      : []),
    ...(hasCampusCap(currentUser, 'C5')
      ? [
        { id: 'institution-public-profile', label: 'Public Profile', icon: Globe, badge: (institution.listingStatus || 'off') === 'approved' ? 'LIVE' : (institution.listingStatus || 'off') === 'pending' ? '⏳' : 'New', badgeColor: (institution.listingStatus || 'off') === 'approved' ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30' : 'bg-indigo-500/20 text-indigo-300 border-indigo-500/30' } as NavItem,
        { id: 'institution-join-requests', label: 'Join Requests', icon: UserPlus } as NavItem,
      ]
      : []),
    ...(hasCampusCap(currentUser, 'C6')
      ? [{ id: 'institution-settings', label: 'Exams & Classes', icon: Settings } as NavItem]
      : []),
    { id: 'institutes', label: 'Explore Institutes', icon: Compass },
    { id: 'pyq', label: 'Previous Year Questions (PYQs)', icon: FileQuestion },
    { id: 'ncert', label: 'Library', icon: Library },
    { id: 'seller-panel', label: 'Meri Books / Bikri', icon: BadgeIndianRupee },
    { id: 'book-store', label: 'Book Store', icon: Store },
    { id: 'ai-tools', label: 'AI Tools', icon: Sparkles },
  ];

  /**
   * Section heading for the sidebar groups.
   *
   * Audit issue 6 ("Tools & Performance" rendered as 19 characters of ALL CAPS):
   * `uppercase` was applied to every group label, including multi-word phrases.
   * All-caps removes the word-shape cues readers use to scan, so it is reserved
   * here for nothing — these render in sentence case, as real <h2> headings so
   * the groups also show up in a screen reader's heading list. A11y: each
   * heading's id is referenced by its <nav aria-labelledby>, which turns every
   * group into a named navigation landmark (jump between them with a
   * screen reader's landmark shortcuts).
   */
  const renderSectionHeading = (id: string, label: string, accentClass = 'text-slate-400', icon?: React.ReactNode) => {
    const collapsed = isGroupCollapsed(id);
    return (
      <h2 id={id} className="px-0.5">
        {/* A disclosure inside the heading, not a heading that happens to be
            clickable: `aria-expanded` + `aria-controls` name the exact list this
            control folds, and the chevron is decorative (`aria-hidden`) because
            the state is already spoken. */}
        <Button
          variant="ghost"
          fullWidth
          onClick={() => toggleGroup(id)}
          aria-expanded={!collapsed}
          aria-controls={`${id}-list`}
          title={collapsed ? `Show ${label}` : `Hide ${label}`}
          className="tracking-wide"
        >
          {icon}
          <span className={`min-w-0 flex-1 text-left ${accentClass}`}>{label}</span>
          <ChevronDown
            className={`h-3.5 w-3.5 shrink-0 transition-transform motion-reduce:transition-none ${
              collapsed ? '-rotate-90' : ''
            }`}
            aria-hidden="true"
          />
        </Button>
      </h2>
    );
  };

  /**
   * One nav list = one <nav> landmark = one Button vocabulary
   * (src/components/ui/Button.tsx: active = primary, inactive = ghost).
   *
   * Audit issues 5 and 7: labels such as "Previous Year Questions (PYQs)" and
   * "Study Analytics & Readiness" were rendered with `truncate`, so inside the
   * 256px rail they were clipped to "Previous Year Questions (PYQ…" — with no
   * tooltip and no way to read the rest. The cause was the fixed-width rail
   * plus a `truncate` label competing with the badge for the same row. Fix:
   * the label is allowed to wrap (two lines is normal for navigation) and the
   * badge is `shrink-0` so it never squeezes the text.
   */
  const renderNavList = (items: NavItem[], headingId: string) => (
    <nav id={`${headingId}-list`} hidden={isGroupCollapsed(headingId)} aria-labelledby={headingId} className="space-y-0.5">
      {items.map((item) => {
        const Icon = item.icon;
        const isActive = currentView === item.id;
        return (
          <Button
            key={item.id + item.label}
            variant={isActive ? 'primary' : 'ghost'}
            fullWidth
            align="left"
            wrap
            onClick={() => handleNavClick(item.id)}
            aria-current={isActive ? 'page' : undefined}
          >
            <span className="flex min-w-0 items-center gap-2.5">
              <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="min-w-0">{item.label}</span>
            </span>
            {item.badge !== undefined && (
              <span
                className={`ml-auto shrink-0 rounded border px-1.5 py-0.5 font-mono text-xs font-semibold ${
                  item.badgeColor ||
                  (isActive ? 'bg-black/20 text-white border-white/20' : 'bg-slate-800 text-slate-400 border-slate-700')
                }`}
              >
                {item.badge}
              </span>
            )}
          </Button>
        );
      })}
    </nav>
  );

  /**
   * Compact student sidebar: fixed w-60 rail with #080E1A surface,
   * Dashboard→Settings nav items, and Go Premium pinned at the bottom.
   * Replaces the full role-based rail when the user is a student.
   */
  const CompactStudentSidebar = () => (
    <aside
      id="core-navigation-sidebar"
      className="sticky top-0 h-screen w-60 shrink-0 bg-[#080E1A] border-r border-white/[0.06] flex flex-col justify-between p-4 z-40"
    >
      {/* Top: App Logo */}
      <div className="flex items-center gap-2 mb-8">
        <div className="w-6 h-6 bg-gradient-to-br from-cyan-400 to-blue-600 rounded-lg flex items-center justify-center">
          <BookOpen className="w-3 h-3 text-white" />
        </div>
        <span className="text-sm font-bold text-white tracking-tight whitespace-nowrap">
          School-Connect
        </span>
      </div>

      {/* Middle: Navigation */}
      <nav className="flex-1 overflow-y-auto space-y-1 mt-6">
        {[
          { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
          { id: 'institutes', label: 'Explore Institutes', icon: Compass },
          { id: 'doubt-chat', label: 'Chat', icon: HelpCircle, badge: chatUnreadBadge },
          { id: 'syllabus', label: 'Syllabus Tracker', icon: MapPin, badge: syllabusBadge },
          { id: 'mind-maps', label: 'Mind Map & Flashcards', icon: Network, badge: dueCount > 0 ? `${dueCount} due` : undefined },
          { id: 'revise', label: 'Revise', icon: RotateCcw },
          { id: 'study', label: 'Study', icon: BookOpen },
          { id: 'pyq', label: 'Previous Year Questions (PYQs)', icon: FileQuestion },
          { id: 'test-series', label: 'Classroom Tests', icon: Timer },
          { id: 'ncert', label: 'Library', icon: Library },
          { id: 'daily-goals', label: 'Daily Goals & Targets', icon: CheckSquare, badge: activeGoalsCount > 0 ? `${activeGoalsCount} Left` : undefined },
          { id: 'analytics', label: 'Analytics & Readiness', icon: BarChart3 },
          { id: 'ai-tools', label: 'AI Tools', icon: Sparkles },
        ].map((item) => {
          const Icon = item.icon;
          const isActive = currentView === item.id;
          return (
            <Button
              key={item.id}
              variant={isActive ? 'primary' : 'ghost'}
              fullWidth
              align="left"
              onClick={() => handleNavClick(item.id)}
              aria-current={isActive ? 'page' : undefined}
              className="whitespace-nowrap"
            >
              <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="min-w-0 truncate">{item.label}</span>
              {item.badge && (
                <span
                  className="ml-auto shrink-0 rounded bg-blue-600 text-[10px] px-1 py-0.5 rounded-full text-white"
                >
                  {item.badge}
                </span>
              )}
            </Button>
          );
        })}
      </nav>

      {/* Bottom: Go Premium pinned */}
      <div className="mt-4 rounded-2xl p-4 bg-gradient-to-b from-[#131D36] to-[#0B1120] border border-blue-500/20">
        <div className="flex items-start gap-3">
          <div className="w-8 h-8 rounded-xl bg-amber-500/20 border border-amber-500/30 flex items-center justify-center shrink-0">
            <Award className="w-4 h-4 text-amber-400" />
          </div>
          <div className="min-w-0">
            <h2 className="text-xs font-bold text-white whitespace-nowrap">
              Go Premium
            </h2>
            <p className="mt-0.5 text-[10px] text-slate-400 truncate">
              Unlock premium tests, detailed analytics, and more.
            </p>
          </div>
        </div>
        <div className="mt-3">
          <Button
            variant="primary"
            fullWidth
            onClick={() => handleNavClick('book-store')}
            className="text-[10px] py-2 whitespace-nowrap"
          >
            Upgrade Now →
          </Button>
        </div>
      </div>
    </aside>
  );

  return (
    currentUser.role === 'student' ? (
      <CompactStudentSidebar />
    ) : (
      <>
        {/* Mobile Dark Backdrop Overlay */}
      {isSidebarOpen && (
        <div
          id="sidebar-mobile-backdrop"
          onClick={() => setIsSidebarOpen(false)}
          className="fixed inset-0 bg-black/60 backdrop-blur-sm z-30 lg:hidden transition-opacity duration-300 animate-fadeIn"
          aria-hidden="true"
        />
      )}

      {/* Main Sidebar (Collapsible on Desktop & 60% Width Slide-over on Mobile) */}
      <aside
        id="core-navigation-sidebar"
        className={`shrink-0 bg-slate-900 text-slate-300 flex flex-col justify-between select-none z-40 overflow-hidden transition-all duration-300 ease-in-out ${
          // Mobile classes (60% width drawer overlay, leaving 40% open for backdrop)
          isSidebarOpen
            ? 'fixed inset-y-0 left-0 w-[60vw] max-w-[280px] min-w-[220px] shadow-2xl border-r border-slate-800 translate-x-0'
            : 'fixed inset-y-0 left-0 w-[60vw] max-w-[280px] min-w-[220px] -translate-x-full shadow-none border-none pointer-events-none'
        } ${
          // Desktop classes (sticky flex child)
          // E1: the sidebar is a flex child of the fixed-height shell, so it sizes
          // to the row (`h-full`) and keeps its own internal scroll instead of
          // relying on a viewport-derived sticky offset.
          //
          // `lg:min-w-0 lg:max-w-none` are load-bearing, not cosmetic: the mobile
          // branch above sets `min-w-[220px] max-w-[280px]` with no lg: override,
          // and in CSS min-width beats width. So the collapsed rail's `lg:w-0` was
          // silently floored at 220px — the sidebar was invisible (opacity-0,
          // pointer-events-none) but still occupied 220px of the flex row. That
          // reserved strip is exactly the dead space left behind on collapse.
          isSidebarOpen
            ? 'lg:static lg:translate-x-0 lg:w-64 lg:min-w-0 lg:max-w-none lg:h-full lg:border-r lg:border-slate-800 lg:opacity-100 lg:pointer-events-auto'
            : 'lg:static lg:translate-x-0 lg:w-0 lg:min-w-0 lg:max-w-none lg:h-full lg:border-r-0 lg:opacity-0 lg:overflow-hidden lg:pointer-events-none'
        }`}
      >
        <div className="p-3 space-y-4 overflow-y-auto overscroll-contain custom-scrollbar flex-1 min-w-0 min-h-0">
          {/* Top Header with Collapse/Close Button */}
          <div className="flex items-center justify-between pb-2 border-b border-slate-800/80">
            <div className="flex items-center gap-2">
              <h2 className="text-xs font-bold tracking-wide text-slate-400">
                Navigation Menu
              </h2>
              <span className="text-xs px-1.5 py-0.2 rounded bg-blue-500/20 text-blue-300 font-mono">
                {currentUser.role.replace('_', ' ')}
              </span>
            </div>

            <Button
              variant="ghost"
              onClick={() => setIsSidebarOpen(false)}
              title="Hide Navigation Sidebar"
              aria-label="Close sidebar"
            >
              <PanelLeftClose className="w-4 h-4 hidden lg:block" aria-hidden="true" />
              <X className="w-4 h-4 lg:hidden" aria-hidden="true" />
            </Button>
          </div>

          {/* User Profile Card - opens the same profile modal as the navbar
              avatar, so both entry points behave identically. Rendered as a
              real <button> (it used to be a click-only <div>, which keyboard
              and screen-reader users could not reach) and given its own
              aria-label so it is not announced as a duplicate of the navbar
              control (L3). */}
          <Button
            variant="secondary"
            fullWidth
            align="left"
            wrap
            onClick={() => setIsProfileModalOpen(true)}
            className="gap-2.5"
            title="Edit Profile"
            aria-label={`Edit profile for ${currentUser.name || 'your account'} (sidebar)`}
          >
            <span className="w-9 h-9 rounded-full overflow-hidden bg-slate-700 shrink-0 border border-cyan-400/40">
              <img
                src={avatarSrc(currentUser.avatar)}
                alt={currentUser.name || 'User avatar'}
                width={36}
                height={36}
                loading="lazy"
                className="w-full h-full object-cover"
              />
            </span>
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="truncate text-xs font-bold text-white">{currentUser.name}</span>
              <span className="flex items-center gap-1 text-xs text-slate-400">
                <span className={`capitalize font-semibold ${
                  currentUser.role === 'student' ? 'text-cyan-400' :
                  currentUser.role === 'parent' ? 'text-emerald-400' :
                  currentUser.role === 'teacher' ? 'text-purple-400' : 'text-amber-400'
                }`}>
                  {currentUser.role.replace('_', ' ')}
                </span>
                <span aria-hidden="true">•</span>
                <span className="font-mono text-xs text-slate-300">{currentUser.schoolConnectId}</span>
              </span>
            </span>
          </Button>

          {/* Quick Role Switcher in Sidebar (Demo Mode only — hidden for real users) */}
          {canSwitchRoles() && isDemoUser(currentUser) && !inDemoLens && (
            <div className="p-2 rounded-xl bg-slate-900/90 border border-slate-700/60 space-y-1.5">
              <div className="flex items-center justify-between px-1">
                <h2 className="text-xs font-bold text-slate-400 flex items-center gap-1">
                  <Sparkles className="w-3 h-3 text-cyan-400" aria-hidden="true" />
                  <span>Switch Role</span>
                </h2>
                <span className="text-xs px-1.5 py-0.2 rounded bg-blue-500/10 text-blue-300 font-medium">Demo</span>
              </div>
              {/* 4 roles × the shared vocabulary: the current role is `primary`,
                  the other three are `ghost` — so the switcher costs the page two
                  styles, not five. Role accents stay on the icons. */}
              <div className="grid grid-cols-4 gap-1">
                {[
                  { id: 'student' as const, label: 'Student', icon: GraduationCap },
                  { id: 'parent' as const, label: 'Parent', icon: Users },
                  { id: 'teacher' as const, label: 'Teacher', icon: BookOpen },
                  { id: 'institution_admin' as const, label: 'Admin', icon: Building2 },
                ].map((r) => {
                  const Icon = r.icon;
                  const isCurrent = currentUser.role === r.id;
                  return (
                    <Button
                      key={r.id}
                      variant={isCurrent ? 'primary' : 'ghost'}
                      fullWidth
                      onClick={() => (typeof switchRole === 'function' ? switchRole(r.id) : undefined)}
                      className="flex-col gap-0.5"
                      title={`Switch to ${r.label} Persona`}
                      aria-label={`Switch to ${r.label} role`}
                      aria-current={isCurrent ? 'true' : undefined}
                    >
                      <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                      <span className="text-xs">{r.label}</span>
                    </Button>
                  );
                })}
              </div>
            </div>
          )}

        {/* 1. STUDENT ONLY NAVIGATION */}
        {currentUser.role === 'student' && (
          <>
            <div className={NAV_GROUP}>
              {renderSectionHeading('sidebar-core-heading', 'Core Navigation')}
              {renderNavList(studentPrimaryItems, 'sidebar-core-heading')}
            </div>

            <div className={NAV_GROUP}>
              {renderSectionHeading('sidebar-tools-heading', 'Tools & Performance')}
              {renderNavList(studentToolsItems, 'sidebar-tools-heading')}
            </div>

            <div className={NAV_GROUP}>
              {renderSectionHeading(
                'sidebar-community-heading',
                'Community',
                'text-slate-400',
                <Users className="w-3 h-3 text-slate-500" aria-hidden="true" />,
              )}
              {renderNavList(studentCommunityItems, 'sidebar-community-heading')}
            </div>
          </>
        )}

        {/* 2. PARENT ONLY NAVIGATION */}
        {currentUser.role === 'parent' && (
          <div className={NAV_GROUP}>
            {renderSectionHeading(
              'sidebar-parent-heading',
              'Parental Guard Portal',
              'text-emerald-400',
              <Users className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />,
            )}
            {renderNavList(parentMenuItems, 'sidebar-parent-heading')}
          </div>
        )}

        {/* 3. TEACHER ONLY NAVIGATION — same three-group shape as the student
            side (Core Navigation / tools / Community) so the two portals are
            navigated the same way. */}
        {currentUser.role === 'teacher' && (
          <>
            <div className={NAV_GROUP}>
              {renderSectionHeading(
                'sidebar-faculty-heading',
                'Faculty Desk',
                'text-purple-400',
                <GraduationCap className="w-3.5 h-3.5 text-purple-400" aria-hidden="true" />,
              )}
              {renderNavList(teacherPrimaryItems, 'sidebar-faculty-heading')}
            </div>

            <div className={NAV_GROUP}>
              {renderSectionHeading('sidebar-studio-heading', 'Content Studio')}
              {renderNavList(teacherStudioItems, 'sidebar-studio-heading')}
            </div>

            <div className={NAV_GROUP}>
              {renderSectionHeading(
                'sidebar-faculty-community-heading',
                'Community',
                'text-slate-400',
                <Users className="w-3 h-3 text-slate-500" aria-hidden="true" />,
              )}
              {renderNavList(teacherCommunityItems, 'sidebar-faculty-community-heading')}
            </div>
          </>
        )}

        {/* 4. INSTITUTION ADMIN ONLY NAVIGATION */}
        {currentUser.role === 'institution_admin' && (
          <>
            <div className={NAV_GROUP}>
              {renderSectionHeading(
                'sidebar-campus-heading',
                'Institutional Command',
                'text-amber-400',
                <Building2 className="w-3.5 h-3.5 text-amber-400" aria-hidden="true" />,
              )}
              {renderNavList(institutionMenuItems, 'sidebar-campus-heading')}
            </div>

            {/* A FOUNDER (an admin who also teaches) gets a second group for
                the teaching desk. The entries here are the ones the campus
                role does not already carry, so nothing is listed twice. */}
            {isOwnerTeacher(currentUser) && (
              <div className={NAV_GROUP}>
                {renderSectionHeading(
                  'sidebar-founder-heading',
                  'Teaching Desk',
                  'text-purple-400',
                  <GraduationCap className="w-3.5 h-3.5 text-purple-400" aria-hidden="true" />,
                )}
                {renderNavList(founderTeachingItems, 'sidebar-founder-heading')}
              </div>
            )}
          </>
        )}

      </div>

      {/* Footer Role-Specific Banner */}
      <div className="p-3 border-t border-slate-800 bg-slate-950/50">
        {currentUser.role === 'parent' && (
          <div className="p-2.5 rounded-lg bg-emerald-950/40 border border-emerald-500/20 text-xs">
            <div className="flex items-center gap-1.5 text-emerald-300 font-semibold mb-1">
              <Users className="w-3.5 h-3.5 text-emerald-400" />
              <span>Child Mirror Mode</span>
            </div>
            <p className="text-xs text-slate-400 leading-snug">
              Syncing live CBT attempts and study logs from <strong className="text-slate-200">{childDisplayName}</strong>.
            </p>
          </div>
        )}

        {currentUser.role === 'teacher' && (
          <div className="p-2.5 rounded-lg bg-purple-950/40 border border-purple-500/20 text-xs">
            <div className="flex items-center gap-1.5 text-purple-300 font-semibold mb-1">
              <GraduationCap className="w-3.5 h-3.5 text-purple-400" />
              <span>Faculty Desk</span>
            </div>
            <p className="text-xs text-slate-400 leading-snug">
              Curate questions, monitor batch accuracy, and answer doubts for <strong className="text-slate-200">{institution?.name || 'your institution'}</strong>.
            </p>
          </div>
        )}

        {currentUser.role === 'institution_admin' && (
          <div className="p-2.5 rounded-lg bg-amber-950/40 border border-amber-500/20 text-xs">
            <div className="flex items-center gap-1.5 text-amber-300 font-semibold mb-1">
              {isOwnerTeacher(currentUser) ? (
                <GraduationCap className="w-3.5 h-3.5 text-purple-400" />
              ) : (
                <Building2 className="w-3.5 h-3.5 text-amber-400" />
              )}
              <span>{isOwnerTeacher(currentUser) ? 'Founder Hub' : `${DESIGNATION_LABELS[designationOf(currentUser)]} Hub`}</span>
            </div>
            <p className="text-xs text-slate-400 leading-snug">
              {/* Real institution name + live roster count — no hardcoded academy/figures. */}
              {isOwnerTeacher(currentUser) ? 'Teaching and running ' : 'Managing '}
              <strong className="text-slate-200">{currentUser.institutionName || institution?.name || 'your institution'}</strong>
              {institution?.totalStudents > 0 && <> • {institution.totalStudents.toLocaleString('en-IN')} enrolled aspirants</>}.
            </p>
          </div>
        )}

        {/* Legal links — real <a> elements: they ARE navigation, they open in a
            new tab / can be copied, and the legal pages are reachable while
            signed out (App.tsx renders them for guests too).
            All four pages come from LEGAL_PAGE_ORDER, so the sidebar can never
            list a page that does not exist — or miss one that does. */}
        {/* All four legal links stay on ONE horizontal line (no wrap):
            nowrap + whitespace-nowrap + tighter horizontal padding keeps
            Privacy • Terms • Support • Refund on a single row even in the
            narrowest (220px) sidebar drawer. */}
        <nav aria-label="Legal" className="flex flex-nowrap items-center justify-between pt-1">
          {LEGAL_SIDEBAR_LINKS.map((link, index) => (
            <React.Fragment key={link.doc}>
              {index > 0 && (
                <span aria-hidden="true" className="shrink-0 text-xs text-slate-600">
                  •
                </span>
              )}
              <a
                href={`?view=${link.view}`}
                onClick={(e) => {
                  e.preventDefault();
                  setCurrentView(link.view as AppView);
                }}
                className="shrink-0 whitespace-nowrap rounded-md px-1 py-1 text-xs text-slate-400 transition-colors hover:text-blue-300"
              >
                {link.label}
              </a>
            </React.Fragment>
          ))}
        </nav>

        {/* The real capability is server-verified; the opt-in local preview
            only reveals this UI shortcut and never grants API access. Keep its
            single entry pinned outside the scrolling nav. */}
        {/* The demo lives here because it belongs to the ACCOUNT, not to a
            role: whoever may load it finds the same three buttons in the same
            place, and the card hides itself for everyone else. */}
        <DemoSchoolCard />

        {(platformAdmin || platformAdminPreview) && (
          <nav aria-label="Platform administration" className="mt-2 border-t border-slate-800/70 pt-2">
            <Button
              variant={currentView === 'admin-console' ? 'primary' : 'secondary'}
              fullWidth
              align="left"
              onClick={() => handleNavClick('admin-console')}
              title={platformAdminPreview && !platformAdmin ? 'Open Platform Admin Console · Preview only' : 'Open Platform Admin Console'}
              aria-label="Open Platform Admin Console"
              aria-current={currentView === 'admin-console' ? 'page' : undefined}
            >
              <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-300" aria-hidden="true" />
              <span className="flex-1">Platform Admin</span>
              {platformAdminPreview && !platformAdmin && (
                <span className="rounded-full border border-amber-300/25 bg-amber-300/10 px-1.5 py-0.5 text-xs font-semibold text-amber-200">Preview</span>
              )}
            </Button>
          </nav>
        )}
      </div>
    </aside>
    </>)
  );
};

