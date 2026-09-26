import { beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * `store_content` is the ONE table whose primary key is not `id`: it is keyed by
 * `item_id` and has no `id` column at all. The client used to hard-code
 * `onConflict: 'id'` for every collection, so Postgres rejected every write with
 * `42703: column "id" does not exist` — a teacher could publish a PAID book and
 * the private file URL never reached the cloud, leaving the buyer who paid with
 * nothing to open (paid listings deliberately keep `item.url` empty).
 *
 * These cases lock the row key per collection so that never regresses.
 */
const mock = vi.hoisted(() => ({
  mode: 'supabase' as string,
  calls: [] as { table: string; verb: string; args: unknown[] }[],
  result: { error: null } as { error: unknown },
}));

vi.mock('../../lib/config', () => ({ getStorageMode: () => mock.mode }));
vi.mock('../../lib/supabase', () => ({
  getSupabase: () => ({
    from: (table: string) => ({
      upsert: (...args: unknown[]) => {
        mock.calls.push({ table, verb: 'upsert', args });
        return Promise.resolve(mock.result);
      },
      update: (...args: unknown[]) => ({
        eq: (...eqArgs: unknown[]) => {
          mock.calls.push({ table, verb: 'update', args: [...args, ...eqArgs] });
          return Promise.resolve({ ...mock.result, count: 1 });
        },
      }),
      insert: (...args: unknown[]) => {
        mock.calls.push({ table, verb: 'insert', args });
        return Promise.resolve(mock.result);
      },
      delete: () => ({
        eq: (...eqArgs: unknown[]) => {
          mock.calls.push({ table, verb: 'delete', args: eqArgs });
          return Promise.resolve({ error: null });
        },
      }),
    }),
    auth: { getSession: async () => ({ data: { session: {} } }) },
  }),
}));

import { deleteRow, upsertCollectionResult } from '../dataService';
import { saveItemContent } from '../storeService';

beforeEach(() => {
  mock.mode = 'supabase';
  mock.calls = [];
  mock.result = { error: null };
});

describe('store_content is keyed by item_id, not id', () => {
  it('upserts on the item_id conflict target', async () => {
    const res = await upsertCollectionResult('storeContent', [
      { itemId: 'item-1', url: 'https://files/book.pdf' },
    ]);

    expect(res.ok).toBe(true);
    const call = mock.calls.find((c) => c.table === 'store_content');
    expect(call?.verb).toBe('upsert');
    expect((call?.args[1] as { onConflict: string }).onConflict).toBe('item_id');
    expect(call?.args[0]).toEqual([{ item_id: 'item-1', url: 'https://files/book.pdf' }]);
  });

  it('lets a paid listing save its private URL end to end', async () => {
    await expect(saveItemContent('item-paid', 'https://files/paid.pdf')).resolves.toBe(true);
    const call = mock.calls.find((c) => c.table === 'store_content');
    expect((call?.args[1] as { onConflict: string }).onConflict).toBe('item_id');
  });

  it('deletes by item_id too', async () => {
    await deleteRow('storeContent', 'item-1');
    expect(mock.calls).toContainEqual({
      table: 'store_content',
      verb: 'delete',
      args: ['item_id', 'item-1'],
    });
  });

  it('surfaces a rejected write instead of reporting success', async () => {
    mock.result = { error: { message: 'permission denied for table store_content' } };
    await expect(saveItemContent('item-2', 'https://files/x.pdf')).resolves.toBe(false);
  });

  it('still keys every other collection on id', async () => {
    await upsertCollectionResult('storeOrders', [{ id: 'order-1', itemId: 'item-1' }]);
    const call = mock.calls.find((c) => c.table === 'store_orders');
    expect((call?.args[1] as { onConflict: string }).onConflict).toBe('id');

    await deleteRow('storeOrders', 'order-1');
    expect(mock.calls).toContainEqual({
      table: 'store_orders',
      verb: 'delete',
      args: ['id', 'order-1'],
    });
  });
});
