#!/usr/bin/env node
/**
 * Repeatable responsive viewport & horizontal-overflow verification script.
 *
 * Visits key views at 320x568, 375x812, 768x1024, and 1280x800 in both light
 * and dark themes, captures screenshots to `artifacts/screenshots/`, and
 * asserts `document.documentElement.scrollWidth <= window.innerWidth`.
 *
 * Requires a local dev/preview server (default http://127.0.0.1:4173) and
 * Playwright (`npx playwright install chromium` in environments with browser
 * download access).
 */
import fs from 'node:fs';
import path from 'node:path';

const BASE_URL = process.env.PREVIEW_URL || 'http://127.0.0.1:4173';
const OUT_DIR = path.resolve(process.cwd(), 'artifacts/screenshots');

const VIEWPORTS = [
  { name: '320x568', width: 320, height: 568 },
  { name: '375x812', width: 375, height: 812 },
  { name: '768x1024', width: 768, height: 1024 },
  { name: '1280x800', width: 1280, height: 800 },
];

const THEMES = ['dark', 'light'];

const ROUTES = [
  { slug: 'landing', path: '/landing.html' },
  { slug: 'login', path: '/?mode=signin' },
  { slug: 'seo-pyq', path: '/?view=pyq' },
  { slug: 'seo-test-series', path: '/?view=test-series' },
];

async function main() {
  let playwright;
  try {
    playwright = await import('playwright');
  } catch {
    console.error(
      '[verify-responsive-viewports] Playwright is not installed or no Chromium binary is available in this environment.'
    );
    process.exit(2);
  }

  fs.mkdirSync(OUT_DIR, { recursive: true });
  const browser = await playwright.chromium.launch({ headless: true });
  const failures = [];

  try {
    for (const vp of VIEWPORTS) {
      for (const theme of THEMES) {
        const context = await browser.newContext({
          viewport: { width: vp.width, height: vp.height },
          colorScheme: theme,
        });
        await context.addInitScript((t) => {
          try {
            localStorage.setItem('sc_theme_v2', t);
          } catch {}
        }, theme);

        const page = await context.newPage();
        for (const route of ROUTES) {
          const url = `${BASE_URL}${route.path}`;
          await page.goto(url, { waitUntil: 'networkidle' });
          await page.evaluate((t) => {
            document.documentElement.classList.remove('light', 'dark');
            document.documentElement.classList.add(t);
          }, theme);

          const metrics = await page.evaluate(() => ({
            scrollWidth: document.documentElement.scrollWidth,
            innerWidth: window.innerWidth,
          }));

          const file = path.join(OUT_DIR, `${route.slug}-${vp.name}-${theme}.png`);
          await page.screenshot({ path: file, fullPage: false });

          if (metrics.scrollWidth > metrics.innerWidth) {
            failures.push(
              `${route.slug} @ ${vp.name} (${theme}): scrollWidth ${metrics.scrollWidth} > innerWidth ${metrics.innerWidth}`
            );
          }
        }
        await context.close();
      }
    }
  } finally {
    await browser.close();
  }

  if (failures.length > 0) {
    console.error('Responsive overflow failures:\n' + failures.join('\n'));
    process.exit(1);
  }
  console.log(`✔ Verified ${ROUTES.length * VIEWPORTS.length * THEMES.length} viewport/theme combinations.`);
}

main();
