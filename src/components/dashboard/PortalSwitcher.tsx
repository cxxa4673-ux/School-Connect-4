import React from 'react';
import { Building2, GraduationCap } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Chip } from '../ui/Chip';
import { isTeacherFounder } from '../../lib/independentTeacher';

/**
 * The Campus ⇄ Teaching switch — the one control that makes the "Independent
 * Teacher" shape real.
 *
 * A founder owns an institute (so the campus console — batches, roster, staff,
 * public listing — is theirs) AND teaches there (so the teaching desk —
 * question papers, tests, doubts — is theirs too). Both consoles are real
 * screens, so the account needs one honest way to move between them; this is
 * it. It renders NOTHING for anyone but a founder, so a plain admin and a
 * plain teacher keep exactly the portal they had.
 */
export const PortalSwitcher: React.FC<{ active: 'campus' | 'teaching' }> = ({
  active,
}) => {
  const { currentUser, setCurrentView } = useApp();

  if (!isTeacherFounder(currentUser)) return null;

  return (
    <div
      className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-700/70 bg-slate-900/70 px-3 py-2"
      role="group"
      aria-label="Switch between your campus console and your teaching desk"
    >
      <span className="text-xs font-semibold text-slate-400">Your portals</span>
      <Chip
        selected={active === 'campus'}
        onClick={() => setCurrentView('institution-portal')}
        aria-current={active === 'campus' ? 'page' : undefined}
      >
        <Building2 className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
        <span>Campus</span>
      </Chip>
      <Chip
        selected={active === 'teaching'}
        onClick={() => setCurrentView('teacher-portal')}
        aria-current={active === 'teaching' ? 'page' : undefined}
      >
        <GraduationCap className="h-3.5 w-3.5 text-purple-300" aria-hidden="true" />
        <span>Teaching</span>
      </Chip>
    </div>
  );
};

export default PortalSwitcher;
