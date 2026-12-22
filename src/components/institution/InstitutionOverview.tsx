import React, { useMemo } from 'react';
import { useIsMobileViewport } from '../mobile/useIsMobileViewport';
import { MobileShell, DesktopShell, MobileCard, MobileButton, MobileKpiGrid, MobileKpi, MobileRowCard, MobileBadge, MOBILE_TONES } from '../mobile/MobileLayout';
import {
  Award,
  Building2,
  CalendarClock,
  ClipboardCheck,
  GraduationCap,
  UserPlus,
  Users,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { InstitutionTab } from './InstitutionPortalShell';
import {
  attendanceByDate,
  attendanceTrend,
  buildRoster,
  portalKpis,
  studentsNeedingFollowUp,
} from '../../lib/institutionPortalData';
import { EmptyState, InstitutionPageHead, LoadingRows, Panel, RosterAvatar } from './InstitutionUi';
import { useCampusClassroom } from './useCampusClassroom';
import { useInstitutionAudit } from './useInstitutionAudit';
import { useInstitutionLicenseState } from './InstitutionSeatControlPanel';
import { buildStudentFeeRows, formatInr } from '../../lib/studentFeeLedger';
import { hasCampusCap } from '../../lib/designations';
import { dateInAppZone, minutesInAppZone } from '../../lib/appDate';

const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

/**
 * The campus day, on the SCHOOL's clock.
 *
 * The register, the timetable and every date the console writes moved to
 * `dateInAppZone()`; this header was the last one still reading the device, so a
 * laptop left on UTC at 01:00 IST announced "Tuesday 27" above a register that
 * had already opened on "Wednesday 28".
 */
const todayLabel = (): string => {
  const iso = dateInAppZone();
  const date = iso ? new Date(`${iso}T00:00:00Z`) : new Date();
  const weekday = DAY_NAMES[iso ? date.getUTCDay() : date.getDay()];
  const day = iso ? date.getUTCDate() : date.getDate();
  const month = date.toLocaleString('en-GB', { month: 'long', timeZone: iso ? 'UTC' : undefined });
  const year = iso ? date.getUTCFullYear() : date.getFullYear();
  return `${weekday} ${day} ${month} ${year}`;
};

const greeting = (): string => {
  // Same clock as the header: "Good morning" from the device while the date line
  // showed the school's afternoon was its own small contradiction.
  const hour = Math.floor(minutesInAppZone() / 60);
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
};

const shortDate = (value?: string): string => {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return `${date.getDate()} ${date.toLocaleString('en-GB', { month: 'short' })}`;
};

/**
 * The line chart the template draws with inline SVG.
 *
 * Deliberately hand-rolled: one polyline, no chart library, and a `<table>` of
 * the same numbers underneath for anyone on a screen reader or a slow phone.
 * A school office does not need a 90 kB charting dependency for six points.
 */
const TrendChart: React.FC<{ points: Array<{ label: string; value: number | null }> }> = ({ points }) => {
  const known = points.filter((point) => point.value !== null) as Array<{ label: string; value: number }>;
  if (known.length === 0) return null;
  const width = 640;
  const height = 220;
  const padX = 44;
  const padY = 24;
  const values = known.map((point) => point.value);
  const min = Math.max(0, Math.floor(Math.min(...values) - 4));
  const max = Math.min(100, Math.ceil(Math.max(...values) + 4));
  const span = Math.max(1, max - min);
  const x = (index: number) => padX + (index * (width - padX * 2)) / Math.max(1, known.length - 1);
  const y = (value: number) => height - padY - ((value - min) / span) * (height - padY * 2);
  const line = known.map((point, index) => `${x(index).toFixed(1)},${y(point.value).toFixed(1)}`).join(' ');
  const area = `M${x(0).toFixed(1)},${height - padY} L${line.replace(/ /g, ' L')} L${x(known.length - 1).toFixed(1)},${height - padY} Z`;

  return (
    <div className="viz-wrap">
      <div className="viz-host">
        <svg
          className="viz"
          viewBox={`0 0 ${width} ${height}`}
          role="img"
          aria-label={`Attendance, last ${known.length} weeks: ${known
            .map((point) => `${point.label} ${point.value}%`)
            .join(', ')}`}
        >
          {[0, 0.5, 1].map((ratio) => {
            const value = min + span * ratio;
            return (
              <g key={ratio}>
                <line
                  className="viz-grid"
                  x1={padX}
                  x2={width - padX}
                  y1={y(value)}
                  y2={y(value)}
                />
                <text className="viz-tick" x={padX - 8} y={y(value) + 4} textAnchor="end">
                  {Math.round(value)}%
                </text>
              </g>
            );
          })}
          <path className="viz-area" d={area} />
          <path className="viz-line" d={`M${line.replace(/ /g, ' L')}`} />
          {known.map((point, index) => (
            <circle key={point.label} className="viz-dot" cx={x(index)} cy={y(point.value)} r="4" />
          ))}
          {known.map((point, index) => (
            <text key={`${point.label}-label`} className="viz-tick" x={x(index)} y={height - 6} textAnchor="middle">
              {point.label}
            </text>
          ))}
        </svg>
      </div>
    </div>
  );
};

const Kpi: React.FC<{
  label: string;
  value: React.ReactNode;
  note?: React.ReactNode;
  tone: 'teal' | 'green' | 'amber' | 'slate';
  icon: React.ElementType;
}> = ({ label, value, note, tone, icon: Icon }) => (
  <div className="kpi">
    <div className="kpi-top">
      <span className={`kpi-icon tone-${tone}`}>
        <Icon size={18} aria-hidden="true" />
      </span>
      <p className="kpi-label">{label}</p>
    </div>
    <p className="kpi-value">{value}</p>
    {note ? <p className="kpi-note">{note}</p> : null}
  </div>
);

const InstitutionOverview: React.FC<{
  onTabChange: (tab: InstitutionTab) => void;
  onOpenStudent: (studentId: string) => void;
}> = ({ onTabChange, onOpenStudent }) => {
  const { institution, currentUser, tests, testAttempts } = useApp();
  const classroom = useCampusClassroom();
  const audit = useInstitutionAudit();
  const isMobileViewport = useIsMobileViewport();
  const { license } = useInstitutionLicenseState();

  // Phone quick actions and money tiles follow the same designation matrix as
  // the tabs they open, so nothing is offered that the console would bounce.
  const canStudents = hasCampusCap(currentUser, 'C2');
  const canFaculty = hasCampusCap(currentUser, 'C4');
  const canExams = hasCampusCap(currentUser, 'C3');
  const canProfile = hasCampusCap(currentUser, 'C5');
  const canFees = hasCampusCap(currentUser, 'C6');

  const totalSeats = Number.isFinite(license?.totalSeats) ? license.totalSeats : 0;
  const activeSeats = useMemo(() => {
    const states = license?.seatStates || {};
    return (institution.enrolledStudents || []).filter(
      (s) => (states[s.studentId.toUpperCase()] || states[s.studentId] || 'active') === 'active',
    ).length;
  }, [institution.enrolledStudents, license]);

  const fees = useMemo(() => {
    const rows = buildStudentFeeRows(institution.enrolledStudents, institution.batches, institution.studentFeeLedger)
      .filter((row) => row.hasRecords);
    return {
      records: rows.length,
      paid: rows.reduce((sum, row) => sum + row.totalPaidInr, 0),
      due: rows.reduce((sum, row) => sum + Math.max(0, row.balanceInr ?? 0), 0),
    };
  }, [institution.enrolledStudents, institution.batches, institution.studentFeeLedger]);

  const kpis = useMemo(() => portalKpis(institution, tests), [institution, tests]);
  const dayRows = useMemo(() => attendanceByDate(classroom.records), [classroom.records]);
  const trend = useMemo(() => attendanceTrend(classroom.records, 6), [classroom.records]);
  const followUp = useMemo(() => studentsNeedingFollowUp(classroom.records, 3).slice(0, 5), [classroom.records]);
  const roster = useMemo(
    () =>
      buildRoster(institution.enrolledStudents, institution.batches, [], classroom.records),
    [institution.enrolledStudents, institution.batches, classroom.records],
  );

  const pending = (institution.joinRequests || []).filter((request) => request.status === 'pending');
  const byId = useMemo(() => new Map(roster.map((row) => [row.studentId.toUpperCase(), row])), [roster]);

  /**
   * TODAY BY GRADE — the template's dashboard card.
   *
   * The office's morning question is not "what is the campus average", it is
   * "which year group is short today". One row per class with the share of that
   * class in school, drawn with the design layer's `.bar-list` + `.meter` so it
   * matches the panels around it.
   */
  const today = useMemo(() => {
    const rows = attendanceByDate(classroom.records);
    const latest = rows.length ? rows[rows.length - 1] : null;
    if (!latest) return [];
    const byClass = new Map<string, { present: number; total: number }>();
    for (const record of classroom.records) {
      if (record.classDate !== latest.date) continue;
      const student = byId.get(String(record.studentId).toUpperCase());
      const grade = student?.classLevel || 'Unassigned';
      const bucket = byClass.get(grade) || { present: 0, total: 0 };
      bucket.total += 1;
      if (record.status !== 'absent') bucket.present += 1;
      byClass.set(grade, bucket);
    }
    return [...byClass.entries()]
      .map(([grade, bucket]) => ({
        grade,
        total: bucket.total,
        pct: bucket.total ? Math.round((bucket.present / bucket.total) * 100) : 0,
      }))
      .sort((a, b) => a.grade.localeCompare(b.grade, undefined, { numeric: true }));
  }, [classroom.records, byId]);
  const lastDay = dayRows.length ? dayRows[dayRows.length - 1] : null;
  const upcoming = useMemo(
    () =>
      (tests || [])
        .filter((test) => test.scheduledAt && test.status !== 'closed')
        .sort((a, b) => String(a.scheduledAt).localeCompare(String(b.scheduledAt)))
        .slice(0, 4),
    [tests],
  );
  const recentAttempts = useMemo(
    () =>
      [...(testAttempts || [])]
        .sort((a, b) => String(b.completedAt || '').localeCompare(String(a.completedAt || '')))
        .slice(0, 5),
    [testAttempts],
  );

  const firstName = String(currentUser?.name || 'there').split(/\s+/)[0];

  return (<>{isMobileViewport && <MobileShell tone="institution">
      <header className="space-y-1">
        <p className={`text-xs ${MOBILE_TONES.institution.muted}`}>Campus · {todayLabel()}</p>
        <h1 className="text-lg font-bold">{greeting()}, {firstName}</h1>
        <p className={`text-xs ${MOBILE_TONES.institution.muted}`}>{institution.name || 'Your campus'} at a glance</p>
      </header>
      {canProfile && <MobileButton tone="institution" variant="ghost" full onClick={() => onTabChange('public-profile')}>Public Profile</MobileButton>}
      {(canStudents || canFaculty || canExams) && <MobileCard tone="institution">
        <div className="text-sm font-bold">Quick actions</div>
        <div className="mt-2 grid grid-cols-2 gap-2">
          {canStudents && <MobileButton tone="institution" variant="soft" onClick={() => onTabChange('students')}>+ Student</MobileButton>}
          {canFaculty && <MobileButton tone="institution" variant="soft" onClick={() => onTabChange('faculty')}>+ Faculty</MobileButton>}
          <MobileButton tone="institution" variant="soft" onClick={() => onTabChange('attendance')}>Roll Call</MobileButton>
          {canExams && <MobileButton tone="institution" variant="soft" onClick={() => onTabChange('tests')}>+ Exam</MobileButton>}
        </div>
      </MobileCard>}
      {canStudents && <MobileCard tone="institution">
        <div className="flex items-center justify-between gap-2">
          <div>
            <div className="text-sm font-bold">Seat quota</div>
            <p className={`sc-text-11 ${MOBILE_TONES.institution.muted}`}>{totalSeats ? `${activeSeats} of ${totalSeats} seats in use` : 'No seats on this licence yet'}</p>
          </div>
          <MobileButton tone="institution" variant="ghost" onClick={() => onTabChange('students')}>Manage Seats</MobileButton>
        </div>
        {totalSeats > 0 && <div className="mt-2 h-2 overflow-hidden rounded-full bg-[#e2e7eb] dark:bg-[#223138]"><div className="h-full rounded-full bg-teal-500" style={{ width: `${Math.min(100, Math.round((activeSeats / totalSeats) * 100))}%` }} /></div>}
      </MobileCard>}
      <MobileKpiGrid>
        <MobileKpi tone="institution" label="Enrolment" value={kpis.enrolment} sub={`${kpis.batches} batch${kpis.batches===1?'':'es'} on the roster`} />
        <MobileKpi tone="institution" label="Attendance" value={lastDay?.presentPct===null||lastDay?.presentPct===undefined?'—':`${lastDay.presentPct}%`} sub={lastDay?`Last register ${shortDate(lastDay.date)} · ${lastDay.absent} absent`: 'No register yet'} />
        <MobileKpi tone="institution" label="Faculty" value={kpis.faculty} sub={kpis.faculty?'On the campus roster':'Add faculty from the Faculty tab'} />
        <MobileKpi tone="institution" label="Published papers" value={kpis.publishedTests} sub="live for students" />
      </MobileKpiGrid>
      {canFees && <MobileCard tone="institution">
        <div className="flex items-center justify-between gap-2">
          <div>
            <div className="text-sm font-bold">Fee ledger</div>
            <p className={`sc-text-11 ${MOBILE_TONES.institution.muted}`}>{fees.records ? `${formatInr(fees.paid)} received · ${formatInr(fees.due)} due` : 'No fee records yet'}</p>
          </div>
          <MobileButton tone="institution" variant="ghost" onClick={() => onTabChange('payments')}>Open Fees</MobileButton>
        </div>
      </MobileCard>}
      <MobileCard tone="institution">
        <div className="text-sm font-bold">Attendance, week by week</div>
        <div className="mt-2 space-y-1.5">
          {trend.slice(-8).map(week=>(
            <div key={week.label} className="flex items-center gap-2">
              <span className={`w-14 sc-text-10 ${MOBILE_TONES.institution.muted}`}>{week.label}</span>
              <div className="h-2 flex-1 overflow-hidden rounded-full bg-[#e2e7eb] dark:bg-[#223138]"><div className="h-full rounded-full bg-teal-500" style={{width:`${week.presentPct ?? 0}%`}}/></div>
              <span className="sc-text-10">{week.presentPct===null?'—':`${week.presentPct}%`}</span>
            </div>
          ))}
          {!trend.length && <p className={`sc-text-11 text-center ${MOBILE_TONES.institution.muted}`}>No register yet.</p>}
        </div>
      </MobileCard>
      <MobileCard tone="institution">
        <div className="flex items-center justify-between"><div className="text-sm font-bold">Office queue</div><MobileBadge tone="institution">{pending.length + followUp.length}</MobileBadge></div>
        <div className="mt-2 space-y-2">
          {pending.slice(0,4).map(request=>(
            <MobileRowCard key={request.id} tone="institution" title={request.studentName || request.studentSchoolConnectId || 'Join request'} sub="Pending join request" />
          ))}
          {followUp.slice(0,4).map(row=>(
            <MobileRowCard key={row.studentId} tone="institution" title={row.studentId} sub={`${row.absences} absences — attendance needs follow-up`} />
          ))}
          {!pending.length && !followUp.length && <p className={`sc-text-11 text-center ${MOBILE_TONES.institution.muted}`}>Nothing waiting in the office queue.</p>}
        </div>
      </MobileCard>
      <MobileCard tone="institution">
        <div className="text-sm font-bold">Upcoming papers</div>
        <div className="mt-2 space-y-2">
          {upcoming.slice(0,5).map(test=>(
            <MobileRowCard key={test.id} tone="institution" title={test.title} sub={`${test.subject}${test.totalMarks?` · ${test.totalMarks} marks`:''}`} />
          ))}
          {!upcoming.length && <p className={`sc-text-11 text-center ${MOBILE_TONES.institution.muted}`}>No upcoming papers.</p>}
        </div>
      </MobileCard>
      <MobileCard tone="institution">
        <div className="text-sm font-bold">Recent activity</div>
        <div className="mt-2 space-y-2">
          {(audit.entries||[]).slice(0,6).map(entry=>(
            <MobileRowCard key={entry.id} tone="institution" title={entry.action || 'Activity'} sub={`${entry.targetTable||''}${entry.createdAt?` · ${shortDate(entry.createdAt)}`:''}`} />
          ))}
          {!(audit.entries||[]).length && <p className={`sc-text-11 text-center ${MOBILE_TONES.institution.muted}`}>No activity recorded.</p>}
        </div>
      </MobileCard>
    </MobileShell>}<DesktopShell className="h-full"><div className="inst-stack">
      <InstitutionPageHead
        eyebrow={`Campus · ${todayLabel()}`}
        title={`${greeting()}, ${firstName}`}
        sub={`${institution.name || 'Your campus'} at a glance — roster, register and examinations.`}
        actions={
          <>
            <button type="button" className="btn btn-outline-secondary" onClick={() => onTabChange('students')}>
              <Users size={16} aria-hidden="true" />
              <span>Roster</span>
            </button>
            <button type="button" className="btn btn-primary" onClick={() => onTabChange('attendance')}>
              <ClipboardCheck size={16} aria-hidden="true" />
              <span>Today&rsquo;s register</span>
            </button>
          </>
        }
      />

      <section className="kpi-grid" aria-label="Key figures">
        <Kpi
          label="Enrolment"
          tone="teal"
          icon={Users}
          value={kpis.enrolment}
          note={`${kpis.batches} batch${kpis.batches === 1 ? '' : 'es'} on the roster`}
        />
        <Kpi
          label="Attendance"
          tone="green"
          icon={ClipboardCheck}
          value={lastDay?.presentPct === null || lastDay?.presentPct === undefined ? '—' : `${lastDay.presentPct}%`}
          note={
            lastDay
              ? `Last register ${shortDate(lastDay.date)} · ${lastDay.absent} absent, ${lastDay.late} late`
              : 'No register recorded yet'
          }
        />
        <Kpi
          label="Faculty"
          tone="slate"
          icon={GraduationCap}
          value={kpis.faculty}
          note={kpis.faculty ? 'On the campus roster' : 'Add faculty from the Faculty tab'}
        />
        <Kpi
          label="Published papers"
          tone="amber"
          icon={Award}
          value={kpis.publishedTests}
          note={`${(tests || []).length} paper${(tests || []).length === 1 ? '' : 's'} in the campus bank`}
        />
      </section>

      {/* `alignItems: start` on purpose: the attendance panel is a short card
          (often an empty state), and letting the grid stretch it to match the
          three-panel column beside it produced a card with 400px of blank
          space in it. Cards keep their own height. */}
      <div className="inst-split" style={{ alignItems: 'start' }}>
        <div className="inst-stack">
          <Panel
            title="Attendance, week by week"
            id="inst-att-title"
          sub={
            trend.length
              ? `${trend.length} week${trend.length === 1 ? '' : 's'} · late arrivals counted as present, shown separately`
              : 'Nothing recorded yet'
          }
        >
          {classroom.loading ? (
            <LoadingRows rows={2} />
          ) : trend.length === 0 ? (
            <EmptyState
              icon={ClipboardCheck}
              title="No register yet"
              text="Attendance appears here as soon as a faculty member marks a class. The office sees the same register the teacher filled — read-only."
            />
          ) : (
            <>
              <TrendChart points={trend.map((week) => ({ label: week.label, value: week.presentPct }))} />
              <div className="table-scroll">
                <table className="table-data table-compact">
                  <caption className="visually-hidden">Weekly attendance</caption>
                  <thead>
                    <tr>
                      <th scope="col">Week of</th>
                      <th scope="col" className="text-end">
                        Marked
                      </th>
                      <th scope="col" className="text-end">
                        Present
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {trend.map((week) => (
                      <tr key={week.weekStart}>
                        <th scope="row">{week.weekStart}</th>
                        <td className="num">{week.total}</td>
                        <td className="num">{week.presentPct === null ? '—' : `${week.presentPct}%`}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </Panel>

          {recentAttempts.length ? (
            <Panel title="Latest results" id="inst-results-title" sub="Completed attempts across the campus">
              <div className="table-scroll">
                <table className="table-data">
                  <caption className="visually-hidden">Recent test attempts</caption>
                  <thead>
                    <tr>
                      <th scope="col">Student</th>
                      <th scope="col">Paper</th>
                      <th scope="col" className="text-end">
                        Score
                      </th>
                      <th scope="col" className="text-end">
                        Accuracy
                      </th>
                      <th scope="col">When</th>
                    </tr>
                  </thead>
                  <tbody>
                    {recentAttempts.map((attempt) => (
                      <tr key={attempt.id}>
                        <td>{attempt.userName}</td>
                        <td>{attempt.testTitle}</td>
                        <td className="num">
                          {attempt.score} / {attempt.maxScore}
                        </td>
                        <td className="num">{Math.round(attempt.accuracy)}%</td>
                        <td>{shortDate(attempt.completedAt)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Panel>
          ) : null}
        </div>

        <div className="inst-stack">
          <Panel
            title="Today by grade"
            id="inst-grade-title"
            sub="Share of each class in school, latest register"
            tools={
              <button type="button" className="link-btn" onClick={() => onTabChange('attendance')}>
                Open registers →
              </button>
            }
          >
            {today.length === 0 ? (
              <EmptyState icon={ClipboardCheck} title="No register today" text="Once a class is marked, its share appears here." />
            ) : (
              <ul className="bar-list">
                {today.map((row) => (
                  <li key={row.grade}>
                    <span className="bar-label">{row.grade}</span>
                    <span
                      className={`meter ${row.pct >= 95 ? 'meter-good' : row.pct >= 90 ? 'meter-ok' : 'meter-low'}`}
                      aria-hidden="true"
                    >
                      <span style={{ width: `${Math.max(2, row.pct)}%` }} />
                    </span>
                    <span className="bar-value">{row.pct}%</span>
                  </li>
                ))}
              </ul>
            )}
            <ul className="split-legend" style={{ padding: '0 20px 18px' }}>
              <li>
                <span className="split-key" style={{ background: 'var(--rg-good-fill)' }} aria-hidden="true" />
                Present <strong>{lastDay?.present ?? 0}</strong>
              </li>
              <li>
                <span className="split-key" style={{ background: 'var(--rg-warn-fill)' }} aria-hidden="true" />
                Late <strong>{lastDay?.late ?? 0}</strong>
              </li>
              <li>
                <span className="split-key" style={{ background: 'var(--rg-bad-fill)' }} aria-hidden="true" />
                Absent <strong>{lastDay?.absent ?? 0}</strong>
              </li>
            </ul>
          </Panel>

          <Panel
            title="Waiting on the office"
            id="inst-waiting-title"
            tools={
              <button type="button" className="link-btn" onClick={() => onTabChange('join-requests')}>
                Open
              </button>
            }
          >
            <ul className="inst-stack" style={{ gap: 10 }}>
              <li>
                <button type="button" className="inst-row-link" onClick={() => onTabChange('join-requests')}>
                  <span className="inst-tag-soft">
                    <UserPlus size={14} aria-hidden="true" />
                    {pending.length} join request{pending.length === 1 ? '' : 's'}
                  </span>
                </button>
              </li>
              <li>
                <button type="button" className="inst-row-link" onClick={() => onTabChange('attendance')}>
                  <span className="inst-tag-soft">
                    <ClipboardCheck size={14} aria-hidden="true" />
                    {followUp.length ? `${followUp.length} need a call home` : 'No follow-ups'}
                  </span>
                </button>
              </li>
              <li>
                <span className="inst-tag-soft">
                  <Building2 size={14} aria-hidden="true" />
                  {kpis.batches} batches · {kpis.enrolment} enrolled
                </span>
              </li>
            </ul>

            {followUp.length ? (
              <div style={{ marginTop: 14 }}>
                <p className="panel-sub" style={{ marginBottom: 8 }}>
                  Needs a call home
                </p>
                <ul className="inst-stack" style={{ gap: 8 }}>
                  {followUp.map((row) => {
                    const student = byId.get(row.studentId.toUpperCase());
                    return (
                      <li key={row.studentId}>
                        <button
                          type="button"
                          className="inst-row-link"
                          onClick={() => onOpenStudent(row.studentId)}
                          style={{ display: 'flex', gap: 10, alignItems: 'center' }}
                        >
                          <RosterAvatar name={student?.name || row.studentId} src={student?.avatar} size={28} />
                          <span className="person-name">{student?.name || row.studentId}</span>
                          <span className="inst-count">{row.absences} absences</span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ) : null}
          </Panel>

          <Panel title="Upcoming papers" id="inst-upcoming-title">
            {upcoming.length === 0 ? (
              <EmptyState
                icon={CalendarClock}
                title="Nothing scheduled"
                text="Papers with a scheduled date show here, with the batch they are set for."
              />
            ) : (
              <ul className="inst-stack" style={{ gap: 10 }}>
                {upcoming.map((test) => (
                  <li key={test.id}>
                    <button
                      type="button"
                      className="inst-row-link"
                      onClick={() => onTabChange('tests')}
                      style={{ display: 'grid', gap: 2 }}
                    >
                      <span className="person-name">{test.title}</span>
                      <span className="person-meta">
                        {shortDate(test.scheduledAt)} · {test.subject || test.targetExam} · {test.totalMarks} marks
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          <Panel
            title="Recent activity"
            id="inst-activity-title"
            tools={
              <button type="button" className="link-btn" onClick={() => onTabChange('audit')}>
                All
              </button>
            }
          >
            {audit.loading ? (
              <LoadingRows rows={3} />
            ) : audit.entries.length === 0 ? (
              <EmptyState
                icon={CalendarClock}
                title="No admin actions yet"
                text="Deletions, unenrolments and paper changes are appended here as they happen."
              />
            ) : (
              <ul className="inst-stack" style={{ gap: 8 }}>
                {audit.entries.slice(0, 5).map((entry) => (
                  <li key={entry.id} className="person-meta">
                    <strong style={{ color: 'var(--rg-ink)' }}>{entry.action || 'action'}</strong>
                    {entry.targetTable ? ` on ${entry.targetTable}` : ''} · {shortDate(entry.createdAt)}
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>
      </div>

    </div></DesktopShell></>);
};

export default InstitutionOverview;
