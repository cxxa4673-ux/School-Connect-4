import type { Express, Request, Response } from 'express';
import type { SupabaseClient } from '@supabase/supabase-js';
import {
  STORAGE_QUOTA,
  buildStoragePath,
  canStore,
  formatBytes,
  isAllowedUploadType,
  isStorageScope,
  resolveStoragePlan,
  type StoragePlan,
  type StorageScope,
} from '../lib/storageQuota';

/**
 * Direct uploads for books, study material, maps and question PDFs.
 *
 * WHY NOT `POST /api/uploads`
 * --------------------------
 * That endpoint buffers the whole file in the Node function. Vercel caps a
 * function's request body at 4.5 MB on EVERY plan, so a 22 MB textbook died
 * with `413 FUNCTION_PAYLOAD_TOO_LARGE` while the UI said "10 MB allowed". No
 * amount of multer configuration fixes a platform limit: the bytes must not
 * travel through the function at all.
 *
 * The flow here is three calls:
 *
 *   1. POST /api/uploads/presign   → checks the quota, returns a signed URL
 *   2. PUT  <signed URL>           → the browser uploads straight to storage
 *   3. POST /api/uploads/complete  → verifies what actually landed, records
 *                                    the byte count in the ledger, returns a
 *                                    download URL
 *
 * Step 1 alone is not enough: a client can request a presign and never come
 * back, or upload more than it declared. Step 3 therefore re-reads the object's
 * real size from storage and re-runs the same quota check with THAT number.
 * The ledger is written only after the bytes exist, so the sum is never a
 * promise the storage cannot keep.
 *
 * The bucket is private. Downloads are time-boxed signed URLs, exactly like the
 * existing chat attachments.
 */

type Auth = (req: Request, res: Response, next: (err?: unknown) => void) => void;

export interface StorageUploadDeps {
  requireAppAuth: Auth;
  limiter: RequestHandlerLike;
  getSupabaseRest: () => SupabaseClient | null;
  bucket: string;
  /** Download URL lifetime, seconds. Default 400 days (books are kept). */
  linkTtlSeconds?: number;
  /**
   * Hard ceiling for the whole bucket, in bytes (0/undefined = no ceiling).
   *
   * The per-owner quotas below assume the bucket is big enough for everyone.
   * On a free project it is not: 1 GB total, while the plans alone promise
   * 1 GB to one paid teacher and a 20 GB pool to one school. When the bucket
   * fills, the bytes stop landing and the browser sees a bare
   * `Upload failed (HTTP 400)` from the storage layer — no owner, no reason,
   * nothing to act on. This turns that into an actionable refusal *before*
   * the upload starts.
   */
  bucketLimitBytes?: number;
}

type RequestHandlerLike = (req: Request, res: Response, next: (err?: unknown) => void) => void;

interface AuthedRequest extends Request {
  user?: { id?: string; email?: string; role?: string };
}

const DEFAULT_BUCKET = 'uploads';
const DEFAULT_TTL = 400 * 24 * 3600;
/** Upper bound on a single declared upload, before the plan is even consulted. */
const HARD_MAX_BYTES = STORAGE_QUOTA.institution.perFileBytes;

function callerId(req: Request): string {
  return String((req as AuthedRequest).user?.id || '');
}

function callerRole(req: Request): string {
  return String((req as AuthedRequest).user?.role || 'student');
}

function num(value: unknown): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : NaN;
}

/**
 * Which plan the caller is on.
 *
 * The role comes from the verified session. An explicit paid plan would live on
 * the account row; reading it is optional — if the table or column is missing
 * (older project), the role-based default is used instead of failing the
 * upload. A quota question must never be the reason a teacher cannot upload.
 */
async function planFor(
  client: SupabaseClient,
  req: Request,
): Promise<{ plan: StoragePlan; institutionId: string | null }> {
  const role = callerRole(req);
  const id = callerId(req);
  try {
    const { data } = await client
      .from('profiles')
      .select('storage_plan, institution_id')
      .eq('id', id)
      .maybeSingle();
    const plan = resolveStoragePlan({
      role,
      plan: (data as { storage_plan?: string } | null)?.storage_plan,
    });
    return {
      plan,
      institutionId: (data as { institution_id?: string } | null)?.institution_id || null,
    };
  } catch {
    return { plan: resolveStoragePlan({ role }), institutionId: null };
  }
}

async function usageFor(
  client: SupabaseClient,
  ownerId: string,
): Promise<{ usedBytes: number; usedFiles: number }> {
  const { data, error } = await client.rpc('storage_usage_for', { p_owner_id: ownerId });
  if (error) {
    // A project that has not applied the migration yet: treat as empty so the
    // upload works (per-file cap still applies) and the ledger starts filling
    // in once the migration lands.
    return { usedBytes: 0, usedFiles: 0 };
  }
  const row = (Array.isArray(data) ? data[0] : data) as
    | { used_bytes?: number | string; used_files?: number | string }
    | null;
  return {
    usedBytes: Number(row?.used_bytes || 0),
    usedFiles: Number(row?.used_files || 0),
  };
}

/**
 * How many bytes the WHOLE bucket holds, across every owner.
 *
 * `retained` rows count too: a sold book is flipped to `retained` so it stops
 * charging the seller, but the file is still sitting in the bucket and still
 * costs storage. Counting only `live` would let a school fill the bucket with
 * sold copies while the meter said there was room.
 *
 * Summed from the ledger rather than `storage.list()`, which pages at 100 and
 * would need dozens of round-trips. `limit(5000)` is far more rows than a 1 GB
 * bucket can hold at book sizes; if a deployment ever exceeds it the guard
 * degrades to "no ceiling" — never to a wrong refusal of a small file.
 */
async function bucketUsageBytes(client: SupabaseClient): Promise<number | null> {
  const { data, error } = await client
    .from('storage_objects')
    .select('bytes')
    .in('status', ['live', 'retained'])
    .limit(5000);
  if (error || !Array.isArray(data)) return null;
  return data.reduce((sum, row) => sum + (Number((row as { bytes?: number }).bytes) || 0), 0);
}

function noBackend(res: Response) {
  res.status(503).json({
    ok: false,
    code: 'BACKEND_NOT_CONFIGURED',
    message:
      'Direct uploads need SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY on the server. Set both, or upload a smaller file through the legacy endpoint.',
  });
}

export function registerStorageUpload(app: Express, deps: StorageUploadDeps): void {
  const bucket = deps.bucket || DEFAULT_BUCKET;
  const ttl = deps.linkTtlSeconds || DEFAULT_TTL;

  /**
   * How much room is left — shown as a bar in the teacher desk before a file is
   * chosen, so nobody learns about the limit from a failed upload.
   */
  app.get('/api/storage/quota', deps.requireAppAuth, async (req: Request, res: Response) => {
    const client = deps.getSupabaseRest();
    const id = callerId(req);
    if (!id) {
      res.status(401).json({ ok: false, code: 'SESSION_MISSING', message: 'Sign in to see your storage.' });
      return;
    }
    const { plan, institutionId } = client
      ? await planFor(client, req)
      : { plan: resolveStoragePlan({ role: callerRole(req) }), institutionId: null };
    const usage = client ? await usageFor(client, id) : { usedBytes: 0, usedFiles: 0 };
    const limits = STORAGE_QUOTA[plan];
    const bucketLimit = Number(deps.bucketLimitBytes || 0);
    const bucketUsed = client && bucketLimit > 0 ? await bucketUsageBytes(client) : null;
    res.json({
      ok: true,
      plan,
      institutionId,
      bucket,
      usedBytes: usage.usedBytes,
      usedFiles: usage.usedFiles,
      limits,
      remainingBytes: Math.max(0, limits.totalBytes - usage.usedBytes),
      remainingFiles: Math.max(0, limits.maxFiles - usage.usedFiles),
      usedLabel: formatBytes(usage.usedBytes),
      totalLabel: formatBytes(limits.totalBytes),
      perFileLabel: formatBytes(limits.perFileBytes),
      // Only present when the deployment set a ceiling. `null` means "no cap",
      // which is the right answer on a paid bucket. (`bucket` above is the
      // bucket's NAME; this is its headroom.)
      bucketSpace:
        bucketLimit > 0
          ? {
              limitBytes: bucketLimit,
              usedBytes: bucketUsed,
              remainingBytes:
                bucketUsed === null ? null : Math.max(0, bucketLimit - bucketUsed),
              limitLabel: formatBytes(bucketLimit),
              usedLabel: bucketUsed === null ? null : formatBytes(bucketUsed),
            }
          : null,
    });
  });

  /**
   * Step 1 — ask permission and get an upload URL.
   *
   * The path is built on the server from the AUTHENTICATED id, never from a
   * client-supplied path, so a teacher cannot hand themselves a presign into
   * another owner's folder.
   */
  app.post('/api/uploads/presign', deps.requireAppAuth, deps.limiter, async (req: Request, res: Response) => {
    const client = deps.getSupabaseRest();
    if (!client) {
      noBackend(res);
      return;
    }
    const id = callerId(req);
    if (!id) {
      res.status(401).json({ ok: false, code: 'SESSION_MISSING', message: 'Sign in to upload files.' });
      return;
    }

    const body = (req.body || {}) as Record<string, unknown>;
    const scope = String(body.scope || 'material');
    const filename = String(body.filename || '').slice(0, 160);
    const mimetype = String(body.mimetype || '').toLowerCase();
    const size = num(body.size);
    const sha256 = typeof body.sha256 === 'string' ? body.sha256.slice(0, 64) : null;

    if (!isStorageScope(scope)) {
      res.status(400).json({ ok: false, code: 'BAD_SCOPE', message: 'Unknown upload scope.' });
      return;
    }
    if (!Number.isFinite(size) || size <= 0) {
      res.status(400).json({ ok: false, code: 'BAD_SIZE', message: 'The file size could not be read.' });
      return;
    }
    if (size > HARD_MAX_BYTES) {
      res.status(413).json({
        ok: false,
        code: 'FILE_TOO_LARGE',
        message: `One file can be at most ${formatBytes(HARD_MAX_BYTES)}.`,
      });
      return;
    }
    if (!isAllowedUploadType(mimetype)) {
      res.status(400).json({
        ok: false,
        code: 'BAD_TYPE',
        message: 'Only PDF, image, audio or video files can be uploaded.',
      });
      return;
    }

    const { plan, institutionId } = await planFor(client, req);
    const usage = await usageFor(client, id);
    const decision = canStore(plan, usage, size);
    if (!decision.ok) {
      res.status(413).json({
        ok: false,
        code: 'QUOTA_EXCEEDED',
        message: decision.reason,
        plan,
        usedBytes: usage.usedBytes,
        limits: decision.limits,
      });
      return;
    }

    // Dedupe: the same bytes already stored for this owner are not uploaded
    // twice. `sha256` is computed by the browser; it is a hint for THIS lookup
    // only — quota is still decided from the ledger, and the recorded size on
    // complete is read back from storage.
    if (sha256) {
      const { data: existing } = await client
        .from('storage_objects')
        .select('id, object_path, bytes, mimetype, original_name')
        .eq('owner_id', id)
        .eq('sha256', sha256)
        .eq('status', 'live')
        .maybeSingle();
      const found = existing as
        | { object_path?: string; bytes?: number; mimetype?: string; original_name?: string }
        | null;
      if (found?.object_path) {
        const signed = await client.storage.from(bucket).createSignedUrl(found.object_path, ttl);
        res.json({
          ok: true,
          reused: true,
          path: found.object_path,
          bytes: Number(found.bytes || size),
          url: signed.data?.signedUrl || null,
          expiresAt: new Date(Date.now() + ttl * 1000).toISOString(),
        });
        return;
      }
    }

    // Whole-bucket headroom, before the owner quota is even consulted: a paid
    // teacher with 900 MB of their own allowance cannot upload into a bucket
    // that has 20 MB left.
    //
    // AFTER the dedupe lookup on purpose — an upload whose bytes are already
    // stored adds nothing, so a full bucket must not reject it. Retrying a
    // failed upload is the most common reason to hit this path twice.
    const bucketLimit = Number(deps.bucketLimitBytes || 0);
    if (bucketLimit > 0) {
      const bucketUsed = await bucketUsageBytes(client);
      if (bucketUsed !== null && bucketUsed + size > bucketLimit) {
        const remaining = Math.max(0, bucketLimit - bucketUsed);
        res.status(413).json({
          ok: false,
          code: 'BUCKET_FULL',
          message: `Storage is full: ${formatBytes(bucketUsed)} of ${formatBytes(bucketLimit)} used, so only ${formatBytes(remaining)} is left. Delete old files or increase the storage plan.`,
          bucket: {
            usedBytes: bucketUsed,
            limitBytes: bucketLimit,
            remainingBytes: remaining,
          },
        });
        return;
      }
    }

    const path = buildStoragePath({ ownerId: id, scope: scope as StorageScope, filename, mimetype });
    const signed = await client.storage.from(bucket).createSignedUploadUrl(path);
    if (signed.error || !signed.data) {
      res.status(502).json({
        ok: false,
        code: 'PRESIGN_FAILED',
        message: 'The storage bucket refused the upload token. Check that the bucket exists and allows signed uploads.',
      });
      return;
    }

    res.json({
      ok: true,
      reused: false,
      bucket,
      path,
      // The client PUTs the raw bytes here. No `Authorization` header — the
      // token in the URL is the credential, and it expires.
      uploadUrl: signed.data.signedUrl,
      token: signed.data.token,
      plan,
      institutionId,
      remainingBytes: decision.remainingBytes,
      expiresAt: new Date(Date.now() + 2 * 3600 * 1000).toISOString(),
    });
  });

  /**
   * Step 3 — the bytes have landed; verify and record them.
   *
   * The size comes from STORAGE (`info()`), not from the request body: a client
   * that declared 1 kB and uploaded 90 MB must not walk away with a 1 kB
   * ledger row.
   */
  app.post('/api/uploads/complete', deps.requireAppAuth, deps.limiter, async (req: Request, res: Response) => {
    const client = deps.getSupabaseRest();
    if (!client) {
      noBackend(res);
      return;
    }
    const id = callerId(req);
    if (!id) {
      res.status(401).json({ ok: false, code: 'SESSION_MISSING', message: 'Sign in to finish the upload.' });
      return;
    }

    const body = (req.body || {}) as Record<string, unknown>;
    const path = String(body.path || '');
    const scope = String(body.scope || 'material');
    const sha256 = typeof body.sha256 === 'string' ? body.sha256.slice(0, 64) : null;
    const originalName = String(body.originalName || '').slice(0, 160) || null;
    const listingId = body.listingId ? String(body.listingId).slice(0, 80) : null;

    // The object must live under the caller's own folder. Anything else is
    // either a bug or an attempt to "confirm" someone else's upload.
    if (!path || !path.startsWith(`${id}/`) || path.includes('..')) {
      res.status(403).json({
        ok: false,
        code: 'PATH_NOT_OWNED',
        message: 'That upload does not belong to this account.',
      });
      return;
    }

    const info = await client.storage.from(bucket).info(path);
    if (info.error || !info.data) {
      res.status(404).json({
        ok: false,
        code: 'OBJECT_MISSING',
        message: 'The file did not arrive in storage. Please upload again.',
      });
      return;
    }
    const size = Number((info.data as { size?: number }).size || 0);
    const mimetype = String((info.data as { mimetype?: string }).mimetype || '').toLowerCase();

    if (!size) {
      res.status(400).json({
        ok: false,
        code: 'EMPTY_OBJECT',
        message: 'The uploaded file is empty. Please choose it again.',
      });
      return;
    }

    // Re-run the SAME check with the real byte count. A presign is a promise
    // about a declared size; this is the one that counts.
    const { plan, institutionId } = await planFor(client, req);
    const usage = await usageFor(client, id);

    // The bucket may have filled between presign and now (another teacher's
    // upload landed first). The bytes are already here, so remove them rather
    // than keep a file the app just said it cannot store.
    const bucketLimit = Number(deps.bucketLimitBytes || 0);
    if (bucketLimit > 0) {
      const bucketUsed = await bucketUsageBytes(client);
      if (bucketUsed !== null && bucketUsed > bucketLimit) {
        await client.storage.from(bucket).remove([path]).catch(() => undefined);
        res.status(413).json({
          ok: false,
          code: 'BUCKET_FULL',
          message: `Storage is full: ${formatBytes(bucketUsed)} of ${formatBytes(bucketLimit)} used. Delete old files or increase the storage plan.`,
          bucket: { usedBytes: bucketUsed, limitBytes: bucketLimit, remainingBytes: 0 },
        });
        return;
      }
    }

    const decision = canStore(plan, usage, size);
    if (!decision.ok) {
      // Over budget after the fact — remove the object so it never becomes a
      // cost the teacher was told they could not make.
      await client.storage.from(bucket).remove([path]).catch(() => undefined);
      res.status(413).json({
        ok: false,
        code: 'QUOTA_EXCEEDED',
        message: decision.reason,
        plan,
        usedBytes: usage.usedBytes,
        limits: decision.limits,
      });
      return;
    }

    const row = {
      owner_id: id,
      institution_id: institutionId,
      scope: isStorageScope(scope) ? scope : 'material',
      object_path: path,
      bytes: size,
      sha256,
      mimetype,
      original_name: originalName,
      listing_id: listingId,
      status: 'live',
    };

    // `object_path` is unique, so a retried complete() updates instead of
    // double-counting the same file.
    const write = await client.from('storage_objects').upsert(row, { onConflict: 'object_path' });
    if (write.error) {
      // Storage that cannot be counted must not be handed out for free.
      await client.storage.from(bucket).remove([path]).catch(() => undefined);
      res.status(503).json({
        ok: false,
        code: 'LEDGER_UNAVAILABLE',
        message:
          'The storage ledger table is missing, so this upload cannot be counted. Apply supabase/migrations/20261021090000_storage_ledger.sql and try again.',
      });
      return;
    }

    const signed = await client.storage.from(bucket).createSignedUrl(path, ttl);
    res.status(201).json({
      ok: true,
      path,
      bytes: size,
      mimetype,
      url: signed.data?.signedUrl || null,
      expiresAt: new Date(Date.now() + ttl * 1000).toISOString(),
      plan,
      usedBytes: usage.usedBytes + size,
      remainingBytes: Math.max(0, decision.remainingBytes - size),
    });
  });

  /**
   * Retire an object from the ledger (teacher deleted their own material).
   *
   * A file that was SOLD is flipped to `retained` instead of deleted: the buyer
   * paid for a copy and must keep it even though the listing is gone. That row
   * also stops counting against the seller, because the platform is now the one
   * keeping it.
   */
  app.post('/api/storage/release', deps.requireAppAuth, deps.limiter, async (req: Request, res: Response) => {
    const client = deps.getSupabaseRest();
    if (!client) {
      noBackend(res);
      return;
    }
    const id = callerId(req);
    const path = String((req.body || {}).path || '');
    if (!id || !path || !path.startsWith(`${id}/`)) {
      res.status(403).json({ ok: false, code: 'PATH_NOT_OWNED', message: 'That upload does not belong to this account.' });
      return;
    }

    const { data: found } = await client
      .from('storage_objects')
      .select('id, listing_id, status')
      .eq('owner_id', id)
      .eq('object_path', path)
      .maybeSingle();
    const row = found as { id?: string; listing_id?: string | null; status?: string } | null;
    if (!row?.id) {
      res.status(404).json({ ok: false, code: 'NOT_FOUND', message: 'No such upload.' });
      return;
    }

    let retained = false;
    if (row.listing_id) {
      const sale = await client.rpc('retain_sold_objects', { p_listing_id: row.listing_id });
      retained = !sale.error && Number(sale.data || 0) > 0;
    }
    if (!retained) {
      await client.storage.from(bucket).remove([path]).catch(() => undefined);
      await client
        .from('storage_objects')
        .update({ status: 'deleted', deleted_at: new Date().toISOString() })
        .eq('object_path', path);
    }

    res.json({ ok: true, retained });
  });
}
