/**
 * normalizeQuestionImageUrl — turns a pasted "share" link into something an
 * <img src> can actually render.
 *
 * The admin's real workflow (per the owner's explicit request): keep the
 * actual diagram/graph file in their own Google Drive, set it to "Anyone with
 * the link can view", and paste that ordinary share link into the question
 * form. Google Drive's share link
 *   https://drive.google.com/file/d/<ID>/view?usp=sharing
 * is an HTML viewer page, not an image — browsers cannot embed it with
 * <img src=…>. The direct-view form
 *   https://drive.google.com/uc?export=view&id=<ID>
 * does render as a raw image. This function rewrites the former into the
 * latter so the admin never has to know the difference; any other absolute
 * http(s) URL (any image host, not just Drive) passes through unchanged.
 *
 * Shared by the server (stores the normalized form so every reader — the
 * admin console, the PYQ practice UI, the live test engine — gets a URL that
 * already renders) and the client preview (shows the same result before
 * saving).
 */
export function normalizeQuestionImageUrl(raw: string | null | undefined): string {
  const url = String(raw ?? '').trim();
  if (!url) return '';

  // .../file/d/<ID>/view...  or  .../file/d/<ID>/edit...
  const fileMatch = url.match(/drive\.google\.com\/file\/d\/([^/]+)/i);
  if (fileMatch) return `https://drive.google.com/uc?export=view&id=${fileMatch[1]}`;

  // .../open?id=<ID>  or  already .../uc?...id=<ID>
  const idParamMatch = url.match(/drive\.google\.com\/(?:open|uc)\?[^#]*\bid=([^&#]+)/i);
  if (idParamMatch) return `https://drive.google.com/uc?export=view&id=${idParamMatch[1]}`;

  return url;
}

/** Only accept http(s) — never a `javascript:`/`data:` URL pasted into a form. */
export function isSafeImageUrl(url: string): boolean {
  if (!url) return true; // empty/omitted is fine, the field is optional
  return /^https:\/\//i.test(url) || /^http:\/\//i.test(url);
}
