/**
 * @vitest-environment jsdom
 *
 * Browser-level chat navigation regression: rows with a familiar type must not
 * become visible unless this uid is an explicit participant/moderator. The same
 * test proves genuine existing groups, teacher DMs and classmate DMs remain
 * browsable through their category tabs.
 */
import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

const setActiveChannelId = vi.fn();
const channels = [
  {
    id: 'mine-group', type: 'class_group', title: 'My Physics Group', subject: 'Physics',
    lastMessage: 'Group revision tonight', lastMessageTime: '10:00 AM', participantIds: ['student-me', 'classmate-1'],
  },
  {
    id: 'mine-teacher', type: 'student_teacher', title: 'My Physics Teacher', subject: 'Physics',
    lastMessage: 'Read chapter nine', lastMessageTime: '9:00 AM', participantIds: ['student-me', 'teacher-1'],
  },
  {
    id: 'mine-classmate', type: 'peer_student', title: 'My Classmate',
    lastMessage: 'Let us practise', lastMessageTime: '8:00 AM', participantIds: ['student-me', 'classmate-1'],
  },
  {
    id: 'moderated-group', type: 'class_group', title: 'Group I Moderate',
    lastMessage: 'Pinned update', lastMessageTime: '7:00 AM', participantIds: ['other-student'], moderatorId: 'student-me',
  },
  {
    id: 'stranger-teacher', type: 'student_teacher', title: 'Private Stranger Teacher',
    lastMessage: 'Confidential teacher DM', participantIds: ['other-student', 'teacher-2'],
  },
  {
    id: 'stranger-group', type: 'class_group', title: 'Private Stranger Group',
    lastMessage: 'Confidential group', participantIds: ['other-student', 'teacher-2'],
  },
  {
    id: 'stranger-peer', type: 'peer_student', title: 'Private Stranger Classmate',
    lastMessage: 'Confidential classmate DM', participantIds: ['student-x', 'student-y'],
  },
];

const message = (id: string, channelId: string, text: string) => ({
  id,
  channelId,
  senderId: 'classmate-1',
  senderName: 'Peer',
  senderRole: 'student',
  text,
  timestamp: '10:00 AM',
  sentAtIso: '2026-09-19T10:00:00.000Z',
});

vi.mock('../../context/AppContext', () => ({
  useApp: () => ({
    currentUser: {
      id: 'student-me', name: 'Riya', email: 'riya@example.com', role: 'student',
      accountType: 'independent', schoolConnectId: 'SC-STU-4242', avatar: '',
    },
    channels,
    activeChannelId: 'mine-group',
    setActiveChannelId,
    chatMessages: {
      'mine-group': [message('m1', 'mine-group', 'Authorized group transcript')],
      'mine-teacher': [message('m2', 'mine-teacher', 'Authorized teacher transcript')],
      'mine-classmate': [message('m3', 'mine-classmate', 'Authorized classmate transcript')],
      'stranger-teacher': [message('m4', 'stranger-teacher', 'SECRET TEACHER TRANSCRIPT')],
      'stranger-group': [message('m5', 'stranger-group', 'SECRET GROUP TRANSCRIPT')],
      'stranger-peer': [message('m6', 'stranger-peer', 'SECRET CLASSMATE TRANSCRIPT')],
    },
    questions: [],
    sendMessage: vi.fn(),
    failedMessageIds: [],
    chatSyncError: null,
    retryChatSync: vi.fn(),
    chatRealtimeStatus: 'live',
    resolveDoubt: vi.fn(),
    toggleMessageReaction: vi.fn(),
    editChatMessage: vi.fn(),
    deleteChatMessage: vi.fn(),
    markChannelRead: vi.fn(),
    notifyTyping: vi.fn(),
    typingPeers: {},
    onlineUserIds: [],
    setPresenceChannel: vi.fn(),
    addTeacherChatByUniqueId: vi.fn(),
    addParentChatByUniqueId: vi.fn(),
    openChatWithTeacherForParent: vi.fn(),
    openChatWithParentForTeacher: vi.fn(),
    childDisplayName: 'Child',
  }),
}));

vi.mock('../../context/CallContext', () => ({
  useCalls: () => ({
    activeCall: null, incomingCall: null, callsAvailable: false, realtimeStatus: 'local',
    startCall: vi.fn(), acceptIncoming: vi.fn(), declineIncoming: vi.fn(), endCall: vi.fn(),
    toggleMute: vi.fn(), toggleVideo: vi.fn(), error: null, clearError: vi.fn(),
  }),
}));

import { DoubtChatSystem } from '../../components/chat/DoubtChatSystem';

describe('chat participant visibility and category navigation', () => {
  it('opens owned chats while hiding same-type conversations belonging to others', () => {
    render(<DoubtChatSystem />);

    expect(screen.getAllByText('Authorized group transcript').length).toBeGreaterThan(0);
    expect(screen.getAllByText('My Physics Group').length).toBeGreaterThan(0);
    expect(screen.getAllByText('My Physics Teacher').length).toBeGreaterThan(0);
    expect(screen.getAllByText('My Classmate').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Group I Moderate').length).toBeGreaterThan(0);

    expect(screen.queryByText('Private Stranger Teacher')).toBeNull();
    expect(screen.queryByText('Private Stranger Group')).toBeNull();
    expect(screen.queryByText('Private Stranger Classmate')).toBeNull();
    expect(document.body.textContent).not.toContain('SECRET');

    fireEvent.click(screen.getByRole('button', { name: 'Teachers' }));
    expect(screen.getAllByText('My Physics Teacher').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Authorized teacher transcript').length).toBeGreaterThan(0);
    expect(screen.queryByText('My Physics Group')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Classmates' }));
    expect(screen.getAllByText('My Classmate').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Authorized classmate transcript').length).toBeGreaterThan(0);
    expect(screen.queryByText('Private Stranger Classmate')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'All' }));
    const search = screen.getByPlaceholderText('Search teachers, classmates, doubts...');
    fireEvent.change(search, { target: { value: 'Private Stranger' } });
    expect(screen.getByText('No chats found in this category.')).toBeTruthy();
    expect(document.body.textContent).not.toContain('SECRET');
  });
});
