/**
 * File uploads for chat attachments.
 *
 * With Supabase configured the file is uploaded to the server's `/api/uploads`
 * endpoint (multer → Supabase Storage) and the returned public URL is what
 * callers persist. In demo/local mode there is no backend, so we fall back to a
 * local preview (data URL for images, object URL otherwise).
 */

import { logger } from '../lib/logger';
import { serverDataPlaneAvailable } from '../lib/config';
import { authorizedFetch, authFailureMessage } from './serverAuth';
import { isAllowedUploadType } from '../lib/storageQuota';
import { parseSignedUploadUrl } from '../lib/uploadUrl';

const MAX_BYTES = 10 * 1024 * 1024; // 10MB

/**
 * Vercel caps a function's request body at 4.5 MB on every plan. A file below
 * this can go through `/api/uploads`; anything larger MUST go straight to
 * storage with a presigned URL, or it dies with `413`.
 */
export const DIRECT_UPLOAD_THRESHOLD = 4 * 1024 * 1024;

/** Client-side validation. Returns an error message, or null when the file is OK. */
export function validateUploadFile(file: File | null | undefined): string | null {
  if (!file) return null;
  if (file.size > MAX_BYTES) {
    return 'File exceeds the 10MB limit. Please choose a smaller file.';
  }
  const ok =
    file.type.startsWith('image/') ||
    file.type === 'application/pdf' ||
    file.type.startsWith('video/') ||
    file.type.startsWith('audio/');
  if (!ok) {
    return 'Only images, PDF, short video or audio files are allowed.';
  }
  return null;
}

export interface UploadResult {
  ok: boolean;
  url?: string;
  /** Storage object path — what a submission row stores (a URL expires). */
  path?: string;
  error?: string;
}

/** Branding images (avatar / institution logo / banner) are smaller than chat
 *  attachments and must be images — a PDF logo makes no sense. */
const MAX_IMAGE_BYTES = 2 * 1024 * 1024; // 2MB

/** Client-side validation for a branding image. Null when the file is OK. */
export function validateImageFile(file: File | null | undefined): string | null {
  if (!file) return 'No file selected.';
  if (!file.type.startsWith('image/')) {
    return 'Please choose an image file (PNG, JPG, WEBP or SVG).';
  }
  if (file.size > MAX_IMAGE_BYTES) {
    return `Image is larger than ${Math.round(MAX_IMAGE_BYTES / (1024 * 1024))}MB. Please choose a smaller file.`;
  }
  return null;
}

/**
 * Upload a branding image (profile avatar, institution logo, institution
 * banner). Supabase mode → `/api/uploads`; local/demo mode → a local data-URL
 * preview, so the control still works with no backend.
 */
export async function uploadImageFile(file: File): Promise<UploadResult> {
  const invalid = validateImageFile(file);
  if (invalid) return { ok: false, error: invalid };
  const res = await uploadChatFile(file);
  return res.ok && res.url
    ? { ok: true, url: res.url }
    : { ok: false, error: res.error || 'Upload failed. Please try again.' };
}

/**
 * Book / notes ke PDF ka upload.
 *
 * Server ka `/api/uploads` pehle se PDF leta hai (Firebase → Supabase Storage
 * fallback), isliye yahan wahi rasta use hota hai. Book ke liye sirf PDF —
 * image/video nahi — aur limit wahi jo server par hai (10MB default, bade
 * books ke liye link wala option rakha gaya hai).
 */
/**
 * The legacy cap was 10 MB — small enough for notes, far too small for a book,
 * and it was the reason the UI told teachers to paste a link instead. The real
 * ceiling is the account's scope (25 MB personal / 150 MB school pool),
 * checked by the server; this constant is only the absolute ceiling a browser
 * will read, so a 2 GB file is refused before it fills memory.
 */
export const MAX_BOOK_BYTES = 150 * 1024 * 1024; // 150MB

/** PDF-only validation for a book/notes upload. Null when the file is OK. */
export function validateBookFile(file: File | null | undefined): string | null {
  if (!file) return 'Pehle PDF file chuno.';
  const isPdf =
    file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
  if (!isPdf) return 'Sirf PDF file chalegi (notes/book).';
  if (file.size > MAX_BOOK_BYTES) {
    return `File ${Math.round(MAX_BOOK_BYTES / (1024 * 1024))}MB se badi hai — chhoti file chuno ya PDF ka link daalo.`;
  }
  return null;
}

/**
 * Video lecture ka absolute browser-side ceiling.
 *
 * Book jitna hi kahani hai: asli ceiling account ka quota hai
 * (25 MB personal / 150 MB school pool — server `canStore` decide karta hai),
 * isliye ye sirf woh boundary hai jahan browser file padhna band karta hai.
 * Video aksar book se badi hoti hai, isliye isse alag constant rakha hai —
 * quota se bada koi bhi file server par pehle hi 413 kha chuka hoga.
 */
export const MAX_VIDEO_BYTES = 150 * 1024 * 1024; // 150MB

/**
 * Video-file validation (teacher/admin video lecture upload ke liye).
 * Null when the file is OK, warna teacher ki bhasha me error.
 *
 * Extension + MIME dono dekhe jaate hain: browser kabhi-kabhi `video/mp4`
 * ki jagah khaali ya galat type bhejte hain — isliye extension ko fallback
 * rakha hai. Sirf wahi formats jo Study page ka player chalana PEHCHANta hai
 * (`videoLinkKind`: mp4/webm/ogv/ogg/mov/m4v) — `.mkv`/`.avi` jaisi files
 * storage me to chali jati par lecture list me "recognized video" nahi banti,
 * isliye picker se pehle hi saaf mana kar dete hain.
 */
export const VIDEO_UPLOAD_ACCEPT =
  'video/mp4,video/webm,video/quicktime,.mp4,.webm,.mov,.m4v,.ogv,.ogg';

/** Player ke liye sach me chalane/yahi extensions storage me leti hai. */
const PLAYABLE_VIDEO_MIME = /^video\/(mp4|webm|quicktime|x-m4v|ogg|theora|ogv)$/i;

export function validateVideoFile(file: File | null | undefined): string | null {
  if (!file) return 'Pehle video file chuno.';
  const namedVideo = /\.(mp4|webm|ogv|ogg|mov|m4v)$/i.test(file.name);
  const isVideo = namedVideo || PLAYABLE_VIDEO_MIME.test(file.type || '');
  if (!isVideo) {
    return 'Sirf MP4, WEBM ya MOV chalegi (browser player yahi chalata hai). Baki formats ke liye YouTube/Vimeo link daalo.';
  }
  if (file.size > MAX_VIDEO_BYTES) {
    return `Video ${Math.round(MAX_VIDEO_BYTES / (1024 * 1024))}MB se badi hai — chhoti file chuno ya YouTube/Vimeo ka link daalo.`;
  }
  return null;
}

/**
 * Upload a video lecture. Supabase mode → presigned direct upload (video
 * 4.5 MB se badi hoti hai, isliye direct hi primary rasta); local/demo mode →
 * local object-URL preview, taaki flow bina backend ke bhi chale.
 */
export async function uploadVideoFile(
  file: File,
  options: Omit<DirectUploadOptions, 'scope'> & { scope?: UploadScope } = {},
): Promise<UploadResult> {
  const invalid = validateVideoFile(file);
  if (invalid) return { ok: false, error: invalid };
  if (!serverDataPlaneAvailable()) {
    // Demo/local mode: koi presign server nahi hai. Chat wala 10MB ceiling
    // yahan lectures ke liye galat hai (validateVideoFile already 150MB +
    // playable formats check kar chuka), aur object URL bytes copy nahi karta
    // — isliye video seedha object URL par preview hota hai.
    if (typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function') {
      return { ok: false, error: 'Is browser me video preview support nahi hai.' };
    }
    try {
      return { ok: true, url: URL.createObjectURL(file) };
    } catch {
      return { ok: false, error: 'Video preview taiyar nahi ho payi. Dobara try karo.' };
    }
  }
  const res = await uploadDirectFile(file, { ...options, scope: options.scope || 'material' });
  return res.ok && res.url
    ? { ok: true, url: res.url }
    : { ok: false, error: res.error || 'Upload fail ho gaya. Dobara try karo.' };
}

/** Upload a book PDF. Supabase mode → storage URL; local mode → local preview. */
export async function uploadBookFile(
  file: File,
  options: Omit<DirectUploadOptions, 'scope'> & { scope?: UploadScope } = {},
): Promise<UploadResult> {
  const invalid = validateBookFile(file);
  if (invalid) return { ok: false, error: invalid };
  // Direct upload first: a real book is 20–60 MB and the legacy endpoint dies
  // at 4.5 MB on Vercel. Small files still work through it as a fallback.
  const res = await uploadDirectFile(file, { ...options, scope: options.scope || 'books' });
  return res.ok && res.url
    ? { ok: true, url: res.url }
    : { ok: false, error: res.error || 'Upload fail ho gaya. Dobara try karo.' };
}

/** A storage scope the server recognises (see src/lib/storageQuota.ts). */
export type UploadScope = 'books' | 'material' | 'maps' | 'questions' | 'chat';

export interface DirectUploadOptions {
  scope: UploadScope;
  /** Ties the object to a marketplace listing, so a paid sale can retain it. */
  listingId?: string;
  /** Bytes uploaded so far, for a progress bar. */
  onProgress?: (loaded: number, total: number) => void;
  signal?: AbortSignal;
}

/** SHA-256 of a file, hex. Used to skip a re-upload of identical bytes. */
async function fileSha256(file: File): Promise<string | null> {
  try {
    if (!file.size || typeof crypto === 'undefined' || !crypto.subtle) return null;
    const digest = await crypto.subtle.digest('SHA-256', await file.arrayBuffer());
    return Array.from(new Uint8Array(digest))
      .map((byte) => byte.toString(16).padStart(2, '0'))
      .join('');
  } catch {
    return null;
  }
}

/**
 * Upload straight to storage with a presigned URL — the only path that can carry
 * a real book.
 *
 * Three steps, because each one answers a question the others cannot:
 *
 *   presign  → may I, and where?
 *   PUT      → the bytes travel browser → storage; the app server never holds
 *              them, so Vercel's 4.5 MB function-body cap does not apply
 *   complete → what actually landed? (the server re-reads the size and writes
 *              the quota ledger)
 *
 * `XHR` rather than `fetch` for the PUT: it is the only browser API that
 * reports upload progress, and a 60 MB book with a silent screen looks frozen.
 * It also avoids CORS preflight surprises — Supabase's upload endpoint accepts
 * the simple PUT that a presigned URL is designed for.
 */
export async function uploadDirectFile(
  file: File,
  options: DirectUploadOptions,
): Promise<UploadResult> {
  if (!isAllowedUploadType(file.type)) {
    return { ok: false, error: 'Only PDF, image, audio or video files can be uploaded.' };
  }
  // Already-cancelled upload: the signal was aborted before we got here (the
  // chooser was dismissed, the sheet closed), so do not spend the user's data
  // on bytes nobody is waiting for. The PUT below does listen for abort, but
  // only from that point on.
  if (options.signal?.aborted) {
    return { ok: false, error: 'Upload cancelled.' };
  }
  if (!serverDataPlaneAvailable()) {
    // Demo/local mode has no server to sign anything — keep the preview.
    return uploadChatFile(file);
  }

  const sha256 = await fileSha256(file);

  let presign: {
    ok?: boolean;
    reused?: boolean;
    path?: string;
    uploadUrl?: string;
    url?: string | null;
    message?: string;
  } | null = null;
  try {
    const res = await authorizedFetch('/api/uploads/presign', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        scope: options.scope,
        filename: file.name,
        mimetype: file.type || 'application/octet-stream',
        size: file.size,
        sha256,
        listingId: options.listingId,
      }),
    });
    presign = await res.json().catch(() => null);
    if (!res.ok) {
      const friendly = authFailureMessage(res);
      if (friendly) return { ok: false, error: friendly };
      // No backend to sign with (older deploy): fall back to the legacy
      // endpoint for small files rather than a dead upload button.
      if (res.status === 503 && file.size <= DIRECT_UPLOAD_THRESHOLD) {
        return uploadChatFile(file);
      }
      return {
        ok: false,
        error: presign?.message || `Upload could not start (HTTP ${res.status}).`,
      };
    }
  } catch (err) {
    if (file.size <= DIRECT_UPLOAD_THRESHOLD) return uploadChatFile(file);
    return { ok: false, error: (err as Error)?.message || 'Upload could not start.' };
  }

  if (!presign?.ok) return { ok: false, error: presign?.message || 'Upload could not start.' };

  // Identical bytes already stored: nothing to upload, and nothing extra on
  // the quota ledger.
  if (presign.reused && presign.url) {
    return { ok: true, url: presign.url, path: presign.path };
  }

  if (!presign.uploadUrl || !presign.path) {
    return { ok: false, error: 'The upload URL was missing from the server response.' };
  }

  const putError = await new Promise<string | null>((resolve) => {
    const xhr = new XMLHttpRequest();
    xhr.open('PUT', presign.uploadUrl as string, true);
    // Supabase rejects a type that differs from the presigned one.
    xhr.setRequestHeader('Content-Type', file.type || 'application/octet-stream');
    xhr.setRequestHeader('cache-control', '3600');
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) options.onProgress?.(event.loaded, event.total);
    };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) resolve(null);
      else resolve(`Upload failed (HTTP ${xhr.status}).`);
    };
    xhr.onerror = () => resolve('The upload was interrupted. Check the connection and try again.');
    xhr.onabort = () => resolve('Upload cancelled.');
    if (options.signal) {
      options.signal.addEventListener('abort', () => xhr.abort(), { once: true });
    }
    xhr.send(file);
  });
  if (putError) return { ok: false, error: putError };

  try {
    const res = await authorizedFetch('/api/uploads/complete', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        path: presign.path,
        scope: options.scope,
        sha256,
        originalName: file.name,
        listingId: options.listingId,
        mimetype: file.type,
      }),
    });
    const done = await res.json().catch(() => null);
    if (!res.ok || !done?.url) {
      return {
        ok: false,
        error: done?.message || 'The file reached storage but could not be recorded.',
      };
    }
    return { ok: true, url: done.url, path: String(done.path || presign.path || '') };
  } catch (err) {
    return { ok: false, error: (err as Error)?.message || 'The upload could not be confirmed.' };
  }
}

/**
 * What is left in this account's storage allowance — read before a file is
 * chosen so the limit is visible instead of being discovered by failure.
 */
export interface StorageQuotaSnapshot {
  ok: boolean;
  plan?: string;
  usedBytes?: number;
  usedFiles?: number;
  remainingBytes?: number;
  remainingFiles?: number;
  perFileBytes?: number;
  usedLabel?: string;
  totalLabel?: string;
  perFileLabel?: string;
  error?: string;
}

export async function fetchStorageQuota(): Promise<StorageQuotaSnapshot> {
  if (!serverDataPlaneAvailable()) {
    console.warn('[storage] quota unavailable: the server data plane is not configured on this build');
    return { ok: false, error: 'Storage is not available right now. Try again in a moment.' };
  }
  try {
    const res = await authorizedFetch('/api/storage/quota');
    const data = await res.json().catch(() => null);
    if (!res.ok || !data?.ok) {
      return { ok: false, error: data?.message || `Could not read storage (HTTP ${res.status}).` };
    }
    return {
      ok: true,
      plan: data.plan,
      usedBytes: Number(data.usedBytes || 0),
      usedFiles: Number(data.usedFiles || 0),
      remainingBytes: Number(data.remainingBytes || 0),
      remainingFiles: Number(data.remainingFiles || 0),
      perFileBytes: Number(data.limits?.perFileBytes || 0),
      usedLabel: data.usedLabel,
      totalLabel: data.totalLabel,
      perFileLabel: data.perFileLabel,
    };
  } catch (err) {
    return { ok: false, error: (err as Error)?.message || 'Could not read storage.' };
  }
}

/** Human-readable allowance, for the line under an upload button. */
export function describeStorage(quota: StorageQuotaSnapshot | null): string {
  if (!quota || !quota.ok) return '';
  return `${quota.usedLabel} of ${quota.totalLabel} used — one file up to ${quota.perFileLabel}.`;
}

/** Read a file as a data URL (demo-mode preview for images). */
function readAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Could not read the file.'));
    reader.readAsDataURL(file);
  });
}

/**
 * Upload a chat attachment.
 *   - Supabase mode → POST multipart to `/api/uploads`, returns the storage URL.
 *   - Demo mode     → local preview URL (data URL for images, object URL otherwise).
 */
export async function uploadChatFile(file: File): Promise<UploadResult> {
  const invalid = validateUploadFile(file);
  if (invalid) return { ok: false, error: invalid };

  // A doubt-chat video is often 5–10 MB: above Vercel's 4.5 MB function-body
  // cap, so the legacy multipart path cannot carry it. Route big attachments
  // through the same presigned direct upload the books use. `uploadDirectFile`
  // only falls back to THIS function for files below the threshold, so there
  // is no recursion.
  if (serverDataPlaneAvailable() && file.size > DIRECT_UPLOAD_THRESHOLD) {
    return uploadDirectFile(file, { scope: 'chat' });
  }

  if (serverDataPlaneAvailable()) {
    try {
      const form = new FormData();
      form.append('file', file);
      // M4: /api/uploads requires the uploader's session (and now returns a
      // time-boxed signed URL, not a permanent public one). FormData sets its
      // own Content-Type; authorizedFetch attaches whichever credential this
      // login produced (Supabase JWT or the server's own app session) and
      // self-heals a stale one (refresh + retry on 401), so an overnight tab
      // never fails an upload with a raw session-token error.
      const res = await authorizedFetch('/api/uploads', {
        method: 'POST',
        body: form,
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        const friendly = authFailureMessage(res);
        if (friendly) return { ok: false, error: friendly };
        return {
          ok: false,
          error: (data as { message?: string } | null)?.message || `Upload failed (HTTP ${res.status}).`,
        };
      }
      const url = (data as { url?: string } | null)?.url;
      if (!url) return { ok: false, error: 'Upload succeeded but returned no URL.' };
      return { ok: true, url };
    } catch (err) {
      // The storage backend refused or is missing — a local preview still lets
      // the message go out on this device, which beats a dead attach button.
      logger.warn('[upload] server upload failed, falling back to a local preview:', (err as Error)?.message);
    }
  }

  // Demo/local mode: build a local preview URL.
  try {
    if (file.type.startsWith('image/')) {
      const dataUrl = await readAsDataUrl(file);
      return { ok: true, url: dataUrl };
    }
    return { ok: true, url: URL.createObjectURL(file) };
  } catch (err) {
    return { ok: false, error: (err as Error)?.message || 'Could not prepare the file preview.' };
  }
}

/**
 * M4: renew an expired Supabase signed attachment URL. The object path is
 * recovered from the stored URL (…/object/sign/<bucket>/<path>?token=…) and
 * re-signed for members of `channelId`. Non-Supabase URLs (Firebase token
 * links, data/blob previews) need no renewal and come back unchanged.
 */
export async function refreshUploadUrl(storedUrl: string, channelId: string): Promise<string> {
  const ref = parseSignedUploadUrl(storedUrl);
  if (!ref) return storedUrl;
  return (await resignUploadObject(ref.path, channelId)) || storedUrl;
}

/**
 * Ask the server for a fresh signature on an object path.
 *
 * `channelId` is only needed when the caller is not the uploader (a chat
 * attachment someone else sent). Branding images — avatars, institution
 * logo/banner — are authorised by the server on their own, because they are
 * shown to every signed-in user. Returns null when the server refuses, so the
 * caller keeps whatever URL it had instead of blanking the picture.
 */
export async function resignUploadObject(objectPath: string, channelId?: string): Promise<string | null> {
  const path = String(objectPath || '').trim();
  if (!path || path.includes('..')) return null;
  try {
    const query = `path=${encodeURIComponent(path)}${
      channelId ? `&channelId=${encodeURIComponent(channelId)}` : ''
    }`;
    // authorizedFetch attaches the credential and refreshes a stale session
    // before giving up — a picture stays viewable instead of dying on an
    // expired access token.
    const res = await authorizedFetch(`/api/uploads/signed?${query}`);
    if (!res.ok) return null;
    const data = (await res.json().catch(() => null)) as { ok?: boolean; url?: string } | null;
    return data?.ok && data.url ? data.url : null;
  } catch {
    return null;
  }
}

/**
 * Heal a picture whose signed URL has expired — once per element.
 *
 * Uploaded files are private and go out as time-boxed signatures, but the URL
 * is what gets stored on an avatar, a logo, a banner or a book cover. Nothing
 * renewed those, so ~400 days after the upload (seven days on an S3 backend)
 * every face in the app silently became a blank box.
 *
 * Called from ONE capture-phase `error` listener (see AppContext), so it covers
 * every `<img>` in the app without each call site knowing about signatures.
 * Safe for anything else: a non-upload URL (data:, blob:, a plain link) returns
 * false and the element is left exactly as it was.
 */
export async function healBrokenImage(img: HTMLImageElement | null | undefined): Promise<boolean> {
  if (!img || typeof img.tagName !== 'string' || img.tagName.toUpperCase() !== 'IMG') return false;
  if (img.dataset.resignAttempted === '1') return false;
  const ref = parseSignedUploadUrl(img.currentSrc || img.src);
  if (!ref) return false;
  img.dataset.resignAttempted = '1';
  const fresh = await resignUploadObject(ref.path);
  if (!fresh) return false;
  img.src = fresh;
  return true;
}
