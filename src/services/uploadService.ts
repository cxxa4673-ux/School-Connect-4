/**
 * File uploads for chat attachments.
 *
 * With Supabase configured the file is uploaded to the server's `/api/uploads`
 * endpoint (multer → Supabase Storage) and the returned public URL is what
 * callers persist. In demo/local mode there is no backend, so we fall back to a
 * local preview (data URL for images, object URL otherwise).
 */

import { logger } from '../lib/logger';
import { getStorageMode, serverDataPlaneAvailable } from '../lib/config';
import { authorizedFetch, authFailureMessage } from './serverAuth';

const MAX_BYTES = 10 * 1024 * 1024; // 10MB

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
export const MAX_BOOK_BYTES = 10 * 1024 * 1024; // 10MB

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

/** Upload a book PDF. Supabase mode → storage URL; local mode → local preview. */
export async function uploadBookFile(file: File): Promise<UploadResult> {
  const invalid = validateBookFile(file);
  if (invalid) return { ok: false, error: invalid };
  const res = await uploadChatFile(file);
  return res.ok && res.url
    ? { ok: true, url: res.url }
    : { ok: false, error: res.error || 'Upload fail ho gaya. Dobara try karo.' };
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
  try {
    const marker = '/storage/v1/object/sign/';
    const at = storedUrl.indexOf(marker);
    if (at === -1) return storedUrl;
    const after = storedUrl.slice(at + marker.length);
    const q = after.indexOf('?');
    const full = (q === -1 ? after : after.slice(0, q)).split('/').filter(Boolean);
    if (full.length < 2) return storedUrl;
    const objectPath = full.slice(1).join('/');
    // authorizedFetch attaches the credential and refreshes a stale session
    // before giving up — a media bubble stays viewable instead of dying on an
    // expired access token.
    const res = await authorizedFetch(
      `/api/uploads/signed?path=${encodeURIComponent(objectPath)}&channelId=${encodeURIComponent(channelId)}`
    );
    const data = (await res.json().catch(() => null)) as { ok?: boolean; url?: string } | null;
    return data?.ok && data.url ? data.url : storedUrl;
  } catch {
    return storedUrl;
  }
}
