import { describe, expect, it } from 'vitest';
import { buildMobileAlerts } from '../../components/mobile/mobileAlerts';

const channel = (id: string, participantIds: string[], extra = {}) => ({
  id, title: id, participantIds, unreadCount: 2, lastMessage: `private ${id}`, ...extra,
});

describe('phone bell — chat scope', () => {
  const channels = [
    channel('mine', ['acct-1', 'acct-2']),
    channel('someone-else', ['acct-3', 'acct-4'], { isDoubtChannel: true, isResolved: false }),
  ];
  const alertsFor = (role: string, id = 'acct-1') =>
    buildMobileAlerts({ currentUser: { id, role }, channels } as never, null);

  it.each(['student', 'parent', 'teacher', 'institution_admin'])('%s sees only their own conversations', (role) => {
    const chats = alertsFor(role).filter((alert) => alert.id.startsWith('chat:'));
    expect(chats.map((alert) => alert.title)).toEqual(['mine']);
    expect(JSON.stringify(alertsFor(role))).not.toContain('someone-else');
  });

  it('does not count another teacher’s doubts', () => {
    expect(alertsFor('teacher').some((alert) => alert.id.startsWith('doubts:'))).toBe(false);
  });

  it('is empty for an account in no conversation', () => {
    expect(alertsFor('institution_admin', 'acct-9')).toEqual([]);
  });
});
