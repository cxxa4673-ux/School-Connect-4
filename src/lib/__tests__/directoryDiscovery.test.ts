import { beforeEach, describe, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({ client: null as any, error: null as any }));
vi.mock('../config', () => ({ getStorageMode: () => 'supabase' }));
vi.mock('../supabase', () => ({ getSupabase: () => mocks.client }));
import { findProfileDirectory, findTeacherDirectory, joinStudyGroup } from '../../services/dataService';

let query: any;
beforeEach(() => {
  mocks.error = null;
  query = {};
  for (const method of ['select', 'eq', 'or', 'order', 'limit', 'abortSignal']) query[method] = vi.fn(() => query);
  query.then = (resolve: (value: any) => unknown) => Promise.resolve(resolve({
    data: [{ id: 'actual-user', name: 'Zara', school_connect_id: 'SC-TCH-9321' }], error: mocks.error,
  }));
  mocks.client = { from: vi.fn(() => query), rpc: vi.fn() };
});

describe('real contact discovery', () => {
  it.each(['teacher', 'student'] as const)('searches %s accounts before applying the result cap', async (role) => {
    const rows = role === 'teacher' ? await findTeacherDirectory(50, 'Zara') : await findProfileDirectory(role, 'Zara');
    expect(query.eq).toHaveBeenCalledWith('role', role);
    expect(query.or).toHaveBeenCalledWith(expect.stringContaining('name.ilike.%Zara%'));
    expect(query.or.mock.invocationCallOrder[0]).toBeLessThan(query.limit.mock.invocationCallOrder[0]);
    expect(query.select).not.toHaveBeenCalledWith('*');
    expect(query.abortSignal).toHaveBeenCalledWith(expect.any(AbortSignal));
    expect(rows[0].schoolConnectId).toBe('SC-TCH-9321');
  });
  it('does not disguise directory failures as empty accounts', async () => {
    mocks.error = { message: 'permission denied' };
    await expect(findTeacherDirectory()).rejects.toThrow('permission denied');
  });
  it('removes filter syntax from a search term', async () => {
    await findProfileDirectory('student', 'Zara%,role.eq.admin');
    expect(query.or).toHaveBeenCalledWith(expect.not.stringContaining('role.eq.admin'));
  });
  it('joins with a caller-scoped RPC rather than upserting somebody else’s roster', async () => {
    mocks.client.rpc.mockResolvedValue({ data: { id: 'g1', member_ids: ['u1'], join_code: 'ABC123' }, error: null });
    const result = await joinStudyGroup('ABC123');
    expect(mocks.client.rpc).toHaveBeenCalledWith('join_study_group', { p_code: 'ABC123' });
    expect(mocks.client.from).not.toHaveBeenCalled();
    expect(result.memberIds).toEqual(['u1']);
  });
  it('does not report a rejected join as successful', async () => {
    mocks.client.rpc.mockResolvedValue({ data: null, error: { message: 'No group with that code' } });
    await expect(joinStudyGroup('ABC123')).rejects.toThrow();
  });
});
