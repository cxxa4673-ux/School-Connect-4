/**
 * Fresh download links.
 *
 * A signed URL is a bearer token — whoever holds it downloads the file. Storing
 * one on a listing worked while Supabase signed it for a year; an S3 bucket
 * (B2) caps it at 7 days, so the link has to be minted per open, and the
 * entitlement re-checked at that moment. These tests pin the three doors:
 *
 *   owner            → yes
 *   buyer (entitlement, the table that outlives the listing) → yes
 *   buyer (legacy paid order, no entitlement row)             → yes
 *   everybody else   → 403, and no URL is ever minted
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import express from 'express';
import http from 'node:http';
import { registerStorageUpload } from '../storageUpload';
import type { StorageProvider } from '../storageProvider';

interface FakeOptions {
  objectPath?: string;
  ownerId?: string;
  listingId?: string | null;
  entitled?: boolean;
  paidOrder?: boolean;
  /** Which backend holds this object. Defaults to the write provider. */
  rowProvider?: string;
}

function fakeSupabase(opts: FakeOptions) {
  const row = opts.objectPath
    ? {
        owner_id: opts.ownerId ?? 'u_owner',
        object_path: opts.objectPath,
        listing_id: opts.listingId ?? null,
        status: 'live',
        provider: opts.rowProvider ?? 'b2',
      }
    : null;

  const table = (name: string) => {
    const builder: any = {
      select: () => builder,
      eq: () => builder,
      in: () => builder,
      is: () => builder,
      order: () => builder,
      limit: () => builder,
      maybeSingle: () => {
        if (name === 'storage_objects') return Promise.resolve({ data: row, error: null });
        if (name === 'entitlements') {
          return Promise.resolve({ data: opts.entitled ? { id: 'e1' } : null, error: null });
        }
        if (name === 'store_orders') {
          return Promise.resolve({ data: opts.paidOrder ? { id: 'o1' } : null, error: null });
        }
        return Promise.resolve({ data: null, error: null });
      },
    };
    return builder;
  };

  return { from: table } as never;
}

let server: http.Server | null = null;
let base = '';
let signedFor: string[] = [];

const makeProvider = (kind: 'supabase' | 'b2'): StorageProvider => ({
  kind,
  bucket: kind === 'b2' ? 'books' : 'uploads',
  maxLinkTtlSeconds: kind === 'b2' ? 7 * 24 * 3600 : 400 * 24 * 3600,
  presignPut: async () => ({ url: 'https://put' }),
  head: async () => null,
  signGet: async (path) => {
    signedFor.push(`${kind}:${path}`);
    return `https://${kind}.example/${path}`;
  },
  remove: async () => undefined,
});

async function start(opts: FakeOptions) {
  signedFor = [];
  const provider = makeProvider('b2');
  // The backend an old file was uploaded to, still configured after a switch.
  const providers = { b2: provider, supabase: makeProvider('supabase') };

  const app = express();
  registerStorageUpload(app, {
    requireAppAuth: (req, _res, next) => {
      (req as unknown as { user: unknown }).user = { id: 'u_buyer', role: 'student' };
      next();
    },
    limiter: (_req, _res, next) => next(),
    getSupabaseRest: () => fakeSupabase(opts),
    bucket: 'books',
    provider,
    providers,
  });
  await new Promise<void>((resolve) => {
    server = app.listen(0, '127.0.0.1', () => {
      const address = server?.address() as { port: number };
      base = `http://127.0.0.1:${address.port}`;
      resolve();
    });
  });
}

const get = async (query: string) => {
  const res = await fetch(`${base}/api/storage/link?${query}`);
  return { status: res.status, body: (await res.json()) as Record<string, any> };
};

beforeEach(() => {
  server = null;
  base = '';
});

afterEach(async () => {
  if (server) await new Promise<void>((resolve) => server?.close(() => resolve()));
  vi.restoreAllMocks();
});

describe('GET /api/storage/link', () => {
  it('links the owner to their own file', async () => {
    await start({ objectPath: 'u_buyer/books/a.pdf', ownerId: 'u_buyer' });
    const { status, body } = await get('path=u_buyer%2Fbooks%2Fa.pdf');

    expect(status).toBe(200);
    expect(body.url).toBe('https://b2.example/u_buyer/books/a.pdf');
    expect(body.provider).toBe('b2');
  });

  it('links a buyer by entitlement (the listing is already deleted)', async () => {
    await start({
      objectPath: 'u_owner/books/gone.pdf',
      listingId: 'book_1',
      entitled: true,
    });
    const { status, body } = await get('listingId=book_1');

    expect(status).toBe(200);
    expect(body.path).toBe('u_owner/books/gone.pdf');
  });

  it('links a buyer who only has the legacy paid order', async () => {
    await start({
      objectPath: 'u_owner/books/legacy.pdf',
      listingId: 'book_2',
      paidOrder: true,
    });
    const { status } = await get('listingId=book_2');
    expect(status).toBe(200);
  });

  it('refuses a stranger and mints nothing', async () => {
    await start({ objectPath: 'u_owner/books/paid.pdf', listingId: 'book_3' });
    const { status, body } = await get('listingId=book_3');

    expect(status).toBe(403);
    expect(body.code).toBe('NOT_OWNED');
    expect(signedFor).toHaveLength(0);
  });

  it('signs a pre-switch file with the backend that still holds it', async () => {
    // The deployment moved to B2, but this row was uploaded to Supabase before
    // the switch. Signing it with the B2 key would 404 — and the buyer who paid
    // for it would lose the book.
    await start({
      objectPath: 'u_owner/books/old.pdf',
      ownerId: 'u_buyer',
      rowProvider: 'supabase',
    });
    const { status, body } = await get('path=u_owner%2Fbooks%2Fold.pdf');

    expect(status).toBe(200);
    expect(body.provider).toBe('supabase');
    expect(body.url).toBe('https://supabase.example/u_owner/books/old.pdf');
  });

  it('404s for a file that is not in the ledger', async () => {
    await start({});
    const { status } = await get('listingId=missing');
    expect(status).toBe(404);
  });

  it('rejects a path-traversal attempt without touching storage', async () => {
    await start({});
    const { status, body } = await get('path=../etc/passwd');

    expect(status).toBe(400);
    expect(body.code).toBe('BAD_REQUEST');
    expect(signedFor).toHaveLength(0);
  });
});
