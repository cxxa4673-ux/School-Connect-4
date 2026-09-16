/**
 * Graceful fallback for images that fail to load.
 *
 * WHY (QA-STU-14, 2026-09-14 student sweep): the seed/demo content and several
 * avatars point at third-party hosts — 113 `images.unsplash.com` URLs and 8
 * `api.dicebear.com` URLs across `src`. On a school network that blocks those
 * domains, offline, or when a hotlink is rate-limited, the student saw an empty
 * bordered box (a `<img>` with no intrinsic size and no alt text collapses to a
 * broken-icon gutter) with nothing in the console explaining it.
 *
 * A per-`<img>` `onError` prop would need touching every render site, and the
 * next person who adds a card would forget it again, so this is installed once
 * at boot: `error` does not bubble, but it DOES capture, so a single listener on
 * `document` sees every failed image in the tree — including ones inside lazy
 * views, modals and the chat lightbox.
 *
 * The replacement is an inline SVG tile (no network, cannot fail again), and the
 * element is flagged first so a second error can never loop.
 */

/** Set on every element we have already handled, so the swap is once-per-image. */
const HANDLED = 'data-imgFallback';

/** Neutral tile with a picture glyph — reads as "no image", not as a broken one. */
export const PLACEHOLDER_IMAGE =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
      <rect width="64" height="64" rx="10" fill="#0f172a"/>
      <rect x="0.5" y="0.5" width="63" height="63" rx="9.5" fill="none" stroke="#1e293b"/>
      <g fill="none" stroke="#475569" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
        <rect x="14" y="18" width="36" height="28" rx="4"/>
        <circle cx="24" cy="27" r="3"/>
        <path d="M16 42l11-11 8 8 5-5 8 8"/>
      </g>
    </svg>`
  );

/** True for anything already local/inline, which needs no rescue. */
function needsFallback(src: string | null): src is string {
  if (!src) return false;
  return /^https?:/i.test(src);
}

export function applyImageFallback(img: HTMLElement): void {
  if (img.getAttribute(HANDLED) === '1') return;
  img.setAttribute(HANDLED, '1');
  // Keep the alt text (screen readers were already covered); only the pixels
  // change. `object-contain` keeps avatars from looking stretched.
  img.setAttribute('data-failed-src', img.getAttribute('src') || '');
  img.setAttribute('src', PLACEHOLDER_IMAGE);
  if (typeof img.setAttribute === 'function' && !img.getAttribute('title')) {
    img.setAttribute('title', 'This image could not be loaded (offline or blocked).');
  }
}

/**
 * Install the capture-phase listener. Idempotent, and a no-op outside a browser
 * (SSR / `node`), so tests and the Express server can import it freely.
 */
export function installRemoteImageFallback(): void {
  if (typeof document === 'undefined' || typeof window === 'undefined') return;
  const w = window as typeof window & { __scImageFallbackInstalled?: boolean };
  if (w.__scImageFallbackInstalled) return;
  w.__scImageFallbackInstalled = true;

  document.addEventListener(
    'error',
    (event: Event) => {
      const target = event.target as HTMLElement | null;
      if (!target || typeof target.tagName !== 'string') return;
      if (target.tagName !== 'IMG') return;
      if (!needsFallback(target.getAttribute('src'))) return;
      applyImageFallback(target);
    },
    // `error` never bubbles — capture is the only way to catch it on children.
    true
  );
}
