/**
 * QA-STU-04 (2026-09-14 student sweep) — the two auth routes that COST money
 * per call (an email) and had no budget of their own.
 *
 * Written against the source rather than a live server because the repo's other
 * route-shape tests do the same (`apiResponseBody.test.ts`): what must not
 * regress is the wiring at the route definition.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const server = readFileSync(resolve(process.cwd(), 'server.ts'), 'utf8');
const routeHead = (path: string): string => {
  const i = server.indexOf(`app.post('${path}'`);
  expect(i, `${path} route not found`).toBeGreaterThan(-1);
  return server.slice(i, i + 140);
};

describe('email-delivering auth routes are throttled', () => {
  it.each([
    ['/api/auth/forgot-password', 'authMailLimiter'],
    ['/api/auth/resend-verification', 'authMailLimiter'],
  ])('%s carries %s', (path, limiter) => {
    expect(routeHead(path)).toContain(limiter);
  });

  it('the limiter exists and is keyed by IP + the addressed email', () => {
    expect(server).toMatch(/const authMailLimiter = makeLimiter\(/);
    expect(server).toMatch(/function mailBodyKey\(req: Request\): string \{/);
  });

  it('a refused resend no longer quotes the upstream error at the browser', () => {
    const i = server.indexOf("app.post('/api/auth/resend-verification'");
    const body = server.slice(i, server.indexOf("app.post('/api/auth/delete-account", i));
    expect(body).toContain("console.warn(`[resend-verification] upstream refused"); // logged…
    expect(body).not.toMatch(/error: `[^`]*\$\{resendError\}/);                     // …never echoed
    expect(body).toContain('Please try again in a minute.');
  });
});
