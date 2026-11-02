import React, { useEffect, useState } from 'react';
import { Building2, Check, GraduationCap, Loader2, LogOut, Trash2, TriangleAlert, UserRound, Users } from 'lucide-react';
import { useApp, type DemoUiState } from '../../context/AppContext';
import { DEMO_LENSES, DEMO_LENS_LABEL, type DemoLens } from '../../lib/demoSession';
import { Button } from '../ui/Button';
import { userFacingMessage } from '../../lib/userFacingError';

const LENS_ICON: Record<DemoLens, React.ElementType> = {
  admin: Building2,
  teacher: GraduationCap,
  student: UserRound,
  parent: Users,
};

const LENS_HINT: Record<DemoLens, string> = {
  admin: 'The school office — roster, timetable, fees, admissions.',
  teacher: 'A Physics teacher — classes, assignments, grading, doubts.',
  student: 'A Class 11 student — attendance, coursework, marks, tests.',
  parent: 'A parent — their child’s register, work and messages.',
};

/** A tiny key/value row that never claims a number it was not given. */
/** A safe default so the card degrades to "hidden", never to a crash. */
const NO_DEMO: DemoUiState = {
  canUseDemo: false,
  dataset: null,
  migrationMissing: false,
  activeLens: null,
  loading: false,
  error: '',
  progress: '',
  ownerId: '',
  ownerEmail: '',
};

const Stat: React.FC<{ label: string; value: number | undefined }> = ({ label, value }) => {
  if (!value) return null;
  return (
    <span className="rounded-md border border-slate-700/70 bg-slate-900/60 px-2 py-1 text-xs text-slate-300">
      <span className="font-semibold text-slate-100">{value.toLocaleString('en-IN')}</span> {label}
    </span>
  );
};

/**
 * THE DEMO CARD — one button to load a whole school, one to remove it.
 *
 * It lives in the sidebar so it is reachable from every role and every screen.
 * The school itself is now built in the browser (`lib/demoLocalStore.ts`), so
 * the button cannot fail on a migration, a CHECK constraint, a request deadline
 * or the size of the upload — the four ways the server-side seed died.
 *
 * Only the permission is still the server's call (`/api/demo/status`, remembered
 * per account). When this account cannot use the demo, the card renders nothing
 * at all — no dead button, no teaser.
 */
export const DemoSchoolCard: React.FC = () => {
  const app = useApp();
  // `demo` is absent in older test harnesses and during a hot reload; the card
  // must simply disappear rather than throw inside the sidebar.
  const demo = app.demo ?? NO_DEMO;
  const { loadDemoSchool, removeDemoSchool, switchDemoLens, exitDemoLens } = app;
  const [note, setNote] = useState<string>('');

  useEffect(() => {
    if (!note) return;
    const timer = setTimeout(() => setNote(''), 6000);
    return () => clearTimeout(timer);
  }, [note]);

  if (!demo.canUseDemo && !demo.dataset) return null;

  const loading = demo.loading;
  const active = demo.activeLens;

  const onLoad = async () => {
    try {
      const result = await loadDemoSchool();
      setNote(result.ok ? 'Demo school ready — you are signed in as the principal.' : result.message || '');
    } catch (err) {
      // A throw left the Load/Remove button doing nothing with no message.
      setNote(userFacingMessage(String((err as Error)?.message || err), 'Demo school load nahi hua — dobara try karein.'));
    }
  };
  const onRemove = async () => {
    try {
      const result = await removeDemoSchool();
      setNote(result.ok ? 'Demo school removed. Your own account is untouched.' : result.message || '');
    } catch (err) {
      setNote(userFacingMessage(String((err as Error)?.message || err), 'Demo school remove nahi hua — dobara try karein.'));
    }
  };

  /**
   * INSIDE A LENS the card collapses.
   *
   * The sidebar is a flex column: the nav is the scrollable part and this card
   * lives in the fixed footer. With the full card (a stack of four full-width
   * role rows + Exit/Remove ≈ 230px) plus the legal row, a parent's footer grew
   * to ~430px — on a 700px-tall window that left the NAV about 150px, so a
   * student or parent opening the demo saw the "Navigation Menu" heading and
   * then the footer: no links, nowhere to go. The teacher and principal desks
   * have their own rail, which is why only the learner lenses looked broken.
   *
   * The compact card keeps every control — the same four lenses, the same
   * Exit/Remove, the same counts — as a four-up icon grid instead of four rows.
   */
  const compact = Boolean(demo.dataset && active);
  const shortLabel: Record<DemoLens, string> = {
    admin: 'Office',
    teacher: 'Teacher',
    student: 'Student',
    parent: 'Parent',
  };

  if (compact) {
    return (
      <section
        aria-label="Demo school"
        className="mt-2 rounded-lg border border-violet-400/25 bg-violet-500/5 p-2"
      >
        <div className="flex items-center gap-2">
          <span className="rounded-md bg-violet-500/15 p-1 text-violet-300" aria-hidden="true">
            <Building2 className="h-3.5 w-3.5" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-semibold text-violet-100">Demo school</p>
            <p className="truncate text-xs text-slate-400">{demo.dataset?.schoolName}</p>
          </div>
        </div>

        <div className="mt-1.5 flex flex-wrap gap-1">
          <Stat label="students" value={demo.dataset?.counts.students} />
          <Stat label="staff" value={demo.dataset?.counts.staff} />
          <Stat label="sections" value={demo.dataset?.counts.sections} />
        </div>

        <div className="mt-1.5 grid grid-cols-4 gap-1" role="group" aria-label="Pick a demo lens">
          {DEMO_LENSES.map((lens) => {
            const Icon = LENS_ICON[lens];
            const isActive = active === lens;
            return (
              <Button
                key={lens}
                variant={isActive ? 'primary' : 'ghost'}
                fullWidth
                onClick={() => void switchDemoLens(lens)}
                aria-pressed={isActive}
                title={LENS_HINT[lens]}
                disabled={loading}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span className="text-xs">{shortLabel[lens]}</span>
              </Button>
            );
          })}
        </div>

        <div className="mt-1.5 flex gap-1.5">
          <Button variant="secondary" fullWidth onClick={exitDemoLens} disabled={loading}>
            <LogOut className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="truncate">Exit</span>
          </Button>
          <Button variant="danger" fullWidth onClick={() => void onRemove()} disabled={loading}>
            {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> : <Trash2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
            <span className="truncate">Remove</span>
          </Button>
        </div>
        <p aria-live="polite" className="mt-1 text-xs leading-snug text-slate-400">
          {note || demo.error || ''}
        </p>
      </section>
    );
  }

  return (
    <section
      aria-label="Demo school"
      className="mt-2 rounded-lg border border-violet-400/25 bg-violet-500/5 p-2.5"
    >
      <div className="flex items-center gap-2">
        <span className="rounded-md bg-violet-500/15 p-1 text-violet-300" aria-hidden="true">
          <Building2 className="h-3.5 w-3.5" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-xs font-semibold text-violet-100">Demo school</p>
          <p className="truncate text-xs text-slate-400">
            {demo.dataset ? demo.dataset.schoolName : 'A full school to explore — removable anytime.'}
          </p>
        </div>
      </div>

      {demo.dataset && (
        <div className="mt-2 flex flex-wrap gap-1">
          <Stat label="students" value={demo.dataset.counts.students} />
          <Stat label="staff" value={demo.dataset.counts.staff} />
          <Stat label="sections" value={demo.dataset.counts.sections} />
          <Stat label="assignments" value={demo.dataset.counts.assignments} />
        </div>
      )}

      {demo.dataset && demo.dataset.failures?.length > 0 && (
        <p className="mt-2 flex items-start gap-1.5 text-xs leading-snug text-amber-200">
          <TriangleAlert className="mt-0.5 h-3 w-3 shrink-0" aria-hidden="true" />
          <span>
            {/* The stage AND the server's own message. A bare stage name is how
                "profiles did not load" sat on screen with no way to tell why. */}
            {demo.dataset.failures
              .slice(0, 2)
              .map((failure) =>
                failure.message ? `${failure.stage}: ${failure.message}` : `${failure.stage} did not load`
              )
              .join(' · ')}
            {' — '}
            tap Load demo school to retry just that part.
          </span>
        </p>
      )}

      {demo.dataset && (
        <div className="mt-2 space-y-1">
          {DEMO_LENSES.map((lens) => {
            const Icon = LENS_ICON[lens];
            const isActive = active === lens;
            return (
              <Button
                key={lens}
                variant={isActive ? 'primary' : 'ghost'}
                fullWidth
                align="left"
                onClick={() => void switchDemoLens(lens)}
                aria-pressed={isActive}
                title={LENS_HINT[lens]}
                disabled={loading}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span className="flex-1 truncate">{DEMO_LENS_LABEL[lens]}</span>
                {isActive && <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
              </Button>
            );
          })}
        </div>
      )}

      <div className="mt-2 flex gap-1.5">
        {!demo.dataset || demo.dataset.ready === false ? (
          <Button variant="primary" fullWidth onClick={() => void onLoad()} loading={loading} disabled={loading}>
            {loading ? 'Building the school…' : 'Load demo school'}
          </Button>
        ) : (
          <>
            {active && (
              <Button variant="secondary" fullWidth onClick={exitDemoLens} disabled={loading}>
                <LogOut className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span className="truncate">Exit</span>
              </Button>
            )}
            <Button variant="danger" fullWidth onClick={() => void onRemove()} disabled={loading}>
              {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> : <Trash2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
              <span className="truncate">Remove</span>
            </Button>
          </>
        )}
      </div>

      <p aria-live="polite" className="mt-1.5 text-xs leading-snug text-slate-400">
        {note ||
          demo.error ||
          (loading ? demo.progress || 'Building the roster, register and timetable…' : '')}
      </p>
    </section>
  );
};

export default DemoSchoolCard;
