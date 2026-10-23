/**
 * Where the bytes live.
 *
 * The rest of the server must not care whether a file sits in Supabase Storage
 * or in an S3-compatible bucket (Backblaze B2 today, R2 later). It asks for the
 * same four things every time:
 *
 *   presignPut  — a URL the BROWSER can PUT to (the bundle must never carry the
 *                 file; Vercel caps a function body at 4.5 MB)
 *   head        — the real size and type after the upload, for the ledger
 *   signGet     — a temporary download URL
 *   remove      — delete the object
 *
 * WHY THE PROVIDER IS A MODULE AND NOT A FLAG INSIDE storageUpload
 * ---------------------------------------------------------------
 * Supabase signs through its own SDK; B2 signs S3 SigV4 and caps a presigned
 * URL at 7 days. Those are not small differences, and a half-switched upload
 * path is how a school ends up with a book that uploads fine and cannot be
 * opened a week later. One interface, two implementations, chosen once at boot.
 *
 * The default stays Supabase, so an existing deployment is byte-for-byte
 * unchanged until someone sets STORAGE_PROVIDER=b2.
 */
import type { SupabaseClient } from '@supabase/supabase-js';
import {
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';

export type StorageProviderKind = 'supabase' | 'b2';

export interface StoredObjectInfo {
  size: number;
  mimetype: string;
}

export interface StorageProvider {
  readonly kind: StorageProviderKind;
  readonly bucket: string;
  /**
   * The longest signed GET this provider will honour. Supabase takes years; an
   * S3 presign is capped at 7 days by the spec (B2 enforces it). Callers must
   * clamp to this instead of assuming a long link survives.
   */
  readonly maxLinkTtlSeconds: number;
  presignPut(path: string, contentType: string): Promise<{ url: string } | { error: string }>;
  head(path: string): Promise<StoredObjectInfo | null>;
  signGet(path: string, ttlSeconds: number): Promise<string | null>;
  remove(path: string): Promise<void>;
}

/** Supabase Storage — the original backend, still the default. */
export function supabaseStorageProvider(
  getClient: () => SupabaseClient | null,
  bucket: string,
): StorageProvider {
  return {
    kind: 'supabase',
    bucket,
    // Supabase accepts very long expiries; this is what the app signed before
    // the provider split, so an existing deployment keeps working unchanged.
    maxLinkTtlSeconds: 400 * 24 * 3600,

    async presignPut(path, contentType) {
      const client = getClient();
      if (!client) return { error: 'BACKEND_NOT_CONFIGURED' };
      const signed = await client.storage.from(bucket).createSignedUploadUrl(path);
      if (signed.error || !signed.data?.signedUrl) {
        return { error: 'The storage bucket refused the upload token.' };
      }
      // The signed URL is bound to a token; the browser PUTs the raw body to it.
      // `contentType` is checked by the bucket on the way in.
      void contentType;
      return { url: signed.data.signedUrl };
    },

    async head(path) {
      const client = getClient();
      if (!client) return null;
      const info = await client.storage.from(bucket).info(path);
      if (info.error || !info.data) return null;
      const data = info.data as { size?: number; mimetype?: string };
      return { size: Number(data.size || 0), mimetype: String(data.mimetype || '').toLowerCase() };
    },

    async signGet(path, ttlSeconds) {
      const client = getClient();
      if (!client) return null;
      const signed = await client.storage.from(bucket).createSignedUrl(path, ttlSeconds);
      return signed.data?.signedUrl || null;
    },

    async remove(path) {
      const client = getClient();
      if (!client) return;
      await client.storage.from(bucket).remove([path]).catch(() => undefined);
    },
  };
}

export interface B2Config {
  /** e.g. `https://s3.us-west-004.backblazeb2.com` */
  endpoint: string;
  /** e.g. `us-west-004` */
  region: string;
  bucket: string;
  keyId: string;
  appKey: string;
}

let cachedS3: { key: string; client: S3Client } | null = null;

function b2Client(config: B2Config): S3Client {
  const key = `${config.endpoint}|${config.region}|${config.keyId}`;
  if (cachedS3?.key === key) return cachedS3.client;
  const client = new S3Client({
    region: config.region,
    endpoint: config.endpoint,
    // B2 is path-style only (`.../bucket/key`); virtual-host style fails.
    forcePathStyle: true,
    credentials: { accessKeyId: config.keyId, secretAccessKey: config.appKey },
    // The v3 SDK adds a CRC32 checksum header to every PUT unless told not to.
    // B2 does not implement that header on presigned uploads and answers 400,
    // so checksums are only sent when an operation actually requires one.
    requestChecksumCalculation: 'WHEN_REQUIRED',
    responseChecksumValidation: 'WHEN_REQUIRED',
  });
  cachedS3 = { key, client };
  return client;
}

/** Backblaze B2 (or any S3-compatible bucket) — 10 GB free, no credit card. */
export function b2StorageProvider(config: B2Config): StorageProvider {
  const client = b2Client(config);
  return {
    kind: 'b2',
    bucket: config.bucket,
    // S3 SigV4 caps a presigned URL at 7 days; B2 enforces it. Books therefore
    // get a fresh link per open instead of one long-lived stored URL.
    maxLinkTtlSeconds: 7 * 24 * 3600,

    async presignPut(path, contentType) {
      try {
        const url = await getSignedUrl(
          client,
          new PutObjectCommand({
            Bucket: config.bucket,
            Key: path,
            ContentType: contentType || 'application/octet-stream',
          }),
          { expiresIn: 3600 },
        );
        return { url };
      } catch (err) {
        return { error: (err as Error)?.message || 'The storage bucket refused the upload token.' };
      }
    },

    async head(path) {
      try {
        const out = await client.send(new HeadObjectCommand({ Bucket: config.bucket, Key: path }));
        return {
          size: Number(out.ContentLength || 0),
          mimetype: String(out.ContentType || '').toLowerCase(),
        };
      } catch {
        return null;
      }
    },

    async signGet(path, ttlSeconds) {
      try {
        const expiresIn = Math.max(1, Math.min(ttlSeconds, 7 * 24 * 3600));
        return await getSignedUrl(
          client,
          new GetObjectCommand({ Bucket: config.bucket, Key: path }),
          { expiresIn },
        );
      } catch {
        return null;
      }
    },

    async remove(path) {
      try {
        await client.send(new DeleteObjectCommand({ Bucket: config.bucket, Key: path }));
      } catch {
        /* best effort: a failed delete must not fail the caller's request */
      }
    },
  };
}

export interface ResolveProviderOptions {
  env: NodeJS.ProcessEnv | Record<string, string | undefined>;
  getClient: () => SupabaseClient | null;
  /** Supabase bucket name (used when the provider is Supabase). */
  supabaseBucket: string;
}

/**
 * Which provider this deployment uses.
 *
 * Returns `null` for a B2 selection with missing credentials instead of
 * silently falling back to Supabase: a misconfigured deployment must say so at
 * boot, not scatter half the school's books across two backends.
 */
export function resolveStorageProvider(opts: ResolveProviderOptions): StorageProvider | null {
  const kind = String(opts.env.STORAGE_PROVIDER || 'supabase').trim().toLowerCase();
  if (kind === 'b2' || kind === 's3') {
    const region = String(opts.env.B2_REGION || '').trim();
    const bucket = String(opts.env.B2_BUCKET || '').trim();
    const keyId = String(opts.env.B2_KEY_ID || '').trim();
    const appKey = String(opts.env.B2_APP_KEY || '').trim();
    const endpoint =
      String(opts.env.B2_ENDPOINT || '').trim() ||
      (region ? `https://s3.${region}.backblazeb2.com` : '');
    if (!region || !bucket || !keyId || !appKey || !endpoint) return null;
    return b2StorageProvider({ endpoint, region, bucket, keyId, appKey });
  }
  return supabaseStorageProvider(opts.getClient, opts.supabaseBucket);
}
