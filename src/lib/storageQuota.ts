/**
 * File storage quotas — one rulebook, shared by the browser and the server.
 *
 * Why this file exists
 * --------------------
 * Uploads used to be "10 MB, no questions asked". That is not a limit, it is a
 * suggestion: a teacher can re-upload the same 10 MB book five times, a school
 * can accidentally fill the bucket with duplicate PDFs, and the bill lands on
 * the platform. The buyer-facing promise (a purchased book stays available even
 * if the teacher deletes the listing) also means objects cannot simply be
 * deleted to make room.
 *
 * So the quota is a ledger, not a guess: every stored object is a row with its
 * byte count, and what a teacher may upload next is decided from the SUM of
 * those rows. The numbers live here so that the client can disable a button
 * with the same arithmetic the server will enforce — and so a test can pin the
 * table without booting either side.
 *
 * Deliberately pure: no React, no fetch, no Supabase. `canStore()` is a
 * function of (plan, used, incoming) and nothing else.
 */

/** Paid plans no longer buy extra storage — storage is a cost guard, not a plan perk. */
export type StoragePlan = 'free' | 'institution';

export interface QuotaLimits {
  /** Largest single file, in bytes. */
  perFileBytes: number;
  /** Total bytes across every live object owned by this account. */
  totalBytes: number;
  /** Number of live objects. */
  maxFiles: number;
}

const MB = 1024 * 1024;
const GB = 1024 * MB;

/**
 * The proposed table (see docs/QUESTION_BANK_AND_LIBRARY_PLAN.md §2), with the
 * paid tier trimmed from the first draft.
 *
 * ₹0 teachers still get a usable allowance — one full textbook and a term's
 * notes — because a teacher who cannot upload anything never sees the value and
 * never upgrades. The paid tier is about VOLUME (a 300-page book, a whole
 * year's material), which is exactly what a working faculty needs.
 */
export const STORAGE_QUOTA: Record<StoragePlan, QuotaLimits> = {
  free: { perFileBytes: 25 * MB, totalBytes: 100 * MB, maxFiles: 10 },
  institution: { perFileBytes: 150 * MB, totalBytes: 20 * GB, maxFiles: 2000 },
};

export const STORAGE_PLAN_LABELS: Record<StoragePlan, string> = {
  free: 'Free',
  institution: 'School',
};

/**
 * Which plan an account is on.
 *
 * `plan` wins when it is set explicitly (a paying teacher, a school pool);
 * otherwise the role decides, because an institution admin's uploads belong to
 * the school's pool and not to their personal allowance.
 */
export function resolveStoragePlan(input: { role?: string | null }): StoragePlan {
  // A school admin's uploads belong to the campus pool; everybody else (students,
  // parents, independent teachers — paying or not) gets the personal allowance.
  // There is deliberately NO paid tier: buying a pass does not buy storage, so
  // `profiles.storage_plan` was retired (migration 20261027173512).
  return input.role === 'institution_admin' ? 'institution' : 'free';
}

export interface QuotaUsage {
  usedBytes: number;
  usedFiles: number;
}

export interface QuotaDecision {
  ok: boolean;
  /** Why the upload was refused, in the teacher's words (null when ok). */
  reason: string | null;
  remainingBytes: number;
  remainingFiles: number;
  limits: QuotaLimits;
}

export function formatBytes(bytes: number): string {
  const value = Number(bytes) || 0;
  if (value < 1024) return `${value} B`;
  if (value < MB) return `${(value / 1024).toFixed(0)} KB`;
  if (value < GB) {
    const mb = value / MB;
    // Whole numbers read as "5 MB", not "5.0 MB" — the decimal only appears
    // when it carries information.
    if (Number.isInteger(mb) || mb >= 10) return `${Math.round(mb)} MB`;
    return `${mb.toFixed(1)} MB`;
  }
  return `${(value / GB).toFixed(1)} GB`;
}

/**
 * May this account store one more file of `incomingBytes`?
 *
 * Checked twice on purpose: once in the browser (so the teacher learns before
 * uploading a 60 MB book on a phone data plan) and once on the server (because
 * the browser is not the authority). Same function, same answer.
 */
export function canStore(
  plan: StoragePlan,
  usage: QuotaUsage,
  incomingBytes: number,
  options: { replacingBytes?: number } = {},
): QuotaDecision {
  const limits = STORAGE_QUOTA[plan] || STORAGE_QUOTA.free;
  // A replacement (new version of the same book) frees the old bytes.
  const replacing = Math.max(0, Math.min(Number(options.replacingBytes) || 0, usage.usedBytes));
  const usedBytes = Math.max(0, usage.usedBytes - replacing);
  const usedFiles = Math.max(0, usage.usedFiles - (replacing > 0 ? 1 : 0));
  const incoming = Math.max(0, Math.ceil(Number(incomingBytes) || 0));

  const remainingBytes = Math.max(0, limits.totalBytes - usedBytes);
  const remainingFiles = Math.max(0, limits.maxFiles - usedFiles);

  if (incoming <= 0) {
    return { ok: false, reason: 'The file is empty.', remainingBytes, remainingFiles, limits };
  }
  if (incoming > limits.perFileBytes) {
    return {
      ok: false,
      reason: `One file can be at most ${formatBytes(limits.perFileBytes)} on the ${STORAGE_PLAN_LABELS[plan]} plan — this one is ${formatBytes(incoming)}.`,
      remainingBytes,
      remainingFiles,
      limits,
    };
  }
  if (remainingFiles <= 0) {
    return {
      ok: false,
      reason: `The ${STORAGE_PLAN_LABELS[plan]} plan holds ${limits.maxFiles} files and all of them are used. Delete an old file to make room.`,
      remainingBytes,
      remainingFiles,
      limits,
    };
  }
  if (incoming > remainingBytes) {
    return {
      ok: false,
      reason: `Only ${formatBytes(remainingBytes)} of storage is left on the ${STORAGE_PLAN_LABELS[plan]} plan; this file is ${formatBytes(incoming)}.`,
      remainingBytes,
      remainingFiles,
      limits,
    };
  }
  return { ok: true, reason: null, remainingBytes, remainingFiles, limits };
}

/** Where an object lives. Prefixes keep books, maps and question PDFs apart. */
export type StorageScope = 'books' | 'material' | 'maps' | 'questions' | 'chat';

const SAFE_SCOPE: StorageScope[] = ['books', 'material', 'maps', 'questions', 'chat'];

export function isStorageScope(value: unknown): value is StorageScope {
  return SAFE_SCOPE.includes(String(value) as StorageScope);
}

const EXTENSION_BY_MIME: Record<string, string> = {
  'application/pdf': 'pdf',
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'audio/mpeg': 'mp3',
  'audio/mp4': 'm4a',
  'audio/webm': 'webm',
  // Video Lecture uploads: extension isi se nikalti hai, aur Study page ka
  // `videoLinkKind` inhi extensions ko file-video pehchanta hai. Koi nayi
  // video mime yahan na aayi to object `.bin` ban jayega — lecture app me
  // "recognized video" nahi lagega.
  'video/mp4': 'mp4',
  'video/webm': 'webm',
  'video/quicktime': 'mov',
  'video/x-m4v': 'm4v',
  'video/ogg': 'ogv',
  'video/theora': 'ogv',
};

/**
 * The extension the object gets, decided from the MIME type and never from the
 * uploaded name. A file called `notes.pdf` that arrives as `text/html` must not
 * be stored as `.pdf` — the browser would then open it as a document.
 */
export function extensionFor(mimetype: string, filename = ''): string {
  const type = String(mimetype || '').toLowerCase();
  if (type) {
    // A declared type is authoritative. `text/html` arriving as `notes.pdf`
    // gets `.bin`: the browser must not be handed something it will render as
    // a document just because the uploader named it that way.
    return EXTENSION_BY_MIME[type] || 'bin';
  }
  const fromName = String(filename).toLowerCase().match(/\.([a-z0-9]{1,5})$/)?.[1];
  return fromName || 'bin';
}

/** Strip everything a path cannot carry, and cap the length. */
export function slugifyFilename(filename: string): string {
  const base = String(filename || 'file')
    .replace(/\.[a-z0-9]{1,5}$/i, '')
    .normalize('NFKD')
    .replace(/[^\w\s.-]/g, '')
    .replace(/\.{2,}/g, '.')
    .replace(/^[.\s-]+|[.\s-]+$/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 48)
    .replace(/^[.-]+|[.-]+$/g, '');
  return base || 'file';
}

/**
 * `…/<owner>/<scope>/<random>-<slug>.<ext>` — owner-first so an RLS/storage
 * policy can check the first segment against the caller's id, and the random
 * part so two teachers uploading "notes.pdf" never collide.
 */
export function buildStoragePath(input: {
  ownerId: string;
  scope: StorageScope;
  filename: string;
  mimetype?: string;
  now?: number;
  random?: string;
}): string {
  const owner = String(input.ownerId || 'anon').replace(/[^\w-]/g, '').slice(0, 40) || 'anon';
  const scope = isStorageScope(input.scope) ? input.scope : 'material';
  const ext = extensionFor(input.mimetype || '', input.filename);
  const stamp = (input.now ?? Date.now()).toString(36);
  const random = (input.random || Math.random().toString(36).slice(2, 8)).slice(0, 8);
  return `${owner}/${scope}/${stamp}-${random}-${slugifyFilename(input.filename)}.${ext}`;
}

/**
 * Only these types may be uploaded as material — the same allow-list the server
 * screens, kept here so the file picker can refuse early.
 */
const ALLOWED_PREFIXES = ['image/', 'audio/', 'video/'];

export function isAllowedUploadType(mimetype: string): boolean {
  const type = String(mimetype || '').toLowerCase();
  return type === 'application/pdf' || ALLOWED_PREFIXES.some((prefix) => type.startsWith(prefix));
}
