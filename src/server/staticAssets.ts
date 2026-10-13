import path from 'node:path';

const IMMUTABLE_CACHE = 'public, max-age=31536000, immutable';

/**
 * Only Vite's fingerprinted files under dist/assets are safe to cache for a
 * year. Public/ files, index.html and the service worker can change without a
 * filename change, so clients must revalidate them.
 */
export function staticAssetCacheControl(distPath: string, filePath: string): string | undefined {
  const relative = path.relative(distPath, filePath).split(path.sep).join('/');
  if (relative === 'index.html' || relative === 'sw.js') return 'no-cache';
  if (/^assets\/[^/]+-[A-Za-z0-9_-]{8}\.(?:js|mjs|css|svg|png|jpe?g|webp|avif|gif|ico|woff2?|ttf|otf|wasm)$/.test(relative)) {
    return IMMUTABLE_CACHE;
  }
  return undefined; // Express defaults to max-age=0 for non-hashed assets.
}
