import type { Express, Request, Response } from 'express';
import type { SupabaseClient } from '@supabase/supabase-js';
import {
  supabaseStorageProvider,
  type StorageProvider,
  type StorageProviderKind,
} from './storageProvider';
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
  /**
   * Where the bytes live. Omitted = Supabase Storage (the original backend),
   * so every existing deployment and test keeps its behaviour. `null` means the
   * operator chose a provider and misconfigured it: uploads must fail loudly.
   */
  provider?: StorageProvider | null;
  /**
   * Every provider this deployment can READ from, keyed by kind.
   *
   * Switching STORAGE_PROVIDER does not move the bytes that are already stored:
   * the files uploaded before the switch are still in the old bucket, and a
   * buyer who paid for one must keep opening it (the standing rule). Each
   * `storage_objects` row therefore records the provider that holds it, and a
   * read is signed by THAT provider — not by whichever one is current.
   */
  providers?: Partial<Record<StorageProviderKind, StorageProvider>>;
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
 * The role comes from the verified session. Reading the profile is optional —
 * if the table is missing (older project), the role-based default is used
 * instead of failing the upload. A quota question must never be the reason a
 * teacher cannot upload.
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
      .select('institution_id')
      .eq('id', id)
      .maybeSingle();
    // No `storage_plan`: paid plans no longer grant storage. The column was
    // retired (migration 20261027173512) and reading it would 400 on PostgREST.
    const plan = resolveStoragePlan({ role });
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

interface StorageRow {
  id?: string;
  owner_id?: string;
  object_path?: string;
  listing_id?: string | null;
  status?: string;
  /** Which backend physically holds the bytes ('supabase' | 'b2'). */
  provider?: string | null;
}

/**
 * May this account download the object behind this row?
 *
 * Three ways in, and nothing else:
 *   • they uploaded it (owner)
 *   • they bought the listing it belongs to (`entitlements`, the table that also
 *     survives the seller deleting the listing)
 *   • they have a PAID order for it (deployments from before `entitlements`)
 *
 * A signed URL is a bearer token: whoever holds it can download the file. That
 * is exactly why the check happens here, server-side, and not in the browser.
 */
/**
 * Is this object a student's assignment submission that the caller may read?
 *
 * A submission's bytes live in the STUDENT's own folder, so the owner check
 * alone would lock the teacher out of the work they set. Three readers are
 * allowed, and each answers a real question:
 *
 *   • the student who handed it in (their own file),
 *   • a parent linked to that student (they are told what was handed in),
 *   • the teacher who set the assignment, and any admin of that campus.
 *
 * Anything else falls through to the listing/entitlement rules.
 */
async function mayReadSubmission(
  client: SupabaseClient,
  uid: string,
  path: string,
): Promise<boolean> {
  if (!path) return false;
  try {
    const { data: submissionRows } = await client
      .from('teacher_assignment_submissions')
      .select('student_id,assignment_id,institution_id')
      .eq('file_path', path)
      .limit(1);
    const submission = (submissionRows as Array<Record<string, unknown>> | null)?.[0];
    if (!submission) return false;

    const { data: profileRows } = await client
      .from('profiles')
      .select('school_connect_id,role,institution_id,linked_child_ids')
      .eq('id', uid)
      .limit(1);
    const me = (profileRows as Array<Record<string, unknown>> | null)?.[0];
    if (!me) return false;

    const studentCode = String(submission.student_id || '').toUpperCase();
    if (String(me.school_connect_id || '').toUpperCase() === studentCode) return true;

    const linked = Array.isArray(me.linked_child_ids)
      ? (me.linked_child_ids as unknown[]).map((value) => String(value || '').toUpperCase())
      : [];
    if (String(me.role || '') === 'parent' && linked.includes(studentCode)) return true;

    const { data: assignmentRows } = await client
      .from('teacher_assignments')
      .select('teacher_id')
      .eq('id', String(submission.assignment_id || ''))
      .limit(1);
    const assignment = (assignmentRows as Array<Record<string, unknown>> | null)?.[0];
    if (assignment && String(assignment.teacher_id || '') === uid) return true;

    if (
      String(me.role || '') === 'institution_admin' &&
      String(me.institution_id || '') === String(submission.institution_id || '')
    ) {
      return true;
    }
  } catch {
    /* table missing on an older project — not a submission read */
  }
  return false;
}

async function mayReadObject(
  client: SupabaseClient,
  uid: string,
  row: StorageRow,
): Promise<boolean> {
  if (row.owner_id && row.owner_id === uid) return true;
  if (await mayReadSubmission(client, uid, String(row.object_path || ''))) return true;
  const itemId = String(row.listing_id || '');
  if (!itemId) return false;

  try {
    const { data } = await client
      .from('entitlements')
      .select('id')
      .eq('user_id', uid)
      .eq('item_id', itemId)
      .is('revoked_at', null)
      .maybeSingle();
    if (data) return true;
  } catch {
    /* table missing on an older project — fall through to orders */
  }

  try {
    const { data } = await client
      .from('store_orders')
      .select('id')
      .eq('buyer_id', uid)
      .eq('item_id', itemId)
      .eq('status', 'paid')
      .maybeSingle();
    if (data) return true;
  } catch {
    /* no orders table either: not entitled */
  }
  return false;
}

function noBackend(res: Response) {
  // Deployment detail belongs in the log, not in a toast a teacher reads.
  console.error('[storage] direct uploads unavailable — SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must both be set');
  res.status(503).json({
    ok: false,
    code: 'BACKEND_NOT_CONFIGURED',
    message: 'Direct uploads are unavailable right now. Try the smaller file upload instead.',
  });
}

export function registerStorageUpload(app: Express, deps: StorageUploadDeps): void {
  const bucket = deps.bucket || DEFAULT_BUCKET;
  const provider =
    deps.provider === undefined
      ? supabaseStorageProvider(() => deps.getSupabaseRest(), bucket)
      : deps.provider;
  // A provider that caps a link (S3: 7 days) must also cap the TTL we hand out,
  // otherwise `expiresAt` promises a URL the backend will already have rejected.
  const ttl = Math.min(
    deps.linkTtlSeconds || DEFAULT_TTL,
    provider?.maxLinkTtlSeconds || DEFAULT_TTL,
  );

  /** The provider that holds a given row, falling back to the write provider. */
  const providerFor = (kind?: string | null): StorageProvider | null => {
    const key = (kind || '') as StorageProviderKind;
    if (key && deps.providers?.[key]) return deps.providers[key] as StorageProvider;
    if (!key || !provider || key === provider.kind) return provider;
    return null;
  };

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
      // Which backend is live. The first thing to check after a switch.
      provider: provider?.kind || null,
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
        .select('id, object_path, bytes, mimetype, original_name, provider')
        .eq('owner_id', id)
        .eq('sha256', sha256)
        .eq('status', 'live')
        .maybeSingle();
      const found = existing as
        | {
            object_path?: string;
            bytes?: number;
            mimetype?: string;
            original_name?: string;
            provider?: string;
          }
        | null;
      if (found?.object_path) {
        // The bytes are wherever they were first stored, even if the
        // deployment has moved on to another backend since.
        const signedUrl = await providerFor(found.provider)?.signGet(found.object_path, ttl);
        res.json({
          ok: true,
          reused: true,
          path: found.object_path,
          bytes: Number(found.bytes || size),
          url: signedUrl,
          expiresAt: new Date(Date.now() + ttl * 1000).toISOString(),
        });
        return;
      }
    }

    // A non-Supabase backend NEEDS `storage_objects.provider` (migration
    // 20261021170000): without it the ledger cannot say where the bytes are,
    // and a later read would sign the file with the wrong backend. Catch it
    // here, before a 60 MB book is uploaded and thrown away.
    if (provider && provider.kind !== 'supabase') {
      const probe = await client.from('storage_objects').select('provider').limit(1);
      if (probe.error) {
        res.status(503).json({
          ok: false,
          code: 'MIGRATION_MISSING',
          message:
            'Storage backend ' + provider.kind + ' needs migration 20261021170000_storage_object_provider.sql. Run supabase/RUN_PENDING_MIGRATIONS.sql, then upload again.',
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
    const signed: { url: string } | { error: string } = provider
      ? await provider.presignPut(path, mimetype)
      : { error: 'NO_PROVIDER' };
    if (!('url' in signed) || !signed.url) {
      const reason = 'error' in signed ? signed.error : '';
      res.status(502).json({
        ok: false,
        code: 'PRESIGN_FAILED',
        message:
          reason === 'BACKEND_NOT_CONFIGURED' || reason === 'NO_PROVIDER'
            ? 'Storage is not configured on the server. Set SUPABASE_* or B2_* variables.'
            : 'The storage bucket refused the upload token. Check that the bucket exists and allows signed uploads.',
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
      uploadUrl: signed.url,
      // Supabase hands the browser a token alongside the URL; an S3 presign
      // carries its credential in the query string instead.
      token: '',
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

    const info = await provider?.head(path);
    if (!info) {
      res.status(404).json({
        ok: false,
        code: 'OBJECT_MISSING',
        message: 'The file did not arrive in storage. Please upload again.',
      });
      return;
    }
    const size = Number(info.size || 0);
    const mimetype = String(info.mimetype || '').toLowerCase();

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
        await provider?.remove(path);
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
      await provider?.remove(path);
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
      // Pinned per object so a later switch does not orphan this file.
      provider: provider?.kind || 'supabase',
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
    let write = await client.from('storage_objects').upsert(row, { onConflict: 'object_path' });

    // A deployment that has not run migration 20261021170000 has no `provider`
    // column, and PostgREST rejects the WHOLE row for one unknown key. Keep
    // such a deployment uploading exactly as before — but only while it still
    // writes to Supabase, because only then is "where are the bytes?" obvious.
    const providerColumnMissing = Boolean(
      write.error && /provider/i.test(String(write.error.message || '')),
    );
    if (providerColumnMissing && provider?.kind === 'supabase') {
      const { provider: _legacyProvider, ...legacyRow } = row;
      void _legacyProvider;
      write = await client
        .from('storage_objects')
        .upsert(legacyRow, { onConflict: 'object_path' });
    }

    if (write.error) {
      // Storage that cannot be counted must not be handed out for free.
      await provider?.remove(path);
      res.status(503).json({
        ok: false,
        code: providerColumnMissing ? 'MIGRATION_MISSING' : 'LEDGER_UNAVAILABLE',
        message: providerColumnMissing
          ? 'Uploads are paused until this school\'s storage is upgraded. An administrator can finish the pending update and try again.'
          : 'Uploads are paused while the storage ledger is updated. An administrator can finish the pending update and try again.',
      });
      return;
    }

    const signedUrl = await provider?.signGet(path, ttl);
    res.status(201).json({
      ok: true,
      path,
      bytes: size,
      mimetype,
      url: signedUrl,
      expiresAt: new Date(Date.now() + ttl * 1000).toISOString(),
      plan,
      usedBytes: usage.usedBytes + size,
      remainingBytes: Math.max(0, decision.remainingBytes - size),
    });
  });

/**
   * GET /api/storage/link?listingId=… (or ?path=…)
   *
   * Why this route exists at all: the signed URL handed to the client at
   * upload time is stored on the listing, and an S3-compatible backend (B2)
   * caps a presigned URL at 7 days. A book bought today must still open next
   * month, so the client asks for a fresh link instead of trusting the stored
   * one — and this route is where the entitlement is re-checked, every time.
   *
   * TTL is deliberately short (1 hour): long enough to open a book, short
   * enough that a leaked link stops working.
   */
  app.get('/api/storage/link', deps.requireAppAuth, deps.limiter, async (req: Request, res: Response) => {
    const client = deps.getSupabaseRest();
    if (!client || !provider) {
      noBackend(res);
      return;
    }
    const uid = callerId(req);
    if (!uid) {
      res.status(401).json({ ok: false, code: 'SESSION_MISSING', message: 'Sign in to open this file.' });
      return;
    }

    const path = String(req.query?.path || '').slice(0, 400);
    const itemId = String(req.query?.listingId || req.query?.itemId || '').slice(0, 120);
    if ((!path && !itemId) || path.includes('..')) {
      res.status(400).json({ ok: false, code: 'BAD_REQUEST', message: 'Which file?' });
      return;
    }

    let row: StorageRow | null = null;
    if (path) {
      const { data } = await client
        .from('storage_objects')
        .select('owner_id, object_path, listing_id, status, provider')
        .eq('object_path', path)
        .maybeSingle();
      row = (data as StorageRow | null) || null;
    } else {
      const query = client
        .from('storage_objects')
        .select('owner_id, object_path, listing_id, status, provider')
        .eq('listing_id', itemId)
        .in('status', ['live', 'retained']);
      // Newest first: a re-uploaded version is the one the buyer should get.
      const ordered =
        typeof (query as { order?: unknown }).order === 'function'
          ? (query as unknown as { order: (c: string, o: { ascending: boolean }) => typeof query }).order(
              'created_at',
              { ascending: false },
            )
          : query;
      const { data } = await ordered.limit(1).maybeSingle();
      row = (data as StorageRow | null) || null;
    }

    if (!row?.object_path) {
      res.status(404).json({ ok: false, code: 'NOT_FOUND', message: 'This file is not in storage.' });
      return;
    }
    if (!(await mayReadObject(client, uid, row))) {
      res.status(403).json({
        ok: false,
        code: 'NOT_OWNED',
        message: 'You do not have access to this file.',
      });
      return;
    }

    const owner = providerFor(row.provider);
    if (!owner) {
      res.status(409).json({
        ok: false,
        code: 'PROVIDER_NOT_CONFIGURED',
        message:
          'This file is stored on a storage backend that is no longer configured. Restore its credentials or re-upload the file.',
      });
      return;
    }

    const linkTtl = Math.min(3600, owner.maxLinkTtlSeconds);
    const url = await owner.signGet(row.object_path, linkTtl);
    if (!url) {
      res.status(502).json({
        ok: false,
        code: 'LINK_FAILED',
        message: 'The file could not be opened right now. Try again.',
      });
      return;
    }
    res.json({
      ok: true,
      url,
      path: row.object_path,
      expiresAt: new Date(Date.now() + linkTtl * 1000).toISOString(),
      provider: owner.kind,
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
      .select('id, listing_id, status, provider')
      .eq('owner_id', id)
      .eq('object_path', path)
      .maybeSingle();
    const row = found as StorageRow | null;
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
      await providerFor(row.provider)?.remove(path);
      await client
        .from('storage_objects')
        .update({ status: 'deleted', deleted_at: new Date().toISOString() })
        .eq('object_path', path);
    }

    res.json({ ok: true, retained });
  });
}
