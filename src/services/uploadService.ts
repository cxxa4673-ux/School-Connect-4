/**
 * File uploads for chat attachments.
 *
 * With Supabase configured the file is uploaded to the server's `/api/uploads`
 * endpoint (multer → Supabase Storage) and the returned public URL is what
 * callers persist. In demo/local mode there is no backend, so we fall back to a
 * local preview (data URL for images, object URL otherwise).
 */

import { getStorageMode } from '../lib/config';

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

  if (getStorageMode() === 'supabase') {
    try {
      const form = new FormData();
      form.append('file', file);
      const res = await fetch('/api/uploads', { method: 'POST', body: form });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        return { ok: false, error: (data as { message?: string } | null)?.message || 'Upload failed.' };
      }
      const url = (data as { url?: string } | null)?.url;
      if (!url) return { ok: false, error: 'Upload succeeded but returned no URL.' };
      return { ok: true, url };
    } catch (err) {
      return { ok: false, error: (err as Error)?.message || 'Upload failed.' };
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
