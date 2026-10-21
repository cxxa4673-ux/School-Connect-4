/**
 * Deployments that have not run the new migrations yet.
 *
 * The operator's plan is to run every migration from this branch in one paste
 * at the end. Until then the deployed code is newer than the database, which is
 * the normal (and usually fine) direction — but two things must not break:
 *
 *   • an upload on a Supabase-backed deployment, because the ledger row now
 *     carries a `provider` column that older schemas do not have;
 *   • a B2-backed upload, which genuinely cannot work without that column and
 *     must say so BEFORE the browser spends minutes uploading a 60 MB book.
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import express from 'express';
import http from 'node:http';
import { registerStorageUpload } from '../storageUpload';
import type { StorageProvider } from '../storageProvider';

const makeProvider = (kind: 'supabase' | 'b2'): StorageProvider => ({
  kind,
  bucket: 'uploads',
  maxLinkTtlSeconds: 7 * 24 * 3600,
  presignPut: async () => ({ url: 'https://put.example/x' }),
  head: async () => ({ size: 2 * 1024 * 1024, mimetype: 'application/pdf' }),
  signGet: async (path) => `https://get.example/${path}`,
  remove: async () => undefined,
});

interface Options {
  kind: 'supabase' | 'b2';
  /** Migration 20261021170000 applied? */
  hasProviderColumn: boolean;
}

function fakeSupabase(opts: Options) {
  const calls = { upserts: [] as Record<string, unknown>[] };
  const storageObjects = () => {
    const builder: any = {
      select: () => builder,
      eq: () => builder,
      in: () => builder,
      limit: () => builder,
      order: () => builder,
      maybeSingle: () => Promise.resolve({ data: null, error: null }),
      upsert: (payload: Record<string, unknown>) => {
        calls.upserts.push(payload);
        const hasProvider = Object.prototype.hasOwnProperty.call(payload, 'provider');
        if (hasProvider && !opts.hasProviderColumn) {
          return Promise.resolve({
            data: null,
            error: { message: "Could not find the 'provider' column of 'storage_objects'" },
          });
        }
        return Promise.resolve({ data: null, error: null });
      },
      // Any SELECT that is awaited: PostgREST refuses `select=provider` on a
      // table without that column, which is the signal the route probes for.
      then: (resolve: (value: unknown) => void) =>
        resolve(
          opts.hasProviderColumn
            ? { data: [{ provider: 'supabase' }], error: null }
            : {
                data: null,
                error: { message: "column storage_objects.provider does not exist" },
              },
        ),
    };
    return builder;
  };

  const from = (table: string) => {
    if (table === 'profiles') {
      return {
        select: () => ({
          eq: () => ({
            maybeSingle: () =>
              Promise.resolve({ data: { storage_plan: null, institution_id: null }, error: null }),
          }),
        }),
      };
    }
    if (table === 'storage_objects') return storageObjects();
    throw new Error(`unexpected table ${table}`);
  };

  return {
    client: {
      from,
      rpc: () => Promise.resolve({ data: [{ used_bytes: 0, used_files: 0 }], error: null }),
      storage: {
        from: () => ({
          info: () =>
            Promise.resolve({
              data: { size: 2 * 1024 * 1024, mimetype: 'application/pdf' },
              error: null,
            }),
          createSignedUrl: () =>
            Promise.resolve({ data: { signedUrl: 'https://sb/x' }, error: null }),
          remove: () => Promise.resolve({ data: null, error: null }),
        }),
      },
    } as never,
    calls,
  };
}

let server: http.Server | null = null;
let base = '';

async function start(opts: Options) {
  const { client, calls } = fakeSupabase(opts);
  const provider = makeProvider(opts.kind);
  const app = express();
  app.use(express.json());
  registerStorageUpload(app, {
    requireAppAuth: (req, _res, next) => {
      (req as unknown as { user: unknown }).user = { id: 'u1', role: 'teacher' };
      next();
    },
    limiter: (_req, _res, next) => next(),
    getSupabaseRest: () => client,
    bucket: 'uploads',
    provider,
    providers: { supabase: makeProvider('supabase'), b2: makeProvider('b2') },
  });
  await new Promise<void>((resolve) => {
    server = app.listen(0, '127.0.0.1', () => {
      const address = server?.address() as { port: number };
      base = `http://127.0.0.1:${address.port}`;
      resolve();
    });
  });
  return calls;
}

const post = async (path: string, body: unknown) => {
  const res = await fetch(`${base}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  return { status: res.status, body: (await res.json()) as Record<string, any> };
};

const presignBody = { filename: 'notes.pdf', mimetype: 'application/pdf', size: 2 * 1024 * 1024 };

beforeEach(() => {
  server = null;
  base = '';
});

afterEach(async () => {
  if (server) await new Promise<void>((resolve) => server?.close(() => resolve()));
});

describe('Supabase deployment, migration not run yet', () => {
  it('still completes an upload by writing the legacy row shape', async () => {
    const calls = await start({ kind: 'supabase', hasProviderColumn: false });
    const { status } = await post('/api/uploads/complete', {
      path: 'u1/material/notes.pdf',
      scope: 'material',
    });

    expect(status).toBe(201);
    // First attempt carried `provider` and was rejected; the retry dropped it.
    expect(calls.upserts).toHaveLength(2);
    expect(calls.upserts[0]).toHaveProperty('provider');
    expect(calls.upserts[1]).not.toHaveProperty('provider');
  });

  it('needs no probe at presign time', async () => {
    await start({ kind: 'supabase', hasProviderColumn: false });
    const { status } = await post('/api/uploads/presign', presignBody);
    expect(status).toBe(200);
  });
});

describe('B2 deployment, migration not run yet', () => {
  it('refuses at presign, before any bytes are uploaded', async () => {
    await start({ kind: 'b2', hasProviderColumn: false });
    const { status, body } = await post('/api/uploads/presign', presignBody);

    expect(status).toBe(503);
    expect(body.code).toBe('MIGRATION_MISSING');
    expect(body.message).toMatch(/20261021170000/);
  });

  it('works once the column exists', async () => {
    const calls = await start({ kind: 'b2', hasProviderColumn: true });
    const presign = await post('/api/uploads/presign', presignBody);
    expect(presign.status).toBe(200);

    const done = await post('/api/uploads/complete', {
      path: 'u1/material/notes.pdf',
      scope: 'material',
    });
    expect(done.status).toBe(201);
    expect(calls.upserts[0]).toMatchObject({ provider: 'b2' });
  });
});
