import React from 'react';
import { addDaysIso, dateInAppZone, formatAppDate } from '../../lib/appDate';
import { LEAVE_REASONS, MEETING_DAYS_AHEAD, MEETING_TIMES, slotIsOpen, type LeaveReason, type MeetingMode, type ParentDesk } from '../../lib/campusFamily';
import { saveCsv, toCsv } from '../../lib/csv';
import { formatInr, summarizeStudentFees } from '../../lib/studentFeeLedger';
import { cancelMeeting, fetchParentDesk, requestMeeting, sendLeaveNote, withdrawLeaveNote } from '../../services/campusFamilyService';
import type { StudentFeeLedgerEntry } from '../../types';
import { MobileButton, MobileCard, MobileField, MobileInput, MobileSectionTitle, MobileSelect, MOBILE_TONES } from '../mobile/MobileLayout';
import { dayRange, DeskEmpty, DeskNote, DeskRow, FamilyDesk, StatusTag, timeLabel, useDesk, useDeskAction } from './FamilyUi';

const t = MOBILE_TONES.parent;
type Action = ReturnType<typeof useDeskAction>;
type User = ReturnType<typeof useDesk>['user'];
interface CardProps { desk: ParentDesk; user: User; action: Action }

/** Fees, leave, teacher meetings and remedial work for one linked child. */
export function ParentDeskPanel({ childId, childName }: { childId: string; childName: string }) {
  const { user, data, error, loading, reload } = useDesk((who) => fetchParentDesk(who, childId), `desk|${childId}`);
  const action = useDeskAction(reload);
  const setNote = action.setNote;
  React.useEffect(() => setNote(null), [childId, setNote]);

  if (!data) {
    return (
      <FamilyDesk tone="parent">
        <MobileCard className="space-y-2.5">
          <MobileSectionTitle>School desk</MobileSectionTitle>
          {loading ? <DeskEmpty>Loading fees, leave and meetings…</DeskEmpty> : <DeskNote note={{ ok: false, text: error, quiet: true }} />}
          {!loading && <MobileButton variant="ghost" onClick={reload}>Try again</MobileButton>}
        </MobileCard>
      </FamilyDesk>
    );
  }
  if (!data.batch) {
    return (
      <FamilyDesk tone="parent">
        <MobileCard className="space-y-1.5">
          <MobileSectionTitle>School desk</MobileSectionTitle>
          <DeskEmpty>{childName} is not in a school batch yet. Fees, leave notes and teacher meetings open once the school assigns one.</DeskEmpty>
        </MobileCard>
      </FamilyDesk>
    );
  }
  const card = { desk: data, user, action };
  return (
    <FamilyDesk tone="parent">
      <DeskNote note={action.note || (error ? { ok: false, text: error, quiet: true } : null)} />
      <div className="grid grid-cols-1 items-start gap-3 md:grid-cols-2 xl:grid-cols-3">
        <FeesCard {...card} />
        <LeaveCard key={`leave-${childId}`} childId={childId} {...card} />
        <MeetingCard key={`meeting-${childId}`} childId={childId} {...card} />
        {data.remedial.length > 0 && <RemedialCard desk={data} />}
      </div>
    </FamilyDesk>
  );
}

function FeesCard({ desk }: { desk: ParentDesk }) {
  const [all, setAll] = React.useState(false);
  const summary = summarizeStudentFees(desk.fees as StudentFeeLedgerEntry[]);
  const payments = desk.fees.filter((entry) => entry.kind === 'payment');
  const download = () =>
    saveCsv(
      `fees-${desk.student.id}.csv`,
      toCsv(
        ['Date', 'Type', 'Period', 'Amount (INR)', 'Method', 'Reference'],
        desk.fees.map((entry) => [entry.date, entry.kind === 'payment' ? 'Payment' : 'Fee', entry.period, entry.amountInr, entry.method, entry.reference]),
      ),
    );
  return (
    <MobileCard className="space-y-2.5">
      <MobileSectionTitle action={desk.fees.length ? <MobileButton variant="ghost" onClick={download}>CSV</MobileButton> : null}>Fees</MobileSectionTitle>
      {!desk.fees.length ? (
        <DeskEmpty>The school has not recorded any fees for {desk.student.name}.</DeskEmpty>
      ) : (
        <>
          <dl className="grid grid-cols-2 gap-2">
            <div className={`p-2.5 ${t.cardSoft}`}>
              <dt className={`sc-text-10 ${t.muted}`}>Paid</dt>
              <dd className="text-base font-bold">{formatInr(summary.totalPaidInr)}</dd>
            </div>
            <div className={`p-2.5 ${t.cardSoft}`}>
              <dt className={`sc-text-10 ${t.muted}`}>Balance</dt>
              <dd className="text-base font-bold">{summary.balanceInr === null ? '—' : formatInr(summary.balanceInr)}</dd>
            </div>
          </dl>
          <ul>
            {(all ? desk.fees : desk.fees.slice(0, 4)).map((entry) => (
              <DeskRow key={entry.id}>
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold">{entry.kind === 'payment' ? 'Payment' : 'Fee'}{entry.period ? ` · ${entry.period}` : ''}</p>
                    <p className={`break-words sc-text-10 ${t.muted}`}>{[formatAppDate(entry.date), entry.method, entry.reference && `Ref ${entry.reference}`].filter(Boolean).join(' · ')}</p>
                  </div>
                  <span className="shrink-0 text-xs font-bold">{formatInr(entry.amountInr)}</span>
                </div>
              </DeskRow>
            ))}
          </ul>
          {desk.fees.length > 4 && <MobileButton variant="ghost" full onClick={() => setAll(!all)}>{all ? 'Show fewer' : `Show all ${desk.fees.length}`}</MobileButton>}
          <DeskEmpty>{payments.length ? 'As recorded by the school office.' : 'No payment recorded yet.'} Contact the office to pay or to correct an entry.</DeskEmpty>
        </>
      )}
    </MobileCard>
  );
}

function LeaveCard({ desk, user, action, childId }: CardProps & { childId: string }) {
  const today = dateInAppZone();
  const [open, setOpen] = React.useState(false);
  const [from, setFrom] = React.useState(today);
  const [to, setTo] = React.useState(today);
  const [reason, setReason] = React.useState<LeaveReason>('medical');
  const [note, setNote] = React.useState('');
  const send = async (event: React.FormEvent) => {
    event.preventDefault();
    if (await action.run('leave', () => sendLeaveNote(user, childId, { fromDate: from, toDate: to, reason, note }), 'Leave note sent to the school.')) {
      setOpen(false);
      setNote('');
    }
  };
  return (
    <MobileCard className="space-y-2.5">
      <MobileSectionTitle action={<MobileButton variant={open ? 'ghost' : 'soft'} aria-expanded={open} onClick={() => setOpen(!open)}>{open ? 'Close' : 'New note'}</MobileButton>}>Leave notes</MobileSectionTitle>
      {open && (
        <form className="space-y-2" onSubmit={send}>
          <div className="grid grid-cols-2 gap-2">
            <MobileField label="First day">
              <MobileInput type="date" required min={addDaysIso(today, -7)} max={addDaysIso(today, 180)} value={from} onChange={(e) => { setFrom(e.target.value); if (e.target.value > to) setTo(e.target.value); }} />
            </MobileField>
            <MobileField label="Last day">
              <MobileInput type="date" required min={from} value={to} onChange={(e) => setTo(e.target.value)} />
            </MobileField>
          </div>
          <MobileField label="Reason">
            <MobileSelect value={reason} onChange={(e) => setReason(e.target.value as LeaveReason)}>
              {LEAVE_REASONS.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
            </MobileSelect>
          </MobileField>
          <MobileField label="Note (optional)">
            <MobileInput maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} />
          </MobileField>
          <MobileButton type="submit" full disabled={Boolean(action.busy)}>{action.busy === 'leave' ? 'Sending…' : 'Send to school'}</MobileButton>
        </form>
      )}
      {!desk.leaveNotes.length && !open && <DeskEmpty>No leave notes sent.</DeskEmpty>}
      <ul className="max-h-80 overflow-y-auto">
        {desk.leaveNotes.map((leave) => (
          <DeskRow key={leave.id}>
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-xs font-semibold">{dayRange(leave.fromDate, leave.toDate, formatAppDate)}</p>
                <p className={`break-words sc-text-10 ${t.muted}`}>{[LEAVE_REASONS.find((item) => item.id === leave.reason)?.label, leave.note].filter(Boolean).join(' · ')}</p>
                {leave.reply && <p className="break-words sc-text-11">School: {leave.reply}</p>}
              </div>
              <div className="flex shrink-0 flex-col items-end gap-1.5">
                <StatusTag status={leave.status} />
                {leave.status === 'pending' && <MobileButton variant="ghost" disabled={Boolean(action.busy)} onClick={() => void action.run(leave.id, () => withdrawLeaveNote(user, leave.id), 'Leave note taken back.')}>Take back</MobileButton>}
              </div>
            </div>
          </DeskRow>
        ))}
      </ul>
    </MobileCard>
  );
}

function MeetingCard({ desk, user, action, childId }: CardProps & { childId: string }) {
  const today = dateInAppZone();
  const [open, setOpen] = React.useState(false);
  const [teacherId, setTeacherId] = React.useState(desk.teachers[0]?.id || '');
  const [date, setDate] = React.useState(addDaysIso(today, 1));
  const [time, setTime] = React.useState('');
  const [mode, setMode] = React.useState<MeetingMode>('call');
  const [topic, setTopic] = React.useState('');
  const free = date
    ? MEETING_TIMES.filter((slot) => slotIsOpen(date, slot) && !desk.busy.some((b) => b.teacherId === teacherId && b.date === date && b.time === slot))
    : [];
  const picked = free.includes(time) ? time : '';
  const send = async (event: React.FormEvent) => {
    event.preventDefault();
    if (await action.run('meeting', () => requestMeeting(user, childId, { teacherId, date, time: picked, mode, topic }), 'Request sent. The teacher will confirm the time.')) {
      setOpen(false);
      setTopic('');
    }
  };
  return (
    <MobileCard className="space-y-2.5">
      <MobileSectionTitle action={desk.teachers.length ? <MobileButton variant={open ? 'ghost' : 'soft'} aria-expanded={open} onClick={() => setOpen(!open)}>{open ? 'Close' : 'Ask to meet'}</MobileButton> : null}>Teacher meetings</MobileSectionTitle>
      {!desk.teachers.length && <DeskEmpty>The school has not assigned a teacher to this batch yet.</DeskEmpty>}
      {open && (
        <form className="space-y-2" onSubmit={send}>
          <MobileField label="Teacher">
            <MobileSelect value={teacherId} onChange={(e) => setTeacherId(e.target.value)}>
              {desk.teachers.map((teacher) => <option key={teacher.id} value={teacher.id}>{teacher.name}{teacher.subject ? ` · ${teacher.subject}` : ''}</option>)}
            </MobileSelect>
          </MobileField>
          <div className="grid grid-cols-2 gap-2">
            <MobileField label="Date">
              <MobileInput type="date" required min={today} max={addDaysIso(today, MEETING_DAYS_AHEAD)} value={date} onChange={(e) => setDate(e.target.value)} />
            </MobileField>
            <MobileField label="Time">
              <MobileSelect required value={picked} onChange={(e) => setTime(e.target.value)}>
                <option value="">{free.length ? 'Choose' : 'No free time'}</option>
                {free.map((slot) => <option key={slot} value={slot}>{timeLabel(slot)}</option>)}
              </MobileSelect>
            </MobileField>
          </div>
          <MobileField label="How">
            <MobileSelect value={mode} onChange={(e) => setMode(e.target.value as MeetingMode)}>
              <option value="call">Phone call</option>
              <option value="campus">Visit the campus</option>
            </MobileSelect>
          </MobileField>
          <MobileField label="Topic (optional)">
            <MobileInput maxLength={200} value={topic} onChange={(e) => setTopic(e.target.value)} />
          </MobileField>
          <MobileButton type="submit" full disabled={Boolean(action.busy) || !picked}>{action.busy === 'meeting' ? 'Sending…' : 'Send request'}</MobileButton>
        </form>
      )}
      {desk.teachers.length > 0 && !desk.meetings.length && !open && <DeskEmpty>No meetings asked for.</DeskEmpty>}
      <ul className="max-h-80 overflow-y-auto">
        {desk.meetings.map((meeting) => {
          const upcoming = (meeting.status === 'pending' || meeting.status === 'confirmed') && slotIsOpen(meeting.date, meeting.time);
          return (
            <DeskRow key={meeting.id}>
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-xs font-semibold">{meeting.teacherName}</p>
                  <p className={`break-words sc-text-10 ${t.muted}`}>{[`${formatAppDate(meeting.date)}, ${timeLabel(meeting.time)}`, meeting.mode === 'call' ? 'Phone call' : 'On campus', meeting.topic].filter(Boolean).join(' · ')}</p>
                  {meeting.reply && <p className="break-words sc-text-11">Teacher: {meeting.reply}</p>}
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1.5">
                  <StatusTag status={meeting.status} />
                  {upcoming && <MobileButton variant="ghost" disabled={Boolean(action.busy)} onClick={() => void action.run(meeting.id, () => cancelMeeting(user, meeting.id), 'Meeting cancelled.')}>Cancel</MobileButton>}
                </div>
              </div>
            </DeskRow>
          );
        })}
      </ul>
    </MobileCard>
  );
}

function RemedialCard({ desk }: { desk: ParentDesk }) {
  return (
    <MobileCard className="space-y-2.5">
      <MobileSectionTitle>Extra practice set by teachers</MobileSectionTitle>
      <ul>
        {desk.remedial.map((pack) => (
          <DeskRow key={pack.id}>
            <p className="text-xs font-semibold">{pack.chapter}</p>
            <p className={`break-words sc-text-10 ${t.muted}`}>{[pack.subject, pack.questionTarget ? `${pack.questionTarget} questions` : '', `by ${pack.teacherName}`].filter(Boolean).join(' · ')}</p>
            {pack.note && <p className="break-words sc-text-11">{pack.note}</p>}
            <p className={`sc-text-11 font-semibold ${pack.doneAt ? 'text-emerald-700 dark:text-emerald-400' : t.amber}`}>{pack.doneAt ? `Done on ${formatAppDate(pack.doneAt)}` : 'Not done yet'}</p>
          </DeskRow>
        ))}
      </ul>
    </MobileCard>
  );
}
