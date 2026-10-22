import React from 'react';
import { Building2, GraduationCap, Users, UserRound, X } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { DEMO_LENSES, DEMO_LENS_LABEL, type DemoLens } from '../../lib/demoSession';
import { Button } from '../ui/Button';

const ICON: Record<DemoLens, React.ElementType> = {
  admin: Building2,
  teacher: GraduationCap,
  student: UserRound,
  parent: Users,
};

/**
 * The strip that says "you are inside a fake school".
 *
 * It is deliberately loud and always visible while a lens is active: without
 * it, a demo teacher reading a demo child's register looks exactly like a real
 * teacher reading a real one, and the first honest question ("is this my
 * account?") has no answer on screen. It also carries the way out.
 *
 * Rendered in the app shell (not the sidebar) so it appears on phones too.
 */
export const DemoLensBar: React.FC = () => {
  const { demo, switchDemoLens, exitDemoLens, removeDemoSchool } = useApp();
  // No provider state (or no demo) ⇒ nothing to announce.
  if (!demo?.activeLens) return null;

  const schoolName = demo.dataset?.schoolName || 'Demo school';

  return (
    <div className="sticky top-0 z-40 border-b border-violet-400/30 bg-violet-950/95 px-3 py-1.5 text-violet-50 backdrop-blur">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-2 gap-y-1">
        <span className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-violet-200">
          <span className="inline-block h-1.5 w-1.5 rounded-full bg-violet-300" aria-hidden="true" />
          Demo
        </span>
        <span className="hidden truncate text-xs text-violet-100/80 sm:inline">{schoolName}</span>
        <div className="ml-auto flex flex-wrap items-center gap-1" role="group" aria-label="Demo role">
          {DEMO_LENSES.map((lens) => {
            const Icon = ICON[lens];
            const isActive = demo.activeLens === lens;
            return (
              <Button
                key={lens}
                variant={isActive ? 'primary' : 'ghost'}
                size="sm"
                onClick={() => void switchDemoLens(lens)}
                aria-pressed={isActive}
                title={`View the demo as ${DEMO_LENS_LABEL[lens]}`}
                disabled={demo.loading}
                className={isActive ? '' : 'text-violet-100'}
              >
                <Icon className="h-3 w-3 shrink-0" aria-hidden="true" />
                <span className="hidden sm:inline">{DEMO_LENS_LABEL[lens]}</span>
                <span className="sm:hidden">{DEMO_LENS_LABEL[lens].split(' ')[0]}</span>
              </Button>
            );
          })}
          <Button
            variant="ghost"
            size="sm"
            onClick={() => void removeDemoSchool()}
            title="Remove the demo school entirely"
            className="text-rose-200"
            disabled={demo.loading}
          >
            <X className="h-3 w-3" aria-hidden="true" />
            <span className="hidden sm:inline">Remove</span>
          </Button>
          <Button variant="secondary" size="sm" onClick={exitDemoLens} title="Back to your own account" disabled={demo.loading}>
            Exit demo
          </Button>
        </div>
      </div>
    </div>
  );
};

export default DemoLensBar;
