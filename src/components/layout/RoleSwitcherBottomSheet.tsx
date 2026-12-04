import React, { useEffect, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { UserRole } from '../../types';
import { getStorageMode } from '../../lib/config';
import { isDemoUser } from '../../lib/userScope';
import {
  GraduationCap,
  Users,
  BookOpen,
  Building2,
  Check,
  X,
  Sparkles,
  ShieldCheck,
  ChevronRight,
} from 'lucide-react';
import { Button } from '../ui/Button';
import { clickableProps } from '../../lib/a11yClickable';

export const RoleSwitcherBottomSheet: React.FC = () => {
  const {
    isRoleSheetOpen,
    setIsRoleSheetOpen,
    currentUser,
    switchRole,
    setCurrentView,
    setIsAuthModalOpen,
    currentExam,
    platformAdmin,
  } = useApp();

  const [touchStartY, setTouchStartY] = useState<number | null>(null);
  /**
   * MUST live above the `if (!isRoleSheetOpen) return null` below.
   *
   * It used to sit after that early return, so the component rendered 2 hooks
   * while closed and 3 the moment the sheet opened — React answers that with
   * "Rendered more hooks than during the previous render" and tears the overlay
   * down. The sheet is only reachable from the Navbar on a phone (<768 px), so
   * neither the desktop sweeps nor jsdom's 1024 px viewport ever saw it: the
   * role switcher simply crashed on mobile.
   */
  const [pendingRole, setPendingRole] = useState<UserRole | null>(null);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isRoleSheetOpen) {
        setIsRoleSheetOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isRoleSheetOpen, setIsRoleSheetOpen]);

  if (!isRoleSheetOpen) return null;

  const roles: Array<{
    id: UserRole;
    title: string;
    subtitle: string;
    description: string;
    icon: any;
    badge: string;
    color: string;
    activeBorder: string;
    activeGlow: string;
    iconBg: string;
    highlights: string[];
  }> = [
    {
      id: 'student' as UserRole,
      title: 'Student Aspirant',
      subtitle: `${currentUser.name} • ${currentUser.targetExam || currentExam}`,
      description: 'CBT Mock Engine, PYQ Bank, Connect AI Weakness Radar, and peer doubt resolution.',
      icon: GraduationCap,
      badge: 'Primary Mode',
      color: 'text-cyan-400',
      activeBorder: 'border-cyan-500/80 bg-cyan-950/30 ring-1 ring-cyan-500/50',
      activeGlow: 'shadow-lg shadow-cyan-500/20',
      iconBg: 'bg-cyan-500/20 text-cyan-400 border border-cyan-500/30',
      highlights: ['Live CBT Mock Tests', 'Interactive Doubt Chat', 'AI Weakness Radar'],
    },
    {
      id: 'parent' as UserRole,
      title: 'Parent (Live Mirror)',
      subtitle: `${currentUser.name} • Monitoring ${currentUser.linkedChildIds?.length ? `${currentUser.linkedChildIds.length} linked child${currentUser.linkedChildIds.length === 1 ? '' : 'ren'}` : 'no linked child yet'}`,
      description: 'Child academic syllabus mirror, test performance reports, and direct faculty chat.',
      icon: Users,
      badge: getStorageMode() === 'supabase' ? 'Sync' : 'Mirror',
      color: 'text-emerald-400',
      activeBorder: 'border-emerald-500/80 bg-emerald-950/30 ring-1 ring-emerald-500/50',
      activeGlow: 'shadow-lg shadow-emerald-500/20',
      iconBg: 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30',
      highlights: ['Child Progress Mirror', 'Direct Teacher Connect', 'AI Progress Guard'],
    },
    {
      id: 'teacher' as UserRole,
      title: 'Faculty / Teacher',
      subtitle: `${currentUser.name}${currentUser.department ? ` • ${currentUser.department}` : ' • Faculty'}`,
      description: 'Class batch management, syllabus milestone grading, student doubts, and question authoring.',
      icon: BookOpen,
      badge: 'Educator Hub',
      color: 'text-purple-400',
      activeBorder: 'border-purple-500/80 bg-purple-950/30 ring-1 ring-purple-500/50',
      activeGlow: 'shadow-lg shadow-purple-500/20',
      iconBg: 'bg-purple-500/20 text-purple-400 border border-purple-500/30',
      highlights: ['Multi-Class Switcher', 'Parent Inquiries Desk', '+ Create PYQ / Test'],
    },
    {
      id: 'institution_admin' as UserRole,
      title: 'Institution Admin',
      subtitle: `${currentUser.institutionName || currentUser.name} • Admin Portal`,
      description: 'Campus-wide batch tracking, student rosters, faculty performance, and campus CBT rank lists.',
      icon: Building2,
      badge: 'Enterprise Admin',
      color: 'text-amber-400',
      activeBorder: 'border-amber-500/80 bg-amber-950/30 ring-1 ring-amber-500/50',
      activeGlow: 'shadow-lg shadow-amber-500/20',
      iconBg: 'bg-amber-500/20 text-amber-400 border border-amber-500/30',
      highlights: ['Batch Cohort Matrix', 'Faculty & Student Rosters', 'Campus CBT Analytics'],
    },
  ];

  // FIX(M11): switchRole() does NOT change your account's role — it swaps the
  // live session for one of the canned sample personas in INITIAL_PROFILES. For
  // a demo session that is the whole point. For somebody who really signed up,
  // it silently replaced their session with a stranger's sample profile while
  // the account registry still said "teacher" — so a reload flipped the portal
  // back and any role check read a different answer depending on which copy it
  // looked at. Ask first, and say plainly what happens.
  const isRealAccount = !isDemoUser(currentUser);

  const handleSelectRole = (roleId: UserRole) => {
    if (isRealAccount) {
      setPendingRole(roleId);
      return;
    }
    switchRole(roleId);
    setIsRoleSheetOpen(false);
  };

  const confirmSwitch = () => {
    if (!pendingRole) return;
    switchRole(pendingRole);
    setPendingRole(null);
    setIsRoleSheetOpen(false);
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    setTouchStartY(e.touches[0].clientY);
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartY !== null) {
      const touchEndY = e.changedTouches[0].clientY;
      if (touchEndY - touchStartY > 60) {
        setIsRoleSheetOpen(false);
      }
      setTouchStartY(null);
    }
  };

  return (
    <div
      id="role-switcher-bottom-sheet-container"
      className="fixed inset-0 z-50 flex flex-col justify-end select-none animate-fadeIn"
    >
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm transition-opacity"
        onClick={() => setIsRoleSheetOpen(false)}
      />

      {/* Sheet Content */}
      <div
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        className="relative z-10 w-full max-w-xl mx-auto bg-slate-900 border-t border-slate-700/80 rounded-t-3xl shadow-2xl overflow-hidden max-h-[88vh] flex flex-col animate-slideUp"
      >
        {/* Drag Handle Bar — swipe-to-dismiss affordance, not a button, so it
            must not advertise a click target with cursor-pointer. */}
        <div className="pt-3 pb-2 flex flex-col items-center justify-center">
          <div className="w-12 h-1.5 rounded-full bg-slate-700 transition" />
        </div>

        {/* Header */}
        <div className="px-5 py-2.5 flex items-center justify-between border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-blue-600 to-blue-700 flex items-center justify-center text-white shadow-sm">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-white tracking-tight">Preview another persona</h3>
              {/* FIX(M11): "Switch Persona / Role" read like it changed YOUR
                  role. It loads a sample profile; your own account is untouched. */}
              <p className="text-xs text-slate-400">
                Loads a sample {isRealAccount ? 'profile so you can look around another role' : 'stakeholder lens'}
                {isRealAccount ? ' — your own account is not changed, and you sign back in to return to it.' : '.'}
              </p>
            </div>
          </div>

          <Button variant="ghost"
            onClick={() => setIsRoleSheetOpen(false)}
            className="w-8 h-8 rounded-full bg-slate-800 hover:bg-slate-700 text-slate-300 flex items-center justify-center transition active:scale-95"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </Button>
        </div>

        {/* Role Cards List */}
        <div className="p-4 space-y-3 overflow-y-auto custom-scrollbar flex-1">
          {roles.map((r) => {
            const Icon = r.icon;
            const isSelected = currentUser.role === r.id;

            return (
              <div
                key={r.id}
                {...clickableProps(() => handleSelectRole(r.id), `${r.title} — ${r.badge}${isSelected ? ' (selected)' : ''}`)}
                aria-pressed={isSelected}
                className={`p-3.5 rounded-2xl border transition-[color,background-color,border-color,box-shadow,transform,opacity] duration-200 cursor-pointer active:scale-[0.98] ${
                  isSelected
                    ? `${r.activeBorder} ${r.activeGlow}`
                    : 'bg-slate-950/60 hover:bg-slate-800/80 border-slate-800 text-slate-300'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${r.iconBg}`}>
                      <Icon className="w-5 h-5" />
                    </div>

                    <div className="space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-bold text-sm text-white">{r.title}</span>
                        <span className={`text-xs font-semibold px-2 py-0.5 rounded-full border ${
                          isSelected
                            ? 'bg-blue-500/20 text-blue-300 border-blue-500/40'
                            : 'bg-slate-800 text-slate-400 border-slate-700'
                        }`}>
                          {r.badge}
                        </span>
                      </div>
                      <p className="text-xs font-medium text-slate-300">{r.subtitle}</p>
                      <p className="text-xs text-slate-400 leading-snug line-clamp-2">{r.description}</p>
                    </div>
                  </div>

                  <div className="shrink-0 flex items-center pt-1">
                    {isSelected ? (
                      <div className="w-6 h-6 rounded-full bg-blue-600 text-white flex items-center justify-center shadow-md shadow-blue-600/40 ring-2 ring-blue-400/40">
                        <Check className="w-3.5 h-3.5 stroke-[3]" />
                      </div>
                    ) : (
                      <div className="w-6 h-6 rounded-full border border-slate-700 text-slate-500 flex items-center justify-center">
                        <ChevronRight className="w-3.5 h-3.5" />
                      </div>
                    )}
                  </div>
                </div>

                {/* Highlights tags */}
                <div className="mt-3 pt-2.5 border-t border-slate-800/70 flex items-center gap-1.5 flex-wrap">
                  {r.highlights.map((h, i) => (
                    <span
                      key={i}
                      className="text-xs px-2 py-0.5 rounded-md bg-slate-800/90 text-slate-300 border border-slate-700/60 font-medium"
                    >
                      • {h}
                    </span>
                  ))}
                </div>
              </div>
            );
          })}

          {/* Platform Admin Console Option (Available in demo sessions or for verified platform admins) */}
          {(isDemoUser(currentUser) || platformAdmin) && (
            <div
              {...clickableProps(() => {
                setIsRoleSheetOpen(false);
                setCurrentView('admin-console');
              }, 'Open the platform admin console')}
              className="p-3.5 rounded-2xl border border-emerald-500/40 bg-emerald-950/20 hover:bg-emerald-900/30 text-slate-300 transition-[color,background-color,border-color,box-shadow,transform,opacity] duration-200 cursor-pointer active:scale-[0.98]"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 mt-0.5 bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                    <ShieldCheck className="w-5 h-5" />
                  </div>

                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-sm text-white">Platform Admin Console</span>
                      <span className="text-xs font-semibold px-2 py-0.5 rounded-full border bg-emerald-500/20 text-emerald-300 border-emerald-500/40">
                        Super Admin
                      </span>
                    </div>
                    <p className="text-xs font-medium text-slate-300">Platform-Wide Control Room</p>
                    <p className="text-xs text-slate-400 leading-snug">
                      Question Bank, Test Composer, Go-Live Approvals, Notes Publisher & Platform Analytics.
                    </p>
                  </div>
                </div>

                <div className="shrink-0 flex items-center pt-1">
                  <div className="w-6 h-6 rounded-full border border-emerald-500/40 text-emerald-400 flex items-center justify-center">
                    <ChevronRight className="w-3.5 h-3.5" />
                  </div>
                </div>
              </div>

              <div className="mt-3 pt-2.5 border-t border-slate-800/70 flex items-center gap-1.5 flex-wrap">
                {['Approvals Queue', 'Test Composer', 'Platform Question Bank', 'Global Analytics'].map((h, i) => (
                  <span
                    key={i}
                    className="text-xs px-2 py-0.5 rounded-md bg-slate-800/90 text-slate-300 border border-slate-700/60 font-medium"
                  >
                    • {h}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* FIX(M11): confirm before replacing a REAL signed-in session with a
            sample persona. Without this a registered teacher could tap
            "Student" and lose their session with no warning and no way back
            except signing in again. */}
        {pendingRole && (
          <div
            role="alertdialog"
            aria-label="Confirm persona preview"
            className="mx-4 mb-3 p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/40 space-y-2.5"
          >
            <p className="text-xs text-amber-100 leading-relaxed">
              You are signed in as{' '}
              <span className="font-bold text-white">{currentUser.name}</span> ({currentUser.role}).
              Previewing the <span className="font-bold text-white capitalize">{pendingRole.replace('_', ' ')}</span>{' '}
              persona replaces this session with a sample profile. Your own account is
              <span className="font-bold"> not</span> changed — sign back in with your email and
              password to return to it.
            </p>
            <div className="flex items-center gap-2">
              <Button variant="ghost"
                onClick={confirmSwitch}
                className="flex-1 py-2 rounded-lg bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold transition min-h-[40px]"
              >
                Yes, preview it
              </Button>
              <Button variant="ghost"
                onClick={() => setPendingRole(null)}
                className="flex-1 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-bold transition min-h-[40px]"
              >
                Cancel
              </Button>
            </div>
          </div>
        )}

        {/* Bottom Actions */}
        <div className="p-4 bg-slate-950/80 border-t border-slate-800 flex items-center justify-between gap-3 safe-area-pb">
          <Button variant="ghost"
            onClick={() => {
              setIsRoleSheetOpen(false);
              setIsAuthModalOpen(true);
            }}
            className="flex-1 py-2.5 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-semibold flex items-center justify-center gap-2 transition active:scale-95 min-h-[44px]"
          >
            <ShieldCheck className="w-4 h-4 text-blue-400" />
            <span>Create Custom Account</span>
          </Button>

          <Button variant="ghost"
            onClick={() => setIsRoleSheetOpen(false)}
            className="py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold transition active:scale-95 min-h-[44px]"
          >
            Done
          </Button>
        </div>
      </div>
    </div>
  );
};
