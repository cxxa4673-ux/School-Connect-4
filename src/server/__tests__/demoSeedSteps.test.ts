/**
 * "fir se whi problam" — the third report.
 *
 * The demo is ~5,000 rows. Sending it as ONE request made the button depend on a
 * single serverless invocation finishing inside its deadline; it did not, at 30 s
 * and again at 55 s, and every cut left a half-written school behind (the ledger
 * existed, `profiles` did not, so every lens answered "does not have that
 * persona" and NOTHING was clickable).
 *
 * These tests pin the shape that fixes it: small steps, each recorded, resumable,
 * and a `profiles` stage that cannot take the whole school down with it.
 */
import { describe, expect, it } from 'vitest';
import {
  DEMO_SEED_SEQUENCE,
  DEMO_SEED_STAGE_NAMES,
  seedDemoDataset,
  seedDemoStep,
} from '../demoSchool';
import { DEMO_SEED_STEPS } from '../../services/demoSchoolService';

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

/** Minimal PostgREST-ish fake with real filtering, like demoSchool.test.ts. */
function fakeDb(seed: Record<string, Record<string, unknown>[]> = {}) {
  const written: Array<{ table: string; rows: Record<string, unknown>[] }> = [];
  const updates: Array<{ table: string; patch: Record<string, unknown> }> = [];
  const from = (table: string) => {
    const filters: Array<[string, unknown]> = [];
    let payload: Record<string, unknown>[] = [];
    let mode: 'read' | 'write' | 'update' | 'delete' = 'read';
    let one = false;
    const rows = () => (seed[table] || []).filter((row) => filters.every(([c, v]) => row[c] === v));
    const builder: any = {
      select: () => builder,
      insert: (input: any) => {
        payload = Array.isArray(input) ? input : [input];
        mode = 'write';
        written.push({ table, rows: payload });
        // Persist, like a real database: the step chain reads the ledger back.
        seed[table] = [...(seed[table] || []), ...payload];
        return Promise.resolve({ data: null, error: null });
      },
      upsert: (input: any) => {
        payload = Array.isArray(input) ? input : [input];
        mode = 'write';
        written.push({ table, rows: payload });
        const byId = new Map((seed[table] || []).map((row) => [String(row.id), row]));
        for (const row of payload) byId.set(String(row.id), row);
        seed[table] = [...byId.values()];
        return Promise.resolve({ data: null, error: null });
      },
      update: (patch: Record<string, unknown>) => {
        updates.push({ table, patch });
        mode = 'update';
        // Apply to the matching rows so `finish` can read what it just wrote.
        seed[table] = (seed[table] || []).map((row) =>
          filters.every(([c, v]) => row[c] === v) ? { ...row, ...patch } : row
        );
        return builder;
      },
      delete: () => {
        mode = 'delete';
        return builder;
      },
      eq: (column: string, value: unknown) => {
        filters.push([column, value]);
        return builder;
      },
      like: () => builder,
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
        if (mode === 'write' || mode === 'update' || mode === 'delete') return resolve({ data: [], error: null });
        const found = rows();
        return resolve({ data: one ? found[0] ?? null : found, error: null });
      },
    };
    return builder;
  };
  return { db: { from } as any, written, updates };
}

describe('the step chain', () => {
  it('the client and the server agree on the exact order', () => {
    expect([...DEMO_SEED_STEPS]).toEqual([...DEMO_SEED_SEQUENCE]);
  });

  it('is prepare → every stage → finish', () => {
    expect(DEMO_SEED_SEQUENCE[0]).toBe('prepare');
    expect(DEMO_SEED_SEQUENCE[DEMO_SEED_SEQUENCE.length - 1]).toBe('finish');
    expect(DEMO_SEED_SEQUENCE.slice(1, -1)).toEqual([...DEMO_SEED_STAGE_NAMES]);
  });

  it('rejects an unknown step instead of writing something random', async () => {
    const { db } = fakeDb();
    const result = await seedDemoStep(db, 'owner', '', 'not-a-stage');
    expect(result.ok).toBe(false);
    expect(result.code).toBe('UNKNOWN_STAGE');
  });

  it('prepare creates the ledger row before any data is written', async () => {
    const { db, written } = fakeDb();
    const result = await seedDemoStep(db, 'owner-prep', '', 'prepare');
    expect(result.ok).toBe(true);
    expect(written.map((entry) => entry.table)).toContain('demo_datasets');
  });

  it('a data stage refuses to write without a ledger row', async () => {
    const { db, written } = fakeDb();
    const result = await seedDemoStep(db, 'owner-noledger', '', 'profiles');
    expect(result.ok).toBe(false);
    expect(result.code).toBe('DEMO_NOT_SEEDED');
    expect(written).toHaveLength(0);
  });

  it('finish refuses to call a half-built school ready', async () => {
    const datasetId = 'demo_00000000_dataset';
    const { db } = fakeDb({
      demo_datasets: [{ id: datasetId, owner_id: 'owner-halfstep', stages: { profiles: 349 }, failures: [] }],
    });
    const result = await seedDemoStep(db, 'owner-halfstep', '', 'finish');
    expect(result.ok).toBe(false);
    expect(result.code).toBe('SEED_INCOMPLETE');
    expect(result.failures.length).toBeGreaterThan(5);
  });

  it('finish marks the school ready when every stage landed', async () => {
    const stages: Record<string, number> = {};
    for (const name of DEMO_SEED_STAGE_NAMES) stages[name] = 10;
    const { db, updates } = fakeDb({
      demo_datasets: [{ id: 'demo_00000000_dataset', owner_id: 'owner-full', stages, failures: [] }],
    });
    const result = await seedDemoStep(db, 'owner-full', '', 'finish');
    expect(result.ok).toBe(true);
    expect(result.ready).toBe(true);
    expect(updates.some((entry) => entry.patch.stages && (entry.patch.stages as any).ready === 1)).toBe(true);
  });
});

describe('a rejected profiles row cannot kill the school', () => {
  it('records the reason instead of only "profiles did not load"', async () => {
    const datasetId = 'demo_00000000_dataset';
    const fake = fakeDb({
      demo_datasets: [{ id: datasetId, owner_id: 'owner-bad', stages: {}, failures: [] }],
    });
    // Every profiles write is rejected by a CHECK constraint.
    const original = fake.db.from;
    fake.db.from = (table: string) => {
      if (table !== 'profiles') return original(table);
      return {
        upsert: () =>
          Promise.resolve({
            data: null,
            error: { code: '23514', message: 'new row violates check constraint "profiles_institute_designation_check"' },
          }),
      } as any;
    };
    const result = await seedDemoStep(fake.db, 'owner-bad', '', 'profiles');
    expect(result.ok).toBe(false);
    expect(result.message).toMatch(/profiles_institute_designation_check|rejected/);
    expect(result.failures[0].stage).toBe('profiles');
  });
});

describe('the single-call path still works (older clients)', () => {
  it('builds the school and reports every stage', async () => {
    const { db } = fakeDb();
    const result = await seedDemoDataset(db, 'owner-single', '');
    expect(result.failures).toEqual([]);
    expect(Object.keys(result.stages).length).toBe(DEMO_SEED_STAGE_NAMES.length);
  });
});
