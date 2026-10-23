/**
 * Whole-bucket headroom.
 *
 * The per-owner quota answers "may THIS teacher store another 40 MB?". It
 * cannot answer "is there room in the bucket at all?" — and on a free Supabase
 * project (1 GB of file storage) that is the limit that actually stops a
 * school. When it is hit, the browser used to get a bare
 * `Upload failed (HTTP 400)` from the storage layer: no owner, no number, no
 * next step.
 *
 * These tests pin the three things that make the guard worth having:
 *   • it refuses BEFORE a signed URL is handed out (no wasted upload),
 *   • it refuses AFTER the fact too (removes the orphan object),
 *   • it is silent when the deployment has not configured a ceiling — a paid
 *     bucket must not start rejecting files because of a default.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import express from 'express';
import http from 'node:http';
import { registerStorageUpload } from '../storageUpload';

const MB = 1024 * 1024;

interface FakeOptions {
  /** Live + retained ledger rows, in bytes. */
  ledgerBytes?: number[];
  /** Size the storage layer reports for an uploaded object. */
  uploadedSize?: number;
  bucketLimitBytes?: number;
  /** Existing row with this sha256 — the upload is a dedupe hit, 0 new bytes. */
  dedupePath?: string;
}

function fakeSupabase(opts: FakeOptions) {
  const calls = {
    signedUploads: [] as string[],
    removed: [] as string[],
    statusFilters: [] as string[][],
  };

  const ledgerRows = (opts.ledgerBytes ?? []).map((bytes) => ({ bytes }));

  const storage = {
    from: () => ({
      createSignedUploadUrl: (path: string) => {
        calls.signedUploads.push(path);
        return Promise.resolve({
          data: { signedUrl: `https://storage.example/put/${path}`, token: 'tok' },
          error: null,
        });
      },
      createSignedUrl: (path: string) =>
        Promise.resolve({ data: { signedUrl: `https://storage.example/get/${path}` }, error: null }),
      info: () =>
        Promise.resolve({
          data: { size: opts.uploadedSize ?? 0, mimetype: 'application/pdf' },
          error: null,
        }),
      remove: (paths: string[]) => {
        calls.removed.push(...paths);
        return Promise.resolve({ data: null, error: null });
      },
    }),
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
    if (table === 'storage_objects') {
      const builder: Record<string, unknown> = {
        select: () => builder,
        maybeSingle: () =>
          Promise.resolve({
            data: opts.dedupePath
              ? { object_path: opts.dedupePath, bytes: 40 * MB, mimetype: 'application/pdf' }
              : null,
            error: null,
          }),
        in: (column: string, values: string[]) => {
          if (column === 'status') calls.statusFilters.push(values);
          return builder;
        },
        eq: () => builder,
        limit: () => builder,
        upsert: () => Promise.resolve({ data: null, error: null }),
        then: (resolve: (value: unknown) => void) =>
          resolve({ data: ledgerRows, error: null }),
      };
      return builder;
    }
    throw new Error(`unexpected table ${table}`);
  };

  return {
    client: {
      from,
      rpc: () => Promise.resolve({ data: [{ used_bytes: 0, used_files: 0 }], error: null }),
      storage,
    } as never,
    calls,
  };
}

let server: http.Server | null = null;
let base = '';

async function start(opts: FakeOptions) {
  const { client, calls } = fakeSupabase(opts);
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
    bucketLimitBytes: opts.bucketLimitBytes,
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

const presignBody = (size: number) => ({
  filename: 'physics-notes.pdf',
  mimetype: 'application/pdf',
  size,
  scope: 'material',
});

beforeEach(() => {
  server = null;
  base = '';
});

afterEach(async () => {
  if (server) await new Promise<void>((resolve) => server?.close(() => resolve()));
  vi.restoreAllMocks();
});

describe('POST /api/uploads/presign — bucket headroom', () => {
  it('refuses before handing out a signed URL when the bucket is nearly full', async () => {
    const calls = await start({ bucketLimitBytes: 100 * MB, ledgerBytes: [90 * MB] });
    const { status, body } = await post('/api/uploads/presign', presignBody(20 * MB));

    expect(status).toBe(413);
    expect(body.code).toBe('BUCKET_FULL');
    expect(body.bucket.remainingBytes).toBe(10 * MB);
    expect(body.message).toMatch(/90 MB of 100 MB/);
    // The important half: nothing was uploaded.
    expect(calls.signedUploads).toHaveLength(0);
  });

  it('counts retained (sold) rows as occupying the bucket', async () => {
    const calls = await start({ bucketLimitBytes: 100 * MB, ledgerBytes: [60 * MB] });
    await post('/api/uploads/presign', presignBody(1 * MB));
    expect(calls.statusFilters).toContainEqual(['live', 'retained']);
  });

  it('allows an upload that still fits', async () => {
    const calls = await start({ bucketLimitBytes: 100 * MB, ledgerBytes: [50 * MB] });
    const { status, body } = await post('/api/uploads/presign', presignBody(20 * MB));

    expect(status).toBe(200);
    expect(body.ok).toBe(true);
    expect(body.uploadUrl).toMatch(/^https:\/\/storage\.example\/put\//);
    expect(calls.signedUploads).toHaveLength(1);
  });

  it('still allows a dedupe hit when the bucket is full (nothing new is stored)', async () => {
    const calls = await start({
      bucketLimitBytes: 100 * MB,
      ledgerBytes: [99 * MB],
      dedupePath: 'u1/material/already-there.pdf',
    });
    const { status, body } = await post('/api/uploads/presign', {
      // Under the free plan's 25 MB per-file cap, so the owner check passes and
      // the dedupe path is actually the one under test.
      ...presignBody(10 * MB),
      sha256: 'a'.repeat(64),
    });

    expect(status).toBe(200);
    expect(body.reused).toBe(true);
    // No new upload URL, and therefore no new bytes.
    expect(calls.signedUploads).toHaveLength(0);
  });

  it('never caps anything when no ceiling is configured (paid bucket)', async () => {
    const calls = await start({ ledgerBytes: [900 * MB] });
    const { status, body } = await post('/api/uploads/presign', presignBody(20 * MB));

    expect(status).toBe(200);
    expect(body.ok).toBe(true);
    expect(calls.signedUploads).toHaveLength(1);
    // No ledger scan at all when there is no ceiling to compare against.
    expect(calls.statusFilters).toHaveLength(0);
  });
});

describe('POST /api/uploads/complete — the bucket filled mid-upload', () => {
  it('removes the object instead of recording a file that does not fit', async () => {
    const calls = await start({
      bucketLimitBytes: 100 * MB,
      ledgerBytes: [120 * MB],
      uploadedSize: 5 * MB,
    });
    const { status, body } = await post('/api/uploads/complete', {
      path: 'u1/material/physics-notes.pdf',
      scope: 'material',
      originalName: 'physics-notes.pdf',
    });

    expect(status).toBe(413);
    expect(body.code).toBe('BUCKET_FULL');
    expect(calls.removed).toEqual(['u1/material/physics-notes.pdf']);
  });
});

describe('GET /api/storage/quota — headroom is visible', () => {
  it('reports the bucket ceiling next to the per-owner allowance', async () => {
    await start({ bucketLimitBytes: 950 * MB, ledgerBytes: [400 * MB] });
    const res = await fetch(`${base}/api/storage/quota`);
    const body = (await res.json()) as Record<string, any>;

    expect(res.status).toBe(200);
    expect(body.bucketSpace).toMatchObject({
      limitBytes: 950 * MB,
      usedBytes: 400 * MB,
      remainingBytes: 550 * MB,
    });
  });

  it('says null when the deployment has no ceiling', async () => {
    await start({ ledgerBytes: [10 * MB] });
    const res = await fetch(`${base}/api/storage/quota`);
    const body = (await res.json()) as Record<string, any>;
    expect(body.bucketSpace).toBeNull();
  });
});
