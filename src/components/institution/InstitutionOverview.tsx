import React, { useMemo, useState } from 'react';
import { useIsMobileViewport } from '../mobile/useIsMobileViewport';
import { MobileShell, DesktopShell, MobileCard, MobileButton, MobileKpiGrid, MobileKpi, MobileRowCard, MobileBadge, MOBILE_TONES, MobileBar, MobileColumns, MobileSectionTitle, MobileTap } from '../mobile/MobileLayout';
import {
  Award, BookOpen, Building2, CalendarCheck, CalendarClock, CheckCircle2, ClipboardCheck, Copy, Eye, FileCheck2,
  GraduationCap, IndianRupee, Megaphone, UserPlus, Users,
} from 'lucide-react';
import { DESIGNATION_LABELS, hasCampusCap, isOwnerTeacher, type CampusCap } from '../../lib/designations';
import { buildStudentFeeRows, formatInr } from '../../lib/studentFeeLedger';
import { useCampusSeatUsage } from './InstitutionSeatControlPanel';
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
import { FamilyRequests } from '../family/FamilyRequests';
import { NoticeComposer } from '../family/NoticeComposer';
import { useCampusClassroom } from './useCampusClassroom';
import { useInstitutionAlerts } from './useInstitutionAlerts';
import { useInstitutionAudit } from './useInstitutionAudit';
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

/** `delete_batch` → `Delete batch`. */
export const auditWords = (action?: string): string => {
  const words = String(action || 'Activity').replace(/_/g, ' ');
  return words.charAt(0).toUpperCase() + words.slice(1);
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
  const { institution, currentUser, tests, testAttempts, setCurrentView, setIsProfileModalOpen } = useApp();
  const t = MOBILE_TONES.institution;
  const seatUse = useCampusSeatUsage();
  const [noticeSignal, setNoticeSignal] = useState(0);
  const [copied, setCopied] = useState(false);
  const can = (cap: CampusCap) => hasCampusCap(currentUser, cap);
  const feeTotals = useMemo(() => {
    const rows = buildStudentFeeRows(institution.enrolledStudents, institution.batches, institution.studentFeeLedger);
    return { paid: rows.reduce((sum, row) => sum + row.totalPaidInr, 0), due: rows.reduce((sum, row) => sum + Math.max(0, row.balanceInr || 0), 0) };
  }, [institution.enrolledStudents, institution.batches, institution.studentFeeLedger]);
  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(institution.schoolConnectId || '');
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };
  const classroom = useCampusClassroom();
  useInstitutionAlerts(classroom.records, !classroom.loading);
  const audit = useInstitutionAudit();
  const isMobileViewport = useIsMobileViewport();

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

  const familyDesk = (
    <>
      {hasCampusCap(currentUser, 'C2') && <FamilyRequests tone="institution" />}
      {currentUser.role === 'institution_admin' && <NoticeComposer batches={institution.batches || []} openSignal={noticeSignal} />}
    </>
  );

  return (<>{isMobileViewport && <MobileShell tone="institution">
      <MobileCard tone="institution" className="sc-mob-hero space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className={`rounded-full px-2 py-0.5 sc-text-10 font-bold uppercase tracking-wider ${institution.listingStatus === 'approved' ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400' : 'bg-amber-500/15 text-amber-700 dark:text-amber-400'}`}>● {institution.listingStatus === 'approved' ? 'Verified campus' : institution.listingStatus === 'pending' ? 'In review' : institution.listingStatus === 'listed' ? 'Listed' : 'Not verified'}</span>
              {institution.schoolConnectId && <MobileTap aria-label={`Copy campus ID ${institution.schoolConnectId}`} onClick={() => void copyCode()} className={`inline-flex items-center gap-1 border px-2 py-0.5 font-mono sc-text-10 font-bold ${t.cardSoft} !rounded-full ${t.accent}`}>{copied ? 'Copied' : institution.schoolConnectId} <Copy size={10} aria-hidden="true" /></MobileTap>}
            </div>
            <h1 className="mt-1.5 truncate text-base font-bold">{institution.name || 'Your campus'}</h1>
            <p className={`sc-text-11 ${t.muted}`}>{[institution.city, DESIGNATION_LABELS[(currentUser?.instituteDesignation || 'principal') as keyof typeof DESIGNATION_LABELS]].filter(Boolean).join(' · ')}</p>
          </div>
          <MobileButton className="shrink-0" onClick={() => setIsProfileModalOpen(true)}>Profile</MobileButton>
        </div>
        {currentUser.role === 'institution_admin' && <div className="flex gap-2">
          <MobileButton variant="ghost" className={`flex-1 !px-1 !py-2 ${t.text}`} onClick={() => onTabChange('public-profile')}><Eye size={14} aria-hidden="true" /> Public Page</MobileButton>
          <MobileButton className="flex-1 !px-1 !py-2" onClick={() => setNoticeSignal((n) => n + 1)}><Megaphone size={14} aria-hidden="true" /> Broadcast Notice</MobileButton>
        </div>}
      </MobileCard>
      {can('C6') && seatUse.total > 0 && <MobileCard className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <div><p className={`sc-text-10 font-bold uppercase tracking-wider ${t.accent}`}>Seat quota &amp; campus plan</p><p className="mt-0.5 text-xs font-bold">{seatUse.active} / {seatUse.total} active student seats <span className={`sc-text-10 font-normal ${t.muted}`}>({Math.max(0, seatUse.total - seatUse.active)} free)</span></p></div>
          <MobileButton className="shrink-0" onClick={() => onTabChange('payments')}>Manage Seats</MobileButton>
        </div>
        <MobileBar percent={seatUse.percent} className="!h-2" color="var(--i-mob-accent)" />
      </MobileCard>}
      <div className="grid grid-cols-4 gap-2">
        {([
          { tab: 'students', label: '+ Student', icon: UserPlus, color: 'text-sky-600 dark:text-sky-400', cap: 'C2' },
          { tab: 'faculty', label: '+ Faculty', icon: GraduationCap, color: 'text-violet-600 dark:text-violet-400', cap: 'C4' },
          { tab: 'attendance', label: 'Register', icon: CalendarCheck, color: 'text-emerald-600 dark:text-emerald-400', cap: null },
          { tab: 'tests', label: 'Exams', icon: FileCheck2, color: 'text-amber-600 dark:text-amber-400', cap: null },
        ] as { tab: InstitutionTab; label: string; icon: React.ElementType; color: string; cap: CampusCap | null }[]).filter((action) => !action.cap || can(action.cap)).map(({ tab, label, icon: ActionIcon, color }) => (
          <MobileTap key={tab} type="button" onClick={() => onTabChange(tab)} className={`${t.card} rounded-[1.05rem] flex min-w-0 flex-col items-center gap-1.5 p-2.5 sc-text-10 font-bold`}>
            <span className={`grid h-8 w-8 place-items-center rounded-xl bg-[#edf0f2] dark:bg-[#1d292e] ${color}`}><ActionIcon size={16} aria-hidden="true" /></span>{label}
          </MobileTap>
        ))}
      </div>
      <MobileKpiGrid>
        {([
          { id: 'students', label: 'Enrolment', value: kpis.enrolment, sub: `${kpis.batches} active batch${kpis.batches === 1 ? '' : 'es'}`, icon: Users, color: t.accent, subColor: 'text-emerald-600 dark:text-emerald-400' },
          { id: 'attendance', label: 'Attendance', value: lastDay?.presentPct === null || lastDay?.presentPct === undefined ? '—' : `${lastDay.presentPct}%`, sub: lastDay ? `${shortDate(lastDay.date)} · ${lastDay.absent} absent` : 'No register yet', icon: CheckCircle2, color: 'text-emerald-600 dark:text-emerald-400', subColor: t.muted },
          ...(can('C6') ? [{ id: 'payments', label: 'Fee ledger', value: formatInr(feeTotals.paid), sub: `${formatInr(feeTotals.due)} pending`, icon: IndianRupee, color: 'text-amber-600 dark:text-amber-400', subColor: feeTotals.due ? 'text-rose-600 dark:text-rose-400' : t.muted }] : []),
          { id: 'tests', label: 'Faculty & CBT', value: <>{kpis.faculty} <span className={`text-xs font-normal ${t.muted}`}>/ {kpis.publishedTests} tests</span></>, sub: 'Published papers', icon: Award, color: 'text-violet-600 dark:text-violet-400', subColor: t.muted },
        ] as { id: InstitutionTab; label: string; value: React.ReactNode; sub: string; icon: React.ElementType; color: string; subColor: string }[]).map(({ id, label, value, sub, icon: KpiIcon, color, subColor }) => (
          <MobileTap key={label} type="button" onClick={() => onTabChange(id)} className={`${t.card} rounded-[1.05rem] space-y-1 p-3.5 text-left`}>
            <span className={`flex items-center justify-between sc-text-10 font-bold uppercase ${color}`}>{label}<KpiIcon size={14} aria-hidden="true" /></span>
            <span className="block text-xl font-bold leading-tight">{value}</span>
            <span className={`block sc-text-10 font-semibold ${subColor}`}>{sub}</span>
          </MobileTap>
        ))}
      </MobileKpiGrid>
      <MobileCard className="space-y-2.5">
        <MobileSectionTitle action={<MobileTap onClick={() => onTabChange('attendance')} className={`sc-text-11 font-semibold ${t.accent}`}>Open registers →</MobileTap>}>Weekly Attendance Trend</MobileSectionTitle>
        {trend.length ? <MobileColumns label="Attendance by week" items={trend.slice(-4).map((week) => ({ id: week.weekStart, label: week.label, value: week.presentPct === null ? '—' : `${week.presentPct}%`, percent: week.presentPct, color: 'bg-[#0e5e61] dark:bg-[#5cc2ba]' }))} /> : <p className={`sc-text-11 ${t.muted}`}>No register yet.</p>}
      </MobileCard>
      {isOwnerTeacher(currentUser) && <MobileCard className="flex items-center justify-between gap-2.5">
        <div className="flex min-w-0 items-center gap-2.5"><span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400"><BookOpen size={16} aria-hidden="true" /></span><div className="min-w-0"><h2 className="text-xs font-bold">Founder Teaching Desk</h2><p className={`truncate sc-text-10 ${t.muted}`}>Switch to your batches, CBT Studio &amp; Gradebook</p></div></div>
        <MobileButton variant="ghost" className="shrink-0" onClick={() => setCurrentView('teacher-portal')}>Open →</MobileButton>
      </MobileCard>}
      <MobileCard className="space-y-2">
        <MobileSectionTitle action={can('C5') ? <MobileTap onClick={() => onTabChange('join-requests')} className={`sc-text-11 font-semibold ${t.accent}`}>Review →</MobileTap> : null}><span className="flex items-center gap-1.5">Pending Actions {pending.length + followUp.length > 0 && <span className="rounded-full bg-rose-600 px-1.5 py-0.5 sc-text-10 font-bold text-[#ffffff]">{pending.length + followUp.length}</span>}</span></MobileSectionTitle>
        <div className="grid grid-cols-2 gap-2">
          {[[`${pending.length} Join Request${pending.length === 1 ? '' : 's'}`, pending.slice(0, 2).map((r) => r.studentName || r.studentSchoolConnectId).join(', ') || 'None waiting'], [`${followUp.length} Follow-up${followUp.length === 1 ? '' : 's'}`, 'Repeated absence']].map(([title, sub]) => (
            <div key={title} className="rounded-xl bg-[#edf0f2] p-2.5 dark:bg-[#1d292e]"><div className="sc-text-11 font-bold">{title}</div><div className={`truncate sc-text-10 ${t.muted}`}>{sub}</div></div>
          ))}
        </div>
        {followUp.slice(0, 4).map((row) => <MobileTap key={row.studentId} type="button" onClick={() => onOpenStudent(row.studentId)} className="flex w-full items-center justify-between gap-2 text-left sc-text-11"><span className="truncate font-semibold">{byId.get(row.studentId.toUpperCase())?.name || row.studentId}</span><span className={`shrink-0 ${t.muted}`}>{row.absences} absences →</span></MobileTap>)}
      </MobileCard>
      {familyDesk}
      <MobileCard className="space-y-2">
        <MobileSectionTitle action={<MobileTap onClick={() => onTabChange('tests')} className={`sc-text-11 font-semibold ${t.accent}`}>View All</MobileTap>}>Upcoming Papers</MobileSectionTitle>
        {upcoming.map((test) => <div key={test.id} className="flex justify-between gap-2 sc-text-11"><span className="truncate"><strong>{test.title}</strong> · {test.subject}</span><span className={`shrink-0 sc-text-10 ${t.muted}`}>{shortDate(test.scheduledAt)}</span></div>)}
        {!upcoming.length && <p className={`sc-text-11 ${t.muted}`}>No upcoming papers.</p>}
      </MobileCard>
      <MobileCard className="space-y-2">
        <MobileSectionTitle action={<MobileTap onClick={() => onTabChange('audit')} className={`sc-text-11 font-semibold ${t.accent}`}>View All</MobileTap>}>Recent Activity</MobileSectionTitle>
        {(audit.entries || []).slice(0, 3).map((entry) => <div key={entry.id} className="flex justify-between gap-2 sc-text-11"><span className="truncate"><strong>{auditWords(entry.action)}</strong>{entry.targetId ? ` · ${entry.targetId}` : ''}</span><span className={`shrink-0 sc-text-10 ${t.muted}`}>{shortDate(entry.createdAt)}</span></div>)}
        {!(audit.entries || []).length && <p className={`sc-text-11 ${t.muted}`}>No activity recorded.</p>}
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

      {!isMobileViewport && <div className="inst-split" style={{ alignItems: 'start' }}>{familyDesk}</div>}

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
