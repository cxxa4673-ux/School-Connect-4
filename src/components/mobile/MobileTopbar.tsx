/**
 * MobileTopbar — the sticky app bar of the mobile design, shared by every
 * student mobile screen so the chrome is identical everywhere:
 *
 *   [‹] [☰]  Title  [exam badge]                [⏱ 24:10] [🔍] [🔔] [AS]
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
import { useStudyOptional } from '../../context/StudyContext';
import { avatarSrc } from '../../lib/avatar';
import { isSchoolOnly } from '../../lib/trackRules';
import { DesignNotificationBell } from './DesignNotificationBell';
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
  /** Extra controls rendered before the avatar (search, bell, theme…). */
  actions?: React.ReactNode;
}

const HEADER_SURFACE: Record<MobileTone, string> = {
  student: 'border-slate-200 bg-white/95 dark:border-slate-800 dark:bg-[#020617]/95',
  teacher: 'border-[#e4dac7] bg-[#fffcf5]/95 dark:border-[#2c3832] dark:bg-[#18201c]/95',
  parent: 'border-[#eae1d3] bg-white/95 dark:border-[#34414a] dark:bg-[#1a2732]/95',
  institution: 'border-[#e2e7eb] bg-white/95 dark:border-[#223138] dark:bg-[#131c20]/95',
  admin: 'border-slate-200 bg-white/95 dark:border-[#1e293b] dark:bg-[#020617]/95',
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
      className="!h-9 !gap-1 !px-2.5 !py-0 font-mono sc-text-11 font-medium"
    >
      <Timer size={13} aria-hidden="true" />
      <span>{fmtClock(left)}</span>
    </MobileButton>
  );
}

export function MobileTopbar({ title, tone = 'student', subtitle, badge, onBack, backHome, onMenu, hideMenu, actions }: MobileTopbarProps) {
  const { currentUser, currentExam, setIsProfileModalOpen, setCurrentView } = useApp();
  const goBack = onBack ?? (backHome ? () => setCurrentView('dashboard') : undefined);
  const t = MOBILE_TONES[tone];
  const photo = avatarSrc(currentUser?.avatar);
  const initial = (currentUser?.name || 'S').trim().split(/\s+/).slice(0, 2).map((part) => part.charAt(0)).join('').toUpperCase() || 'S';

  const examLabel =
    tone === 'student' && currentUser && !isSchoolOnly(currentUser)
      ? currentExam || currentUser.targetExam || null
      : null;
  const badgeNode =
    badge === undefined
      ? examLabel && (
          <span className={`shrink-0 rounded-full border px-2 py-0.5 sc-text-10 font-medium ${t.accentSoft}`}>{examLabel}</span>
        )
      : badge;

  const sub =
    subtitle ??
    [currentUser?.name, currentUser?.standardClass, currentUser?.schoolConnectId].filter(Boolean).join(' · ');

  return (
    <header className={`sticky top-0 z-30 -mx-3 flex items-center justify-between gap-2 border-b px-3 py-2.5 backdrop-blur-md ${HEADER_SURFACE[tone]}`}>
      <div className="flex min-w-0 flex-1 items-center gap-2">
        {goBack && (
          <MobileIconButton tone={tone} ariaLabel="Go back" onClick={goBack}>
            <ArrowLeft size={16} />
          </MobileIconButton>
        )}
        {!hideMenu && (
          <MobileIconButton tone={tone} ariaLabel="Open mobile menu" onClick={onMenu} data-open-student-drawer="">
            <Menu size={18} />
          </MobileIconButton>
        )}
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <h1 className="truncate text-[15px] font-semibold leading-tight">{title}</h1>
            {badgeNode}
          </div>
          {sub ? (
            typeof sub === 'string' ? (
              <MobileButton
                tone={tone}
                variant="ghost"
                onClick={() => setIsProfileModalOpen(true)}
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
        <MobileTimerPill tone={tone} />
        {tone === 'parent' && <DesignNotificationBell tone="parent" />}
        {actions}
        <MobileIconButton
          tone={tone}
          ariaLabel="Open profile"
          onClick={() => setIsProfileModalOpen(true)}
          className={`overflow-hidden text-xs font-bold ${t.accent}`}
        >
          {photo ? <img src={photo} alt="" className="h-full w-full object-cover" /> : <span className="grid h-full w-full place-items-center">{initial}</span>}
        </MobileIconButton>
      </div>
    </header>
  );
}
