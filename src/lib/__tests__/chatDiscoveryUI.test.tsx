/** @vitest-environment jsdom */
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
const state = vi.hoisted(() => ({
  studentLookup: vi.fn(), teacherLookup: vi.fn(), addPeer: vi.fn(), selectTeacher: vi.fn(),
  join: vi.fn(), openGroup: vi.fn(),
  groups: [] as any[], publicGroups: [] as any[],
}));
vi.mock('../../context/AppContext', () => ({ useApp: () => ({
  currentUser: { id: 'real-student', role: 'student', name: 'Reader', schoolConnectId: 'SC-STU-9341' },
  channels: [], onlineUserIds: [], addPeerChatByUniqueId: state.addPeer,
}) }));
vi.mock('../../lib/config', () => ({ getStorageMode: () => 'supabase' }));
vi.mock('../../services/authService', () => ({ listLocalProfilesByRole: () => [] }));
vi.mock('../../services/dataService', () => ({ findTeacherDirectory: state.teacherLookup, findProfileDirectory: state.studentLookup }));
vi.mock('../../context/StudyContext', () => ({ useStudy: () => ({
  studyGroups: state.groups, discoverableGroups: state.publicGroups,
  joinGroupByCode: state.join, openGroupChat: state.openGroup,
}) }));
import { AddClassmateModal } from '../../components/chat/AddClassmateModal';
import { AddTeacherModal } from '../../components/chat/AddTeacherModal';
import { StudyGroupsView } from '../../components/social/StudyGroupsView';

beforeEach(() => {
  vi.clearAllMocks();
  state.groups = []; state.publicGroups = [];
  state.studentLookup.mockResolvedValue([{ id: 'peer', name: 'Zara Student', schoolConnectId: 'SC-STU-9342' }]);
  state.teacherLookup.mockResolvedValue([{ id: 'teacher', name: 'Zara Teacher', schoolConnectId: 'SC-TCH-9343' }]);
  state.addPeer.mockResolvedValue({ success: true, message: 'Chat opened' });
});
afterEach(cleanup);

describe('chat discovery without pre-existing conversations', () => {
  it('explains how to enable Add & Chat and binds the ID label to its input', () => {
    render(<AddClassmateModal onClose={() => {}} />);
    const idInput = screen.getByLabelText(/Enter the student's School-Connect Unique ID/i);
    const add = screen.getByRole('button', { name: 'Add & Chat' });

    expect((add as HTMLButtonElement).disabled).toBe(true);
    expect(add.getAttribute('aria-describedby')).toBe('add-chat-requirement');
    expect(screen.getByText(/Pehle School-Connect ID daalein/i)).toBeTruthy();

    fireEvent.change(idInput, { target: { value: 'sc-stu-9342' } });
    expect((add as HTMLButtonElement).disabled).toBe(false);
    expect(add.hasAttribute('aria-describedby')).toBe(false);
  });

  it('finds a real classmate by name and opens their unique-ID conversation', async () => {
    render(<AddClassmateModal onClose={() => {}} />);
    fireEvent.change(screen.getByPlaceholderText('Search classmates by name or ID...'), { target: { value: 'Zara' } });
    expect(await screen.findByText('Zara Student')).toBeTruthy();
    expect(state.studentLookup).toHaveBeenCalledWith('student', 'Zara');
    fireEvent.click(screen.getByRole('button', { name: 'Chat' }));
    expect(state.addPeer).toHaveBeenCalledWith('SC-STU-9342');
  });
  it('finds a real teacher by name and starts a new chat', async () => {
    render(<AddTeacherModal isOpen onClose={() => {}} onSelectTeacher={state.selectTeacher} onAddByUniqueId={state.addPeer} />);
    fireEvent.change(screen.getByPlaceholderText('Search teacher by name or specialization...'), { target: { value: 'Zara' } });
    expect(await screen.findByText('Zara Teacher')).toBeTruthy();
    expect(state.teacherLookup).toHaveBeenCalledWith(50, 'Zara');
    fireEvent.click(screen.getByRole('button', { name: 'Message' }));
    expect(state.selectTeacher).toHaveBeenCalledWith(expect.objectContaining({ id: 'teacher', schoolConnectId: 'SC-TCH-9343' }));
  });
  it('shows lookup failure and retry, not a false empty teacher directory', async () => {
    state.teacherLookup.mockRejectedValueOnce(new Error('network'));
    render(<AddTeacherModal isOpen onClose={() => {}} onSelectTeacher={state.selectTeacher} onAddByUniqueId={state.addPeer} />);
    expect(await screen.findByRole('alert')).toBeTruthy();
    expect(screen.queryByText(/No teacher accounts found/)).toBeNull();
    fireEvent.click(screen.getByText('Retry'));
    expect(await screen.findByText('Zara Teacher')).toBeTruthy();
  });
  it('browses another account’s public group and waits for membership acknowledgement', async () => {
    state.publicGroups = [{ id: 'g1', userId: 'owner', name: 'Public physics group', subject: 'Physics', description: '',
      joinCode: 'ABC123', memberIds: ['owner'], members: [{ id: 'owner', name: 'Owner' }], announcements: [], isPrivate: false }];
    let resolve!: (result: any) => void;
    state.join.mockImplementation(() => new Promise((r) => { resolve = r; }));
    render(<StudyGroupsView />);
    expect(screen.queryByText('Public physics group')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /Browse public/ }));
    expect(screen.getByText('Public physics group')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Join group' }));
    expect(state.join).toHaveBeenCalledWith('ABC123');
    expect(screen.queryByText('Joined group')).toBeNull();
    resolve({ ok: true, message: 'Joined group' });
    await waitFor(() => expect(screen.getByText('Joined group')).toBeTruthy());
  });
});
