// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  __clearDeleteChallengeCacheForTests,
  sendDeleteAccountCode,
  verifyDeleteAccountCode,
} from '../../services/authService';
import { writeStoredServerSession, clearStoredServerSession } from '../../lib/appSessionClient';

let mockStorageMode: 'supabase' | 'local' = 'supabase';
let mockSupabaseClient: unknown = null;

vi.mock('../../lib/config', async () => {
  const actual = await vi.importActual<typeof import('../../lib/config')>('../../lib/config');
  return {
    ...actual,
    getStorageMode: () => mockStorageMode,
    canSwitchRoles: () => false,
  };
});

vi.mock('../../lib/supabase', async () => {
  const actual = await vi.importActual<typeof import('../../lib/supabase')>('../../lib/supabase');
  return {
    ...actual,
    getSupabase: () => mockSupabaseClient,
  };
});

describe('authService delete-account OTP client flow', () => {
  beforeEach(() => {
    mockStorageMode = 'supabase';
    mockSupabaseClient = null;
    __clearDeleteChallengeCacheForTests();
    clearStoredServerSession();
    vi.restoreAllMocks();
  });

  it('authenticates with scs1 server session, forwards challengeToken, and preserves it across failed resends', async () => {
    writeStoredServerSession({
      token: 'scs1.payload.signature',
      expiresAt: Date.now() + 60 * 60 * 1000,
      userId: 'local_abc123',
      email: 'student@school.in',
      role: 'student',
    });

    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            ok: true,
            emailSent: true,
            channel: 'email',
            deliveredVia: 'supabase',
            challengeToken: 'scdo1.challenge-one.sig',
            message: 'Sent',
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            ok: false,
            error: 'Please wait 22s before requesting a new deletion code.',
          }),
          { status: 429, headers: { 'Content-Type': 'application/json' } }
        )
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            ok: true,
            deleteToken: 'scdp1.permit.sig',
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
      );

    const sent = await sendDeleteAccountCode('Student@School.in ', 'email');
    expect(sent.ok).toBe(true);
    expect(sent.deliveredVia).toBe('supabase');

    const cooldown = await sendDeleteAccountCode('student@school.in', 'email');
    expect(cooldown.ok).toBe(false);

    const verified = await verifyDeleteAccountCode('student@school.in', 'email', ' १२३ ४५६ ');
    expect(verified).toEqual({ ok: true, deleteToken: 'scdp1.permit.sig' });

    expect(fetchMock).toHaveBeenCalledTimes(3);
    const verifyInit = fetchMock.mock.calls[2]?.[1];
    expect(verifyInit?.headers).toMatchObject({
      Authorization: 'Bearer scs1.payload.signature',
    });
    expect(JSON.parse(String(verifyInit?.body))).toEqual({
      contact: 'student@school.in',
      channel: 'email',
      code: '123456',
      challengeToken: 'scdo1.challenge-one.sig',
    });
  });

  it('normalizes Indian trunk-zero phone numbers consistently between send and verify', async () => {
    writeStoredServerSession({
      token: 'scs1.phone.sig',
      expiresAt: Date.now() + 60 * 60 * 1000,
      userId: 'user_otp_1',
      role: 'student',
    });

    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            ok: true,
            smsSent: true,
            channel: 'phone',
            challengeToken: 'scdo1.phone-challenge.sig',
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ ok: true, deleteToken: 'scdp1.phone-permit.sig' }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
      );

    const sent = await sendDeleteAccountCode('09876543210', 'phone');
    expect(sent.ok).toBe(true);

    const verified = await verifyDeleteAccountCode('+91 98765 43210', 'phone', '908172');
    expect(verified.ok).toBe(true);

    expect(JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body)).contact).toBe('+919876543210');
    expect(JSON.parse(String(fetchMock.mock.calls[1]?.[1]?.body))).toEqual({
      contact: '+919876543210',
      channel: 'phone',
      code: '908172',
      challengeToken: 'scdo1.phone-challenge.sig',
    });
  });
});
