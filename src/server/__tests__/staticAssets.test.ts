import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { staticAssetCacheControl } from '../staticAssets';

const dist = path.join(process.cwd(), 'dist');
const cacheFor = (relative: string) => staticAssetCacheControl(dist, path.join(dist, relative));

describe('production Express static responses', () => {
  it('gives only fingerprinted Vite assets a one-year immutable cache', () => {
    for (const asset of ['app-aB123_Xy.js', 'app-aB123_Xy.css', 'icon-aB123_Xy.svg', 'font-aB123_Xy.woff2']) {
      expect(cacheFor(`assets/${asset}`)).toBe('public, max-age=31536000, immutable');
    }
    for (const asset of ['assets/app.js', 'assets/nice-background.png', 'icons/logo.svg', 'landing-hero.jpg', 'assets/app-aB123_Xy.js.map']) {
      expect(cacheFor(asset)).toBeUndefined();
    }
    expect(staticAssetCacheControl(dist, path.join(dist, '../outside-AB123_Xy.js'))).toBeUndefined();
  });

  it('revalidates the HTML shell and service worker without caching user-specific APIs', () => {
    expect(cacheFor('index.html')).toBe('no-cache');
    expect(cacheFor('sw.js')).toBe('no-cache');
    expect(cacheFor('api/public-config')).toBeUndefined();
  });

  it('mounts compression in production and applies cache headers only to static files', () => {
    const source = fs.readFileSync(path.join(process.cwd(), 'server.ts'), 'utf8');
    expect(source).toContain('if (IS_PROD) app.use(compression());');
    expect(source).toContain('app.use(express.static(distPath, {');
    expect(source).toContain('staticAssetCacheControl(distPath, filePath)');
    expect(source).toMatch(/app\.get\('\*',[\s\S]{0,150}res\.setHeader\('Cache-Control', 'no-cache'\)/);
    expect(source).toContain("res.setHeader('Cache-Control', 'no-store, max-age=0')");
  });
});
