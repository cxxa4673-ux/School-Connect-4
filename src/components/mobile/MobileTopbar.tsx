/**
 * MobileTopbar — the sticky app bar of the mobile design, shared by every
 * role so the chrome is identical everywhere:
 *
 *   [‹] [☰]  Title  [badge]                     [⏱ 24:10] [🔍] [🔔] [AS]
 *            Name · Class 12 · SC-STU-… ▾
 *
 * Everything shown is real: the exam badge is the learner's current exam, the
 * sub-line is their own name/class/School-Connect ID (tap = profile), and the
 * timer pill is the live focus timer from StudyContext — it only appears while
 * a session is running or paused, so an idle pill never advertises a fake
 * "25:00". It renders inside <MobileShell> (md:hidden); the desktop navbar is
 * a different component and is not touched.
 */
import React from 'react';
import { ArrowLeft, Menu, Timer } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useOptionalTheme } from '../../context/ThemeContext';
import { useStudyOptional } from '../../context/StudyContext';
import { avatarSrc } from '../../lib/avatar';
import { homeViewForRole } from '../../lib/viewRoute';
import { canSelectExam, examSwitchOptions, isSchoolOnly } from '../../lib/trackRules';
import type { ExamType } from '../../types';
import { mobileViewTitle } from './mobileModules';
import { MobileQuickActions, type MobileQuickActionsProps } from './MobileQuickActions';
import { MOBILE_TONES, MobileButton, MobileIconButton, type MobileTone } from './MobileLayout';

export interface MobileTopbarProps {
  title: string;
  tone?: MobileTone;
  /** Replaces the "Name · Class · ID ▾" line (e.g. a date or a count). */
  subtitle?: React.ReactNode;
  /** Replaces the exam badge. `null` hides it. */
  badge?: React.ReactNode | null;
  /** Shows a back arrow (inner pages). */
  onBack?: () => void;
  /** Back arrow that returns to the dashboard (inner pages with no own parent). */
  backHome?: boolean;
  /** Opens the role's own drawer (when it is not the student sidebar frame). */
  onMenu?: () => void;
  /** Hides the hamburger (e.g. when embedded in another shell). */
  hideMenu?: boolean;
  /**
   * The screen is open inside another role's shell, which already draws this
   * bar: only the way back is needed.
   */
  embedded?: boolean;
  /** Opens the reminder settings from Quick Search. */
  onOpenSettings?: () => void;
}

const HEADER_SURFACE: Record<MobileTone, string> = {
  student: 'border-slate-200 bg-white/95 dark:border-[#94a3b8]/[0.16] dark:bg-[#0b1120]/90',
  teacher: 'border-[#e4dac7] bg-[#fffcf5]/95 dark:border-[#2c3832] dark:bg-[#18201c]/90',
  parent: 'border-[#eae1d3] bg-white/95 dark:border-[#34414a] dark:bg-[#1a2732]/90',
  institution: 'border-[#e2e7eb] bg-[#ffffff]/95 dark:border-[#223138] dark:bg-[#131c20]/90',
  admin: 'border-slate-200 bg-white/95 dark:border-[#1e293b] dark:bg-[#0f172a]/90',
};

/** "Aarav Sharma" → "AS", as on the design's avatar. */
export const mobileInitials = (name?: string | null): string => {
  const words = (name || '').trim().split(/\s+/).filter((word) => /^[\p{L}\p{N}]/u.test(word) && !/^(dr|mr|mrs|ms|prof)\.?$/i.test(word));
  return ((words[0]?.[0] || 'S') + (words.length > 1 ? words[words.length - 1][0] : '')).toUpperCase();
};

const fmtClock = (secs: number) => {
  const s = Math.max(0, Math.floor(secs));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
};

/** Live focus-timer pill. Renders nothing while the timer is idle. */
export function MobileTimerPill({ tone = 'student' }: { tone?: MobileTone }) {
  const study = useStudyOptional();
  const { setCurrentView } = useApp();
  const focus = study?.focus;
  const running = focus?.status === 'running';
  const [, force] = React.useReducer((n: number) => n + 1, 0);
  React.useEffect(() => {
    if (!running) return;
    const id = window.setInterval(force, 1000);
    return () => window.clearInterval(id);
  }, [running]);
  if (!focus || focus.status === 'idle') return null;
  const elapsed = focus.elapsedBeforePause + (running && focus.startedAt ? (Date.now() - focus.startedAt) / 1000 : 0);
  const left = focus.targetMinutes * 60 - elapsed;
  return (
    <MobileButton
      tone={tone}
      variant="ghost"
      ariaLabel={`Study timer ${running ? 'running' : 'paused'}, ${fmtClock(left)} left`}
      onClick={() => setCurrentView('study')}
      className="!h-8 !gap-1 !px-2 !py-0 font-mono sc-text-10 font-medium"
    >
      <Timer size={12} aria-hidden="true" />
      <span>{fmtClock(left)}</span>
    </MobileButton>
  );
}

/** The role badge beside the title ("Faculty", "Parent", an exam…). */
export function MobileTopbarBadge({ tone, children }: { tone: MobileTone; children: React.ReactNode }) {
  return <span className={`shrink-0 rounded-full border px-2 py-0.5 sc-text-10 font-medium ${MOBILE_TONES[tone].accentSoft}`}>{children}</span>;
}

/** The badge is the exam, and tapping it changes the exam: the native picker lies invisibly over it. */
function ExamBadge({ label }: { label: string }) {
  const { currentUser, currentExam, availableExams, setCurrentExam, enrollExam } = useApp();
  const pickable = canSelectExam(currentUser?.standardClass);
  if (!pickable) return <MobileTopbarBadge tone="student">{label}</MobileTopbarBadge>;
  const options = examSwitchOptions(currentUser, availableExams || []);
  return (
    <span className="relative inline-flex shrink-0 rounded-full focus-within:outline focus-within:outline-2 focus-within:outline-[#3b82f6]">
      <MobileTopbarBadge tone="student">{label}</MobileTopbarBadge>
      <select
        aria-label="Target exam"
        value={currentExam}
        onChange={(event) => {
          const exam = event.target.value as ExamType;
          if (options.more.includes(exam)) enrollExam(exam);
          else setCurrentExam(exam);
        }}
        className="absolute inset-0 !min-h-0 w-full cursor-pointer appearance-none opacity-0"
      >
        {[...new Set([currentExam, ...options.enrolled, ...options.more])].filter(Boolean).map((exam) => (
          <option key={exam} value={exam}>{exam}</option>
        ))}
      </select>
    </span>
  );
}

export interface MobileTopbarFrameProps {
  tone: MobileTone;
  title: string;
  badge?: React.ReactNode;
  sub?: React.ReactNode;
  onBack?: () => void;
  backLabel?: string;
  /** Omit to hide the hamburger. */
  menu?: { label: string; onClick?: () => void; studentDrawer?: boolean } | null;
  onProfile?: () => void;
  photo?: string | null;
  initials: string;
  /** `null` hides search and the bell (a full-screen form). */
  quick?: Omit<MobileQuickActionsProps, 'tone'> | null;
  /** Replaces the avatar (the admin overlay leaves through here). */
  trailing?: React.ReactNode;
  className?: string;
}

/** The one app bar of the phone design. Every role draws this, only the words differ. */
export function MobileTopbarFrame({ tone, title, badge, sub, onBack, backLabel = 'Go back', menu, onProfile, photo, initials, quick, trailing, className = '' }: MobileTopbarFrameProps) {
  const t = MOBILE_TONES[tone];
  const [brokenPhoto, setBrokenPhoto] = React.useState<string | null>(null);
  return (
    <header className={`sc-mob-topbar sticky top-0 z-30 flex items-center justify-between gap-2 border-b px-4 pb-2.5 pt-3 backdrop-blur-xl ${t.text} ${HEADER_SURFACE[tone]} ${className}`}>
      <div className="flex min-w-0 flex-1 items-center gap-2.5 max-[389px]:gap-2">
        {onBack && (
          <MobileIconButton tone={tone} ariaLabel={backLabel} onClick={onBack}>
            <ArrowLeft size={16} />
          </MobileIconButton>
        )}
        {menu && (
          <MobileIconButton tone={tone} ariaLabel={menu.label} onClick={menu.onClick} {...(menu.studentDrawer ? { 'data-open-student-drawer': '' } : {})}>
            <Menu size={16} />
          </MobileIconButton>
        )}
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <h1 className="sc-mob-topbar-title truncate text-[15px] font-semibold leading-tight">{title}</h1>
            {badge}
          </div>
          {sub ? (
            typeof sub === 'string' ? (
              <MobileButton
                tone={tone}
                variant="plain"
                onClick={onProfile}
                className={`!block !h-auto !w-full !justify-start !overflow-hidden !text-ellipsis !whitespace-nowrap !rounded-none !border-0 !bg-transparent !p-0 !text-left sc-text-11 !font-normal ${t.muted}`}
              >
                {sub} ▾
              </MobileButton>
            ) : (
              <div className={`truncate sc-text-11 ${t.muted}`}>{sub}</div>
            )
          ) : null}
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-1.5 max-[389px]:gap-1">
        {tone === 'student' && quick !== null && <MobileTimerPill tone={tone} />}
        {quick !== null && <MobileQuickActions tone={tone} {...quick} />}
        {trailing ?? (
          <MobileIconButton tone={tone} ariaLabel="Open profile" onClick={onProfile} className={`!h-8 !w-8 overflow-hidden sc-text-11 font-bold ${t.accent}`}>
            {photo && photo !== brokenPhoto ? <img src={photo} alt="" onError={() => setBrokenPhoto(photo)} className="h-full w-full object-cover" /> : <span className="grid h-full w-full place-items-center">{initials}</span>}
          </MobileIconButton>
        )}
      </div>
    </header>
  );
}

export function MobileTopbar({ title, tone = 'student', subtitle, badge, onBack, backHome, onMenu, hideMenu, embedded, onOpenSettings }: MobileTopbarProps) {
  const { currentUser, currentExam, setIsProfileModalOpen, setCurrentView } = useApp();
  const theme = useOptionalTheme();
  const goBack = onBack ?? (backHome ? () => setCurrentView(homeViewForRole(currentUser?.role)) : undefined);
  const examLabel =
    tone === 'student' && currentUser && !isSchoolOnly(currentUser)
      ? currentExam || currentUser.targetExam || null
      : null;

  if (embedded) {
    if (!goBack) return null;
    return (
      <MobileButton tone={tone} variant="ghost" onClick={goBack} className="!border-0 !bg-transparent !p-0 sc-text-11">
        <ArrowLeft size={14} aria-hidden="true" /> Back to {mobileViewTitle(homeViewForRole(currentUser?.role)) || 'Dashboard'}
      </MobileButton>
    );
  }

  return (
    <MobileTopbarFrame
      tone={tone}
      className="-mx-3.5"
      title={title}
      badge={badge === undefined ? examLabel && <ExamBadge label={examLabel} /> : badge}
      sub={subtitle ?? [currentUser?.name, currentUser?.standardClass, currentUser?.schoolConnectId].filter(Boolean).join(' · ')}
      onBack={goBack}
      menu={hideMenu ? null : { label: 'Open mobile menu', onClick: onMenu, studentDrawer: true }}
      onProfile={() => setIsProfileModalOpen(true)}
      photo={avatarSrc(currentUser?.avatar)}
      initials={mobileInitials(currentUser?.name)}
      quick={{ theme: theme?.theme === 'light' ? 'light' : 'dark', onToggleTheme: theme?.toggleTheme, onOpenSettings }}
    />
  );
}
