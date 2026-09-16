/**
 * @vitest-environment jsdom
 *
 * QA-STU-14 (2026-09-14 student sweep): the seed content and several avatars
 * hot-link images.unsplash.com / api.dicebear.com, so offline or behind a
 * school firewall the student got a broken-image gutter with no explanation.
 * The fix is one capture-phase listener that swaps any failed remote image for a
 * local inline tile — exactly once, and never for images that are already local.
 */
import { describe, it, expect, beforeEach } from 'vitest';
import { applyImageFallback, installRemoteImageFallback, PLACEHOLDER_IMAGE } from '../remoteImageFallback';

beforeEach(() => {
  document.body.innerHTML = '';
});

describe('remote image fallback', () => {
  it('replaces a failed third-party image with an inline tile', () => {
    const img = document.createElement('img');
    img.setAttribute('src', 'https://images.unsplash.com/photo-1546410531-bb4caa6b424d?w=150');
    img.setAttribute('alt', 'Institution logo');
    document.body.appendChild(img);

    applyImageFallback(img);

    expect(img.getAttribute('src')).toBe(PLACEHOLDER_IMAGE);
    expect(PLACEHOLDER_IMAGE.startsWith('data:image/svg+xml')).toBe(true);
    expect(img.getAttribute('alt'), 'accessibility text must survive the swap').toBe('Institution logo');
    expect(img.getAttribute('data-failed-src')).toContain('images.unsplash.com');
  });

  it('cannot loop: a second failure leaves the placeholder in place', () => {
    const img = document.createElement('img');
    img.setAttribute('src', 'https://api.dicebear.com/7.x/bottts/svg?seed=x');
    document.body.appendChild(img);

    applyImageFallback(img);
    const swapped = img.getAttribute('src');
    applyImageFallback(img);
    expect(img.getAttribute('src')).toBe(swapped);
  });

  it('is installed once and catches image errors from the whole tree', () => {
    installRemoteImageFallback();
    installRemoteImageFallback(); // idempotent

    const img = document.createElement('img');
    img.setAttribute('src', 'https://images.unsplash.com/photo-abc');
    document.body.appendChild(img);
    img.dispatchEvent(new Event('error', { bubbles: false }));

    expect(img.getAttribute('src')).toBe(PLACEHOLDER_IMAGE);
  });

  it('leaves local/inline sources alone', () => {
    const img = document.createElement('img');
    img.setAttribute('src', '/vite.svg');
    document.body.appendChild(img);
    img.dispatchEvent(new Event('error', { bubbles: false }));
    expect(img.getAttribute('src')).toBe('/vite.svg');
  });
});
