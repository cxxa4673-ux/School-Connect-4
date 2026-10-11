/** @vitest-environment jsdom */
/**
 * Cross-device preferences must be readable on a database where migration 018
 * locked `profiles` down.
 *
 * The live symptom, right under the profiles sync banner:
 *
 *     [prefs] Failed to sync from server: Object   ← 42501 permission denied for table profiles
 *
 * `syncFromServer` asked for `select('preferences')`, but 018 revoked
 * table-level SELECT on `profiles` for `authenticated` and granted back only the
 * public directory columns (id, name, role, school_connect_id, avatar,
 * standard_class, institution_id, institution_name, linked_child_ids).
 * `preferences` is not one of them, so every boot logged a scary error and the
 * theme / font size / language a user set on their phone never reached their
 * laptop.
 *
 * Own-row reads go through the SECURITY DEFINER `get_my_profile()` RPC that the
 * same migration added (it returns the caller's FULL row and nobody else's),
 * with the direct read kept as the fallback for a database that predates 018.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mock = vi.hoisted(() => ({
  session: true,
  rpcCalls: [] as string[],
  selectCalls: [] as Array<{ table: string; columns: string; filter?: { col: string; value: unknown } }>,
  /** What `rpc('get_my_profile')` answers. */
  rpcResult: null as unknown,
  /** What `select('preferences')` answers. */
  selectResult: null as unknown,
  stored: null as Record<string, unknown> | null,
  saves: [] as Array<Record<string, unknown>>,
}));

vi.mock('../storage', () => ({
  STORES: { PREFERENCES: 'preferences' },
  storage: {
    get: async () => mock.stored,
    put: async (_store: string, value: Record<string, unknown>) => {
      mock.saves.push(value);
    },
    del: async () => {},
  },
}));

/** A thenable select builder, the way supabase-js chains .select().eq().single(). */
function selectThenable(state: (typeof mock.selectCalls)[number]): Record<string, unknown> {
  const builder: Record<string, unknown> = {};
  builder.eq = (col: string, value: unknown) => {
    state.filter = { col, value };
    return builder;
  };
  builder.single = () => builder;
  builder.maybeSingle = () => builder;
  builder.then = (resolve: (value: unknown) => void) => {
    mock.selectCalls.push(state);
    resolve(mock.selectResult ?? { data: null, error: null });
  };
  return builder;
}

vi.mock('../supabase', () => ({
  getSupabase: () => ({
    rpc: async (fn: string) => {
      mock.rpcCalls.push(fn);
      return mock.rpcResult ?? { data: null, error: null };
    },
    from: (table: string) => ({
      select: (columns: string) => selectThenable({ table, columns }),
    }),
    auth: {
      getSession: async () => ({ data: { session: mock.session ? {} : null } }),
      getUser: async () => ({ data: { user: mock.session ? { id: 'user_1' } : null } }),
    },
  }),
}));

/** `preferencesManager` is a module singleton that inits once — reload it per case. */
async function freshManager(userId = 'user_1') {
  vi.resetModules();
  const mod = await import('../preferences');
  await mod.preferencesManager.init(userId);
  // `init()` fires the server sync without awaiting it — flush the chain.
  for (let i = 0; i < 12; i++) await Promise.resolve();
  await new Promise((resolve) => setTimeout(resolve, 0));
  return mod.preferencesManager;
}

const PERMISSION_DENIED = {
  data: null,
  error: { message: 'permission denied for table profiles', code: '42501' },
};

const NO_SUCH_FUNCTION = {
  data: null,
  error: {
    message: 'Could not find the function public.get_my_profile() in the schema cache',
    code: 'PGRST202',
  },
};

beforeEach(() => {
  mock.session = true;
  mock.rpcCalls = [];
  mock.selectCalls = [];
  mock.rpcResult = null;
  mock.selectResult = null;
  mock.stored = null;
  mock.saves = [];
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  vi.spyOn(console, 'info').mockImplementation(() => {});
});

describe('syncFromServer on a locked-down profiles table', () => {
  it('reads its own row through get_my_profile() and never selects the column directly', async () => {
    mock.rpcResult = {
      data: {
        id: 'user_1',
        name: 'Asha',
        preferences: { theme: 'dark', fontSize: 'large', lastUpdatedAt: Date.now() + 60_000 },
      },
      error: null,
    };

    const manager = await freshManager();

    expect(mock.rpcCalls).toEqual(['get_my_profile']);
    expect(mock.selectCalls).toEqual([]);
    expect(manager.get().theme).toBe('dark');
    expect(manager.get().fontSize).toBe('large');
  });

  it('falls back to a direct own-row read on a database without migration 018', async () => {
    mock.rpcResult = NO_SUCH_FUNCTION;
    mock.selectResult = {
      data: { preferences: { theme: 'light', lastUpdatedAt: Date.now() + 60_000 } },
      error: null,
    };

    const manager = await freshManager();

    expect(mock.rpcCalls).toEqual(['get_my_profile']);
    expect(mock.selectCalls).toEqual([
      { table: 'profiles', columns: 'preferences', filter: { col: 'id', value: 'user_1' } },
    ]);
    expect(manager.get().theme).toBe('light');
  });

  it('stays quiet when the column is grant-protected and keeps the local value', async () => {
    mock.rpcResult = NO_SUCH_FUNCTION;
    mock.selectResult = PERMISSION_DENIED;
    mock.stored = { theme: 'dark', fontSize: 'small', lastUpdatedAt: Date.now() };

    const manager = await freshManager();

    // No banner, no console noise: the settings still work, they are just
    // device-local until 018's RPC exists.
    expect(console.warn).not.toHaveBeenCalled();
    expect(manager.get().theme).toBe('dark');
    expect(manager.get().fontSize).toBe('small');
  });

  it('does not let a legacy theme preference mutate the app root classes', async () => {
    mock.stored = { theme: 'dark', fontSize: 'large', lastUpdatedAt: Date.now() };
    const manager = await freshManager();
    const root = document.documentElement;
    const originalClass = root.className;

    root.classList.remove('dark');
    root.classList.add('light');
    manager.applyAll();

    expect(root.classList.contains('light')).toBe(true);
    expect(root.classList.contains('dark')).toBe(false);
    expect(root.classList.contains('font-large')).toBe(true);
    root.className = originalClass;
  });

  it('does not retry the old path when the RPC exists but refused the call', async () => {
    mock.rpcResult = { data: null, error: { message: 'JWT expired', code: 'PGRST301' } };

    await freshManager();

    expect(mock.rpcCalls).toEqual(['get_my_profile']);
    expect(mock.selectCalls).toEqual([]);
  });

  it('lets a newer LOCAL setting win over an older server copy', async () => {
    mock.stored = { theme: 'dark', lastUpdatedAt: Date.now() + 10_000 };
    mock.rpcResult = {
      data: { preferences: { theme: 'light', lastUpdatedAt: Date.now() - 10_000 } },
      error: null,
    };

    const manager = await freshManager();

    expect(manager.get().theme).toBe('dark');
  });

  it('does nothing at all without a session', async () => {
    mock.session = false;

    await freshManager();

    expect(mock.rpcCalls).toEqual([]);
    expect(mock.selectCalls).toEqual([]);
  });
});
