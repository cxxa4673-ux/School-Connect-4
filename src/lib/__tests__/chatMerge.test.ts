import { describe, expect, it } from 'vitest';
import { mergeRemoteMessages, remoteMessageIsNewer } from '../chatMerge';
import { ChatMessage } from '../../types';

const msg = (over: Partial<ChatMessage>): ChatMessage => ({
  id: 'm1',
  channelId: 'c1',
  senderId: 'u1',
  senderName: 'Me',
  senderRole: 'student',
  senderAvatar: '',
  text: 'hello',
  timestamp: '10:00 AM',
  ...over,
});

describe('mergeRemoteMessages', () => {
  it('appends rows this device has never seen', () => {
    const local = [msg({ id: 'm1' })];
    const remote = [msg({ id: 'm1' }), msg({ id: 'm2', text: 'from the other side' })];
    expect(mergeRemoteMessages(local, remote)?.map((m) => m.id)).toEqual(['m1', 'm2']);
  });

  it('returns null when the server copy adds nothing (so the poll can skip setState)', () => {
    const local = [msg({ id: 'm1' })];
    expect(mergeRemoteMessages(local, [msg({ id: 'm1' })])).toBeNull();
  });

  it('never duplicates a bubble when the same row arrives twice', () => {
    let out = mergeRemoteMessages([msg({ id: 'm1' })], [msg({ id: 'm1' }), msg({ id: 'm2' })]) ?? [];
    out = mergeRemoteMessages(out, [msg({ id: 'm1' }), msg({ id: 'm2' })]) ?? out;
    expect(out.map((m) => m.id)).toEqual(['m1', 'm2']);
  });

  it('keeps a message that exists locally but has not reached the server yet', () => {
    const optimistic = msg({ id: 'pending', text: 'sent from this device' });
    const out = mergeRemoteMessages([optimistic], [msg({ id: 'm1' })]);
    expect(out?.map((m) => m.id)).toEqual(['pending', 'm1']);
  });

  it('refreshes a message the other side edited, recalled or reacted to', () => {
    const local = [msg({ id: 'm2', senderId: 'peer' })];
    const edited = mergeRemoteMessages(local, [msg({ id: 'm2', senderId: 'peer', text: 'fixed typo', isEdited: true })]);
    expect(edited?.[0].text).toBe('fixed typo');

    const recalled = mergeRemoteMessages(local, [msg({ id: 'm2', senderId: 'peer', text: '', isDeleted: true })]);
    expect(recalled?.[0].isDeleted).toBe(true);

    const reacted = mergeRemoteMessages(local, [msg({ id: 'm2', senderId: 'peer', reactions: { '👍': ['peer'] } })]);
    expect(reacted?.[0].reactions).toEqual({ '👍': ['peer'] });
  });

  it('does not mutate the array it was given', () => {
    const local = [msg({ id: 'm1' })];
    mergeRemoteMessages(local, [msg({ id: 'm2' })]);
    expect(local.map((m) => m.id)).toEqual(['m1']);
  });

  it('ignores rows with no id instead of creating phantom bubbles', () => {
    expect(mergeRemoteMessages([], [{ ...msg({ id: '' }) }])).toBeNull();
  });
});

describe('remoteMessageIsNewer', () => {
  it('is false for an identical row and true once the text changes', () => {
    const a = msg({ id: 'm1' });
    expect(remoteMessageIsNewer(a, { ...a })).toBe(false);
    expect(remoteMessageIsNewer(a, { ...a, text: 'edited' })).toBe(true);
  });

  it('treats a recall as a change even though both sides are empty strings', () => {
    const a = msg({ id: 'm1', text: '', isDeleted: false });
    expect(remoteMessageIsNewer(a, { ...a, isDeleted: true })).toBe(true);
  });
});
