/**
 * POST /api/platform-admin/catalog — the Curriculum & Exams studio's write path.
 *
 * `exam_options` / `class_options` are RLS-writable only by an
 * `institution_admin` profile, while the platform owner is identified by EMAIL
 * (PLATFORM_ADMIN_EMAILS). Without this route the owner's "Add Exam" was
 * refused by RLS while the UI still showed a success toast — the exam never
 * appeared. These tests pin the invariants that make the button honest:
 *
 *   1. the capability is re-checked SERVER-side (email OR institution_admin);
 *   2. the row carries a shared id (`iit_jam`), so Remove can find it again;
 *   3. a legacy schema without the optional `name` column still saves;
 *   4. bad input is rejected with 400, never written.
 */
import { describe, expect, it, vi } from 'vitest';
import { registerPlatformContent } from '../platformContent';

type Handler = (req: any, res: any) => unknown;

function fakeApp() {
  const routes = new Map<string, Handler>();
  const register = (verb: string) => (p: string, ..._mw: unknown[]) => {
    routes.set(`${verb} ${p}`, _mw[_mw.length - 1] as Handler);
  };
  return {
    app: { get: register('GET'), post: register('POST'), put: register('PUT'), delete: register('DELETE') } as any,
    routes,
  };
}

function fakeRes() {
  const out: { status: number; body: any } = { status: 200, body: null };
  const res: any = {
    status: (s: number) => { out.status = s; return res; },
    json: (b: any) => { out.body = b; return res; },
  };
  return { res, out };
}

/**
 * Minimal PostgREST double: select/eq/maybeSingle for the profile lookup and
 * upsert/delete for the catalog write. `missingNameColumn` simulates a project
 * that has not run migration 046 yet (unknown column → 42703).
 */
function fakeDb(opts: { role?: string; missingNameColumn?: boolean } = {}) {
  const writes: { table: string; op: string; payload?: any; id?: string }[] = [];
  const from = (table: string) => {
    const builder: any = {
      select: () => builder,
      eq: (col: string, value: unknown) => { builder._eq = [col, value]; return builder; },
      maybeSingle: () =>
        Promise.resolve({
          data: table === 'profiles' && builder._eq?.[0] === 'id' ? { id: builder._eq[1], role: opts.role } : null,
          error: null,
        }),
      upsert: (payload: any) => {
        writes.push({ table, op: 'upsert', payload });
        if (opts.missingNameColumn && payload && 'name' in payload) {
          return Promise.resolve({
            data: null,
            error: { code: '42703', message: 'column "name" of relation "exam_options" does not exist' },
          });
        }
        return Promise.resolve({ data: null, error: null });
      },
      delete: () => {
        builder._deleting = true;
        return builder;
      },
      then: (resolve: (v: unknown) => void) => {
        if (builder._deleting) {
          writes.push({ table, op: 'delete', id: builder._eq?.[1] as string });
          return resolve({ data: null, error: null });
        }
        return resolve({ data: null, error: null });
      },
    };
    return builder;
  };
  return { db: { from } as any, writes };
}

async function call(
  body: Record<string, unknown>,
  opts: { email?: string; isAdmin?: boolean; role?: string; missingNameColumn?: boolean } = {},
) {
  const { app, routes } = fakeApp();
  const { db, writes } = fakeDb({ role: opts.role, missingNameColumn: opts.missingNameColumn });
  registerPlatformContent(app, vi.fn(), vi.fn(), () => db, () => opts.isAdmin !== false);
  const handler = routes.get('POST /api/platform-admin/catalog')!;
  const { res, out } = fakeRes();
  await handler({ user: { email: opts.email ?? 'owner@example.com', id: 'owner' }, body, query: {}, params: {} }, res);
  return { out, writes };
}

describe('POST /api/platform-admin/catalog — writes', () => {
  it('adds an exam with the shared id and both label columns', async () => {
    const { out, writes } = await call({ kind: 'exam', action: 'add', value: 'IIT  JAM' });
    expect(out.status).toBe(200);
    expect(out.body.ok).toBe(true);
    const write = writes.find((w) => w.table === 'exam_options' && w.op === 'upsert')!;
    // Normalised whitespace + the stable id the client will later delete by.
    expect(write.payload).toEqual({ id: 'iit_jam', label: 'IIT JAM', name: 'IIT JAM' });
  });

  it('adds a class to class_options', async () => {
    const { writes } = await call({ kind: 'class', action: 'add', value: 'Pre-University' });
    expect(writes[0].table).toBe('class_options');
    expect(writes[0].payload.id).toBe('pre_university');
  });

  it('still saves on a project that has not run migration 046 (no `name` column)', async () => {
    const { out, writes } = await call(
      { kind: 'exam', action: 'add', value: 'GATE CSE' },
      { missingNameColumn: true },
    );
    expect(out.body.ok).toBe(true);
    const retry = writes.filter((w) => w.op === 'upsert').at(-1)!;
    expect(retry.payload).toEqual({ id: 'gate_cse', label: 'GATE CSE' });
  });

  it('removes by the same id the add used', async () => {
    const { out, writes } = await call({ kind: 'exam', action: 'remove', value: 'IIT JAM' });
    expect(out.body.ok).toBe(true);
    expect(writes.find((w) => w.op === 'delete')).toMatchObject({ table: 'exam_options', id: 'iit_jam' });
  });
});

describe('POST /api/platform-admin/catalog — the guard rails', () => {
  it('refuses a caller who is neither the platform admin nor an institution admin', async () => {
    const { out, writes } = await call(
      { kind: 'exam', action: 'add', value: 'IIT JAM' },
      { isAdmin: false, role: 'student' },
    );
    expect(out.status).toBe(403);
    expect(out.body.code).toBe('NOT_PLATFORM_ADMIN');
    expect(writes).toHaveLength(0);
  });

  it('refuses an institution admin who is not a configured platform admin', async () => {
    const { out, writes } = await call(
      { kind: 'exam', action: 'add', value: 'IIT JAM' },
      { isAdmin: false, role: 'institution_admin' },
    );
    expect(out.status).toBe(403);
    expect(out.body.code).toBe('NOT_PLATFORM_ADMIN');
    expect(writes).toHaveLength(0);
  });

  it('rejects empty and oversized names without writing', async () => {
    const empty = await call({ kind: 'exam', action: 'add', value: '   ' });
    expect(empty.out.status).toBe(400);
    const huge = await call({ kind: 'exam', action: 'add', value: 'X'.repeat(61) });
    expect(huge.out.status).toBe(400);
    expect(empty.writes).toHaveLength(0);
    expect(huge.writes).toHaveLength(0);
  });

  it('rejects an unknown kind or action', async () => {
    const { out } = await call({ kind: 'subject', action: 'add', value: 'IIT JAM' });
    expect(out.status).toBe(400);
  });
});
