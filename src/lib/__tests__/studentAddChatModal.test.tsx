/** @vitest-environment jsdom */
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
const state = vi.hoisted(() => ({
  teacherLookup: vi.fn(), studentLookup: vi.fn(), teacher: vi.fn(), peer: vi.fn(), parent: vi.fn(),
  user: { id: 'real-student', role: 'student', name: 'Reader', schoolConnectId: 'SC-STU-9341', incomingChildRequests: [] as any[] },
  channels: [] as any[], online: [] as string[],
}));
vi.mock('../../context/AppContext', () => ({ useApp: () => ({ currentUser: state.user, channels: state.channels, onlineUserIds: state.online, addTeacherChatByUniqueId: state.teacher, addPeerChatByUniqueId: state.peer, openParentChat: state.parent }) }));
vi.mock('../../lib/config', () => ({ getStorageMode: () => 'supabase' }));
vi.mock('../../services/authService', () => ({ listLocalProfilesByRole: () => [] }));
vi.mock('../../services/dataService', () => ({ findTeacherDirectory: state.teacherLookup, findProfileDirectory: state.studentLookup }));
import { StudentAddChatModal } from '../../components/chat/StudentAddChatModal';

beforeEach(() => {
  vi.clearAllMocks(); state.channels = []; state.online = []; state.user.id = 'real-student'; state.user.incomingChildRequests = [];
  state.teacherLookup.mockResolvedValue([{ id:'t1', name:'Zara Teacher', schoolConnectId:'SC-TCH-9343' }]);
  state.studentLookup.mockResolvedValue([{ id:'s1', name:'Zara Student', schoolConnectId:'SC-STU-9342' }]);
  state.teacher.mockResolvedValue({ success:true, message:'Opened' }); state.peer.mockResolvedValue({ success:true, message:'Opened' });
  state.parent.mockResolvedValue({ ok:false, message:'No parent is linked to your account yet.' });
});
afterEach(cleanup);
const setup = (initialTab: 'teacher' | 'classmate' = 'teacher') => {
  const close = vi.fn(); const category = vi.fn();
  render(<StudentAddChatModal initialTab={initialTab} onClose={close} onCategoryChange={category} />);
  return { close, category };
};

describe('student add chat', () => {
  it('searches real teachers and uses the teacher action', async () => {
    const { close } = setup();
    fireEvent.change(screen.getByLabelText(/Search by name/), { target: { value:'Zara' } });
    expect(await screen.findByText('Zara Teacher')).toBeTruthy();
    expect(state.teacherLookup).toHaveBeenCalledWith(50, 'Zara');
    fireEvent.click(screen.getByRole('button', { name:'Connect with Zara Teacher' }));
    await waitFor(() => expect(state.teacher).toHaveBeenCalledWith('SC-TCH-9343'));
    await waitFor(() => expect(close).toHaveBeenCalledOnce());
  });
  it('switches to classmates, shows actual existing channels, and opens them', async () => {
    state.channels = [{ type:'peer_student', participantSchoolConnectIds:['SC-STU-9341','SC-STU-9342'] }];
    const { category } = setup();
    fireEvent.click(screen.getByRole('button', { name:'Classmate' }));
    expect(category).toHaveBeenCalledWith('classmate');
    expect(await screen.findByText('Zara Student')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name:'Open chat with Zara Student' }));
    await waitFor(() => expect(state.peer).toHaveBeenCalledWith('SC-STU-9342'));
  });
  it('does not route a parent ID to the classmate action', async () => {
    setup('classmate');
    fireEvent.change(screen.getByLabelText(/Search by name/), { target: { value:'SC-PAR-2222' } });
    fireEvent.click(screen.getByRole('button', { name:'Connect by ID' }));
    expect(screen.getByRole('alert').textContent).toMatch(/student School-Connect ID/);
    expect(state.peer).not.toHaveBeenCalled();
  });
  it('explains the linked-parent flow and reports failures without closing', async () => {
    const { close, category } = setup();
    fireEvent.click(screen.getByRole('button', { name:'Parent' }));
    expect(category).toHaveBeenCalledWith('parent');
    expect(screen.getByText(/send a link request/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name:'Open linked parent chat' }));
    expect((await screen.findByRole('alert')).textContent).toContain('No parent is linked');
    expect(close).not.toHaveBeenCalled();
  });
  it('handles errors, retries, and does not treat lookup failure as empty', async () => {
    state.teacherLookup.mockRejectedValueOnce(new Error('offline'));
    setup();
    expect((await screen.findByRole('alert')).textContent).toContain('Could not load');
    fireEvent.click(screen.getByRole('button', { name:'Retry' }));
    expect(await screen.findByText('Zara Teacher')).toBeTruthy();
  });
  it('limits seeded people to demo sessions and connects a demo classmate', async () => {
    state.user.id = 'user_stu_1';
    setup('classmate');
    expect(await screen.findByText('Priyanshu Verma')).toBeTruthy();
    expect(state.studentLookup).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name:'Connect with Priyanshu Verma' }));
    await waitFor(() => expect(state.peer).toHaveBeenCalledWith('SC-STU-4822'));
  });
  it('opens an existing family chat through the linked-parent action', async () => {
    state.channels = [{ type:'student_parent', title:'My Parent' }];
    state.parent.mockResolvedValue({ ok:true, message:'Chat opened' });
    const { close } = setup();
    fireEvent.click(screen.getByRole('button', { name:'Parent' }));
    fireEvent.click(screen.getByRole('button', { name:'Open family chat' }));
    await waitFor(() => expect(state.parent).toHaveBeenCalledOnce());
    await waitFor(() => expect(close).toHaveBeenCalledOnce());
  });
  it('traps focus and closes on Escape', () => {
    const { close } = setup();
    const dialog = screen.getByRole('dialog', { name:'Add to Doubt Chat' });
    expect(document.activeElement).toBe(dialog);
    fireEvent.keyDown(document, { key:'Tab' });
    expect(within(dialog).getByRole('button', { name:'Close add chat dialog' })).toBe(document.activeElement);
    fireEvent.keyDown(document, { key:'Escape' });
    expect(close).toHaveBeenCalledOnce();
  });
});
