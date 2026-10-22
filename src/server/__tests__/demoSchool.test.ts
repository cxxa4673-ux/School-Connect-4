import { describe, expect, it, vi } from 'vitest';
import {
  DEMO_DELETE_ORDER,
  DEMO_SEED_CHUNK,
  DEMO_SEED_WAVES,
  demoAccessEmails,
  demoStorageReady,
  hasDemoAccess,
  isDemoAccessEmail,
  isDemoExemptPath,
  isMissingSchemaObject,
  parseEmailList,
  profileRow,
  registerDemoSchool,
  seedDemoDataset,
  seedDemoStep,
} from '../demoSchool';
import { buildDemoSchool } from '../../lib/demoSchool';

/**
 * The demo's safety argument is short: **the server decides**. These tests pin
 * the four places that matters —
 *
 *   1. the env allowlist parses like a human wrote it,
 *   2. a caller without access gets 403 from EVERY write route,
 *   3. a partial load is recorded (and still removable), never silent,
 *   4. the lens never touches the demo routes or the platform console.
 */

type Handler = (req: any, res: any) => unknown;

function fakeApp() {
  const routes = new Map<string, Handler>();
  const register = (verb: string) => (path: string, ...middleware: unknown[]) => {
    routes.set(`${verb} ${path}`, middleware[middleware.length - 1] as Handler);
  };
  return {
    app: { get: register('GET'), post: register('POST'), put: register('PUT'), delete: register('DELETE') } as any,
    routes,
  };
}

function fakeRes() {
  const out: { status: number; body: any } = { status: 200, body: null };
  const res: any = {
    status: (status: number) => {
      out.status = status;
      return res;
    },
    json: (body: any) => {
      out.body = body;
      return res;
    },
  };
  return { res, out };
}

/** Supabase-shaped fake. Filtering is real, so a scoping bug cannot pass. */
function fakeDb(seed: Record<string, Record<string, unknown>[]> = {}) {
  const written: Array<{ table: string; rows: Record<string, unknown>[]; conflict?: string }> = [];
  const deleted: Array<{ table: string; filters: Array<{ kind: string; column: string; value: unknown }> }> = [];
  /** How many round trips the code under test asked for (see the budget test). */
  let calls = 0;

  const from = (table: string) => {
    calls += 1;
    const filters: Array<{ kind: string; column: string; value: unknown }> = [];
    let payload: Record<string, unknown>[] = [];
    let conflict: string | undefined;
    let mode: 'read' | 'write' | 'delete' = 'read';
    // PostgREST: `maybeSingle()` answers ONE object or null — an array here
    // would make "no row" look truthy and hide exactly the bugs these tests
    // exist to catch.
    let one = false;

    const matches = (row: Record<string, unknown>) =>
      filters.every((filter) => {
        if (filter.kind === 'like') {
          const prefix = String(filter.value).replace(/%$/, '');
          return String(row[filter.column] ?? '').startsWith(prefix);
        }
        if (filter.kind === 'in') return (filter.value as unknown[]).includes(row[filter.column]);
        return row[filter.column] === filter.value;
      });

    const builder: any = {
      select: () => builder,
      insert: (input: any) => {
        payload = Array.isArray(input) ? input : [input];
        mode = 'write';
        written.push({ table, rows: payload });
        // Persist like a real database: the seed reads its own ledger back now.
        seed[table] = [...(seed[table] || []), ...payload];
        return Promise.resolve({ data: null, error: null });
      },
      upsert: (input: any, options?: { onConflict?: string }) => {
        payload = Array.isArray(input) ? input : [input];
        conflict = options?.onConflict;
        mode = 'write';
        written.push({ table, rows: payload, conflict });
        const byId = new Map((seed[table] || []).map((row) => [String(row.id), row]));
        for (const row of payload) byId.set(String(row.id), row);
        seed[table] = [...byId.values()];
        return Promise.resolve({ data: null, error: null });
      },
      update: (patch: Record<string, unknown>) => {
        seed[table] = (seed[table] || []).map((row) =>
          filters.every((filter) => row[filter.column] === filter.value) ? { ...row, ...patch } : row
        );
        mode = 'write';
        return builder;
      },
      delete: () => {
        mode = 'delete';
        return builder;
      },
      eq: (column: string, value: unknown) => {
        filters.push({ kind: 'eq', column, value });
        return builder;
      },
      like: (column: string, value: unknown) => {
        filters.push({ kind: 'like', column, value });
        return builder;
      },
      in: (column: string, value: unknown[]) => {
        filters.push({ kind: 'in', column, value });
        return builder;
      },
      order: () => builder,
      limit: () => builder,
      single: () => {
        one = true;
        return builder;
      },
      maybeSingle: () => {
        one = true;
        return builder;
      },
      then: (resolve: (value: unknown) => unknown) => {
        if (mode === 'delete') {
          deleted.push({ table, filters: [...filters] });
          return resolve({ data: [], error: null });
        }
        if (mode === 'write') return resolve({ data: null, error: null });
        const rows = (seed[table] || []).filter(matches);
        return resolve({ data: one ? rows[0] ?? null : rows, error: null });
      },
    };
    return builder;
  };

  return { db: { from } as any, written, deleted, seed, fromCalls: () => calls };
}

const envWith = (values: Record<string, string>) => (name: string) => values[name] || '';
const passAuth = ((req: any, _res: any, next: any) => {
  req.user = { id: 'real-user', email: 'owner@example.com' };
  next();
}) as any;

describe('access parsing', () => {
  it('accepts the separators a person actually types', () => {
    expect(parseEmailList(' A@x.com, b@x.com\nc@x.com; d@x.com ')).toEqual([
      'a@x.com', 'b@x.com', 'c@x.com', 'd@x.com',
    ]);
  });

  it('drops entries that are not addresses', () => {
    expect(parseEmailList('nonsense, a@x.com')).toEqual(['a@x.com']);
  });

  it('reads both env spellings, and nothing means nobody', () => {
    expect(demoAccessEmails(envWith({ DEMO_ACCESS_EMAILS: 'a@x.com,b@x.com' }))).toEqual(['a@x.com', 'b@x.com']);
    expect(demoAccessEmails(envWith({ DEMO_ACCESS_EMAIL: 'c@x.com' }))).toEqual(['c@x.com']);
    expect(demoAccessEmails(envWith({}))).toEqual([]);
  });

  it('matches case-insensitively and refuses everything when unset', () => {
    const env = envWith({ DEMO_ACCESS_EMAILS: 'Owner@Example.com' });
    expect(isDemoAccessEmail('owner@example.com', env)).toBe(true);
    expect(isDemoAccessEmail(' someone@example.com ', env)).toBe(false);
    expect(isDemoAccessEmail('owner@example.com', envWith({}))).toBe(false);
  });
});

describe('demo access sources', () => {
  it('lets the PLATFORM ADMIN demo the product without any other setup', async () => {
    // Same Gmail, both capabilities: the admin console and a demo school. The
    // server already trusts this email for the console, and the owner can grant
    // themselves demo access through the API, so this adds no new power.
    expect(await hasDemoAccess(null, 'owner@example.com', envWith({}), () => true)).toBe(true);
  });

  it('still refuses a plain account with no env entry, grant or admin email', async () => {
    const { db } = fakeDb({ demo_access_grants: [] });
    expect(await hasDemoAccess(db, 'nobody@example.com', envWith({}), () => false)).toBe(false);
  });

  it('honours an in-app grant for a non-admin account', async () => {
    const { db } = fakeDb({ demo_access_grants: [{ email: 'sales@example.com' }] });
    expect(await hasDemoAccess(db, 'sales@example.com', envWith({}), () => false)).toBe(true);
  });
});

describe('the lens never touches certain paths', () => {
  it('leaves the demo routes and the platform console alone', () => {
    expect(isDemoExemptPath('/api/demo/status')).toBe(true);
    expect(isDemoExemptPath('/api/demo/persona?lens=student')).toBe(true);
    expect(isDemoExemptPath('/api/platform-admin/status')).toBe(true);
    expect(isDemoExemptPath('/api/learner/classroom')).toBe(false);
    expect(isDemoExemptPath('/api/teacher/classroom')).toBe(false);
  });
});

describe('profileRow', () => {
  it('writes exactly the columns profiles has', () => {
    const school = buildDemoSchool({ ownerId: 'owner', today: '2026-10-22' });
    const row = profileRow(school.personas.student);
    expect(row).toMatchObject({
      id: school.personas.student.id,
      role: 'student',
      account_type: 'institution',
      institution_id: school.institutionCode,
      school_connect_id: school.personas.student.schoolConnectId,
    });
    expect(row).not.toHaveProperty('schoolConnectId');
  });
});

describe('POST /api/demo/seed', () => {
  it('refuses an account the server has not allowed', async () => {
    const { app, routes } = fakeApp();
    const { db } = fakeDb();
    registerDemoSchool(app, {
      getDb: () => db,
      isPlatformAdminEmail: () => false,
      requireAuth: passAuth,
      limiter: ((_req: any, _res: any, next: any) => next()) as any,
      env: envWith({}),
    });
    const handler = routes.get('POST /api/demo/seed')!;
    const { res, out } = fakeRes();
    await handler({ user: { id: 'real-user', email: 'owner@example.com' }, body: {}, headers: {} }, res);
    expect(out.status).toBe(403);
    expect(out.body.code).toBe('DEMO_NOT_ALLOWED');
  });

  it('has nothing to write without a backend, and says so', async () => {
    const { app, routes } = fakeApp();
    registerDemoSchool(app, {
      getDb: () => null,
      isPlatformAdminEmail: () => false,
      requireAuth: passAuth,
      limiter: ((_req: any, _res: any, next: any) => next()) as any,
      env: envWith({ DEMO_ACCESS_EMAILS: 'owner@example.com' }),
    });
    const handler = routes.get('POST /api/demo/seed')!;
    const { res, out } = fakeRes();
    await handler({ user: { id: 'real-user', email: 'owner@example.com' }, body: {}, headers: {} }, res);
    expect(out.status).toBe(503);
    expect(out.body.code).toBe('BACKEND_NOT_CONFIGURED');
  });
});

describe('GET /api/demo/status', () => {
  it('reports no capability for an account that has none', async () => {
    const { app, routes } = fakeApp();
    const { db } = fakeDb();
    registerDemoSchool(app, {
      getDb: () => db,
      isPlatformAdminEmail: () => false,
      requireAuth: passAuth,
      limiter: ((_req: any, _res: any, next: any) => next()) as any,
      env: envWith({}),
    });
    const handler = routes.get('GET /api/demo/status')!;
    const { res, out } = fakeRes();
    await handler({ user: { id: 'real-user', email: 'owner@example.com' }, headers: {} }, res);
    expect(out.body).toMatchObject({ ok: true, canUseDemo: false, dataset: null });
  });
});

describe('DELETE /api/demo', () => {
  it('is a no-op success when nothing was ever loaded', async () => {
    const { app, routes } = fakeApp();
    const { db } = fakeDb();
    registerDemoSchool(app, {
      getDb: () => db,
      isPlatformAdminEmail: () => false,
      requireAuth: passAuth,
      limiter: ((_req: any, _res: any, next: any) => next()) as any,
      env: envWith({}),
    });
    const handler = routes.get('DELETE /api/demo')!;
    const { res, out } = fakeRes();
    await handler({ user: { id: 'real-user', email: 'owner@example.com' }, headers: {} }, res);
    expect(out.body).toMatchObject({ ok: true, alreadyGone: true });
  });
});

describe('seedDemoDataset', () => {
  it('writes every stage, then records the ledger row', async () => {
    const { db, written } = fakeDb();
    const result = await seedDemoDataset(db, 'owner-1', 'Test Public School');

    expect(result.failures).toEqual([]);
    const tables = written.map((entry) => entry.table);
    expect(tables).toContain('profiles');
    expect(tables).toContain('institution_profile');
    expect(tables).toContain('institution_timetable_slots');
    expect(tables).toContain('teacher_attendance');
    expect(tables).toContain('demo_datasets');

    // Every row belongs to the removable prefix.
    const prefix = result.datasetId.replace(/_dataset$/, '');
    const profileRows = written.filter((entry) => entry.table === 'profiles').flatMap((entry) => entry.rows);
    for (const row of profileRows) expect(String(row.id).startsWith(`${prefix}_`)).toBe(true);

    // PostgREST caps a request; the seed must chunk.
    const attendanceWrites = written.filter((entry) => entry.table === 'teacher_attendance');
    expect(attendanceWrites.length).toBeGreaterThan(1);
    for (const entry of attendanceWrites) expect(entry.rows.length).toBeLessThanOrEqual(DEMO_SEED_CHUNK);
  });

  it('records a failed stage instead of losing the whole school', async () => {
    const { db } = fakeDb();
    const original = db.from;
    db.from = (table: string) => {
      if (table === 'teacher_attendance') {
        return {
          insert: () => Promise.resolve({ data: null, error: { message: 'relation does not exist' } }),
          delete: () => ({ like: () => ({ select: () => Promise.resolve({ data: null, error: { message: 'missing' } }) }) }),
          select: () => ({ like: () => ({ eq: () => ({ maybeSingle: () => Promise.resolve({ data: null, error: null }) , then: (r: any) => r({ data: null, error: null }) }) }) }),
        } as any;
      }
      return original(table);
    };

    const result = await seedDemoDataset(db, 'owner-2', '');
    expect(result.failures.map((failure) => failure.stage)).toContain('attendance');
    // The rest still loaded — a demo missing its register beats no demo at all.
    expect(result.stages.profiles).toBeGreaterThan(0);
  });
});

describe('the delete pass', () => {
  it('removes children before their parents', () => {
    const order = DEMO_DELETE_ORDER.map((entry) => entry.table);
    expect(order.indexOf('chat_messages')).toBeLessThan(order.indexOf('chat_channels'));
    expect(order.indexOf('teacher_assignment_marks')).toBeLessThan(order.indexOf('teacher_assignments'));
    expect(order.indexOf('teacher_assignment_submissions')).toBeLessThan(order.indexOf('teacher_assignments'));
    expect(order.indexOf('profiles')).toBeGreaterThan(order.indexOf('institution_profile'));
    expect(order).toContain('institution_timetable_slots');
  });

  it('deletes by id prefix, never by institution name', () => {
    // A LIKE 'demo_xxxx_%' is the whole safety argument: it cannot match a real
    // row, whose id is a uid or generated text.
    const school = buildDemoSchool({ ownerId: 'owner', today: '2026-10-22' });
    const prefix = school.datasetId.replace(/_dataset$/, '');
    expect(prefix).toMatch(/^demo_[0-9a-f]{8}$/);
    for (const entry of DEMO_DELETE_ORDER) expect(entry.column).toBe('id');
  });
});

describe('platform-admin demo grants', () => {
  it('refuses a caller who is not the platform admin', async () => {
    const { app, routes } = fakeApp();
    const { db } = fakeDb();
    registerDemoSchool(app, {
      getDb: () => db,
      isPlatformAdminEmail: () => false,
      requireAuth: passAuth,
      limiter: ((_req: any, _res: any, next: any) => next()) as any,
      env: envWith({}),
    });
    const handler = routes.get('GET /api/platform-admin/demo-access')!;
    const { res, out } = fakeRes();
    await handler({ user: { id: 'real-user', email: 'owner@example.com' }, headers: {} }, res);
    expect(out.status).toBe(403);
    expect(out.body.code).toBe('NOT_PLATFORM_ADMIN');
  });

  it('lists the env allowlist alongside in-app grants for the owner', async () => {
    const { app, routes } = fakeApp();
    const { db } = fakeDb({ demo_access_grants: [{ email: 'friend@example.com', granted_by: 'owner@example.com' }] });
    registerDemoSchool(app, {
      getDb: () => db,
      isPlatformAdminEmail: () => true,
      requireAuth: passAuth,
      limiter: ((_req: any, _res: any, next: any) => next()) as any,
      env: envWith({ DEMO_ACCESS_EMAILS: 'owner@example.com' }),
    });
    const handler = routes.get('GET /api/platform-admin/demo-access')!;
    const { res, out } = fakeRes();
    await handler({ user: { id: 'real-user', email: 'owner@example.com' }, headers: {} }, res);
    expect(out.body.envEmails).toEqual(['owner@example.com']);
    expect(out.body.grants).toHaveLength(1);
  });
});

describe('removeDemoDataset', () => {
  it('deletes by prefix and then reports what is left', async () => {
    const { db, deleted } = fakeDb();
    const { removeDemoDataset } = await import('../demoSchool');
    const school = buildDemoSchool({ ownerId: 'owner', today: '2026-10-22' });
    const result = await removeDemoDataset(db, school.datasetId, 'owner');

    const likeFilters = deleted.flatMap((entry) => entry.filters).filter((filter) => filter.kind === 'like');
    expect(likeFilters.length).toBeGreaterThan(0);
    for (const filter of likeFilters) {
      expect(String(filter.value)).toMatch(/^demo_[0-9a-f]{8}_%$/);
    }
    expect(result.leftovers).toEqual({});
    void vi;
  });
});

/**
 * THE BUG BEHIND "button kaam nahi kar raha".
 *
 * Every missing-object guard used to test only `/does not exist/`. PostgREST
 * does not say that for a missing TABLE — it says
 *   PGRST205: Could not find the table 'public.demo_datasets' in the schema cache
 * so `/api/demo/status` answered `canUseDemo: true` with no `migrationMissing`,
 * the card showed a live button, and the click wrote ~5,000 rows before dying at
 * the ledger (the only row that can find them again).
 */
describe('isMissingSchemaObject', () => {
  it('recognises the shapes PostgREST and Postgres actually return', () => {
    expect(isMissingSchemaObject({ code: 'PGRST205', message: 'Could not find the table' })).toBe(true);
    expect(isMissingSchemaObject({ code: 'PGRST204', message: 'Could not find the column' })).toBe(true);
    expect(isMissingSchemaObject({ code: '42P01', message: 'relation missing' })).toBe(true);
    expect(isMissingSchemaObject({ code: '42703', message: 'column missing' })).toBe(true);
    expect(
      isMissingSchemaObject({
        message: "Could not find the table 'public.demo_datasets' in the schema cache",
      })
    ).toBe(true);
    expect(isMissingSchemaObject({ message: 'relation "demo_datasets" does not exist' })).toBe(true);
  });

  it('leaves real failures alone', () => {
    expect(isMissingSchemaObject({ code: '23514', message: 'violates check constraint' })).toBe(false);
    expect(isMissingSchemaObject({ code: '42501', message: 'permission denied' })).toBe(false);
    expect(isMissingSchemaObject(null)).toBe(false);
    expect(isMissingSchemaObject(new Error('timeout'))).toBe(false);
  });
});

describe('demoStorageReady', () => {
  it('passes when both probes answer', async () => {
    const { db } = fakeDb();
    expect(await demoStorageReady(db)).toEqual({ ok: true });
  });

  it('refuses to write a single row when the ledger table is missing', async () => {
    const { db } = fakeDb();
    const original = db.from;
    db.from = (table: string) => {
      if (table === 'demo_datasets') {
        return {
          select: () => ({
            limit: () =>
              Promise.resolve({
                data: null,
                error: { code: 'PGRST205', message: "Could not find the table 'public.demo_datasets' in the schema cache" },
              }),
          }),
        } as any;
      }
      return original(table);
    };
    const ready = await demoStorageReady(db);
    expect(ready.ok).toBe(false);
    if (!ready.ok) expect(ready.message).toMatch(/RUN_PENDING_MIGRATIONS/);
  });

  it('stops the seed before it writes anything', async () => {
    const { db, written } = fakeDb();
    const original = db.from;
    db.from = (table: string) => {
      if (table === 'demo_datasets') {
        return {
          select: () => ({
            limit: () => Promise.resolve({ data: null, error: { code: 'PGRST205', message: 'Could not find the table' } }),
          }),
        } as any;
      }
      return original(table);
    };
    const result = await seedDemoDataset(db, 'owner-x', '');
    expect(result.failures.map((failure) => failure.stage)).toEqual(['ledger']);
    expect(written).toHaveLength(0);
  });
});

describe('POST /api/demo/seed — a school without people is not a school', () => {
  it('rolls the half-seed back and names the failing stage', async () => {
    const { app, routes } = fakeApp();
    const { db, deleted } = fakeDb();
    const original = db.from;
    db.from = (table: string) => {
      const builder = original(table);
      if (table === 'profiles') {
        // 23514 = the designation CHECK. This is exactly what the demo hit.
        builder.upsert = () =>
          Promise.resolve({
            data: null,
            error: { code: '23514', message: 'new row violates check constraint "profiles_institute_designation_check"' },
          });
      }
      return builder;
    };
    registerDemoSchool(app, {
      getDb: () => db,
      isPlatformAdminEmail: () => false,
      requireAuth: passAuth,
      limiter: ((_req: any, _res: any, next: any) => next()) as any,
      env: envWith({ DEMO_ACCESS_EMAILS: 'owner@example.com' }),
    });
    const handler = routes.get('POST /api/demo/seed')!;
    const { res, out } = fakeRes();
    await handler({ user: { id: 'real-user', email: 'owner@example.com' }, body: {}, headers: {} }, res);

    expect(out.status).toBe(503);
    expect(out.body.code).toBe('SEED_SCHEMA_MISMATCH');
    expect(out.body.message).toContain('profiles_institute_designation_check');
    // The dataset row must be gone again, or the account is left with a school
    // it cannot open and a button that never works.
    expect(deleted.some((entry) => entry.table === 'demo_datasets')).toBe(true);
  });
});

/**
 * "Request took too long. Please try again." — the second report.
 *
 * The seed used to issue ~49 requests ONE AFTER ANOTHER (26 in the
 * delete/verify pass, 4 probes, 18 chunked inserts). Each costs 200–600 ms on a
 * serverless function, so the first load crossed the 30 s request deadline and
 * `requestTimeout()` answered 503 while the rows were still being written.
 *
 * These tests pin the two fixes that keep it inside the budget: the work is
 * issued in waves, and a second click does not redo it.
 */
describe('the seed fits inside the request budget', () => {
  it('orders the waves so nothing references a row that does not exist yet', () => {
    const first = DEMO_SEED_WAVES[0];
    const later = DEMO_SEED_WAVES.slice(1).flat();
    // `teacher_assignments` is a real foreign-key parent for both of these.
    expect(later).toContain('marks');
    expect(later).toContain('submissions');
    expect(first).toContain('assignments');
    for (const stage of ['marks', 'submissions']) {
      expect(first.indexOf(stage)).toBe(-1);
    }
  });

  it('every stage appears exactly once across the waves', () => {
    const all = DEMO_SEED_WAVES.flat();
    expect(new Set(all).size).toBe(all.length);
    expect(all).toHaveLength(12);
  });

  it('keeps every SINGLE step small — that is what a deadline can cut', async () => {
    const { db, fromCalls } = fakeDb();
    // One step of the chain (the biggest one, the register) is what a request
    // has to finish. The chain itself is allowed to be many requests; a single
    // request may not be.
    await seedDemoStep(db, 'owner-rt', '', 'prepare');
    const before = fromCalls();
    // The register is the biggest stage in the chain: 2,925 rows.
    await seedDemoStep(db, 'owner-rt', '', 'attendance');
    expect(fromCalls() - before).toBeLessThan(8);
  });

  it('a completed school is answered from the ledger, not rebuilt', async () => {
    const first = fakeDb();
    await seedDemoDataset(first.db, 'owner-twice', 'Test School');
    // The PERSISTED ledger row (prepare writes it, `finish` marks it ready).
    const ledger = (first.seed.demo_datasets || [])[0];
    expect(ledger).toBeTruthy();
    expect((ledger as { stages?: Record<string, number> }).stages?.ready).toBe(1);

    const second = fakeDb({ demo_datasets: [ledger as Record<string, unknown>] });
    const result = await seedDemoDataset(second.db, 'owner-twice', 'Test School');

    expect(result.reused).toBe(true);
    expect(result.failures).toEqual([]);
    // Nothing was written and nothing was deleted — a retry is instant.
    expect(second.written).toHaveLength(0);
    expect(second.deleted).toHaveLength(0);
  });

  it('a half-built school is NOT answered from the ledger', async () => {
    const fake = fakeDb({
      demo_datasets: [
        {
          id: `demo_${'0'.repeat(8)}_dataset`,
          owner_id: 'someone-else',
          failures: [{ stage: 'attendance', message: 'timeout' }],
          stages: { profiles: 349 },
        },
      ],
    });
    const result = await seedDemoDataset(fake.db, 'owner-half', '');
    expect(result.reused).toBeFalsy();
    // It rebuilt: the previous attempt's rows were cleared first.
    expect(fake.deleted.length).toBeGreaterThan(0);
  });
});

describe('POST /api/demo/seed/step', () => {
  it('refuses a step name it does not know', async () => {
    const { app, routes } = fakeApp();
    const { db } = fakeDb();
    registerDemoSchool(app, {
      getDb: () => db,
      isPlatformAdminEmail: () => false,
      requireAuth: passAuth,
      limiter: ((_req: any, _res: any, next: any) => next()) as any,
      env: envWith({ DEMO_ACCESS_EMAILS: 'owner@example.com' }),
    });
    const handler = routes.get('POST /api/demo/seed/step')!;
    const { res, out } = fakeRes();
    await handler({ user: { id: 'real-user', email: 'owner@example.com' }, body: { stage: 'nope' }, headers: {} }, res);
    expect(out.status).toBe(400);
    expect(out.body.code).toBe('UNKNOWN_STAGE');
  });

  it('refuses an account without demo access', async () => {
    const { app, routes } = fakeApp();
    const { db } = fakeDb();
    registerDemoSchool(app, {
      getDb: () => db,
      isPlatformAdminEmail: () => false,
      requireAuth: passAuth,
      limiter: ((_req: any, _res: any, next: any) => next()) as any,
      env: envWith({}),
    });
    const handler = routes.get('POST /api/demo/seed/step')!;
    const { res, out } = fakeRes();
    await handler(
      { user: { id: 'real-user', email: 'owner@example.com' }, body: { stage: 'profiles' }, headers: {} },
      res
    );
    expect(out.status).toBe(403);
    expect(out.body.code).toBe('DEMO_NOT_ALLOWED');
  });

  it('answers 409 when the school has no ledger yet', async () => {
    const { app, routes } = fakeApp();
    const { db } = fakeDb();
    registerDemoSchool(app, {
      getDb: () => db,
      isPlatformAdminEmail: () => false,
      requireAuth: passAuth,
      limiter: ((_req: any, _res: any, next: any) => next()) as any,
      env: envWith({ DEMO_ACCESS_EMAILS: 'owner@example.com' }),
    });
    const handler = routes.get('POST /api/demo/seed/step')!;
    const { res, out } = fakeRes();
    await handler(
      { user: { id: 'real-user', email: 'owner@example.com' }, body: { stage: 'profiles' }, headers: {} },
      res
    );
    expect(out.status).toBe(409);
    expect(out.body.code).toBe('DEMO_NOT_SEEDED');
  });
});
