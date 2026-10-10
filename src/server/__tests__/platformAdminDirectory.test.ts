import { describe, expect, it, vi } from 'vitest';
import { registerPlatformAdminDirectory } from '../platformAdminDirectory';

type Handler = (req: any, res: any) => unknown;

function fakeApp() {
  const routes = new Map<string, Handler>();
  return {
    app: { get: (path: string, ...handlers: unknown[]) => routes.set(path, handlers[handlers.length - 1] as Handler) } as any,
    routes,
  };
}

function fakeRes() {
  const out: { status: number; body: any } = { status: 200, body: null };
  const res: any = {
    status: (status: number) => { out.status = status; return res; },
    json: (body: any) => { out.body = body; return res; },
  };
  return { res, out };
}

function fakeDb(options: { rows?: Record<string, unknown>[]; error?: string } = {}) {
  const calls: { operation: string; args: unknown[] }[] = [];
  const builder: any = {};
  for (const operation of ['select', 'or', 'eq', 'order', 'limit']) {
    builder[operation] = (...args: unknown[]) => {
      calls.push({ operation, args });
      return builder;
    };
  }
  builder.then = (resolve: (value: unknown) => unknown) => resolve(
    options.error
      ? { data: null, error: { message: options.error } }
      : { data: options.rows || [], error: null },
  );
  return { db: { from: (table: string) => { calls.push({ operation: 'from', args: [table] }); return builder; } } as any, calls };
}

async function invoke(options: {
  email?: string;
  query?: Record<string, unknown>;
  db?: ReturnType<typeof fakeDb> | null;
} = {}) {
  const { app, routes } = fakeApp();
  const database = options.db === undefined ? fakeDb() : options.db;
  registerPlatformAdminDirectory(
    app,
    vi.fn(),
    vi.fn(),
    () => database?.db || null,
    (email) => email === 'owner@example.test',
  );
  const { res, out } = fakeRes();
  await routes.get('/api/platform-admin/users/search')!({
    user: { id: 'admin-1', email: options.email || 'owner@example.test' },
    query: options.query || {},
  }, res);
  return { out, database };
}

describe('Platform Admin user directory', () => {
  it('denies non-admin accounts before reading profiles', async () => {
    const database = fakeDb();
    const result = await invoke({ email: 'teacher@example.test', query: { q: 'SC-123' }, db: database });
    expect(result.out.status).toBe(403);
    expect(result.out.body.code).toBe('NOT_PLATFORM_ADMIN');
    expect(database.calls).toHaveLength(0);
  });

  it('requires a narrow search term and never returns a whole-directory listing', async () => {
    const database = fakeDb();
    const result = await invoke({ query: { q: 'ab' }, db: database });
    expect(result.out.status).toBe(400);
    expect(result.out.body.code).toBe('QUERY_TOO_SHORT');
    expect(database.calls).toHaveLength(0);
  });

  it('returns only minimal profile fields for an exact School-Connect ID search', async () => {
    const row = { id: 'profile-1', name: 'Riya', email: 'riya@example.test', role: 'student', account_type: 'independent' };
    const database = fakeDb({ rows: [row] });
    const result = await invoke({ query: { q: 'SC-001234' }, db: database });
    expect(result.out.status).toBe(200);
    expect(result.out.body).toMatchObject({ ok: true, rows: [row], limit: 25 });
    expect(database.calls).toContainEqual({ operation: 'from', args: ['profiles'] });
    const selected = database.calls.find((call) => call.operation === 'select')?.args[0] as string;
    expect(selected).toBe('id,name,email,role,account_type,school_connect_id,institution_name,created_at');
    expect(selected).not.toContain('phone');
    expect(database.calls).toContainEqual({ operation: 'or', args: ['id.eq.SC-001234,school_connect_id.eq.SC-001234'] });
    expect(database.calls).toContainEqual({ operation: 'limit', args: [25] });
  });

  it('uses an exact email lookup and rejects malformed filter-like input', async () => {
    const emailDb = fakeDb({ rows: [{ id: 'profile-1', email: 'riya@example.test' }] });
    const emailResult = await invoke({ query: { q: 'riya@example.test' }, db: emailDb });
    expect(emailResult.out.status).toBe(200);
    expect(emailDb.calls).toContainEqual({ operation: 'eq', args: ['email', 'riya@example.test'] });

    const unsafeDb = fakeDb();
    const unsafe = await invoke({ query: { q: 'SC-001234),role.eq.teacher' }, db: unsafeDb });
    expect(unsafe.out.status).toBe(400);
    expect(unsafe.out.body.code).toBe('BAD_QUERY');
    expect(unsafeDb.calls).toHaveLength(0);
  });

  it('reports missing profile schema rather than inventing an empty directory', async () => {
    const database = fakeDb({ error: 'column profiles.school_connect_id does not exist' });
    const result = await invoke({ query: { q: 'SC-123' }, db: database });
    expect(result.out.status).toBe(503);
    expect(result.out.body.code).toBe('MIGRATION_MISSING');
  });
});
