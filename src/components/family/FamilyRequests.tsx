import React from 'react';
import { LEAVE_REASONS, type DeskStatus } from '../../lib/campusFamily';
import { formatAppDate } from '../../lib/appDate';
import { answerLeaveNote, answerMeeting, fetchFamilyRequests } from '../../services/campusFamilyService';
import { MobileBadge, MobileButton, MobileCard, MobileInput, MobileSectionTitle, MOBILE_TONES, type MobileTone } from '../mobile/MobileLayout';
import { dayRange, DeskEmpty, DeskNote, DeskRow, FamilyDesk, StatusTag, timeLabel, useDesk, useDeskAction } from './FamilyUi';

interface Item {
  id: string;
  kind: 'leave' | 'meeting';
  title: string;
  lines: string[];
  status: DeskStatus;
  reply: string;
  createdAt: string;
}

/** Leave notes and meeting requests waiting on the office or this teacher. */
export function FamilyRequests({ tone, hideWhenEmpty = false }: { tone: MobileTone; hideWhenEmpty?: boolean }) {
  const { user, data, error, loading, reload } = useDesk((who) => fetchFamilyRequests(who), 'requests');
  const { busy, note, run } = useDeskAction(reload);
  const [showDone, setShowDone] = React.useState(false);
  const [replies, setReplies] = React.useState<Record<string, string>>({});
  const muted = MOBILE_TONES[tone].muted;

  const items: Item[] = [
    ...(data?.leaveNotes || []).map((leave): Item => ({
      id: leave.id,
      kind: 'leave',
      title: `${leave.studentName} · leave`,
      lines: [
        `${dayRange(leave.fromDate, leave.toDate, formatAppDate)} · ${LEAVE_REASONS.find((item) => item.id === leave.reason)?.label}`,
        leave.note,
        [leave.parentName, leave.batchName].filter(Boolean).join(' · '),
      ],
      status: leave.status,
      reply: leave.reply,
      createdAt: leave.createdAt,
    })),
    ...(data?.meetings || []).filter((meeting) => meeting.status !== 'cancelled').map((meeting): Item => ({
      id: meeting.id,
      kind: 'meeting',
      title: `${meeting.studentName} · parent meeting`,
      lines: [
        `${formatAppDate(meeting.date)}, ${timeLabel(meeting.time)} · ${meeting.mode === 'call' ? 'Phone call' : 'On campus'}`,
        meeting.topic,
        [meeting.parentName, meeting.batchName, tone === 'institution' ? `with ${meeting.teacherName}` : ''].filter(Boolean).join(' · '),
      ],
      status: meeting.status,
      reply: meeting.reply,
      createdAt: meeting.createdAt,
    })),
  ].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const waiting = items.filter((item) => item.status === 'pending');
  const done = items.filter((item) => item.status !== 'pending');
  if (hideWhenEmpty && !items.length && !error) return null;

  const answer = (item: Item, yes: boolean) => {
    const reply = replies[item.id] || '';
    void run(
      item.id,
      () =>
        item.kind === 'leave'
          ? answerLeaveNote(user, item.id, yes ? 'approved' : 'declined', reply)
          : answerMeeting(user, item.id, yes ? 'confirmed' : 'declined', reply),
      yes ? (item.kind === 'leave' ? 'Leave approved.' : 'Meeting confirmed.') : 'Declined.',
    );
  };

  return (
    <FamilyDesk tone={tone}>
      <MobileCard className="space-y-2.5">
        <MobileSectionTitle action={<MobileBadge>{loading ? '…' : `${waiting.length} waiting`}</MobileBadge>}>Leave notes &amp; parent meetings</MobileSectionTitle>
        <DeskNote note={note || (error ? { ok: false, text: error, quiet: true } : null)} />
        {loading ? <DeskEmpty>Loading requests…</DeskEmpty> : !waiting.length && !error ? <DeskEmpty>Nothing is waiting for an answer.</DeskEmpty> : null}
        <ul>
          {waiting.map((item) => (
            <DeskRow key={item.id}>
              <h3 className="text-xs font-bold">{item.title}</h3>
              {item.lines.filter(Boolean).map((line) => <p key={line} className={`break-words sc-text-11 ${muted}`}>{line}</p>)}
              <div className="mt-2 grid grid-cols-2 gap-1.5">
                <MobileInput
                  className="col-span-2"
                  aria-label={`Reply about ${item.title}`}
                  placeholder="Reply to the parent (optional)"
                  maxLength={300}
                  value={replies[item.id] || ''}
                  onChange={(e) => setReplies((prev) => ({ ...prev, [item.id]: e.target.value }))}
                />
                <MobileButton disabled={Boolean(busy)} onClick={() => answer(item, true)}>{item.kind === 'leave' ? 'Approve' : 'Confirm'}</MobileButton>
                <MobileButton variant="ghost" disabled={Boolean(busy)} onClick={() => answer(item, false)}>Decline</MobileButton>
              </div>
            </DeskRow>
          ))}
        </ul>
        {done.length > 0 && (
          <MobileButton variant="ghost" full aria-expanded={showDone} onClick={() => setShowDone(!showDone)}>{showDone ? 'Hide answered' : `Answered (${done.length})`}</MobileButton>
        )}
        {showDone && (
          <ul className="max-h-80 overflow-y-auto">
            {done.map((item) => (
              <DeskRow key={item.id}>
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="text-xs font-bold">{item.title}</h3>
                    <p className={`sc-text-11 ${muted}`}>{item.lines[0]}</p>
                    {item.reply && <p className={`break-words sc-text-11 ${muted}`}>Reply: {item.reply}</p>}
                  </div>
                  <StatusTag status={item.status} />
                </div>
              </DeskRow>
            ))}
          </ul>
        )}
      </MobileCard>
    </FamilyDesk>
  );
}
