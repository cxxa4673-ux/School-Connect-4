import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const indexHtml = readFileSync('index.html', 'utf8');
const landingHtml = readFileSync('public/landing.html', 'utf8');
const bootCss = readFileSync('public/boot.css', 'utf8');

describe('HTML shells & static PWA/SEO assets (W3C validation guards)', () => {
  it.each([
    ['index.html', indexHtml],
    ['public/landing.html', landingHtml],
  ])('%s has valid HTML5 void tags, encoded SVG data URIs, and no invalid http-equiv', (_name, html) => {
    expect(html.toLowerCase()).toMatch(/^<!doctype html>/);
    expect(html).not.toMatch(/http-equiv=["']X-Content-Type-Options["']/i);
    // SVG data URIs must percent-encode < and > so W3C validator passes.
    expect(html).not.toMatch(/data:image\/svg\+xml,[^"]*[<>]/);
    // Void elements use HTML5 syntax without XHTML self-closing slashes.
    expect(html).not.toMatch(/<(?:meta|link|img|br|hr|input|source)\b[^>]*\/>/i);
  });

  it('keeps inline <style> blocks out of index.html <body> and serves external /boot.css', () => {
    const body = indexHtml.slice(indexHtml.toLowerCase().indexOf('<body'));
    expect(body).not.toMatch(/<style\b/i);
    expect(indexHtml).toContain('<link rel="stylesheet" href="/boot.css">');
    expect(bootCss).toContain('.sc-boot-loader');
    expect(bootCss).toContain('.sc-boot-ring');
  });

  it('ships complete favicon set, PWA manifests, OG banner, and WebP landing hero', () => {
    for (const asset of [
      'public/favicon.ico',
      'public/favicon-16x16.png',
      'public/favicon-32x32.png',
      'public/icons/apple-touch-icon.png',
      'public/android-chrome-192x192.png',
      'public/android-chrome-512x512.png',
      'public/manifest.webmanifest',
      'public/manifest.json',
      'public/og-banner.png',
      'public/og/og-default.png',
      'public/landing-hero.webp',
    ]) {
      expect(existsSync(asset), `missing ${asset}`).toBe(true);
    }
    expect(landingHtml).toContain('srcset="/landing-hero.webp"');
    expect(landingHtml).toContain('width="900" height="600"');
  });
});
