import { describe, expect, it } from 'vitest';
import { canWriteChannelRow, rowFingerprint } from '../chatWriteScope';
import { uniqueLocalId } from '../localId';

describe('canWriteChannelRow — read scope is not write scope', () => {
  it('accepts a channel this account is a participant of', () => {
    expect(
      canWriteChannelRow({ id: 'c1', participantIds: ['u1', 'u2'] }, 'u1')
    ).toBe(true);
  });

  it('accepts a channel this account moderates', () => {
    expect(canWriteChannelRow({ id: 'c1', participantIds: ['u2'], moderatorId: 'u1' }, 'u1')).toBe(true);
  });

  it('refuses a channel the account may only look at', () => {
    // The class group a teacher/student can SEE (filterScopedChannels keeps it
    // via `studentId` / institution scoping) but whose RLS write policies reject.
    // A class group that names the student via `studentId` (so the UI shows it)
    // but never lists them in `participant_ids` — exactly the row RLS refuses.
    expect(canWriteChannelRow({ id: 'chan_class', participantIds: ['other'] }, 'u1')).toBe(false);
    expect(canWriteChannelRow({ id: 'chan_class', participantIds: undefined }, 'u1')).toBe(false);
    expect(canWriteChannelRow({ id: 'chan_class', participantIds: ['other'] }, undefined)).toBe(false);
  });
});

describe('rowFingerprint', () => {
  const msg = {
    id: 'msg_1',
    channelId: 'chan_1',
    senderId: 'u1',
    text: 'hi',
    timestamp: '2026-09-10T10:00:00.000Z',
  };

  it('is stable for equal content regardless of key order', () => {
    const reordered = { text: 'hi', senderId: 'u1', timestamp: msg.timestamp, channelId: 'chan_1', id: 'msg_1' };
    expect(rowFingerprint(reordered)).toBe(rowFingerprint(msg));
  });

  it('ignores keys that carry no value', () => {
    expect(rowFingerprint({ ...msg, reactions: undefined, isEdited: undefined })).toBe(rowFingerprint(msg));
  });

  it('changes when the content that the database stores changes', () => {
    expect(rowFingerprint({ ...msg, text: 'edited' })).not.toBe(rowFingerprint(msg));
    expect(rowFingerprint({ ...msg, reactions: { '👍': ['u2'] } })).not.toBe(rowFingerprint(msg));
    expect(rowFingerprint({ ...msg, isDeleted: true })).not.toBe(rowFingerprint(msg));
  });
});

describe('uniqueLocalId', () => {
  it('never repeats an id inside one device, even in the same millisecond', () => {
    const ids = new Set(Array.from({ length: 500 }, () => uniqueLocalId('chan_peer')));
    expect(ids.size).toBe(500);
  });

  it('keeps the readable prefix', () => {
    expect(uniqueLocalId('chan_peer')).toMatch(/^chan_peer_/);
  });
});
