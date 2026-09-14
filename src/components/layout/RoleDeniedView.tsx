import React from 'react';
import { ShieldX, House } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { homeViewForRole } from '../../lib/viewRoute';
import type { AppView } from '../../context/AppContext';

/**
 * FIX(C2): shown instead of another role's portal.
 *
 * `?view=` used to be mapped straight to a component with no role check, so a
 * signed-in teacher could open /?view=institution-settings or
 * /?view=parent-mirror and get the full admin/parent UI. `canAccessView()` now
 * fences the three role-owned portals; this is what the user sees when they hit
 * one they do not own.
 *
 * It says plainly what happened rather than rendering a blank screen or a 404,
 * and offers the way back to the caller's own portal.
 */
export const RoleDeniedView: React.FC<{ view: AppView }> = ({ view }) => {
  const { currentUser, setCurrentView } = useApp();
  const role = currentUser?.role;

  const ownerLabel = view.startsWith('institution-')
    ? 'Institution Administrators'
    : view.startsWith('teacher-')
      ? 'Teachers'
      : view.startsWith('parent-')
        ? 'Parents'
        : 'another role';

  const yourLabel =
    role === 'teacher'
      ? 'Faculty Portal'
      : role === 'parent'
        ? 'Parent Mirror'
        : role === 'institution_admin'
          ? 'Institution Portal'
          : 'Student Dashboard';

  return (
    <div className="min-h-[60vh] flex items-center justify-center p-6">
      <div className="w-full max-w-md bg-slate-900 border border-slate-700 rounded-2xl p-8 text-center space-y-5 shadow-2xl">
        <div className="w-14 h-14 mx-auto rounded-2xl bg-rose-600/20 border border-rose-500/30 flex items-center justify-center">
          <ShieldX className="w-7 h-7 text-rose-400" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-white">Not available for your role</h1>
          <p className="text-sm text-slate-400 mt-2">
            <span className="font-mono text-xs text-slate-300">?view={view}</span> is a{' '}
            <span className="font-semibold text-slate-200">{ownerLabel}</span> screen. You are
            signed in as a{role === 'institution_admin' ? 'n' : ''}{' '}
            <span className="font-semibold text-slate-200">{role || 'guest'}</span>, so it is not
            part of your account.
          </p>
        </div>
        <button
          onClick={() => setCurrentView(homeViewForRole(role))}
          className="flex items-center gap-2 px-4 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-bold text-sm mx-auto"
        >
          <House className="w-4 h-4" />
          Back to my {yourLabel}
        </button>
      </div>
    </div>
  );
};
