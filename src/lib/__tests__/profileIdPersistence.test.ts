// @vitest-environment jsdom
import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({
  sessionUserId: 'auth-user-1',
  insert: vi.fn(),
}));
vi.mock('../../lib/config', () => ({ getStorageMode: () => 'supabase' }));
vi.mock('../../lib/networkStatus', () => ({ isBrowserOnline: () => true, isNetworkFailure: () => false }));
vi.mock('../../lib/supabase', () => ({
  getSupabase: () => ({
    auth: { getSession: async () => ({ data: { session: { user: { id: state.sessionUserId } } } }) },
    from: () => ({ insert: state.insert }),
  }),
}));

import { insertNewProfileWithIdRetry, __resetSyncedSignaturesForTests } from '../../services/dataService';

const profile = {
  id: 'auth-user-1', role: 'institution_admin', name: 'Principal', email: 'admin@example.com',
  schoolConnectId: 'SC-INS-10000000', institutionId: 'SC-INS-10000000',
};
const duplicate = {
  code: '23505', details: 'Key (school_connect_id)=(SC-INS-10000000) already exists.',
  message: 'duplicate key value violates unique constraint "unique_school_connect_id"',
};

beforeEach(() => {
  state.sessionUserId = profile.id;
  state.insert.mockReset();
  __resetSyncedSignaturesForTests();
});
afterEach(() => vi.restoreAllMocks());

describe('new own-profile insert (Supabase mode)', () => {
  it('retries 23505 with a fresh role-matching ID and keeps institution ID aligned', async () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.5);
    state.insert.mockResolvedValueOnce({ error: duplicate }).mockResolvedValueOnce({ error: null });

    const saved = await insertNewProfileWithIdRetry(profile, 'INS');
    expect(saved.schoolConnectId).toBe('SC-INS-55000000');
    expect(saved.institutionId).toBe(saved.schoolConnectId);
    expect(state.insert).toHaveBeenCalledTimes(2);
    expect(state.insert.mock.calls[0][0]).toMatchObject({ id: profile.id, school_connect_id: profile.schoolConnectId });
    expect(state.insert.mock.calls[1][0]).toMatchObject({
      id: profile.id, school_connect_id: saved.schoolConnectId, institution_id: saved.institutionId,
    });
  });

  it('does not claim signup succeeded on RLS errors or a duplicate auth uid', async () => {
    state.insert.mockResolvedValue({ error: { code: '23505', message: 'duplicate key value violates unique constraint "profiles_pkey"' } });
    await expect(insertNewProfileWithIdRetry(profile, 'INS')).rejects.toThrow(/could not be saved/i);
    expect(state.insert).toHaveBeenCalledTimes(1);
    state.insert.mockReset().mockResolvedValue({ error: { code: '42501', message: 'permission denied for table profiles' } });
    await expect(insertNewProfileWithIdRetry(profile, 'INS')).rejects.toThrow(/could not be saved/i);
    expect(state.insert).toHaveBeenCalledTimes(1);
  });

  it('never writes a profile for a different session identity', async () => {
    state.sessionUserId = 'another-account';
    await expect(insertNewProfileWithIdRetry(profile, 'INS')).rejects.toThrow(/sign in/i);
    expect(state.insert).not.toHaveBeenCalled();
  });
});
