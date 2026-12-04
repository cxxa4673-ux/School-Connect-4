import React, { useState, useEffect, useRef } from 'react';
import { useApp, type AppView } from '../../context/AppContext';
import { canSwitchRoles } from '../../lib/config';
import { isDemoUser } from '../../lib/userScope';
import { daysUntilExam, nextExamDate } from '../../lib/examSchedule';
import { currentStreakDays } from '../../lib/dailyGoals';
import { copyText } from '../../lib/clipboard';
import { UserRole } from '../../types';
import {
  GraduationCap,
  Sparkles,
  Copy,
  Check,
  BookOpen,
  ChevronDown,
  Building2,
  Users,
  ShieldCheck,
  Menu,
  LogOut,
  Sun,
  Moon,
  Flame,
} from 'lucide-react';
import { NO_ASSISTANT_VIEWS } from '../../lib/assistantVisibility';
import { avatarSrc } from '../../lib/avatar';
import { motion, AnimatePresence } from 'motion/react';
import { navbarSlideDuration } from '../ui/animations';
import { Button } from '../ui/Button';
import { useTheme } from '../../context/ThemeContext';
import { canSelectExam, examSwitchOptions, isSchoolOnly, studentStudyLabel } from '../../lib/trackRules';
import { isOwnerTeacher, designationOf, DESIGNATION_BADGES } from '../../lib/designations';
import { rearmTimer } from '../../lib/dismissTimer';

/** Short, contextual labels for the compact signed-in mobile header. */
const MOBILE_VIEW_TITLES: Partial<Record<AppView, string>> = {
  dashboard: 'Dashboard',
  study: 'Study',
  revise: 'Revision',
  ncert: 'Library',
  pyq: 'PYQ Explorer',
  'test-series': 'Tests',
  'cbt-engine': 'Live Test',
  'cbt-live': 'Live Test',
  'test-result': 'Test Result',
  syllabus: 'Syllabus',
  'doubt-chat': 'Chat',
  chat: 'Chat',
  history: 'History',
  bookmarks: 'Bookmarks',
  'daily-goals': 'Daily Goals',
  'ai-tools': 'AI Tools',
  'mind-maps': 'Mind Maps',
  analytics: 'Analytics',
  friends: 'Friends',
  'study-groups': 'Study Groups',
  forum: 'Forum',
  'book-store': 'Book Store',
  'seller-panel': 'Seller Panel',
  'parent-mirror': 'Child Overview',
  'parent-reports': 'Reports',
  'parent-link': 'Linked Children',
  'parent-tests': 'Tests',
  'teacher-portal': 'Faculty Desk',
  'teacher-batches': 'Batches',
  'teacher-doubts': 'Student Doubts',
  'institution-portal': 'Campus',
  'institution-batches': 'Batches',
  'institution-students': 'Students',
  'institution-faculty': 'Faculty',
  'institution-tests': 'Tests',
  'institution-settings': 'Settings',
  'institution-payments': 'Student payments',
  'admin-console': 'Admin Console',
  contact: 'Support',
  privacy: 'Privacy',
  tos: 'Terms',
  refund: 'Refunds',
};

export const Navbar: React.FC = () => {
  const { theme, toggleTheme } = useTheme();
  const {
    currentUser,
    currentView,
    switchRole,
    currentExam,
    setCurrentExam,
    enrollExam,
    availableExams,
    setCurrentView,
    isSidebarOpen,
    setIsSidebarOpen,
    toggleSidebar,
    isAIAssistantOpen,
    setIsAIAssistantOpen,
    setIsProfileModalOpen,
    setIsAuthModalOpen,
    setIsRoleSheetOpen,
    isAuthenticated,
    logoutAccount,
    childDisplayName,
    institution,
    platformAdmin,
    dailyGoals,
  } = useApp();

  const [copiedId, setCopiedId] = useState(false);
  const copiedTimer = useRef<number | null>(null);
  const [isRoleDropdownOpen, setIsRoleDropdownOpen] = useState(false);
  // FIX(M11, second surface): the bottom-sheet switcher got the honest copy and
  // the confirmation gate, but THIS navbar dropdown is a separate control and it
  // still called switchRole() on a single click. Same problem, same fix: a real
  // account has to confirm, a seeded demo account switches straight away.
  const [pendingRole, setPendingRole] = useState<UserRole | null>(null);
  const [isExamDropdownOpen, setIsExamDropdownOpen] = useState(false);

  // Close dropdowns on outside click / Escape — `onMouseLeave` alone never
  // fires on touch devices, so an opened menu used to stay stuck on screen.
  const examDropdownRef = useRef<HTMLDivElement>(null);
  const roleDropdownRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!isExamDropdownOpen && !isRoleDropdownOpen) return;
    const onPointerDown = (e: MouseEvent | TouchEvent) => {
      const t = e.target as Node;
      if (
        isExamDropdownOpen &&
        examDropdownRef.current &&
        !examDropdownRef.current.contains(t)
      ) {
        setIsExamDropdownOpen(false);
      }
      if (
        isRoleDropdownOpen &&
        roleDropdownRef.current &&
        !roleDropdownRef.current.contains(t)
      ) {
        setIsRoleDropdownOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsExamDropdownOpen(false);
        setIsRoleDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('touchstart', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('touchstart', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [isExamDropdownOpen, isRoleDropdownOpen]);

  // Keep the selected exam's year in the selector without reintroducing the
  // removed countdown/status pill.
  const examDate = nextExamDate(currentExam);
  const examYearLabel = examDate ? `${currentExam} ${examDate.getFullYear()}` : currentExam;
  const examDaysLeft = daysUntilExam(currentExam);
  // Grouped prep-track choices: the exams this student already enrolled in,
  // then the rest of the catalogue under "Add another exam".
  const examSwitch = examSwitchOptions(currentUser, availableExams);
  const streakDays = currentUser.role === 'student' ? currentStreakDays(dailyGoals) : 0;

  // Navigate to current role's respective home dashboard
  const handleLogoClick = () => {
    let targetHomeView: any = 'dashboard';
    switch (currentUser.role) {
      case 'parent':
        targetHomeView = 'parent-mirror';
        break;
      case 'teacher':
        targetHomeView = 'teacher-portal';
        break;
      case 'institution_admin':
        targetHomeView = 'institution-portal';
        break;
      case 'student':
      default:
        targetHomeView = 'dashboard';
        break;
    }
    setCurrentView(targetHomeView);
    if (window.innerWidth < 1024) {
      setIsSidebarOpen(false);
    }
  };

  const getRoleHomeTitle = () => {
    switch (currentUser.role) {
      case 'parent':
        return 'Go to Parent Dashboard';
      case 'teacher':
        return 'Go to Teacher Faculty Portal';
      case 'institution_admin':
        return 'Go to Campus Dashboard';
      case 'student':
      default:
        return 'Go to Student Dashboard';
    }
  };

  const handleRoleButtonClick = () => {
    if (window.innerWidth < 768) {
      setIsRoleSheetOpen(true);
    } else {
      setIsRoleDropdownOpen(!isRoleDropdownOpen);
    }
  };

  const copyConnectId = async () => {
    // Only show "Copied" when the copy actually landed — the old
    // fire-and-forget call reported success even when the clipboard API
    // rejected (http origins, older WebViews).
    const ok = await copyText(currentUser.schoolConnectId);
    if (ok) {
      setCopiedId(true);
      rearmTimer(copiedTimer, () => setCopiedId(false), 2000);
    }
  };

  const roleLabels: Record<
    UserRole,
    { label: string; icon: any; color: string }
  > = {
    student: {
      label: 'Student',
      icon: GraduationCap,
      color: 'bg-blue-600 text-white',
    },
    parent: {
      label: 'Parent',
      icon: Users,
      color: 'bg-emerald-600 text-white',
    },
    teacher: {
      label: 'Faculty / Teacher',
      icon: BookOpen,
      color: 'bg-purple-600 text-white',
    },
    institution_admin: {
      label: 'Institution Admin',
      icon: Building2,
      color: 'bg-amber-600 text-white',
    },
  };

  return (
    <motion.header
      id="app-navbar"
      initial={{ y: -80, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ duration: navbarSlideDuration, ease: [0.22, 1, 0.36, 1] }}
      className="safe-area-pt sticky top-0 z-40 shrink-0 bg-slate-900 border-b border-slate-800 text-slate-100 shadow-md"
    >
      <div className="relative max-w-7xl mx-auto px-2 sm:px-4 lg:px-6 h-[52px] md:h-14 flex items-center justify-between gap-1.5 sm:gap-2">
        {/* On phones the brand lockup is redundant after sign-in. Keep the
            navigation trigger, show the current location in the visual centre,
            and reserve the right edge for the account avatar. */}
        <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
          {/* 3-Line Hamburger Menu Button */}
          <Button
            id="sidebar-hamburger-toggle-button"
            variant={isSidebarOpen ? 'primary' : 'secondary'}
            onClick={toggleSidebar}
            title={
              isSidebarOpen
                ? 'Hide Side Navigation Bar'
                : 'Show Side Navigation Bar'
            }
            aria-label="Toggle Side Navigation Bar"
            aria-expanded={isSidebarOpen}
            aria-controls="core-navigation-sidebar"
          >
            <Menu className="w-5 h-5" aria-hidden="true" />
          </Button>

          {/* School-Connect Logo with Dynamic Role Home Navigation */}
          <Button
            id="school-connect-main-logo-button"
            variant="ghost"
            align="left"
            onClick={handleLogoClick}
            className="hidden md:inline-flex group gap-2.5 tracking-tight"
            title={getRoleHomeTitle()}
            aria-label={getRoleHomeTitle()}
          >
            {/* Logo Icon with glowing ring and role accent */}
            <div className="relative">
              <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-gradient-to-tr from-cyan-500 via-blue-600 to-indigo-600 flex items-center justify-center text-white shadow-md shadow-blue-500/25 border border-white/20 group-hover:scale-105 group-hover:shadow-blue-500/40 transition-all duration-200 shrink-0">
                <GraduationCap className="w-5 h-5 transition-transform duration-200 group-hover:rotate-[-6deg]" />
              </div>
              {/* Role Status Dot on Logo */}
              <span
                className={`absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full border-2 border-slate-900 shadow-sm ${
                  currentUser.role === 'student'
                    ? 'bg-cyan-400 shadow-cyan-400/50'
                    : currentUser.role === 'parent'
                      ? 'bg-emerald-400 shadow-emerald-400/50'
                      : currentUser.role === 'teacher'
                        ? 'bg-purple-400 shadow-purple-400/50'
                        : 'bg-amber-400 shadow-amber-400/50'
                }`}
                title={`Active Role: ${currentUser.role.replace('_', ' ')}`}
              />
            </div>

            {/* Keep the icon but collapse the wordmark on very narrow phones.
                Four padded header controls plus the full wordmark exceeded a
                320–360px viewport and the global overflow guard clipped the
                profile action. The wordmark returns as soon as there is room. */}
            <div className="hidden min-[390px]:flex flex-col">
              <div className="flex items-center gap-1.5 leading-none">
                <span className="text-white font-black text-base sm:text-lg tracking-tight group-hover:text-slate-100 transition-colors">
                  School
                  <span className="text-cyan-400 group-hover:text-cyan-300 transition-colors">
                    Connect
                  </span>
                </span>
                <span
                  className={`hidden xl:inline-block text-xs font-extrabold uppercase px-1.5 py-0.2 rounded-md border tracking-wider ${
                    currentUser.role === 'student'
                      ? 'bg-cyan-950/60 text-cyan-300 border-cyan-500/40'
                      : currentUser.role === 'parent'
                        ? 'bg-emerald-950/60 text-emerald-300 border-emerald-500/40'
                        : currentUser.role === 'teacher'
                          ? 'bg-purple-950/60 text-purple-300 border-purple-500/40'
                          : 'bg-amber-950/60 text-amber-300 border-amber-500/40'
                  }`}
                >
                  {/* An institute account carries its DESIGNATION — the one
                      word that says whether it also teaches. */}
                  {currentUser.role === 'institution_admin'
                    ? DESIGNATION_BADGES[designationOf(currentUser)]
                    : currentUser.role}
                </span>
              </div>
              <span className="text-xs text-slate-400 font-medium leading-tight hidden sm:inline group-hover:text-slate-300 transition-colors mt-0.5">
                {currentUser.role === 'parent'
                  ? 'Child Progress Dashboard'
                  : currentUser.role === 'teacher'
                    ? 'Faculty & Class Batches Portal'
                    : currentUser.role === 'institution_admin'
                      ? isOwnerTeacher(currentUser)
                        ? 'Campus & Teaching Desk'
                        : 'Campus CBT & Roster Management'
                      : 'CBT Mock & AI Prep Workspace'}
              </span>
            </div>
          </Button>

          {/* Exam Selector Dropdown - ONLY for Student, and ONLY when this
              student actually has a prep track (trackRules.seesPYQ).

              Two cases lose the switcher on purpose:
                • Class 1–8 — no entrance track at all (canSelectExam false).
                • SCHOOL ONLY — the student said "not preparing for any exam",
                  so there is nothing to switch between; showing a JEE/NEET
                  picker here is how the old build invented a goal they never
                  chose. The disabled chip says which track they are on. */}
          {currentUser.role === 'student' &&
            (isSchoolOnly(currentUser) || !canSelectExam(currentUser.standardClass)) && (
            <div className="relative hidden md:block">
              <Button
                variant="secondary"
                disabled
                title={`Study track: ${studentStudyLabel(currentUser)}${currentUser.standardClass ? ` · ${currentUser.standardClass}` : ''}`}
              >
                <span className="w-2 h-2 rounded-full bg-emerald-400" aria-hidden="true" />
                <span>{studentStudyLabel(currentUser)}</span>
              </Button>
            </div>
          )}
          {currentUser.role === 'student' &&
            !isSchoolOnly(currentUser) &&
            canSelectExam(currentUser.standardClass) && (
            <div className="relative hidden md:block" ref={examDropdownRef}>
              <Button
                variant="secondary"
                onClick={() => setIsExamDropdownOpen(!isExamDropdownOpen)}
                title="Change Target Exam"
                aria-haspopup="menu"
                aria-expanded={isExamDropdownOpen}
              >
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" aria-hidden="true" />
                <span>{examYearLabel}</span>
                {examDaysLeft !== null && (
                  <span className="hidden xl:inline font-mono text-emerald-300">
                    {/* "0d left" reads like a stopped counter on exam day. */}
                    {examDaysLeft === 0 ? '· today' : `· ${examDaysLeft}d left`}
                  </span>
                )}
                <ChevronDown className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
              </Button>

              {isExamDropdownOpen && (
                <div
                  className="absolute left-0 mt-1 w-48 bg-slate-800 border border-slate-700 rounded-lg shadow-xl py-1 z-50 text-xs"
                  onMouseLeave={() => setIsExamDropdownOpen(false)}
                >
                  <div className="px-3 py-1 text-xs font-semibold text-slate-400 border-b border-slate-700">
                    Your exams
                  </div>
                  {examSwitch.enrolled.map((exam) => (
                    <Button
                      key={exam}
                      variant={currentExam === exam ? 'primary' : 'ghost'}
                      fullWidth
                      align="left"
                      onClick={() => {
                        setCurrentExam(exam);
                        setIsExamDropdownOpen(false);
                      }}
                      aria-current={currentExam === exam ? 'true' : undefined}
                    >
                      <span className="flex-1">{exam}</span>
                      {currentExam === exam && (
                        <Check className="w-3.5 h-3.5" aria-hidden="true" />
                      )}
                    </Button>
                  ))}
                  {/* Picking an exam here ADDS it to the prep track
                      (AppContext.enrollExam — an explicit enrolment, unlike the
                      section above which only changes what you are viewing). A
                      second exam JOINS the first instead of overwriting it. */}
                  {examSwitch.more.length > 0 && (
                    <>
                      <div className="px-3 py-1 mt-1 text-xs font-semibold text-slate-400 border-t border-b border-slate-700">
                        Add another exam
                      </div>
                      {examSwitch.more.map((exam) => (
                        <Button
                          key={exam}
                          variant="ghost"
                          fullWidth
                          align="left"
                          onClick={() => {
                            enrollExam(exam);
                            setIsExamDropdownOpen(false);
                          }}
                        >
                          <span className="flex-1">{exam}</span>
                        </Button>
                      ))}
                    </>
                  )}
                </div>
              )}
            </div>
          )}

          {currentUser.role === 'student' && (
            <Button
              variant="secondary"
              onClick={() => setCurrentView('daily-goals')}
              className="hidden lg:inline-flex"
              title={streakDays > 0 ? `${streakDays}-day study streak` : 'Start your study streak'}
            >
              <Flame className="w-3.5 h-3.5 text-amber-400" aria-hidden="true" />
              <span className="font-semibold">
                {streakDays > 0
                  ? `${streakDays}-Day Streak`
                  : 'Start Streak'}
              </span>
            </Button>
          )}

          {/* Role Status Pills for Non-Student Roles */}
          {currentUser.role === 'parent' && (
            <Button
              variant="secondary"
              onClick={() => setCurrentView('parent-link')}
              className="hidden md:inline-flex"
              title="Manage linked children"
            >
              <Users className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
              <span>
                Monitoring: <strong>{childDisplayName}</strong>
              </span>
            </Button>
          )}

          {currentUser.role === 'teacher' && (
            <div className="hidden md:flex items-center gap-2 rounded-md min-h-9 px-3.5 py-2 text-xs font-semibold bg-slate-800 border border-slate-700 text-slate-200">
              <BookOpen className="w-3.5 h-3.5 text-purple-400" aria-hidden="true" />
              {/* Real subject/department from the profile — never a hardcoded "Physics Dept". */}
              <span>
                Faculty Desk
                {(currentUser.subject || currentUser.department) && (
                  <>
                    {' '}
                    •{' '}
                    <strong>
                      {currentUser.subject || currentUser.department}
                    </strong>
                  </>
                )}
              </span>
            </div>
          )}

          {currentUser.role === 'institution_admin' && (
            <div className="hidden md:flex items-center gap-2 rounded-md min-h-9 px-3.5 py-2 text-xs font-semibold bg-slate-800 border border-slate-700 text-slate-200">
              <Building2 className="w-3.5 h-3.5 text-amber-400" aria-hidden="true" />
              {/* Real institution name — never a hardcoded academy. */}
              <span>
                Institute Admin
                {(currentUser.institutionName || institution?.name) && (
                  <>
                    {' '}
                    •{' '}
                    <strong>
                      {currentUser.institutionName || institution?.name}
                    </strong>
                  </>
                )}
              </span>
            </div>
          )}
        </div>

        <div
          className="role-mobile-view-title pointer-events-none absolute left-1/2 top-1/2 w-[46vw] -translate-x-1/2 -translate-y-1/2 truncate text-center text-sm font-bold text-slate-100 md:hidden"
          aria-live="polite"
        >
          {MOBILE_VIEW_TITLES[currentView] || 'School-Connect'}
        </div>

        {/* Right: Unique School-Connect ID, AI Assistant, Role Switcher, Profile.
            five controls sat in one row with 8px between them, so a
            mis-tap could land on your profile (or sign out) instead of the ID
            pill. 12px + the components' own min-h-9 keeps the strip tight but
            separates the targets. */}
        <div className="flex items-center gap-1.5 md:gap-3">
          {/* Unique School-Connect ID Pill */}
          {/* All right-cluster controls share the same h-9 + rounded-lg metric so
              the row reads as one even strip (they used to be 4 different heights). */}
          <Button
            variant="secondary"
            onClick={copyConnectId}
            className="hidden md:inline-flex"
            title="Click to copy your unique School-Connect ID for Parents or Institutions"
          >
            <span className="text-xs text-slate-400 font-mono">ID:</span>
            <span className="font-bold font-mono text-blue-300">{currentUser.schoolConnectId}</span>
            {copiedId ? (
              <Check className="w-3 h-3 text-emerald-400" aria-hidden="true" />
            ) : (
              <Copy className="w-3 h-3 text-slate-400" aria-hidden="true" />
            )}
          </Button>

          {/* Proactive Connect AI Tutor Button (Navbar on Desktop, bottom bar on Mobile) */}
          {!NO_ASSISTANT_VIEWS.has(currentView) && (
            <Button
              variant={isAIAssistantOpen ? 'primary' : 'secondary'}
              onClick={() => setIsAIAssistantOpen(!isAIAssistantOpen)}
              className="hidden md:inline-flex"
              aria-pressed={isAIAssistantOpen}
              aria-label="Connect AI tutor"
            >
              <Sparkles className="w-3.5 h-3.5 text-blue-300 animate-pulse" aria-hidden="true" />
              <span>Connect AI</span>
            </Button>
          )}

          {/* Dark / Light mode toggle — animated sun/moon swap (Feature: theme) */}
          <Button
            variant="secondary"
            onClick={toggleTheme}
            aria-label={
              theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'
            }
            title={
              theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'
            }
            className="hidden md:inline-flex relative overflow-hidden"
          >
            <AnimatePresence mode="wait" initial={false}>
              {theme === 'dark' ? (
                <motion.span
                  key="moon"
                  initial={{ rotate: -90, scale: 0.4, opacity: 0 }}
                  animate={{ rotate: 0, scale: 1, opacity: 1 }}
                  exit={{ rotate: 90, scale: 0.4, opacity: 0 }}
                  transition={{ type: 'spring', stiffness: 400, damping: 22 }}
                  className="flex items-center justify-center"
                >
                  <Moon className="w-4 h-4 text-indigo-300" />
                </motion.span>
              ) : (
                <motion.span
                  key="sun"
                  initial={{ rotate: 90, scale: 0.4, opacity: 0 }}
                  animate={{ rotate: 0, scale: 1, opacity: 1 }}
                  exit={{ rotate: -90, scale: 0.4, opacity: 0 }}
                  transition={{ type: 'spring', stiffness: 400, damping: 22 }}
                  className="flex items-center justify-center"
                >
                  <Sun className="w-4 h-4 text-amber-500" />
                </motion.span>
              )}
            </AnimatePresence>
          </Button>

          {/* Role Switcher — visible ONLY where switching actually works
              (local mode, no Supabase backend). In Supabase mode the role is
              bound to the authenticated account, so hiding the control here
              means there is never a button that silently does nothing —
              it matches switchRole() enforcement exactly. */}
          {canSwitchRoles() && (
            <div className="relative" ref={roleDropdownRef}>
              <Button
                variant="secondary"
                onClick={handleRoleButtonClick}
                title="Preview another persona (Student, Parent, Teacher, Institution)"
                aria-haspopup="menu"
                aria-expanded={isRoleDropdownOpen}
              >
                <div
                  className={`w-2.5 h-2.5 rounded-full ${
                    currentUser.role === 'student'
                      ? 'bg-cyan-400 shadow-sm shadow-cyan-400'
                      : currentUser.role === 'parent'
                        ? 'bg-emerald-400 shadow-sm shadow-emerald-400'
                        : currentUser.role === 'teacher'
                          ? 'bg-purple-400 shadow-sm shadow-purple-400'
                          : 'bg-amber-400 shadow-sm shadow-amber-400'
                  }`}
                />
                <span className="capitalize font-bold text-xs">
                  {currentUser.role.replace('_', ' ')}
                </span>
                <ChevronDown className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
              </Button>

              {isRoleDropdownOpen && (
                <div
                  className="absolute right-0 mt-1 w-52 bg-slate-800 border border-slate-700 rounded-lg shadow-2xl py-1 z-50 text-xs"
                  onMouseLeave={() => setIsRoleDropdownOpen(false)}
                >
                  <div className="px-3 py-1.5 text-xs font-bold text-slate-400 border-b border-slate-700 flex items-center justify-between">
                    {/* FIX(M11): "Switch Role / Dual-Entry" told a teacher with a real
                      account that this changes their role. It does not — switchRole()
                      swaps the live session's lens only, and the account record keeps
                      its role. Say what it actually does. */}
                    <span>Preview another persona</span>
                    <span className="text-xs text-blue-400 font-normal">
                      {isDemoUser(currentUser) ? 'Demo' : 'Session only'}
                    </span>
                  </div>
                  {(Object.keys(roleLabels) as UserRole[]).map((role) => {
                    const item = roleLabels[role];
                    const Icon = item.icon;
                    const isCurrent = currentUser.role === role;
                    return (
                      <Button
                        key={role}
                        variant={isCurrent ? 'primary' : 'ghost'}
                        fullWidth
                        align="left"
                        onClick={() => {
                        // FIX(M11): a confirmed real account gets one chance to
                        // read what this does before the session changes.
                        if (!isDemoUser(currentUser)) {
                          setPendingRole(role);
                          return;
                        }
                        switchRole(role);
                        setIsRoleDropdownOpen(false);
                        }}
                        aria-label={`Preview ${item.label} persona`}
                        aria-current={isCurrent ? 'true' : undefined}
                      >
                        <Icon className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
                        <span className="flex-1">{item.label}</span>
                        {isCurrent && (
                          <Check className="w-3.5 h-3.5" aria-hidden="true" />
                        )}
                      </Button>
                    );
                  })}
                  {pendingRole && (
                    <div className="mx-2 my-2 p-2.5 rounded-lg bg-slate-900 border border-amber-500/40 space-y-2">
                      <p className="text-xs leading-snug text-slate-300">
                        Previewing the{' '}
                        <span className="font-bold text-white capitalize">
                          {pendingRole.replace('_', ' ')}
                        </span>{' '}
                        lens. Your account is
                        <span className="font-bold"> not</span> changed — sign
                        back in with your email to return to it.
                      </p>
                      <div className="flex gap-1.5">
                        <Button
                          variant="primary"
                          className="flex-1"
                          onClick={() => {
                            switchRole(pendingRole);
                            setPendingRole(null);
                            setIsRoleDropdownOpen(false);
                          }}
                        >
                          Preview anyway
                        </Button>
                        <Button
                          variant="secondary"
                          className="flex-1"
                          onClick={() => setPendingRole(null)}
                        >
                          Cancel
                        </Button>
                      </div>
                    </div>
                  )}
                  <div className="border-t border-slate-700 pt-1 mt-1 space-y-0.5">
                    {(isDemoUser(currentUser) || platformAdmin) && (
                      <Button
                        variant="ghost"
                        fullWidth
                        align="left"
                        onClick={() => {
                          setCurrentView('admin-console');
                          setIsRoleDropdownOpen(false);
                        }}
                      >
                        <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
                        <span className="flex-1 text-emerald-400">Platform Admin Console</span>
                        <span className="text-xs px-1.5 py-0.2 rounded bg-emerald-500/20 text-emerald-300">Admin</span>
                      </Button>
                    )}
                    <Button
                      variant="ghost"
                      fullWidth
                      align="left"
                      onClick={() => {
                        setIsAuthModalOpen(true);
                        setIsRoleDropdownOpen(false);
                      }}
                    >
                      <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                      <span className="flex-1 text-blue-400">Create Custom Account</span>
                    </Button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* User Profile Avatar / Modal Trigger */}
          <Button
            id="navbar-profile-avatar-button"
            variant="ghost"
            onClick={() => setIsProfileModalOpen(true)}
                        title="Edit Profile"
            aria-label={`Edit profile for ${currentUser.name || 'your account'} (top bar)`}
          >
            <img
              src={avatarSrc(currentUser.avatar)}
              alt={currentUser.name}
              loading="lazy"
              decoding="async"
              className="w-7 h-7 shrink-0 rounded-full object-contain border border-blue-500/50"
            />
          </Button>

          {/* Sign Out (only for real, authenticated accounts) */}
          {isAuthenticated && (
            <Button
              id="navbar-signout-button"
              variant="ghost"
              onClick={() => logoutAccount()}
                            title="Sign Out"
              aria-label="Sign Out"
            >
              <LogOut className="w-4 h-4" aria-hidden="true" />
            </Button>
          )}
        </div>
      </div>
    </motion.header>
  );
};
