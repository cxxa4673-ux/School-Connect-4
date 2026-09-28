import React, { useState, useEffect, useRef } from 'react';
import { useApp } from '../../context/AppContext';
import { canSwitchRoles } from '../../lib/config';
import { isDemoUser } from '../../lib/userScope';
import { nextExamDate } from '../../lib/examSchedule';
import { copyText } from '../../lib/clipboard';
import { UserRole } from '../../types';
import {
  GraduationCap,
  Sparkles,
  Copy,
  Check,
  Clock,
  BookOpen,
  ChevronDown,
  Building2,
  Users,
  ShieldCheck,
  Flame,
  Menu,
  LogOut,
  Sun,
  Moon,
} from 'lucide-react';
import { NO_ASSISTANT_VIEWS } from '../../lib/assistantVisibility';
import { avatarSrc } from '../../lib/avatar';
import { localDayKey } from '../../lib/dailyGoals';
// ✨ Animation: motion/react + navbar slide-down + spring buttons (spec #2 & #7)
import { motion, AnimatePresence } from 'motion/react';
import {
  navbarSlideDuration,
  StreakCounter,
  AnimatedButton,
} from '../ui/animations';
import { useTheme } from '../../context/ThemeContext';

export const Navbar: React.FC = () => {
  const { theme, toggleTheme } = useTheme();
  const {
    currentUser,
    currentView,
    switchRole,
    currentExam,
    setCurrentExam,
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
    dailyGoals,
    institution,
    platformAdmin,
  } = useApp();

  const [copiedId, setCopiedId] = useState(false);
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

  // Live streak (consecutive days with a completed goal) — never hardcoded.
  const streakDays = (() => {
    const done = new Set(
      dailyGoals
        .filter((g) => g.isDone && g.date)
        .map((g) => String(g.date).slice(0, 10)),
    );
    if (done.size === 0) return 0;
    let s = 0;
    const c = new Date();
    // Local day keys (goals are stamped local) — a UTC key rolled over hours
    // before local midnight and skewed the streak in the evening.
    if (!done.has(localDayKey(c))) c.setDate(c.getDate() - 1);
    while (done.has(localDayKey(c))) {
      s += 1;
      c.setDate(c.getDate() - 1);
    }
    return s;
  })();

  // M13: exam countdown from RECURRING annual windows (month/day), rolled
  // forward to the next occurrence (see lib/examSchedule.ts — shared with the
  // Revision Hub and Syllabus Tracker so every screen shows the same year).
  const examDate = nextExamDate(currentExam);
  const daysLeft = examDate
    ? Math.max(0, Math.ceil((examDate.getTime() - Date.now()) / 86400000))
    : null;
  const examLabel = examDate
    ? examDate.toLocaleDateString(undefined, {
        month: 'short',
        year: 'numeric',
      })
    : '';
  // "JEE Main 2027" — target year derived from the real next window, never a
  // hardcoded string that goes stale.
  const examYearLabel = examDate
    ? `${currentExam} ${examDate.getFullYear()}`
    : currentExam;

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
        targetHomeView = 'institution-batches';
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
        return 'Go to Parent Live Mirror';
      case 'teacher':
        return 'Go to Teacher Faculty Portal';
      case 'institution_admin':
        return 'Go to Institution Admin Batches';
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
      setTimeout(() => setCopiedId(false), 2000);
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
      label: 'Parent (Mirror)',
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
    // ✨ Animation: navbar slides down from the top on page load (y: -100% → 0, 0.6s)
    <motion.header
      initial={{ y: -80, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ duration: navbarSlideDuration, ease: [0.22, 1, 0.36, 1] }}
      className="sticky top-0 z-40 shrink-0 bg-slate-900 border-b border-slate-800 text-slate-100 shadow-md"
    >
      <div className="max-w-7xl mx-auto px-3 sm:px-4 lg:px-6 h-14 flex items-center justify-between gap-2">
        {/* Brand & 3-Line Menu Toggle */}
        <div className="flex items-center gap-2.5 sm:gap-3">
          {/* 3-Line Hamburger Menu Button */}
          <button
            id="sidebar-hamburger-toggle-button"
            onClick={toggleSidebar}
            className={`w-9 h-9 rounded-lg border transition-all duration-200 flex items-center justify-center ${
              isSidebarOpen
                ? 'bg-blue-600/20 text-blue-300 border-blue-500/40 hover:bg-blue-600/30'
                : 'bg-slate-800/90 text-slate-300 border-slate-700 hover:bg-slate-700 hover:text-white'
            }`}
            title={
              isSidebarOpen
                ? 'Hide Side Navigation Bar'
                : 'Show Side Navigation Bar'
            }
            aria-label="Toggle Side Navigation Bar"
            aria-expanded={isSidebarOpen}
            aria-controls="core-navigation-sidebar"
          >
            <Menu className="w-5 h-5" />
          </button>

          {/* School-Connect Logo with Dynamic Role Home Navigation */}
          <button
            id="school-connect-main-logo-button"
            onClick={handleLogoClick}
            className="flex items-center gap-2.5 font-bold tracking-tight text-left group cursor-pointer focus:outline-none select-none transition-transform duration-150 active:scale-95"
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

            {/* Brand Text */}
            <div className="flex flex-col">
              <div className="flex items-center gap-1.5 leading-none">
                <span className="text-white font-black text-base sm:text-lg tracking-tight group-hover:text-slate-100 transition-colors">
                  School
                  <span className="text-cyan-400 group-hover:text-cyan-300 transition-colors">
                    Connect
                  </span>
                </span>
                <span
                  className={`hidden xl:inline-block text-[9px] font-extrabold uppercase px-1.5 py-0.2 rounded-md border tracking-wider ${
                    currentUser.role === 'student'
                      ? 'bg-cyan-950/60 text-cyan-300 border-cyan-500/40'
                      : currentUser.role === 'parent'
                        ? 'bg-emerald-950/60 text-emerald-300 border-emerald-500/40'
                        : currentUser.role === 'teacher'
                          ? 'bg-purple-950/60 text-purple-300 border-purple-500/40'
                          : 'bg-amber-950/60 text-amber-300 border-amber-500/40'
                  }`}
                >
                  {currentUser.role === 'institution_admin'
                    ? 'Campus Admin'
                    : currentUser.role}
                </span>
              </div>
              <span className="text-[10px] text-slate-400 font-medium leading-tight hidden sm:inline group-hover:text-slate-300 transition-colors mt-0.5">
                {currentUser.role === 'parent'
                  ? '👨‍👩‍👧 Parent Live Mirror Dashboard'
                  : currentUser.role === 'teacher'
                    ? '📚 Faculty & Class Batches Portal'
                    : currentUser.role === 'institution_admin'
                      ? '🏛️ Campus CBT & Roster Management'
                      : '⚡ CBT Mock & AI Prep Ecosystem'}
              </span>
            </div>
          </button>

          {/* Exam Selector Dropdown - ONLY for Student */}
          {currentUser.role === 'student' && (
            <div className="relative hidden md:block" ref={examDropdownRef}>
              <button
                onClick={() => setIsExamDropdownOpen(!isExamDropdownOpen)}
                className="flex items-center gap-1.5 text-xs font-semibold h-9 px-2.5 rounded-lg bg-slate-800 hover:bg-slate-700/80 border border-slate-700 text-slate-200 transition"
                title="Change Target Exam"
                aria-haspopup="menu"
                aria-expanded={isExamDropdownOpen}
              >
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                <span>{examYearLabel}</span>
                <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
              </button>

              {isExamDropdownOpen && (
                <div
                  className="absolute left-0 mt-1 w-44 bg-slate-800 border border-slate-700 rounded-lg shadow-xl py-1 z-50 text-xs"
                  onMouseLeave={() => setIsExamDropdownOpen(false)}
                >
                  <div className="px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400 border-b border-slate-700">
                    Target Exam
                  </div>
                  {availableExams.map((exam) => (
                    <button
                      key={exam}
                      onClick={() => {
                        setCurrentExam(exam);
                        setIsExamDropdownOpen(false);
                      }}
                      className={`w-full text-left px-3 py-2 flex items-center justify-between hover:bg-slate-700 transition ${
                        currentExam === exam
                          ? 'text-blue-400 font-bold bg-slate-700/50'
                          : 'text-slate-300'
                      }`}
                    >
                      <span>{exam}</span>
                      {currentExam === exam && (
                        <Check className="w-3.5 h-3.5 text-blue-400" />
                      )}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Role Status Pills for Non-Student Roles */}
          {currentUser.role === 'parent' && (
            <button
              type="button"
              onClick={() => setCurrentView('parent-link')}
              title="Manage linked children"
              className="hidden md:flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs font-medium hover:bg-emerald-500/20 transition"
            >
              <Users className="w-3.5 h-3.5 text-emerald-400" />
              <span>
                Monitoring: <strong>{childDisplayName}</strong>
              </span>
            </button>
          )}

          {currentUser.role === 'teacher' && (
            <div className="hidden md:flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-purple-500/10 border border-purple-500/30 text-purple-300 text-xs font-medium">
              <BookOpen className="w-3.5 h-3.5 text-purple-400" />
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
            <div className="hidden md:flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs font-medium">
              <Building2 className="w-3.5 h-3.5 text-amber-400" />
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

        {/* Center: Exam Countdown & Daily Streak (STUDENT ONLY) */}
        {currentUser.role === 'student' && (
          <div className="hidden lg:flex items-center gap-4 text-xs">
            <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-800/80 border border-slate-700/70 text-slate-300">
              <Clock className="w-3.5 h-3.5 text-amber-400" />
              <span>
                Target: <strong>{examLabel || '—'}</strong>
              </span>
              <span className="text-slate-500">|</span>
              <span className="text-emerald-400 font-mono font-medium">
                {daysLeft !== null ? `${daysLeft} Days Left` : '—'}
              </span>
            </div>

            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-500/10 border border-amber-500/20 text-amber-300">
              {/* ✨ Animation: 🔥 + streak number pop (scale+spin, spring 200) when the streak changes */}
              <StreakCounter value={streakDays}>
                <Flame className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />
              </StreakCounter>
              <span className="font-semibold">
                <StreakCounter value={streakDays}>
                  {streakDays}-Day Streak
                </StreakCounter>
              </span>
            </div>
          </div>
        )}

        {/* Right: Unique School-Connect ID, AI Assistant, Role Switcher, Profile */}
        <div className="flex items-center gap-2">
          {/* Unique School-Connect ID Pill */}
          {/* ✨ Animation: spring ID pill button (hover 1.05 / tap 0.95, stiffness 400) */}
          {/* All right-cluster controls share the same h-9 + rounded-lg metric so
              the row reads as one even strip (they used to be 4 different heights). */}
          <AnimatedButton
            onClick={copyConnectId}
            className="hidden sm:flex items-center gap-1.5 h-9 px-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-blue-500/30 text-xs font-mono text-blue-300 group"
            title="Click to copy your unique School-Connect ID for Parents or Institutions"
          >
            <span className="text-[10px] text-slate-400">ID:</span>
            <span className="font-bold">{currentUser.schoolConnectId}</span>
            {copiedId ? (
              <Check className="w-3 h-3 text-emerald-400" />
            ) : (
              <Copy className="w-3 h-3 text-slate-400 group-hover:text-blue-300" />
            )}
          </AnimatedButton>

          {/* Proactive Connect AI Tutor Button (Navbar on Desktop, bottom bar on Mobile) */}
          {/* ✨ Animation: spring Connect AI button (hover 1.05 / tap 0.95) */}
          {!NO_ASSISTANT_VIEWS.has(currentView) && (
            <AnimatedButton
              onClick={() => setIsAIAssistantOpen(!isAIAssistantOpen)}
              className={`hidden md:flex items-center gap-1.5 h-9 px-3 rounded-lg text-xs font-medium border ${
                isAIAssistantOpen
                  ? 'bg-blue-600 border-blue-500 text-white shadow-lg shadow-blue-500/20'
                  : 'bg-gradient-to-r from-blue-900/50 to-indigo-900/50 border-blue-500/40 text-blue-200 hover:border-blue-400'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5 text-blue-300 animate-pulse" />
              <span className="font-semibold">Connect AI</span>
            </AnimatedButton>
          )}

          {/* Dark / Light mode toggle — animated sun/moon swap (Feature: theme) */}
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={
              theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'
            }
            title={
              theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'
            }
            className="relative flex items-center justify-center w-9 h-9 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 transition overflow-hidden"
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
          </button>

          {/* Role Switcher — visible ONLY where switching actually works
              (local mode, no Supabase backend). In Supabase mode the role is
              bound to the authenticated account, so hiding the control here
              means there is never a button that silently does nothing —
              it matches switchRole() enforcement exactly. */}
          {canSwitchRoles() && (
            <div className="relative" ref={roleDropdownRef}>
              <button
                onClick={handleRoleButtonClick}
                className="flex items-center gap-1.5 h-9 px-3 rounded-lg bg-slate-800 hover:bg-slate-700 active:scale-95 border border-slate-700 text-xs font-medium text-slate-200 transition"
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
                <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
              </button>

              {isRoleDropdownOpen && (
                <div
                  className="absolute right-0 mt-1 w-52 bg-slate-800 border border-slate-700 rounded-lg shadow-2xl py-1 z-50 text-xs"
                  onMouseLeave={() => setIsRoleDropdownOpen(false)}
                >
                  <div className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400 border-b border-slate-700 flex items-center justify-between">
                    {/* FIX(M11): "Switch Role / Dual-Entry" told a teacher with a real
                      account that this changes their role. It does not — switchRole()
                      swaps the live session's lens only, and the account record keeps
                      its role. Say what it actually does. */}
                    <span>Preview another persona</span>
                    <span className="text-[9px] text-blue-400 font-normal">
                      {isDemoUser(currentUser) ? 'Demo' : 'Session only'}
                    </span>
                  </div>
                  {(Object.keys(roleLabels) as UserRole[]).map((role) => {
                    const item = roleLabels[role];
                    const Icon = item.icon;
                    const isCurrent = currentUser.role === role;
                    return (
                      <button
                        key={role}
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
                        className={`w-full text-left px-3 py-2 flex items-center gap-2 hover:bg-slate-700 transition ${
                          isCurrent
                            ? 'bg-slate-700/60 font-bold text-white'
                            : 'text-slate-300'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5 text-slate-400" />
                        <span className="flex-1">{item.label}</span>
                        {isCurrent && (
                          <Check className="w-3.5 h-3.5 text-blue-400" />
                        )}
                      </button>
                    );
                  })}
                  {pendingRole && (
                    <div className="mx-2 my-2 p-2.5 rounded-lg bg-slate-900 border border-amber-500/40 space-y-2">
                      <p className="text-[10px] leading-snug text-slate-300">
                        Previewing the{' '}
                        <span className="font-bold text-white capitalize">
                          {pendingRole.replace('_', ' ')}
                        </span>{' '}
                        lens. Your account is
                        <span className="font-bold"> not</span> changed — sign
                        back in with your email to return to it.
                      </p>
                      <div className="flex gap-1.5">
                        <button
                          onClick={() => {
                            switchRole(pendingRole);
                            setPendingRole(null);
                            setIsRoleDropdownOpen(false);
                          }}
                          className="flex-1 px-2 py-1.5 rounded-md bg-amber-600 hover:bg-amber-500 text-white text-[10px] font-bold transition"
                        >
                          Preview anyway
                        </button>
                        <button
                          onClick={() => setPendingRole(null)}
                          className="flex-1 px-2 py-1.5 rounded-md bg-slate-700 hover:bg-slate-600 text-slate-200 text-[10px] font-bold transition"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  )}
                  <div className="border-t border-slate-700 pt-1 mt-1 space-y-0.5">
                    {(isDemoUser(currentUser) || platformAdmin) && (
                      <button
                        onClick={() => {
                          setCurrentView('admin-console');
                          setIsRoleDropdownOpen(false);
                        }}
                        className="w-full text-left px-3 py-2 text-emerald-400 hover:bg-slate-700 flex items-center gap-2 transition"
                      >
                        <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                        <span className="flex-1 font-semibold">Platform Admin Console</span>
                        <span className="text-[9px] px-1.5 py-0.2 rounded bg-emerald-500/20 text-emerald-300">Admin</span>
                      </button>
                    )}
                    <button
                      onClick={() => {
                        setIsAuthModalOpen(true);
                        setIsRoleDropdownOpen(false);
                      }}
                      className="w-full text-left px-3 py-2 text-blue-400 hover:bg-slate-700 flex items-center gap-2 transition"
                    >
                      <ShieldCheck className="w-3.5 h-3.5" />
                      <span>Create Custom Account</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* User Profile Avatar / Modal Trigger */}
          {/* ✨ Animation: spring avatar button (hover 1.05 / tap 0.95) */}
          <AnimatedButton
            onClick={() => setIsProfileModalOpen(true)}
            className="flex items-center justify-center w-9 h-9 rounded-lg hover:bg-slate-800 border border-transparent hover:border-slate-700"
            title="Edit Profile"
            aria-label={`Edit profile for ${currentUser.name || 'your account'} (top bar)`}
          >
            <img
              src={avatarSrc(currentUser.avatar)}
              alt={currentUser.name}
              loading="lazy"
              decoding="async"
              className="w-7 h-7 shrink-0 rounded-full object-cover border border-blue-500/50"
            />
          </AnimatedButton>

          {/* Sign Out (only for real, authenticated accounts) */}
          {isAuthenticated && (
            /* ✨ Animation: spring sign-out button (hover 1.05 / tap 0.95) */
            <AnimatedButton
              onClick={() => logoutAccount()}
              className="flex items-center justify-center w-9 h-9 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-slate-800 border border-transparent hover:border-slate-700"
              title="Sign Out"
              aria-label="Sign Out"
            >
              <LogOut className="w-4 h-4" />
            </AnimatedButton>
          )}
        </div>
      </div>
    </motion.header>
  );
};
