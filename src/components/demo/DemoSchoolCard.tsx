import React, { useEffect, useState } from 'react';
import { Building2, Check, GraduationCap, Loader2, LogOut, Trash2, TriangleAlert, UserRound, Users } from 'lucide-react';
import { useApp, type DemoUiState } from '../../context/AppContext';
import { DEMO_LENSES, DEMO_LENS_LABEL, type DemoLens } from '../../lib/demoSession';
import { Button } from '../ui/Button';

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
 * It lives in the sidebar so it is reachable from every role and every screen;
 * the capability itself comes from `/api/demo/status` and is re-checked by the
 * server on every click. When this account cannot use the demo the card renders
 * nothing at all — no dead button, no teaser.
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
    const result = await loadDemoSchool();
    setNote(result.ok ? 'Demo school ready — you are signed in as the principal.' : result.message || '');
  };
  const onRemove = async () => {
    const result = await removeDemoSchool();
    setNote(result.ok ? 'Demo school removed. Your own account is untouched.' : result.message || '');
  };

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

      {demo.migrationMissing && (
        <p className="mt-2 flex items-start gap-1.5 text-xs leading-snug text-amber-200">
          <TriangleAlert className="mt-0.5 h-3 w-3 shrink-0" aria-hidden="true" />
          <span>
            Database setup pending. Run <code className="font-mono">supabase/RUN_PENDING_MIGRATIONS.sql</code> (it
            includes migration 20261023120000_demo_school), then retry.
          </span>
        </p>
      )}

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
            {loading
              ? 'Building the school…'
              : demo.migrationMissing
                ? 'Retry after the setup'
                : 'Load demo school'}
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
          (loading ? demo.progress || 'Writing the roster, register and timetable…' : '')}
      </p>
    </section>
  );
};

export default DemoSchoolCard;
