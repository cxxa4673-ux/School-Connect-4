// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import { checkLeave, checkMeeting, checkRemedial, leaveCovers, mistakeReasonShares, nextTimetableDay, normalisePhone, slotIsOpen, type LeaveNote } from '../campusFamily';
import { demoCampusFamily, type DemoCaller } from '../campusFamilyDemo';
import { whatsappLink } from '../parentMessages';
import { addDaysIso, dateInAppZone } from '../appDate';

describe('phone numbers', () => {
  it.each([
    ['98765 43210', '919876543210'],
    ['09876543210', '919876543210'],
    ['+91-98765-43210', '919876543210'],
    ['+44 7911 123456', '447911123456'],
    ['0044 7911 123456', '447911123456'],
    ['12345', null],
    ['1234567890', null],
    ['+91 12345 67890', null],
    ['call me', null],
    ['', null],
  ])('%s → %s', (typed, stored) => expect(normalisePhone(typed)).toBe(stored));

  it('open that chat directly, or ask when there is none', () => {
    expect(whatsappLink('Hi & bye', '919876543210')).toBe('https://wa.me/919876543210?text=Hi%20%26%20bye');
    expect(whatsappLink('Hi')).toBe('https://wa.me/?text=Hi');
  });
});

describe('dates', () => {
  const leave = (fromDate: string, toDate: string) => checkLeave({ fromDate, toDate, reason: 'medical' }, '2026-02-20').ok;
  it('rejects days that do not exist, run backwards or run too long', () => {
    expect(leave('2026-02-24', '2026-02-25')).toBe(true);
    expect(leave('2026-02-24', '2026-02-31')).toBe(false);
    expect(leave('2026-02-25', '2026-02-24')).toBe(false);
    expect(leave('2026-02-24', '2026-05-24')).toBe(false);
    expect(leave('2026-01-01', '2026-01-02')).toBe(false);
  });
  it('closes a slot on the school’s clock', () => {
    const now = new Date('2026-12-23T05:00:00Z'); // 10:30 in Kolkata
    expect(slotIsOpen('2026-12-23', '10:00', now)).toBe(false);
    expect(slotIsOpen('2026-12-23', '11:00', now)).toBe(true);
    expect(slotIsOpen('2026-12-22', '18:00', now)).toBe(false);
    expect(checkMeeting({ teacherId: 't', date: '2026-12-24', time: '03:00', mode: 'call' }, now).ok).toBe(false);
  });
  it('covers only days inside a note that was not declined', () => {
    const note = { fromDate: '2026-12-23', toDate: '2026-12-24', status: 'approved' } as LeaveNote;
    expect(leaveCovers(note, '2026-12-24')).toBe(true);
    expect(leaveCovers(note, '2026-12-25')).toBe(false);
    expect(leaveCovers({ ...note, status: 'declined' }, '2026-12-24')).toBe(false);
  });
  it('wraps the teaching week', () => expect([1, 5, 6].map(nextTimetableDay)).toEqual([2, 6, 1]));
});

it('counts reasons only for the mistakes still open', () => {
  const shares = mistakeReasonShares({ a: 'concept', b: 'concept', c: 'time', gone: 'misread' }, ['a', 'b', 'c', 'd']);
  expect(shares).toMatchObject({ tagged: 3, total: 4 });
  expect(shares.rows[0]).toMatchObject({ id: 'concept', count: 2, percent: 67 });
});

it('limits a remedial pack', () => {
  const pack = { studentId: 's', subject: 'Physics', chapter: 'Optics', questionTarget: 10 };
  expect(checkRemedial(pack).ok).toBe(true);
  expect(checkRemedial({ ...pack, questionTarget: 51 }).ok).toBe(false);
});

describe('the preview desk', () => {
  beforeEach(() => sessionStorage.clear());
  const parent = { id: 'user_par_1', name: 'Rajesh', role: 'parent', linkedChildIds: ['SC-STU-4821'] } as DemoCaller;
  const office = { id: 'user_inst_1', name: 'Office', role: 'institution_admin' } as DemoCaller;
  const teacher = { id: 'user_tch_1', name: 'Dr. Rao', role: 'teacher' } as DemoCaller;
  const ask = (method: string, path: string, body: Record<string, unknown>, who: DemoCaller): any => {
    const answer = demoCampusFamily(method, path, body, who);
    if (answer.ok === false) throw new Error(answer.message);
    return answer.data;
  };

  it('carries a leave note from the parent to the teacher and back', () => {
    const date = addDaysIso(dateInAppZone(), 1);
    ask('POST', '/api/parent/leave-notes', { child: 'SC-STU-4821', fromDate: date, toDate: date, reason: 'family' }, parent);
    const [note] = ask('GET', '/api/campus/family-requests', {}, teacher).leaveNotes;
    ask('PUT', `/api/campus/leave-notes/${note.id}`, { status: 'approved', reply: 'Fine' }, teacher);
    expect(ask('GET', '/api/parent/desk?child=SC-STU-4821', {}, parent).leaveNotes[0]).toMatchObject({ status: 'approved', reply: 'Fine' });
  });

  it('shows a notice only to its audience', () => {
    ask('POST', '/api/campus/notices', { audience: 'teachers', title: 'Staff', body: 'Meet at 4.' }, office);
    expect(ask('GET', '/api/campus/notices', {}, teacher).notices).toHaveLength(1);
    expect(ask('GET', '/api/campus/notices', {}, parent).notices).toHaveLength(0);
  });
});
