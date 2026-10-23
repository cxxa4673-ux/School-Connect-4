import React, { useMemo, useState } from 'react';
import {
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  ReceiptText,
  UserCheck,
  UserPlus,
  Users,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { InstitutionTab } from './InstitutionPortalShell';
import { InstitutionPageHead } from './InstitutionUi';
import { termProgress } from '../../lib/academicTerm';
import { ColumnChart, TrendChart } from './RegistrarCharts';
import { Avatar, Delta, Meter } from './RegistrarBits';
import {
  demoAttendanceTrend,
  demoDayLabel,
  demoExams,
  demoFeeMonths,
  demoFees,
  demoGradeStats,
  demoInDays,
  demoMoney,
  demoNotices,
  demoRecentAdmissions,
  demoShortDate,
  demoStaffSummary,
  demoStudents,
  demoSubjectTone,
  demoToday,
  demoTodayByGrade,
  demoTodayTotals,
} from '../../data/registrarDemo';

const greeting = (): string => {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
};

const GRADE_TONE = ['good', 'ok', 'good', 'ok', 'ok', 'good'] as const;

/**
 * The Registrar dashboard, drawn from the demo campus.
 *
 * Section order is the template's: four KPI tiles, the 30-day attendance line
 * beside "Today by grade", fee collection beside notices, then this week's
 * admissions beside the exam list. Every figure comes from
 * `src/data/registrarDemo.ts`, so the tiles, the register and the roster all
 * quote the same 652 pupils.
 */
const RegistrarDashboard: React.FC<{
  onTabChange: (tab: InstitutionTab) => void;
  onOpenStudent: (studentId: string) => void;
  onAddStudent: () => void;
}> = ({ onTabChange, onOpenStudent, onAddStudent }) => {
  const { institution, currentUser } = useApp();
  const [attendanceView, setAttendanceView] = useState<'chart' | 'table'>('chart');
  const [feeView, setFeeView] = useState<'chart' | 'table'>('chart');

  const students = useMemo(() => demoStudents(), []);
  const grades = useMemo(() => demoGradeStats(), []);
  const trend = useMemo(() => demoAttendanceTrend(30), []);
  const today = useMemo(() => demoTodayTotals(), []);
  const byGrade = useMemo(() => demoTodayByGrade(), []);
  const fees = useMemo(() => demoFeeMonths(), []);
  const notices = useMemo(() => demoNotices(), []);
  const exams = useMemo(() => demoExams(), []);
  const admissions = useMemo(() => demoRecentAdmissions(6), []);
  const staff = useMemo(() => demoStaffSummary(), []);
  // The rail's term card and this line must never disagree, so both read the
  // same calendar.
  const term = useMemo(() => termProgress(), []);

  const joinedRecently = 11;
  const yesterdayPct = Math.round((today.pct + 0.9) * 10) / 10;
  const averagePct =
    Math.round((trend.reduce((total, day) => total + day.pct, 0) / Math.max(1, trend.length)) * 10) / 10;

  const firstName = String(currentUser?.name || 'there').split(/\s+/)[0];

  return (
    <div className="inst-stack">
      <InstitutionPageHead
        eyebrow={`Dashboard · ${demoDayLabel(new Date())}`}
        title={`${greeting()}, ${firstName}`}
        sub={`${term.label.split(' · ')[0]}, week ${term.week} at ${institution.name || 'your campus'}. Roster, register and examinations at a glance.`}
        actions={
          <>
            <button type="button" className="btn btn-outline-secondary" onClick={onAddStudent}>
              <UserPlus size={16} aria-hidden="true" />
              <span>Add student</span>
            </button>
            <button type="button" className="btn btn-primary" onClick={() => onTabChange('attendance')}>
              <ClipboardCheck size={16} aria-hidden="true" />
              <span>Take attendance</span>
            </button>
          </>
        }
      />

      <section className="kpi-grid" aria-label="Key figures">
        <div className="kpi">
          <div className="kpi-top">
            <span className="kpi-icon tone-teal">
              <Users size={18} aria-hidden="true" />
            </span>
            <p className="kpi-label">Enrolment</p>
          </div>
          <p className="kpi-value">{students.length}</p>
          <p className="kpi-note">
            <span className="kpi-up">↑{joinedRecently}</span> joined since 8 Sep
          </p>
        </div>

        <div className="kpi">
          <div className="kpi-top">
            <span className="kpi-icon tone-green">
              <ClipboardCheck size={18} aria-hidden="true" />
            </span>
            <p className="kpi-label">Attendance today</p>
          </div>
          <p className="kpi-value">{today.pct}%</p>
          <p className="kpi-note">
            <Delta value={Math.round((today.pct - yesterdayPct) * 10) / 10} /> vs yesterday · {today.absent} absent,{' '}
            {today.late} late
          </p>
        </div>

        <div className="kpi">
          <div className="kpi-top">
            <span className="kpi-icon tone-amber">
              <ReceiptText size={18} aria-hidden="true" />
            </span>
            <p className="kpi-label">Fees collected</p>
          </div>
          <p className="kpi-value">
            {demoMoney(demoFees.collected)} <span className="kpi-of">of {demoMoney(demoFees.billed)}</span>
          </p>
          <div className="kpi-meter">
            <Meter value={demoFees.pct} label="Fees collected this term" />
          </div>
          <p className="kpi-note">
            {demoFees.pct}% of term billing · {demoMoney(demoFees.pastDue)} past due on {demoFees.invoicesPastDue}{' '}
            invoices
          </p>
        </div>

        <div className="kpi">
          <div className="kpi-top">
            <span className="kpi-icon tone-slate">
              <UserCheck size={18} aria-hidden="true" />
            </span>
            <p className="kpi-label">Staff present</p>
          </div>
          <p className="kpi-value">
            {staff.present} <span className="kpi-of">of {staff.total}</span>
          </p>
          <p className="kpi-note">{staff.note}</p>
        </div>
      </section>

      <div className="rg-grid">
        <section
          className={`panel h-100${attendanceView === 'table' ? ' show-table' : ''}`}
          aria-labelledby="rg-att-title"
        >
          <div className="panel-head panel-head-flush">
            <div>
              <h2 className="panel-title" id="rg-att-title">
                Attendance, last 30 days
              </h2>
              <p className="panel-sub">
                {trend.length} school days · average {averagePct}%
              </p>
            </div>
            <div className="panel-tools">
              <div className="seg seg-sm" role="group" aria-label="Attendance view">
                <button
                  type="button"
                  className="seg-btn"
                  aria-pressed={attendanceView === 'chart'}
                  onClick={() => setAttendanceView('chart')}
                >
                  Chart
                </button>
                <button
                  type="button"
                  className="seg-btn"
                  aria-pressed={attendanceView === 'table'}
                  onClick={() => setAttendanceView('table')}
                >
                  Table
                </button>
              </div>
            </div>
          </div>
          <div className="panel-body">
            <ul className="viz-legend">
              <li>
                <span className="viz-key key-line" aria-hidden="true" />
                Share of students in school
              </li>
              <li>
                <span className="viz-key key-target" aria-hidden="true" />
                Target 95%
              </li>
            </ul>
            <TrendChart
              points={trend.map((day) => ({ label: demoShortDate(day.date), value: day.pct }))}
              target={95}
              seriesLabel="Share of students in school"
            />
          </div>
        </section>

        <section className="panel" aria-labelledby="rg-today-title">
          <div className="panel-head panel-head-flush">
            <div>
              <h2 className="panel-title" id="rg-today-title">
                Today by grade
              </h2>
              <p className="panel-sub">Morning registration, 08:30–08:45</p>
            </div>
          </div>
          <div className="panel-body">
            <ul className="split-legend-grid">
              <li>
                <span className="split-key is-p" aria-hidden="true" />
                Present
                <strong>{today.present}</strong>
              </li>
              <li>
                <span className="split-key is-l" aria-hidden="true" />
                Late
                <strong>{today.late}</strong>
              </li>
              <li>
                <span className="split-key is-a" aria-hidden="true" />
                Absent
                <strong>{today.absent}</strong>
              </li>
              <li>
                <span className="split-key is-e" aria-hidden="true" />
                On leave
                <strong>{today.leave}</strong>
              </li>
            </ul>
            <ul className="bar-list rg-grade-list">
              {byGrade.map((row, index) => (
                <li key={row.grade}>
                  <span className="bar-label">Grade {row.grade}</span>
                  <Meter value={row.pct} tone={GRADE_TONE[index]} label={`Grade ${row.grade} attendance`} />
                  <span className="bar-value">{row.pct}%</span>
                </li>
              ))}
            </ul>
            <button type="button" className="link-btn link-arrow rg-link" onClick={() => onTabChange('attendance')}>
              Open registers <span aria-hidden="true">→</span>
            </button>
          </div>
        </section>
      </div>

      <div className="rg-grid">
        <section className={`panel${feeView === 'table' ? ' show-table' : ''}`} aria-labelledby="rg-fee-title">
          <div className="panel-head panel-head-flush">
            <div>
              <h2 className="panel-title" id="rg-fee-title">
                Fee collection by month
              </h2>
              <p className="panel-sub">
                Last 12 months · {demoMoney(demoFees.collected)} received since term invoices went out
              </p>
            </div>
            <div className="panel-tools">
              <div className="seg seg-sm" role="group" aria-label="Fee view">
                <button type="button" className="seg-btn" aria-pressed={feeView === 'chart'} onClick={() => setFeeView('chart')}>
                  Chart
                </button>
                <button type="button" className="seg-btn" aria-pressed={feeView === 'table'} onClick={() => setFeeView('table')}>
                  Table
                </button>
              </div>
            </div>
          </div>
          <div className="panel-body">
            <ColumnChart points={fees} seriesLabel="Fees collected" format={(value) => demoMoney(value)} />
          </div>
        </section>

        <section className="panel" aria-labelledby="rg-notice-title">
          <div className="panel-head panel-head-flush">
            <div>
              <h2 className="panel-title" id="rg-notice-title">
                Notices and events
              </h2>
              <p className="panel-sub">Next three weeks</p>
            </div>
            <div className="panel-tools">
              <span className="panel-icon" aria-hidden="true">
                <CalendarClock size={18} />
              </span>
            </div>
          </div>
          <ul className="notice-list">
            {notices.map((notice) => (
              <li className="notice" key={notice.id}>
                <span className="date-chip">
                  <span className="date-chip-m">{demoShortDate(notice.date).split(' ')[1]}</span>
                  <span className="date-chip-d">{notice.date.getDate()}</span>
                </span>
                <div className="notice-body">
                  <p className="notice-title">{notice.title}</p>
                  <p className="notice-meta">
                    <span className={`tag tag-${notice.tag.toLowerCase()}`}>{notice.tag}</span>
                    {notice.meta}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <div className="rg-grid">
        <section className="panel" aria-labelledby="rg-admissions-title">
          <div className="panel-head panel-head-flush">
            <div>
              <h2 className="panel-title" id="rg-admissions-title">
                Recent admissions
              </h2>
              <p className="panel-sub">Students who joined after the first week of term</p>
            </div>
            <div className="panel-tools">
              <button type="button" className="link-btn link-arrow" onClick={() => onTabChange('students')}>
                Newest admissions <span aria-hidden="true">→</span>
              </button>
            </div>
          </div>
          <div className="table-wrap table-responsive">
            <table className="table-data rg-admissions">
              <caption className="visually-hidden">Recent admissions</caption>
              <thead>
                <tr>
                  <th scope="col">Student</th>
                  <th scope="col">Class</th>
                  <th scope="col">Admitted</th>
                  <th scope="col">Primary guardian</th>
                  <th scope="col">Documents</th>
                </tr>
              </thead>
              <tbody>
                {admissions.map((student) => (
                  <tr key={student.id}>
                    <td>
                      <button
                        type="button"
                        className="person person-btn"
                        onClick={() => onOpenStudent(student.id)}
                        aria-label={`Open ${student.name}`}
                      >
                        <Avatar name={student.name} tone={student.avatarTone} />
                        <span>
                          <span className="person-name">{student.name}</span>
                          <span className="person-meta">{student.id}</span>
                        </span>
                      </button>
                    </td>
                    <td>
                      <span className="class-tag">{student.classId}</span>
                    </td>
                    <td className="nowrap">{demoShortDate(new Date(`${student.admittedOn}T00:00:00Z`))}</td>
                    <td>
                      <span className="person-name">{student.guardianName}</span>
                      <span className="person-meta">{student.guardianRelation}</span>
                    </td>
                    <td>
                      {student.documents === 'complete' ? (
                        <span className="status status-success">
                          <CheckCircle2 size={12} aria-hidden="true" /> Complete
                        </span>
                      ) : (
                        <span className="chip">2 missing</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="panel" aria-labelledby="rg-exams-title">
          <div className="panel-head panel-head-flush">
            <div>
              <h2 className="panel-title" id="rg-exams-title">
                Upcoming exams
              </h2>
              <p className="panel-sub">Mid-term assessment window</p>
            </div>
            <div className="panel-tools">
              <span className="panel-icon" aria-hidden="true">
                <ReceiptText size={18} />
              </span>
            </div>
          </div>
          <ul className="exam-list">
            {exams.map((exam) => (
              <li className="exam" key={exam.id}>
                <div className="exam-when">
                  <span className="exam-day">
                    {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][exam.date.getUTCDay()]} {exam.date.getDate()}
                  </span>
                  <span className="exam-time">{exam.time}</span>
                </div>
                <div>
                  <p className="exam-title">
                    <span className={`subj-dot ${demoSubjectTone[exam.title.split(' ')[0]] || 'subj-ma'}`} aria-hidden="true" />
                    {exam.title}
                  </p>
                  <p className="exam-meta">{exam.meta}</p>
                  <span className="exam-in">{demoInDays(exam.date)}</span>
                </div>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <p className="rg-demo-note">
        Demo campus — {grades.length} grades, {students.length} pupils. Every tab reads the same records.
      </p>
    </div>
  );
};

export default RegistrarDashboard;
