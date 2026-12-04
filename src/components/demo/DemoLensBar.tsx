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
  const { demo, currentUser, switchDemoLens, exitDemoLens, removeDemoSchool } = useApp();
  // No provider state (or no demo) ⇒ nothing to announce.
  if (!demo?.activeLens) return null;

  const schoolName = demo.dataset?.schoolName || 'Demo school';
  /**
   * WHO you are inside the demo.
   *
   * "Demo" alone was not enough: a visitor who opened the Student or Parent lens
   * saw a learner workspace with the persona's name, ID and target exam and read
   * it as *their own account* — the one thing the demo must never look like. The
   * strip now names the fake persona and says, in the same line, that the real
   * account is untouched.
   */
  const personaName = String(currentUser?.name || '').trim();
  const personaRole = (demo.activeLens === 'admin' ? 'Principal' : DEMO_LENS_LABEL[demo.activeLens]).trim();

  return (
    /* Fixed violet values: the bar also renders inside the teacher and
     * institute desks, whose theme switch is independent of the app theme,
     * so it must not inherit either one's palette remap. */
    <div data-demo-lens-bar className="sticky top-0 z-40 border-b border-[#a78bfa]/30 bg-[#2e1065]/95 px-3 py-1.5 text-[#f5f3ff] backdrop-blur">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-2 gap-y-1">
        <span className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-[#ddd6fe]">
          <span className="inline-block h-1.5 w-1.5 rounded-full bg-[#c4b5fd]" aria-hidden="true" />
          Demo
        </span>
        <span className="hidden truncate text-xs text-[#ede9fe]/80 md:inline">{schoolName}</span>
        {personaName && (
          <>
            <span className="hidden shrink-0 text-xs text-[#c4b5fd]/70 md:inline" aria-hidden="true">·</span>
            <span className="truncate text-xs font-semibold text-[#f5f3ff]" title="This is a generated persona, not your account">
              {personaName}
              <span className="font-normal text-[#ddd6fe]/80"> ({personaRole})</span>
            </span>
          </>
        )}
        <span className="hidden shrink-0 text-xs text-[#c4b5fd]/60 xl:inline">— your own account is untouched</span>
        <div className="ml-auto flex flex-wrap items-center gap-1" role="group" aria-label="Demo role">
          {DEMO_LENSES.map((lens) => {
            const Icon = ICON[lens];
            const isActive = demo.activeLens === lens;
            return (
              <Button
                key={lens}
                variant={isActive ? 'primary' : 'secondary'}
                size="sm"
                onClick={() => void switchDemoLens(lens)}
                aria-pressed={isActive}
                title={`View the demo as ${DEMO_LENS_LABEL[lens]}`}
                disabled={demo.loading}
              >
                <Icon className="h-3 w-3 shrink-0" aria-hidden="true" />
                <span className="hidden sm:inline">{DEMO_LENS_LABEL[lens]}</span>
                <span className="sm:hidden">{DEMO_LENS_LABEL[lens].split(' ')[0]}</span>
              </Button>
            );
          })}
          <Button
            variant="secondary"
            size="sm"
            onClick={() => void removeDemoSchool()}
            title="Remove the demo school entirely"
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
