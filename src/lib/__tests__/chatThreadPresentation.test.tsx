/**
 * @vitest-environment jsdom
 *
 * How the transcript is PRESENTED (not how it is delivered — see
 * chatReadingPosition / peerChatDelivery for that).
 *
 * The thread used to render every message as an identical row: avatar, name
 * and an 8px role chip repeated on each bubble, no day dividers, hover-only
 * actions (so nothing at all on a phone), and a single-line input. These
 * assertions pin the replacement model — bursts, dividers, quoted replies,
 * typing in the header, a touch-reachable action sheet and a multi-line
 * composer — so a future tidy-up cannot quietly undo it.
 */
import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';

const messages = [
  { id: '1', senderId: 'peer', senderName: 'Ananya', senderRole: 'student', senderAvatar: '/a.png', text: 'Sir, rotational motion ka doubt hai', timestamp: '9:10 AM', sentAtIso: '2026-09-15T09:10:00Z' },
  { id: '2', senderId: 'peer', senderName: 'Ananya', senderRole: 'student', senderAvatar: '/a.png', text: 'Torque ka direction samajh nahi aaya', timestamp: '9:11 AM', sentAtIso: '2026-09-15T09:11:00Z' },
  { id: '3', senderId: 'me', senderName: 'Me', senderRole: 'teacher', senderAvatar: '/m.png', text: 'Right hand rule se nikalo', timestamp: '9:20 AM', sentAtIso: '2026-09-15T09:20:00Z', reactions: { '💡': ['peer'] } },
  { id: '4', senderId: 'peer', senderName: 'Ananya', senderRole: 'student', senderAvatar: '/a.png', text: 'Samajh gaya, thanks!', timestamp: '10:05 AM', sentAtIso: '2026-09-16T10:05:00Z', replyTo: { senderName: 'Me', text: 'Right hand rule se nikalo' } },
];

vi.mock('../../context/AppContext', () => ({
  useApp: () => ({
    currentUser: { id: 'me', name: 'Me', role: 'teacher', accountType: 'independent', schoolConnectId: 'SC-TCH-1', avatar: '/m.png' },
    channels: [{ id: 'thread', title: 'Ananya', type: 'student_teacher', subject: 'Physics', lastMessage: 'hi', participantIds: ['me', 'peer'], isDoubtChannel: true }],
    activeChannelId: 'thread', setActiveChannelId: vi.fn(), chatMessages: { thread: messages }, questions: [],
    sendMessage: vi.fn(), typingPeers: { thread: [{ name: 'Ananya' }] }, onlineUserIds: ['peer'], setPresenceChannel: vi.fn(),
    markChannelRead: vi.fn(), notifyTyping: vi.fn(), toggleMessageReaction: vi.fn(), editChatMessage: vi.fn(), deleteChatMessage: vi.fn(),
    failedMessageIds: [], chatSyncError: null, retryChatSync: vi.fn(), chatRealtimeStatus: 'live', resolveDoubt: vi.fn(),
  }),
}));
vi.mock('../../context/CallContext', () => ({
  useCalls: () => ({ activeCall: null, incomingCall: null, callsAvailable: false, realtimeStatus: 'local', startCall: vi.fn(), acceptIncoming: vi.fn(), declineIncoming: vi.fn(), endCall: vi.fn(), toggleMute: vi.fn(), toggleVideo: vi.fn(), error: null, clearError: vi.fn() }),
}));

import { DoubtChatSystem } from '../../components/chat/DoubtChatSystem';

describe('visual smoke: bursts, dividers, quotes, typing', () => {
  it('renders the new thread structure', () => {
    render(<DoubtChatSystem />);
    const html = document.body.innerHTML;
    // day dividers from sentAtIso (the 15th/16th are past dates here). The
    // label order is LOCALE-dependent — en-US renders "Sep 15", en-IN/en-GB
    // render "15 Sep" — so accept both, or the suite flips with the runner's
    // default locale instead of testing the divider.
    expect(html).toMatch(/Yesterday|Today|\d{1,2}\s+Sep|Sep\s+\d{1,2}/);
    // burst grouping: Ananya's name renders once for the two-message burst, and
    // again for the message after the day break => 2, not 4
    // sidebar title + header title + ONE name row per burst (2 bursts) = 4.
    // Without grouping the two-message burst would render the name twice more.
    expect(screen.getAllByText('Ananya').length).toBe(4);
    // quoted reply: the original bubble + the quote inside the reply
    expect(screen.getAllByText('Right hand rule se nikalo').length).toBe(2);
    // reactions render as a toggle button
    expect(html).toContain('💡');
    // typing moved into the header
    expect(screen.getByText('Ananya is typing…')).toBeTruthy();
    // every message has a touch-reachable action trigger
    expect(screen.getAllByLabelText('Message actions').length).toBe(4);
    // avatars are not hidden from mobile anymore
    expect(html).not.toContain('hidden md:block');
    // composer is a real textarea
    const box = screen.getByLabelText('Message') as HTMLTextAreaElement;
    expect(box.tagName).toBe('TEXTAREA');
  });
});
