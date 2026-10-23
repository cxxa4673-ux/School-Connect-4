/**
 * @vitest-environment jsdom
 *
 * "Ek Gmail se pehle student account banaya, delete kiya, usi Gmail se teacher
 * account banaya — kuch der baad wapas student ho gaya."
 *
 * Root cause this file pins down (real, reproducible):
 *   Supabase's `auth.users.user_metadata` is written at the FIRST sign-up and
 *   never touched again — deleting the account only wiped `profiles` (and even
 *   that only best-effort). `ensureProfile()` builds a missing row from exactly
 *   that metadata, so the NEW teacher sign-up was hydrated with the OLD
 *   `role: 'student'` blob. The fix has two halves:
 *     1. server.ts clears the metadata + verifies the identity is really gone
 *        (see src/server/__tests__/deleteAccountIdentityRemoval.test.ts);
 *     2. HERE: a fresh row prefers the parked sign-up payload of the CURRENT
 *        attempt over any metadata, and the metadata itself is narrowed to a
 *        real role instead of being cast blindly.
 */

import { beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({
  /** Profiles passed to `insertNewProfileWithIdRetry` (i.e. rows we would write). */
  inserted: [] as Array<Record<string, unknown>>,
  /** What `get_my_profile()` answers: null = no row exists yet. */
  existingRow: null as Record<string, unknown> | null,
  /** Optional error for the RPC call. */
  rpcError: null as unknown,
}));

vi.mock('../../lib/config', () => ({
  getStorageMode: () => 'supabase',
  isSupabaseConfigured: () => true,
  isFirebaseConfigured: () => false,
  isServerEmailAvailable: () => false,
  getSupabaseUrl: () => 'https://school-connect.test.supabase.co',
}));

vi.mock('../../lib/supabase', () => ({
  getSupabase: () => ({
    rpc: vi.fn(async () => ({ data: state.existingRow, error: state.rpcError })),
    from: vi.fn(() => ({
      select: () => ({
        eq: () => ({ maybeSingle: async () => ({ data: null, error: null }) }),
      }),
      update: () => ({ eq: async () => ({ error: null }) }),
    })),
    auth: {
      getSession: async () => ({ data: { session: null } }),
      updateUser: async () => ({ data: {}, error: null }),
    },
  }),
  createEphemeralAuthClient: vi.fn(),
}));

vi.mock('../../services/dataService', () => ({
  insertNewProfileWithIdRetry: vi.fn(async (profile: Record<string, unknown>) => {
    state.inserted.push(profile);
    return profile;
  }),
  upsertCollection: vi.fn(async () => {}),
}));

import { ensureProfile, normalizeUserRole } from '../../services/authService';

const EMAIL = 'reused.gmail@gmail.com';
const NEW_UID = 'auth-new-teacher-uid';

/** Park the sign-up payload exactly like `signup()` does before confirmation. */
function parkSignup(role: string, name = 'New Teacher'): void {
  localStorage.setItem(
    'sc_pending_signup',
    JSON.stringify({ email: EMAIL, name, role, accountType: 'independent', at: Date.now() })
  );
}

describe('fresh signup on a re-used Gmail', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    state.inserted = [];
    state.existingRow = null;
    state.rpcError = null;
  });

  it('builds the new row from the CURRENT signup role, not stale auth metadata', async () => {
    // The deleted student account left this behind in auth.users.user_metadata.
    const staleMetadata = { name: 'Old Student', role: 'student', accountType: 'independent' };
    parkSignup('teacher');

    const profile = await ensureProfile(NEW_UID, EMAIL, staleMetadata);

    expect(state.inserted).toHaveLength(1);
    expect(profile?.role).toBe('teacher');
    expect(state.inserted[0].role).toBe('teacher');
    expect(state.inserted[0].accountType).toBe('independent');
    // The name comes from the current attempt too.
    expect(state.inserted[0].name).toBe('New Teacher');
    // The school-connect id must match the role that was actually chosen.
    expect(String(state.inserted[0].schoolConnectId)).toMatch(/^SC-TCH-/);
  });

  it('still follows metadata when nothing is parked (another device)', async () => {
    const profile = await ensureProfile(NEW_UID, EMAIL, {
      name: 'Teacher From Phone',
      role: 'teacher',
      accountType: 'institution',
    });

    expect(profile?.role).toBe('teacher');
    expect(state.inserted[0].accountType).toBe('institution');
    expect(String(state.inserted[0].schoolConnectId)).toMatch(/^SC-TCH-/);
  });

  it('never trusts an unknown role string from client-writable metadata', async () => {
    await ensureProfile(NEW_UID, EMAIL, { name: 'Mallory', role: 'admin' });
    expect(state.inserted[0].role).toBe('student');
  });

  it('does not rewrite an existing profile row from metadata or a pending payload', async () => {
    state.existingRow = {
      id: NEW_UID,
      name: 'Real Teacher',
      email: EMAIL,
      role: 'teacher',
      account_type: 'independent',
      school_connect_id: 'SC-TCH-1234',
    };
    parkSignup('student', 'Someone Else');

    const profile = await ensureProfile(NEW_UID, EMAIL, { role: 'student', name: 'Stale' });

    expect(profile?.role).toBe('teacher');
    expect(state.inserted).toHaveLength(0);
  });
});

describe('normalizeUserRole', () => {
  it.each([
    ['student', 'student'],
    [' Teacher ', 'teacher'],
    ['Parent', 'parent'],
    ['institution-admin', 'institution_admin'],
  ])('accepts %s', (input, expected) => {
    expect(normalizeUserRole(input)).toBe(expected);
  });

  it.each([['admin'], [''], ['teacher; drop table'], [null], [42], [{}]])(
    'rejects %s',
    (input) => {
      expect(normalizeUserRole(input)).toBeNull();
    }
  );
});
