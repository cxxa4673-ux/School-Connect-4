import { describe, expect, it, vi } from 'vitest';
import { registerPlatformAccountStatus } from '../platformAccountStatus';

type Row = Record<string, any>;

/**
 * Fake service-role client: profiles + platform_safety_audit (chainable,
 * thenable audit finish like the family-links fake) and auth.admin with
 * getUserById / updateUserById / signOut spies.
 */
function fakeDb(opts: {
  profile?: Row | null;
  authUser?: Row | null;
  auditError?: boolean;
  updateError?: boolean;
} = {}) {
  const state = {
    profile: opts.profile === undefined ? { id: 'u1', email: 'riya@example.test', role: 'student' } : opts.profile,
    authUser: opts.authUser === undefined ? { id: 'u1', email: 'riya@example.test', banned_until: '', user_metadata: { theme: 'dark' } } : opts.authUser,
    audit: [] as Row[],
    updates: [] as { id: string; patch: Row }[],
    signOuts: [] as unknown[],
  };
  const db: any = {
    state,
    auth: {
      admin: {
        getUserById: vi.fn(async () => ({ data: { user: state.authUser }, error: null })),
        updateUserById: vi.fn(async (id: string, patch: Row) => {
          state.updates.push({ id, patch });
          if (opts.updateError) return { data: null, error: { message: 'goTrue unavailable' } };
          if (state.authUser) {
            state.authUser = { ...state.authUser, banned_until: patch.ban_duration === 'none' ? '' : '2999-01-01', user_metadata: patch.user_metadata };
          }
          return { data: { user: state.authUser }, error: null };
        }),
        signOut: vi.fn(async (...args: unknown[]) => { state.signOuts.push(args); return { error: null }; }),
      },
    },
    from(table: string) {
      const chain: any = {
        select() { return chain; },
        eq() { return chain; },
        maybeSingle: async () => {
          if (table === 'profiles') return { data: state.profile, error: null };
          return { data: null, error: null };
        },
        insert: async (row: Row) => {
          if (opts.auditError) return { error: { message: 'relation "platform_safety_audit" does not exist' } };
          state.audit.push({ ...row });
          return { error: null };
        },
        update: (patch: Row) => {
          const q: any = {
            eq(_k: string, v: unknown) { q._f = { id: v }; return q; },
            select() { return q; },
            maybeSingle: async () => ({ data: { id: q._f?.id }, error: null }),
          };
          q.then = (resolve: any) => {
            const row = state.audit.find((r) => r.id === q._f?.id);
            if (row) Object.assign(row, { outcome: patch.outcome });
            resolve({ error: null });
          };
          return q;
        },
      };
      return chain;
    },
  };
  return db;
}

function harness(db: any) {
  const routes: Record<string, (req: any, res: any) => Promise<any>> = {};
  const app: any = {
    post: (path: string, _a: any, _l: any, h: any) => { routes[path] = h; },
  };
  registerPlatformAccountStatus(app, (_q: any, _s: any, n: any) => n?.(), (_q: any, _s: any, n: any) => n?.(), () => db, (e) => e === 'admin@example.com');
  const call = (path: string) => (body: Row, user: Row | undefined = { id: 'admin1', email: 'admin@example.com' }) => {
    const res: any = { code: 200, body: null, status(c: number) { res.code = c; return res; }, json(b: any) { res.body = b; return res; } };
    return routes[path]({ body, user }, res).then(() => res);
  };
  return { suspend: call('/api/platform-admin/users/suspend'), restore: call('/api/platform-admin/users/restore') };
}

const SUSPEND = '/api/platform-admin/users/suspend';
const good = { userId: 'u1', reason: 'Repeated abuse reports verified' };

describe('platform account suspend/restore', () => {
  it('suspends with an indefinite Auth ban, audit-first, and a metadata hint', async () => {
    const db = fakeDb();
    const res = await harness(db).suspend(good);
    expect(res.code).toBe(200);
    expect(res.body).toMatchObject({ ok: true, suspended: true });
    expect(db.state.updates).toHaveLength(1);
    expect(db.state.updates[0].patch.ban_duration).toBe('876000h');
    expect(db.state.updates[0].patch.user_metadata).toMatchObject({ theme: 'dark', sc_suspended: true, sc_suspended_reason: 'Repeated abuse reports verified' });
    expect(db.state.audit[0]).toMatchObject({ action: 'suspend_user', actor_id: 'admin1', entity_id: 'u1', outcome: 'succeeded' });
    // No session-kill call: admin.signOut takes a JWT, not a user id — the
    // ban itself is the enforcement, so nothing may call it with userId.
    expect(db.state.signOuts).toHaveLength(0);
  });

  it('honours a timed duration', async () => {
    const db = fakeDb();
    const res = await harness(db).suspend({ ...good, durationHours: 48 });
    expect(res.code).toBe(200);
    expect(db.state.updates[0].patch.ban_duration).toBe('48h');
  });

  it('restores a banned account with ban_duration none', async () => {
    const db = fakeDb({ authUser: { id: 'u1', email: 'riya@example.test', banned_until: '2999-01-01T00:00:00Z', user_metadata: { theme: 'dark', sc_suspended: true } } });
    const res = await harness(db).restore({ userId: 'u1', reason: 'Appeal accepted after review' });
    expect(res.code).toBe(200);
    expect(res.body.suspended).toBe(false);
    expect(db.state.updates[0].patch.ban_duration).toBe('none');
    expect(db.state.updates[0].patch.user_metadata).toMatchObject({ theme: 'dark', sc_suspended: false, sc_suspended_reason: null, sc_suspended_at: null });
    expect(db.state.audit[0]).toMatchObject({ action: 'restore_user', outcome: 'succeeded' });
    expect(db.state.signOuts).toHaveLength(0);
  });

  it('refuses non-admins before touching the database or auth admin', async () => {
    const db = fakeDb();
    const res = await harness(db).suspend(good, { id: 'x', email: 'teacher@example.com' });
    expect(res.code).toBe(403);
    expect(db.state.audit).toHaveLength(0);
    expect(db.auth.admin.updateUserById).not.toHaveBeenCalled();
  });

  it('validates reason, duration, and self-suspension', async () => {
    const db = fakeDb();
    const h = harness(db);
    expect((await h.suspend({ userId: 'u1', reason: 'ok' })).code).toBe(400);
    expect((await h.suspend({ ...good, durationHours: 0 })).code).toBe(400);
    expect((await h.suspend({ ...good, durationHours: 999999 })).code).toBe(400);
    expect((await h.suspend({ userId: 'admin1', reason: 'testing myself hard' })).code).toBe(400);
    expect(db.state.audit).toHaveLength(0);
  });

  it('refuses to suspend another Platform Admin account', async () => {
    const db = fakeDb({
      profile: { id: 'u2', email: 'admin@example.com', role: 'teacher' },
      authUser: { id: 'u2', email: 'admin@example.com', banned_until: '', user_metadata: {} },
    });
    const res = await harness(db).suspend({ userId: 'u2', reason: 'Trying to ban an admin' });
    expect(res.code).toBe(403);
    expect(res.body.code).toBe('CANNOT_SUSPEND_ADMIN');
    expect(db.auth.admin.updateUserById).not.toHaveBeenCalled();
  });

  it('makes NO ban change when the audit row cannot be written', async () => {
    const db = fakeDb({ auditError: true });
    const res = await harness(db).suspend(good);
    expect(res.code).toBe(503);
    expect(res.body.code).toBe('MIGRATION_MISSING');
    expect(db.auth.admin.updateUserById).not.toHaveBeenCalled();
  });

  it('reports failure (and audits it) when the Auth ban call fails', async () => {
    const db = fakeDb({ updateError: true });
    const res = await harness(db).suspend(good);
    expect(res.code).toBe(500);
    expect(db.state.audit[0].outcome).toBe('failed');
  });

  it('409s on double-suspend and on restoring an active account', async () => {
    const banned = fakeDb({ authUser: { id: 'u1', email: 'riya@example.test', banned_until: '2999-01-01T00:00:00Z', user_metadata: {} } });
    expect((await harness(banned).suspend(good)).body.code).toBe('ALREADY_SUSPENDED');
    const active = fakeDb();
    expect((await harness(active).restore({ userId: 'u1', reason: 'Please restore this account' })).body.code).toBe('NOT_SUSPENDED');
  });

  it('404s for an unknown profile without calling the auth admin update', async () => {
    const db = fakeDb({ profile: null });
    const res = await harness(db).suspend(good);
    expect(res.code).toBe(404);
    expect(db.auth.admin.updateUserById).not.toHaveBeenCalled();
  });
});
