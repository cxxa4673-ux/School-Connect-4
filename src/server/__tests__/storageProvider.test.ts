/**
 * Provider switch: Supabase by default, S3 (Backblaze B2) on request.
 *
 * The dangerous part of a second storage backend is not the upload — it is the
 * link. An S3 presign cannot live longer than 7 days, while the app used to
 * hand out 400-day links and store them on the listing. If the clamp is wrong,
 * a book uploads fine today and refuses to open next week, which is exactly the
 * kind of bug nobody reports until a parent complains.
 */
import { describe, expect, it, vi } from 'vitest';

// `vi.mock` factories are hoisted above the imports, so the mock has to build
// its own function and hand it back through `vi.hoisted` rather than closing
// over a `const` declared later in the file.
const { presign } = vi.hoisted(() => ({
  presign: vi.fn(
    async (
      _client: unknown,
      command: { input?: Record<string, unknown> },
      options?: { expiresIn?: number },
    ) => `https://signed.example/${String(command?.input?.Key)}?expires=${options?.expiresIn}`,
  ),
}));

vi.mock('@aws-sdk/s3-request-presigner', () => ({ getSignedUrl: presign }));

import {
  b2StorageProvider,
  resolveStorageProvider,
  supabaseStorageProvider,
} from '../storageProvider';

const b2Env = {
  STORAGE_PROVIDER: 'b2',
  B2_REGION: 'us-west-004',
  B2_BUCKET: 'school-books',
  B2_KEY_ID: 'key-id',
  B2_APP_KEY: 'app-key',
} as Record<string, string>;

describe('resolveStorageProvider', () => {
  it('defaults to Supabase (an existing deployment is unchanged)', () => {
    const provider = resolveStorageProvider({
      env: {},
      getClient: () => null,
      supabaseBucket: 'uploads',
    });
    expect(provider?.kind).toBe('supabase');
    expect(provider?.bucket).toBe('uploads');
  });

  it('builds a B2 provider from the environment', () => {
    const provider = resolveStorageProvider({
      env: b2Env,
      getClient: () => null,
      supabaseBucket: 'uploads',
    });
    expect(provider?.kind).toBe('b2');
    expect(provider?.bucket).toBe('school-books');
    expect(provider?.maxLinkTtlSeconds).toBe(7 * 24 * 3600);
  });

  it('returns null (refuse, do not fall back) when credentials are incomplete', () => {
    const provider = resolveStorageProvider({
      env: { ...b2Env, B2_APP_KEY: '' },
      getClient: () => null,
      supabaseBucket: 'uploads',
    });
    expect(provider).toBeNull();
  });
});

describe('B2 signing', () => {
  const provider = b2StorageProvider({
    endpoint: 'https://s3.us-west-004.backblazeb2.com',
    region: 'us-west-004',
    bucket: 'school-books',
    keyId: 'key-id',
    appKey: 'app-key',
  });

  it('clamps a 30-day link to the 7-day S3 maximum', async () => {
    const url = await provider.signGet('u1/books/a.pdf', 30 * 24 * 3600);
    expect(url).toContain('expires=604800');
    expect(30 * 24 * 3600).toBeGreaterThan(provider.maxLinkTtlSeconds);
  });

  it('signs the upload for one hour with the declared content type', async () => {
    presign.mockClear();
    const out = await provider.presignPut('u1/books/a.pdf', 'application/pdf');
    expect(out).toEqual({ url: 'https://signed.example/u1/books/a.pdf?expires=3600' });
    const command = presign.mock.calls.at(-1)?.[1] as { input?: Record<string, unknown> };
    expect(command.input?.ContentType).toBe('application/pdf');
    expect(command.input?.Bucket).toBe('school-books');
  });
});

describe('Supabase signing', () => {
  it('keeps the long link and passes the TTL through', async () => {
    const calls: { path: string; ttl: number }[] = [];
    const client = {
      storage: {
        from: () => ({
          createSignedUrl: (path: string, ttl: number) => {
            calls.push({ path, ttl });
            return Promise.resolve({ data: { signedUrl: `https://sb/${path}` }, error: null });
          },
        }),
      },
    };
    const provider = supabaseStorageProvider(() => client as never, 'uploads');
    const url = await provider.signGet('u1/books/a.pdf', 400 * 24 * 3600);

    expect(url).toBe('https://sb/u1/books/a.pdf');
    expect(calls[0]).toEqual({ path: 'u1/books/a.pdf', ttl: 400 * 24 * 3600 });
  });
});
