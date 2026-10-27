/**
 * Signed upload URLs — how to tell one apart, and what it points at.
 *
 * Every file this app stores lives in a PRIVATE bucket and leaves as a
 * time-boxed signed URL (`/storage/v1/object/sign/<bucket>/<path>?token=…`).
 * That is the right trade for chat attachments, but it means the URL itself
 * expires. The app stores some of those URLs on records that outlive the
 * signature — a profile avatar, an institution logo/banner, a book cover — and
 * until now nothing renewed them: after the window (400 days on Supabase, **7
 * days** on an S3-compatible backend) the picture simply went blank forever.
 *
 * These helpers are pure so the healing logic (`healBrokenImage` in
 * services/uploadService.ts triggers it from any `<img>` error) and the server
 * route can share one definition of "this is an upload URL" and "this is the
 * object path inside it".
 */

const SIGNED_MARKER = '/storage/v1/object/sign/';

export interface SignedUploadRef {
  bucket: string;
  /** `<uid>/<timestamp>-<rand>-<name>` — the object's key inside the bucket. */
  path: string;
}

/**
 * Read `<bucket>/<path>` out of a signed storage URL. `null` for anything that
 * is not one (a data: URL, a blob: preview, a plain https link, a public URL).
 */
export function parseSignedUploadUrl(url: string | null | undefined): SignedUploadRef | null {
  const value = typeof url === 'string' ? url.trim() : '';
  if (!value) return null;
  const at = value.indexOf(SIGNED_MARKER);
  if (at === -1) return null;
  const after = value.slice(at + SIGNED_MARKER.length);
  const queryAt = after.search(/[?#]/);
  const rawPath = (queryAt === -1 ? after : after.slice(0, queryAt)).replace(/^\/+/, '');
  const segments = rawPath.split('/').filter(Boolean).map(safeDecode);
  if (segments.length < 2) return null;
  const [bucket, ...rest] = segments;
  const path = rest.join('/');
  if (!bucket || !path || path.includes('..')) return null;
  return { bucket, path };
}

function safeDecode(segment: string): string {
  try {
    return decodeURIComponent(segment);
  } catch {
    return segment;
  }
}

/**
 * When the signature stops working, or `null` when the URL carries no readable
 * expiry (some backends embed it differently — a caller must then rely on the
 * browser's own error, which is exactly what the healer does).
 *
 * Supabase puts a JWT in `?token=`; its `exp` claim is the expiry.
 */
export function signedUploadExpiry(url: string | null | undefined): number | null {
  const value = typeof url === 'string' ? url : '';
  if (!value) return null;
  const match = /[?&]token=([^&]+)/.exec(value);
  if (!match) return null;
  try {
    const token = decodeURIComponent(match[1]);
    const payload = token.split('.')[1];
    if (!payload) return null;
    const json = JSON.parse(base64UrlDecode(payload)) as { exp?: unknown };
    const exp = Number(json?.exp);
    return Number.isFinite(exp) && exp > 0 ? exp * 1000 : null;
  } catch {
    return null;
  }
}

/** Is this URL a signed upload link that can no longer be fetched? */
export function isExpiredSignedUploadUrl(
  url: string | null | undefined,
  now: number = Date.now(),
): boolean {
  if (!parseSignedUploadUrl(url)) return false;
  const expiry = signedUploadExpiry(url);
  return expiry !== null && expiry <= now;
}

function base64UrlDecode(input: string): string {
  const padded = input.replace(/-/g, '+').replace(/_/g, '/');
  const withPadding = padded + '='.repeat((4 - (padded.length % 4)) % 4);
  if (typeof atob === 'function') return atob(withPadding);
  return Buffer.from(withPadding, 'base64').toString('binary');
}
