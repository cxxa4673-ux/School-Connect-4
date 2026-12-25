/** @vitest-environment jsdom */
import React from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';

const state = vi.hoisted(() => ({ currentUser: {} as Record<string, unknown>, questions: [], setCurrentView: vi.fn() }));
vi.mock('../../../context/AppContext', () => ({ useApp: () => state, useOptionalApp: () => state }));
vi.mock('../../../context/PreparationContext', () => ({ usePreparation: () => ({ events: [] }) }));

import { NoticeComposer } from '../NoticeComposer';
import { NoticeBoard } from '../NoticeBoard';
import { FamilyRequests } from '../FamilyRequests';
import { ParentDeskPanel } from '../ParentDeskPanel';
import { GuardianContactCard } from '../GuardianContacts';
import { copyTimetableDay, fetchTimetable, saveTimetableSlot } from '../../../services/timetableService';

const people = {
  parent: { id: 'user_par_1', name: 'Rajesh', role: 'parent', linkedChildIds: ['SC-STU-4821'] },
  teacher: { id: 'user_tch_1', name: 'Dr. Rao', role: 'teacher', schoolConnectId: 'SC-TCH-3120' },
  office: { id: 'user_inst_1', name: 'Office', role: 'institution_admin' },
};
const as = (who: keyof typeof people, ui: React.ReactElement) => {
  cleanup();
  state.currentUser = people[who];
  render(ui);
};
beforeEach(() => sessionStorage.clear());
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it('carries a leave note from the parent to the teacher and the answer back', async () => {
  as('parent', <ParentDeskPanel childId="SC-STU-4821" childName="Aarav" />);
  fireEvent.click(await screen.findByRole('button', { name: 'New note' }));
  fireEvent.change(screen.getByLabelText('Note (optional)'), { target: { value: 'Fever' } });
  fireEvent.click(screen.getByRole('button', { name: 'Send to school' }));
  expect(await screen.findByText('Leave note sent to the school.')).toBeTruthy();
  expect(await screen.findByText('Waiting')).toBeTruthy();

  as('teacher', <FamilyRequests tone="teacher" hideWhenEmpty />);
  fireEvent.click(await screen.findByRole('button', { name: 'Approve' }));
  expect(await screen.findByText('Leave approved.')).toBeTruthy();

  as('parent', <ParentDeskPanel childId="SC-STU-4821" childName="Aarav" />);
  expect(await screen.findByText('Approved')).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Take back' })).toBeNull();
});

it('publishes a notice to its audience only', async () => {
  as('office', <NoticeComposer batches={[]} />);
  fireEvent.click(await screen.findByRole('button', { name: 'New notice' }));
  fireEvent.click(screen.getByText('Teachers'));
  fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'Staff meeting' } });
  fireEvent.change(screen.getByLabelText('Notice'), { target: { value: 'At 4 pm.' } });
  fireEvent.click(screen.getByRole('button', { name: 'Publish notice' }));
  expect(await screen.findByText('Notice published.')).toBeTruthy();

  as('teacher', <NoticeBoard tone="teacher" />);
  expect(await screen.findByText('Staff meeting')).toBeTruthy();
  as('parent', <NoticeBoard tone="parent" childId="SC-STU-4821" />);
  await new Promise((done) => setTimeout(done, 20));
  expect(screen.queryByText('Staff meeting')).toBeNull();
});

it('never claims a notice was published when the server refused it', async () => {
  vi.stubGlobal('fetch', vi.fn(async (_url: string, init?: RequestInit) =>
    init?.method === 'POST'
      ? new Response(JSON.stringify({ ok: false, code: 'DB_ERROR', message: 'Not saved.' }), { status: 500 })
      : new Response(JSON.stringify({ ok: true, notices: [] }), { status: 200 })));
  cleanup();
  state.currentUser = { id: 'a-real-account', name: 'Office', role: 'institution_admin' };
  render(<NoticeComposer batches={[]} />);
  fireEvent.click(await screen.findByRole('button', { name: 'New notice' }));
  fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'Holiday' } });
  fireEvent.change(screen.getByLabelText('Notice'), { target: { value: 'Closed.' } });
  fireEvent.click(screen.getByRole('button', { name: 'Publish notice' }));
  expect(await screen.findByRole('alert')).toBeTruthy();
  expect(screen.queryByText('Notice published.')).toBeNull();
  expect((screen.getByLabelText('Title') as HTMLInputElement).value).toBe('Holiday');
});

it('refuses a wrong parent number and stores a right one', async () => {
  as('office', <GuardianContactCard studentId="SC-STU-4821" studentName="Aarav" guardianName="Rajesh" />);
  fireEvent.click(await screen.findByRole('button', { name: 'Add number' }));
  const phone = screen.getByLabelText(/^Mobile number/i);
  fireEvent.change(phone, { target: { value: '12345' } });
  fireEvent.submit(phone.closest('form')!);
  expect(await screen.findByRole('alert')).toBeTruthy();
  fireEvent.change(phone, { target: { value: '98765 43210' } });
  fireEvent.submit(phone.closest('form')!);
  await waitFor(() => expect(screen.getByText(/98765 43210/)).toBeTruthy());
  expect(within(document.body).queryByRole('alert')).toBeNull();
});

it('keeps and copies periods in a preview that has no demo school', async () => {
  const slot = { batchId: 'b', dayOfWeek: 1, periodNo: 1, subject: 'Physics', teacherId: '', teacherName: '', room: '' };
  await saveTimetableSlot(slot, people.office);
  expect((await copyTimetableDay('b', 1, 2, people.office)).data).toEqual({ copied: 1, kept: 0 });
  expect((await copyTimetableDay('b', 1, 2, people.office)).data).toEqual({ copied: 0, kept: 1 });
  expect((await fetchTimetable('b', people.office)).data?.map((row) => row.dayOfWeek)).toEqual([1, 2]);
});
