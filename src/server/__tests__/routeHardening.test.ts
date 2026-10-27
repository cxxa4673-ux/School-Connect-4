/**
 * Every expensive or public route must sit behind its own rate limiter.
 *
 * Why read the source: server.ts is Express wiring — booting the app in a unit
 * test would need the whole env (Supabase, mail, AI keys) for a route that
 * answers 503 without them. The invariant that actually regressed is structural
 * (a route registered with no limiter argument), so a static scan catches it and
 * fails the moment someone adds a new route in the same shape.
 *
 * What it caught (pass-5 whole-app audit):
 *   • `/download` + `/download/file` zip the entire working tree per request and
 *     were registered OUTSIDE `/api/`, so even the generic 60/min limiter
 *     (`app.use('/api/', rateLimiter)`) never ran for them.
 *   • `/api/tests/:testId/start` is public by design (question text is the
 *     product) but had no budget of its own — it could walk the whole question
 *     bank on the shared API allowance.
 *   • `/api/auth/forgot-password` and `/api/auth/resend-verification` send paid
 *     mail to an address supplied by the caller, capped only by that shared
 *     allowance.
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const SRC = fs.readFileSync(path.join(process.cwd(), 'server.ts'), 'utf8');
const LINES = SRC.split('\n');

type Route = { line: number; verb: string; path: string; args: string };

const ROUTE_RE = /^\s*app\.(get|post|put|patch|delete)\(\s*['"`](\/[^'"`]*)['"`](.*)$/;

/** Join a route's opening line with the rest of its argument list (multi-line
 *  registrations are common: `app.post('/x',\n  limiter,\n  async (…) => {`). */
function collectRoutes(): Route[] {
  const out: Route[] = [];
  for (let i = 0; i < LINES.length; i += 1) {
    const m = ROUTE_RE.exec(LINES[i]);
    if (!m) continue;
    let args = m[3];
    let j = i;
    // Extend until the argument list closes at a `=> {` or `);` ending.
    while (j + 1 < LINES.length && !/=>\s*\{/.test(args) && !/\)\s*;/.test(args) && j - i < 6) {
      j += 1;
      args += `\n${LINES[j]}`;
    }
    out.push({ line: i + 1, verb: m[1].toUpperCase(), path: m[2], args });
  }
  return out;
}

const ROUTES = collectRoutes();

/**
 * A route is considered defended when any ONE of these holds:
 *   • it names a limiter in its own registration;
 *   • it requires a session (requireAppAuth / requireAiAuth) — abuse is then
 *     attributable and still spending the shared /api/ budget;
 *   • it sits under `/api/ai/` or `/api/freeai/`, where a stricter limiter is
 *     mounted with `app.use` (invisible to a per-route scan).
 *
 * Everything else must be named below, with the reason it is safe.
 */
const hasLimiter = (r: Route): boolean =>
  /\w*[Ll]imiter\b/.test(r.args) || /\w*[Ll]imiter\b/.test(LINES.slice(r.line, r.line + 4).join('\n'));

const MOUNTED_LIMITER_PREFIXES = ['/api/ai/', '/api/freeai/'];

const hasAuthGuard = (r: Route): boolean =>
  /require(?:App|Admin|Service|AdminOrService|Ai)Auth/.test(r.args) ||
  /require(?:App|Admin|Service|AdminOrService|Ai)Auth/.test(LINES.slice(r.line, r.line + 4).join('\n'));

const isDefended = (r: Route): boolean =>
  hasLimiter(r) ||
  hasAuthGuard(r) ||
  MOUNTED_LIMITER_PREFIXES.some((prefix) => r.path.startsWith(prefix));

/** Public, cheap, and deliberately on the shared budget only. The value is the
 *  reason — adding a route here should be a decision, not an oversight. */
const PUBLIC_BY_DESIGN: Record<string, string> = {
  'GET /api/health': 'liveness probe; a single header read',
  'GET /api/public-config': 'static client config; cached, no secrets',
  // /api/auth/verify-otp and /api/auth/reset-password used to be listed here:
  // MAX_OTP_ATTEMPTS bounded the guesses, but that counter is read-modify-write
  // on the shared store, so a parallel burst all read `attempts: 0`. Both now
  // carry `resetVerifyLimiter`, so they are no longer public-and-unthrottled and
  // the list (which asserts it is not stale) must not claim otherwise.
};

describe('route registration hardening', () => {
  it('finds the routes it claims to audit (a renamed app.get must not silently shrink the suite)', () => {
    // Guard against the regex quietly matching nothing after a refactor.
    expect(ROUTES.length).toBeGreaterThan(40);
    expect(ROUTES.some((r) => r.path === '/api/tests/:testId/start')).toBe(true);
  });

  it('the download endpoints are throttled (they are outside /api/)', () => {
    for (const p of ['/download', '/download/file']) {
      const r = ROUTES.find((x) => x.path === p && x.verb === 'GET');
      expect(r, `${p} is gone — drop this assertion too`).toBeTruthy();
      expect(hasLimiter(r!), `${p} (server.ts:${r!.line}) zips the working tree with no limiter`).toBe(true);
    }
  });

  it('public test start has its own budget', () => {
    const r = ROUTES.find((x) => x.path === '/api/tests/:testId/start' && x.verb === 'POST');
    expect(r).toBeTruthy();
    expect(hasLimiter(r!)).toBe(true);
  });

  it('mail-sending auth routes are throttled per address', () => {
    for (const p of ['/api/auth/forgot-password', '/api/auth/resend-verification']) {
      const r = ROUTES.find((x) => x.path === p && x.verb === 'POST');
      expect(r, p).toBeTruthy();
      expect(hasLimiter(r!), `${p} sends paid mail with no limiter`).toBe(true);
    }
  });

  it('the /api/ai and /api/freeai prefixes really do mount a limiter', () => {
    // The prefix rule above is only true while these two app.use() calls exist.
    expect(SRC).toMatch(/app\.use\('\/api\/ai\/',\s*aiRateLimiter\)/);
    expect(SRC).toMatch(/app\.use\('\/api\/freeai\/',\s*aiRateLimiter\)/);
  });

  it('no undefended route appears without a recorded reason', () => {
    const bare = ROUTES.filter((r) => !isDefended(r)).map((r) => `${r.verb} ${r.path}`);
    const unknown = bare.filter((k) => !(k in PUBLIC_BY_DESIGN));
    expect(
      unknown,
      `these routes are public AND unthrottled — add a limiter/auth guard, or record them in PUBLIC_BY_DESIGN with a reason:\n${unknown.join('\n')}`
    ).toEqual([]);
    // And nothing may quietly disappear from the recorded list either.
    const stale = Object.keys(PUBLIC_BY_DESIGN).filter((k) => !bare.includes(k));
    expect(stale, `recorded as public but now defended — drop from PUBLIC_BY_DESIGN: ${stale.join(', ')}`).toEqual([]);
  });
});
