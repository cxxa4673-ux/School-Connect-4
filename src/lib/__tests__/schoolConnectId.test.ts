import { describe, expect, it, vi } from 'vitest';
import { isValidIdFormat } from '../validate';
import { MAX_SCHOOL_ID_ATTEMPTS, makeSchoolConnectId, persistWithUniqueSchoolConnectId } from '../schoolConnectId';

const first = { id: 'auth-user-1', schoolConnectId: 'SC-INS-10000000', institutionId: 'SC-INS-10000000' };
const duplicate = { code: '23505', message: 'duplicate key value violates unique constraint "unique_school_connect_id"' };

describe('School-Connect ID persistence', () => {
  it('generates eight digits for each role, including endpoints', () => {
    const rand = vi.spyOn(Math, 'random').mockReturnValueOnce(0).mockReturnValueOnce(0.999999);
    expect(makeSchoolConnectId('STU')).toBe('SC-STU-10000000');
    expect(makeSchoolConnectId('INS')).toBe('SC-INS-99999910');
    rand.mockRestore();
    for (const role of ['STU', 'PAR', 'TCH', 'INS'] as const) {
      expect(isValidIdFormat(makeSchoolConnectId(role))).toBe(true);
    }
  });

  it('regenerates ONLY a duplicate School-Connect code and returns the persisted value', async () => {
    const write = vi.fn().mockResolvedValueOnce({ error: duplicate }).mockResolvedValueOnce({ error: null });
    const result = await persistWithUniqueSchoolConnectId(first, write, (candidate) => ({
      ...candidate,
      schoolConnectId: 'SC-INS-23456789',
      institutionId: 'SC-INS-23456789',
    }));
    expect(write).toHaveBeenCalledTimes(2);
    expect(write.mock.calls[0][0].schoolConnectId).toBe('SC-INS-10000000');
    expect(write.mock.calls[1][0].schoolConnectId).toBe('SC-INS-23456789');
    expect(result).toEqual({ profile: { ...first, schoolConnectId: 'SC-INS-23456789', institutionId: 'SC-INS-23456789' }, error: null });
  });

  it('stops after a bounded number of collisions and reports a failure', async () => {
    const write = vi.fn().mockResolvedValue({ error: duplicate });
    const result = await persistWithUniqueSchoolConnectId(first, write, (candidate) => ({
      ...candidate, schoolConnectId: makeSchoolConnectId('INS'),
    }));
    expect(write).toHaveBeenCalledTimes(MAX_SCHOOL_ID_ATTEMPTS);
    expect(result.error?.code).toBe('23505');
  });

  it.each([
    { code: '42501', message: 'RLS rejected the row' },
    { code: '23505', message: 'duplicate key value violates unique constraint "profiles_pkey"' },
  ])('never retries a permission failure or duplicate auth id ($code)', async (error) => {
    const write = vi.fn().mockResolvedValue({ error });
    const regenerate = vi.fn();
    const result = await persistWithUniqueSchoolConnectId(first, write, regenerate);
    expect(write).toHaveBeenCalledTimes(1);
    expect(regenerate).not.toHaveBeenCalled();
    expect(result.error).toEqual(error);
  });
});
