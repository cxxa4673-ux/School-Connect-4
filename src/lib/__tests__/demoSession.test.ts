/**
 * @vitest-environment jsdom
 */
import { beforeEach, describe, expect, it } from 'vitest';
import {
  clearDemoSession,
  demoHeaders,
  demoLensFor,
  platformAdminAccountFor,
  readDemoSession,
  writeDemoSession,
} from '../demoSession';

/**
 * A demo lens is a VIEW, never a credential. Two things must therefore stay
 * true, and both are tested here:
 *
 *   • a lens stored for account A is invisible to account B (shared device),
 *   • the platform-admin verdict always belongs to the REAL account — otherwise
 *     entering the demo as a teacher would hide the owner's own admin console.
 */

const session = {
  lens: 'teacher' as const,
  ownerId: 'real-uid-1',
  institutionCode: 'DEMO-ABC123',
  schoolName: 'Sunrise (Demo)',
  personaId: 'demo_abc12345_staff_arun',
};

beforeEach(() => {
  clearDemoSession();
});

describe('demo session storage', () => {
  it('round-trips a lens', () => {
    writeDemoSession(session);
    expect(readDemoSession()).toEqual(session);
    // The demo is local now: no lens header goes to the server, because there is
    // no persona for it to look up (and a 409 from that lookup is exactly what
    // used to kill every lens button).
    expect(demoHeaders()).toEqual({});
  });

  it('ignores a lens that belongs to another account', () => {
    writeDemoSession(session);
    expect(demoLensFor('real-uid-1')).toBe('teacher');
    expect(demoLensFor('someone-else')).toBeNull();
  });

  it('sends no header once the session is cleared', () => {
    writeDemoSession(session);
    clearDemoSession();
    expect(readDemoSession()).toBeNull();
    expect(demoHeaders()).toEqual({});
  });

  it('treats corrupt storage as "no demo" instead of throwing', () => {
    localStorage.setItem('sc_demo_lens', '{not json');
    expect(readDemoSession()).toBeNull();
    expect(demoHeaders()).toEqual({});
    localStorage.setItem('sc_demo_lens', JSON.stringify({ lens: 'king', ownerId: 'x', personaId: 'y' }));
    expect(readDemoSession()).toBeNull();
  });
});

describe('platformAdminAccountFor', () => {
  const owner = { id: 'real-uid-1', email: 'Owner@Example.com' };
  const persona = { id: 'demo_abc12345_staff_arun', email: 'arun.abcd@demo.schoolconnect.in' };

  it('uses the signed-in account when no lens is active', () => {
    expect(
      platformAdminAccountFor(owner, { activeLens: null, ownerId: '', ownerEmail: '' })
    ).toEqual({ id: 'real-uid-1', email: 'Owner@Example.com' });
  });

  it('keeps using the OWNER while a persona is being worn', () => {
    // This is the whole point: the console is the owner's capability, and the
    // server checks the real token, so the UI must ask about the owner.
    expect(
      platformAdminAccountFor(persona, {
        activeLens: 'teacher',
        ownerId: 'real-uid-1',
        ownerEmail: 'Owner@Example.com',
      })
    ).toEqual({ id: 'real-uid-1', email: 'Owner@Example.com' });
  });

  it('falls back to the persona when the lens has no recorded owner yet', () => {
    // Boot order: the lens state can render one tick before ownerId is set.
    expect(
      platformAdminAccountFor(persona, { activeLens: 'student', ownerId: '', ownerEmail: '' })
    ).toEqual({ id: persona.id, email: persona.email });
  });

  it('survives a missing profile', () => {
    expect(
      platformAdminAccountFor(null, { activeLens: null, ownerId: '', ownerEmail: '' })
    ).toEqual({ id: '', email: '' });
  });
});
