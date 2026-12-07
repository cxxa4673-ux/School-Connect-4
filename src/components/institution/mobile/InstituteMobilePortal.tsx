import { Button } from '../../ui/Button';
import React from 'react';
import {
  CalendarDays,
  ClipboardCheck,
  LayoutDashboard,
  Search,
  Users,
  Wallet,
} from 'lucide-react';
import { useApp } from '../../../context/AppContext';
import { hasCampusCap, DESIGNATION_LABELS } from '../../../lib/designations';
import type { CampusCap } from '../../../lib/designations';
import {
  attendanceByDate,
  buildRoster,
  portalKpis,
  type AttendanceRecord,
} from '../../../lib/institutionPortalData';
import { useCampusClassroom } from '../useCampusClassroom';
import { InstituteMobileShell, type InstituteNavEntry } from '../../layout/instituteMobile/InstituteMobileShell';

/**
 * The campus office on a phone, from the supplied institute designs
 * (`design-references/institute/`).
 *
 * Design → screen map, and what each screen actually reads:
 *
 *   BatchesOverview    → Batches   (`institution.batches`, seats from the row)
 *   StudentsDirectory  → Students  (`buildRoster` — the same roster the
 *                                   desktop directory renders, with the real
 *                                   attendance percentage per child)
 *   CampusAttendance   → Attendance(`useCampusClassroom().records` — what the
 *                                   faculty recorded, not a mockup tally)
 *   (no design)        → Dashboard (`portalKpis`, upcoming papers)
 *
 * The mockups' literal figures (1,240 students, 18 batches, 68/72 seats) are
 * never printed: every number comes from the campus row the signed-in admin
 * can already read. A campus with no batches says so.
 *
 * Capability-gated tabs follow the designations matrix (`hasCampusCap`), the
 * same one the desktop rail uses, so a warden never gets a tab they may not
 * open.
 */

type Screen = 'dashboard' | 'batches' | 'students' | 'attendance';

const NAV: InstituteNavEntry[] = [
  { key: 'dashboard', label: 'Campus', icon: LayoutDashboard },
  { key: 'batches', label: 'Batches', icon: CalendarDays },
  { key: 'students', label: 'Students', icon: Users },
  { key: 'attendance', label: 'Register', icon: ClipboardCheck },
];

const initialsOf = (name: string) =>
  (name || '')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('') || '?';

const CAP_FOR: Record<Screen, CampusCap | null> = {
  dashboard: null,
  batches: 'C1',
  students: 'C2',
  attendance: null,
};

export interface InstituteMobilePortalProps {
  /** Keeps the phone portal on the tab the deep link asked for. */
  initialScreen?: Screen;
  onOpenDesktopTab?: (tab: string) => void;
}

export function InstituteMobilePortal({ initialScreen = 'dashboard' }: InstituteMobilePortalProps) {
  const { institution, currentUser, tests } = useApp();
  const classroom = useCampusClassroom();
  const [screen, setScreen] = React.useState<Screen>(initialScreen);
  const [query, setQuery] = React.useState('');

  const kpis = React.useMemo(() => portalKpis(institution, tests), [institution, tests]);
  const records = (classroom.records || []) as AttendanceRecord[];
  const roster = React.useMemo(
    () => buildRoster(institution.enrolledStudents, institution.batches, [], records),
    [institution.enrolledStudents, institution.batches, records],
  );
  /**
   * Per-child register totals.
   *
   * `buildRoster` already computes an attendance percentage when it is handed
   * the records, so the directory's percentage and the desktop directory's are
   * the same arithmetic — a second formula here would drift on day one.
   */
  const dayRows = React.useMemo(() => attendanceByDate(records), [records]);
  const today = dayRows.length ? dayRows[dayRows.length - 1] : null;

  const pendingJoins = (institution.joinRequests || []).filter((request) => request.status === 'pending');
  const designationLabel =
    DESIGNATION_LABELS[(currentUser?.instituteDesignation || 'principal') as keyof typeof DESIGNATION_LABELS] ||
    'Campus admin';

  const allowed = (next: Screen) => {
    const cap = CAP_FOR[next];
    return !cap || hasCampusCap(currentUser, cap);
  };

  const go = (next: string) => {
    const target = next as Screen;
    if (!allowed(target)) return;
    setScreen(target);
    setQuery('');
  };

  const filteredRoster = React.useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return roster;
    return roster.filter((row) =>
      [row.name, row.studentId, row.batchName, row.classLevel]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(needle),
    );
  }, [roster, query]);

  /* ---------------------------- dashboard ------------------------------ */
  const dashboard = (
    <div className="tch-stack">
      <div>
        <p className="tch-eyebrow">Campus · {designationLabel}</p>
        <h2 className="tch-display text-[24px] leading-tight">{institution.name || 'Your campus'}</h2>
        <p className="tch-note">
          {institution.schoolConnectId || 'No campus code'} · {institution.city || institution.type || 'Campus'}
        </p>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div className="tch-card tch-card--tight">
          <p className="tch-eyebrow">Enrolment</p>
          <p className="text-2xl font-extrabold leading-none">{kpis.enrolment}</p>
          <p className="text-xs text-tch-ink4">{`${kpis.enrolment} student${kpis.enrolment === 1 ? '' : 's'} on the roster`}</p>
        </div>
        <div className="tch-card tch-card--tight">
          <p className="tch-eyebrow">Batches</p>
          <p className="text-2xl font-extrabold leading-none">{kpis.batches}</p>
          <p className="text-xs text-tch-ink4">{kpis.faculty} faculty on the roll</p>
        </div>
        <div className="tch-card tch-card--tight">
          <p className="tch-eyebrow">Papers</p>
          <p className="text-2xl font-extrabold leading-none">{kpis.publishedTests}</p>
          <p className="text-xs text-tch-ink4">published examinations</p>
        </div>
        <div className="tch-card tch-card--tight">
          <p className="tch-eyebrow">Join requests</p>
          <p className="text-2xl font-extrabold leading-none">{pendingJoins.length}</p>
          <p className="text-xs text-tch-ink4">waiting for approval</p>
        </div>
      </div>

      <div className="tch-card tch-card--pad space-y-2">
        <div className="flex items-center justify-between">
          <h3 className="tch-display text-base">Today&rsquo;s register</h3>
          {today && <span className="tch-pill tch-pill--green">{today.date}</span>}
        </div>
        {!today ? (
          <p className="tch-note">
            {classroom.loading
              ? 'Reading the classroom records…'
              : 'No attendance recorded yet — the faculty mark it from their desk.'}
          </p>
        ) : (
          <>
            <div className="grid grid-cols-4 gap-1 rounded-xl border border-tch py-2 text-center">
              <div>
                <p className="text-base font-extrabold text-tch-green">{today.present}</p>
                <p className="text-[10px] text-tch-ink4">PRESENT</p>
              </div>
              <div>
                <p className="text-base font-extrabold text-tch-amber">{today.late}</p>
                <p className="text-[10px] text-tch-ink4">LATE</p>
              </div>
              <div>
                <p className="text-base font-extrabold text-tch-red">{today.absent}</p>
                <p className="text-[10px] text-tch-ink4">ABSENT</p>
              </div>
              <div>
                <p className="text-base font-extrabold">{today.presentPct === null ? '—' : `${today.presentPct}%`}</p>
                <p className="text-[10px] text-tch-ink4">IN SCHOOL</p>
              </div>
            </div>
            <Button
              type="button"
              variant="secondary"
              className="tch-btn tch-btn--block tch-btn--outline"
              onClick={() => go('attendance')}
            >
              Read the register
            </Button>
          </>
        )}
      </div>

      <div className="tch-card tch-card--pad space-y-2">
        <h3 className="tch-display text-base">Batches</h3>
        {(institution.batches || []).length === 0 ? (
          <p className="tch-note">No batches yet — students have nothing to enrol into.</p>
        ) : (
          (institution.batches || []).slice(0, 3).map((batch) => (
            <div key={batch.id} className="flex items-center justify-between gap-2 text-xs">
              <div className="min-w-0">
                <p className="truncate font-bold">{batch.name}</p>
                <p className="truncate text-[11px] text-tch-ink4">
                  {batch.standardClass}
                  {batch.schedule ? ` · ${batch.schedule}` : ''}
                </p>
              </div>
              <span className="tch-pill tch-pill--muted">{batch.studentCount} seats</span>
            </div>
          ))
        )}
        <Button
          type="button"
          variant="ghost"
          className="px-0 text-xs font-bold text-tch-green"
          onClick={() => go('batches')}
        >
          All batches →
        </Button>
      </div>

      {pendingJoins.length > 0 && (
        <p className="tch-error">
          {pendingJoins.length} join request{pendingJoins.length === 1 ? '' : 's'} waiting for approval on the
          desktop console.
        </p>
      )}
    </div>
  );

  /* ----------------------------- batches -------------------------------- */
  const batches = (
    <div className="tch-stack">
      <div>
        <p className="tch-eyebrow">Campus · school office</p>
        <h2 className="tch-display text-[24px]">Batches</h2>
        <p className="tch-note">
          {(institution.batches || []).length} batch{(institution.batches || []).length === 1 ? '' : 'es'} ·{' '}
          {kpis.enrolment} student{kpis.enrolment === 1 ? '' : 's'} enrolled
        </p>
      </div>
      {(institution.batches || []).length === 0 ? (
        <p className="tch-empty">No batches yet. Create one from the desktop console.</p>
      ) : (
        (institution.batches || []).map((batch) => {
          const filled = roster.filter((row) => row.batchId === batch.id).length || Number(batch.studentCount) || 0;
          const seats = Number(batch.totalSeats) || 0;
          return (
            <div key={batch.id} className="tch-card tch-card--pad space-y-1.5">
              <p className="text-sm font-bold">{batch.name}</p>
              <p className="text-[11px] text-tch-ink4">
                {batch.fees ? `₹${batch.fees}/mo · ` : ''}
                {batch.schedule || batch.standardClass}
              </p>
              <div className="flex items-center justify-between text-xs font-semibold">
                <span className="truncate">{batch.teacherName || 'No faculty assigned'}</span>
                <span>
                  {seats ? `${filled} / ${seats} seats` : `${filled} student${filled === 1 ? '' : 's'}`}
                </span>
              </div>
            </div>
          );
        })
      )}
    </div>
  );

  /* ----------------------------- students ------------------------------- */
  const students = (
    <div className="tch-stack">
      <div>
        <p className="tch-eyebrow">Campus · school office</p>
        <h2 className="tch-display text-[24px]">Students</h2>
        <p className="tch-note">
          {roster.length} on the roster · {kpis.batches} batch{kpis.batches === 1 ? '' : 'es'}
        </p>
      </div>

      <div className="tch-card tch-card--tight flex items-center gap-2">
        <Search size={15} aria-hidden="true" className="text-tch-ink4" />
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search students"
          aria-label="Search students"
          className="min-w-0 flex-1 bg-transparent text-xs text-tch outline-none"
        />
      </div>

      {filteredRoster.length === 0 ? (
        <p className="tch-empty">
          {roster.length === 0 ? 'No students enrolled yet.' : 'No student matches that search.'}
        </p>
      ) : (
        <div className="tch-card tch-card--pad divide-y divide-[var(--tch-line-soft)]">
          {filteredRoster.slice(0, 40).map((row) => (
            <div key={row.studentId} className="flex items-center justify-between gap-2 py-2.5 text-xs">
              <div className="flex min-w-0 items-center gap-2">
                <span className="grid h-8 w-8 flex-none place-items-center rounded-full bg-tch-card2 text-[11px] font-bold">
                  {initialsOf(row.name)}
                </span>
                <div className="min-w-0">
                  <p className="truncate font-bold">{row.name}</p>
                  <p className="truncate text-[10px] text-tch-ink4">
                    {row.studentId}
                    {row.classLevel ? ` · ${row.classLevel}` : ''}
                  </p>
                </div>
              </div>
              <span className="flex-none text-sm font-extrabold text-tch-green">
                {row.attendancePct === null ? '—' : `${row.attendancePct}%`}
              </span>
            </div>
          ))}
        </div>
      )}
      {filteredRoster.length > 40 && (
        <p className="tch-note">Showing the first 40 of {filteredRoster.length} — search to narrow.</p>
      )}
    </div>
  );

  /* ---------------------------- attendance ------------------------------ */
  const attendance = (
    <div className="tch-stack">
      <div>
        <p className="tch-eyebrow">Campus · academics</p>
        <h2 className="tch-display text-[24px]">Attendance</h2>
        <p className="tch-note">What the faculty recorded, read back to the office.</p>
      </div>

      {!today ? (
        <p className="tch-empty">
          {classroom.loading ? 'Reading the classroom records…' : 'Nothing recorded yet.'}
        </p>
      ) : (
        <>
          <div className="tch-card tch-card--pad space-y-3">
            <div className="grid grid-cols-4 divide-x divide-[var(--tch-line)] rounded-xl border border-tch py-2 text-center text-xs">
              <div>
                <p className="text-base font-extrabold text-tch-green">{today.present}</p>
                <p className="text-[10px]">PRESENT</p>
              </div>
              <div>
                <p className="text-base font-extrabold text-tch-amber">{today.late}</p>
                <p className="text-[10px]">LATE</p>
              </div>
              <div>
                <p className="text-base font-extrabold text-tch-red">{today.absent}</p>
                <p className="text-[10px]">ABSENT</p>
              </div>
              <div>
                <p className="text-base font-extrabold">{today.total}</p>
                <p className="text-[10px]">MARKED</p>
              </div>
            </div>
            <p className="text-xs font-bold">{today.date}</p>
          </div>

          <div className="tch-card tch-card--pad space-y-1.5">
            <h3 className="tch-display text-base">Last six days</h3>
            {dayRows.slice(-6).map((day) => (
              <div key={day.date} className="flex items-center justify-between text-xs">
                <span className="text-tch-ink3">{day.date}</span>
                <span className="font-bold">
                  {day.presentPct === null ? '—' : `${day.presentPct}%`}
                  <span className="ml-2 font-normal text-tch-ink4">
                    {day.present}P · {day.late}L · {day.absent}A
                  </span>
                </span>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );

  const screens: Record<Screen, React.ReactNode> = {
    dashboard,
    batches,
    students,
    attendance,
  };

  const titles: Record<Screen, string> = {
    dashboard: 'Campus',
    batches: 'Batches',
    students: 'Students',
    attendance: 'Attendance',
  };

  return (
    <InstituteMobileShell
      eyebrow={institution.name || 'Campus'}
      title={titles[screen]}
      subtitle={screen === 'dashboard' ? designationLabel : undefined}
      items={NAV.filter((item) => allowed(item.key as Screen))}
      activeKey={screen}
      onNavigate={go}
      actions={
        <span
          className="grid h-8 w-8 flex-none place-items-center rounded-full text-xs font-bold text-white"
          style={{ background: 'var(--tch-green)' }}
          aria-label={`Signed in as ${currentUser?.name || 'campus admin'}`}
        >
          {initialsOf(currentUser?.name || 'Campus')}
        </span>
      }
    >
      {screens[screen]}
    </InstituteMobileShell>
  );
}

export default InstituteMobilePortal;
