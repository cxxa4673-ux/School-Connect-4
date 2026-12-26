import { describe, expect, it } from 'vitest';
import { registerPlatformFamilyLinks } from '../platformFamilyLinks';

type Row = Record<string, any>;

/** Minimal chainable fake of the supabase-js calls this route uses. */
function fakeDb(opts: { parent?: Row | null; auditError?: boolean; updateRows?: boolean; updateError?: boolean }) {
  const state = { profiles: opts.parent === undefined ? { id: 'p1', role: 'parent', linked_child_ids: ['c1', 'c2'] } : opts.parent, audit: [] as Row[], updates: [] as Row[] };
  const db: any = {
    state,
    from(table: string) {
      const chain: any = {
        _filters: {} as Row,
        select() { return chain; },
        eq(k: string, v: unknown) { chain._filters[k] = v; return chain; },
        maybeSingle: async () => {
          if (table === 'profiles') return { data: state.profiles, error: null };
          return { data: null, error: null };
        },
        insert: async (row: Row) => {
          if (opts.auditError) return { error: { message: 'relation "platform_safety_audit" does not exist' } };
          state.audit.push({ ...row });
          return { error: null };
        },
        update: (patch: Row) => {
          const q: any = {
            eq(k: string, v: unknown) { q._f = { ...(q._f || {}), [k]: v }; return q; },
            select() { return q; },
            maybeSingle: async () => {
              if (table === 'platform_safety_audit') {
                const row = state.audit.find((r) => r.id === q._f.id);
                if (row) Object.assign(row, { outcome: patch.outcome });
                return { data: row ? { id: row.id } : null, error: null };
              }
              if (opts.updateError) return { data: null, error: { message: 'boom' } };
              if (!opts.updateRows) return { data: null, error: null };
              state.updates.push(patch);
              return { data: { id: 'p1' }, error: null };
            },
          };
          // audit finish is awaited directly after .eq(), so make the chain thenable.
          q.then = (resolve: any) => {
            if (table === 'platform_safety_audit') {
              const row = state.audit.find((r) => r.id === q._f?.id);
              if (row) Object.assign(row, { outcome: patch.outcome });
            }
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

function harness(db: any, email: string | undefined = 'admin@example.com') {
  const routes: Record<string, (req: any, res: any) => Promise<any>> = {};
  const app: any = { post: (path: string, _a: any, _l: any, h: any) => { routes[path] = h; } };
  registerPlatformFamilyLinks(app, (_q: any, _s: any, n: any) => n?.(), (_q: any, _s: any, n: any) => n?.(), () => db, (e) => e === 'admin@example.com');
  const handler = routes['/api/platform-admin/family/unlink'];
  return (body: Row, user: Row | undefined = { id: 'admin1', email }) => {
    const res: any = { code: 200, body: null, status(c: number) { res.code = c; return res; }, json(b: any) { res.body = b; return res; } };
    return handler({ body, user }, res).then(() => res);
  };
}

const goodBody = { parentId: 'p1', childId: 'c1', reason: 'Parent requested removal' };

describe('platform admin family unlink', () => {
  it('removes the child from the parent link list and records a succeeded audit row', async () => {
    const db = fakeDb({ updateRows: true });
    const res = await harness(db)(goodBody);
    expect(res.code).toBe(200);
    expect(res.body.ok).toBe(true);
    expect(db.state.updates[0].linked_child_ids).toEqual(['c2']);
    expect(db.state.audit[0]).toMatchObject({ action: 'unlink_child', actor_id: 'admin1', entity_id: 'p1:c1', outcome: 'succeeded' });
  });

  it('refuses non-admins before touching the database', async () => {
    const db = fakeDb({ updateRows: true });
    const res = await harness(db)(goodBody, { id: 'x', email: 'someone@example.com' });
    expect(res.code).toBe(403);
    expect(db.state.audit).toHaveLength(0);
  });

  it('rejects a child that is not linked, without writing', async () => {
    const db = fakeDb({ updateRows: true });
    const res = await harness(db)({ ...goodBody, childId: 'zzz' });
    expect(res.code).toBe(409);
    expect(res.body.code).toBe('LINK_NOT_FOUND');
    expect(db.state.audit).toHaveLength(0);
    expect(db.state.updates).toHaveLength(0);
  });

  it('makes no change when the audit row cannot be written', async () => {
    const db = fakeDb({ updateRows: true, auditError: true });
    const res = await harness(db)(goodBody);
    expect(res.code).toBe(503);
    expect(res.body.code).toBe('MIGRATION_MISSING');
    expect(db.state.updates).toHaveLength(0);
  });

  it('reports a conflict when the list changed during the update', async () => {
    const db = fakeDb({ updateRows: false });
    const res = await harness(db)(goodBody);
    expect(res.code).toBe(409);
    expect(res.body.code).toBe('LINK_CHANGED');
    expect(db.state.audit[0].outcome).toBe('conflict');
  });

  it('validates the body', async () => {
    const db = fakeDb({ updateRows: true });
    const res = await harness(db)({ parentId: 'p1', childId: 'p1', reason: 'ok' });
    expect(res.code).toBe(400);
  });
});
