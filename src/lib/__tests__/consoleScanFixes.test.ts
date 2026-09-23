import { describe, it, expect, vi } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

/**
 * Regression tests for the 2026-09-09 full-website scan.
 *
 * Each block pins a defect that was actually observed in production behaviour
 * (Supabase mode) or in the console, and fails loudly if it is reintroduced.
 * Source-pattern assertions are per-file and comment-stripped so they flag the
 * defect, not their own documentation.
 */

const ROOT = process.cwd();
const read = (...segs: string[]): string => fs.readFileSync(path.join(ROOT, ...segs), 'utf8');

/** Strip block + line comments so pattern scans ignore documentation. */
const code = (text: string): string =>
  text
    .replace(/\/\*[\s\S]*?\*\//g, ' ')
    .split('\n')
    .map((line) => line.replace(/^\s*\/\/.*$/, ' '))
    .join('\n');

// ---------------------------------------------------------------------------
// P0: Supabase-mode scoring/answer endpoints must carry the session token.
// The submit + pyq-check fetches used to omit auth entirely, so every call
// answered 401 ("We could not score this attempt" / "Answer check failed").
// They now go through authorizedFetch(), which attaches whichever credential
// this login actually has (Supabase JWT *or* the server-minted app session) and
// transparently refreshes + retries once on a 401 instead of surfacing it.
//
// A 401 that survives that retry is explained with explainAuthFailure(status,
// body) rather than the status-only authFailureMessage(res): these two call
// sites have already parsed the body, and its `code` is what separates "your
// session died" from "this server cannot verify logins" — two different fixes,
// and only one of them is the student's to make. authFailureMessage stays the
// right tool where no body is parsed (see the upload test below).
// ---------------------------------------------------------------------------
describe('authed API calls carry the Supabase session', () => {
  it('CBT submit goes through authorizedFetch() with the raw-fetch pattern gone', () => {
    const src = code(read('src', 'components', 'test-engine', 'CBTTestEngine.tsx'));
    expect(src).toMatch(/authorizedFetch\(\s*`\/api\/tests\/\$\{activeTest\.id\}\/submit`/);
    expect(src).toContain('explainAuthFailure(res.status, data)');
    // The old bare-fetch on the submit POST must not come back (negative
    // lookbehind so the authorizedFetch call itself doesn't trip the guard).
    expect(src).not.toMatch(/(?<!authorized)fetch\(\s*`\/api\/tests\/\$\{activeTest\.id\}\/submit`/);
  });

  it('PYQ check goes through authorizedFetch() with the raw-fetch pattern gone', () => {
    // The check logic lives in the shared QuestionCard since the ExamGoal-
    // style chapter tabs reuse the same practisable card.
    const src = code(read('src', 'components', 'pyq', 'QuestionCard.tsx'));
    expect(src).toMatch(/authorizedFetch\(\s*'\/api\/pyq\/check'/);
    expect(src).toContain('explainAuthFailure(res.status, data)');
    expect(src).not.toMatch(/(?<!authorized)fetch\(\s*'\/api\/pyq\/check'/);
  });

  it('uploads use the status-only helper, because no body is parsed there', () => {
    const src = code(read('src', 'services', 'uploadService.ts'));
    expect(src).toContain('authFailureMessage(res)');
    expect(src).toMatch(/authorizedFetch\(\s*'\/api\/uploads'/);
  });

  it('authJsonHeaders() attaches a Bearer token when a session exists', async () => {
    vi.resetModules();
    vi.doMock('../supabase', () => ({
      getSupabase: () => ({
        auth: {
          getSession: async () => ({ data: { session: { access_token: 'tok_123' } } }),
        },
      }),
    }));
    const { authJsonHeaders } = await import('../../services/serverAuth');
    const headers = await authJsonHeaders();
    expect(headers['Content-Type']).toBe('application/json');
    expect(headers['Authorization']).toBe('Bearer tok_123');
    vi.doUnmock('../supabase');
    vi.resetModules();
  });

  it('authJsonHeaders() degrades to plain JSON headers without a session', async () => {
    vi.resetModules();
    vi.doMock('../supabase', () => ({ getSupabase: () => null }));
    const { authJsonHeaders } = await import('../../services/serverAuth');
    const headers = await authJsonHeaders();
    expect(headers['Content-Type']).toBe('application/json');
    expect(headers['Authorization']).toBeUndefined();
    vi.doUnmock('../supabase');
    vi.resetModules();
  });
});

// ---------------------------------------------------------------------------
// P1: express-rate-limit IPv6 keyGenerator (3 boot-time ValidationErrors).
// ---------------------------------------------------------------------------
describe('rate-limiter key generators are IPv6-safe', () => {
  it('server.ts routes custom keys through ipKeyGenerator', () => {
    const src = code(read('server.ts'));
    expect(src).toContain('ipKeyGenerator');
    // No custom key may interpolate the raw req.ip any more.
    expect(src).not.toMatch(/\$\{(req\.ip[^}]*)}/);
  });
});

// ---------------------------------------------------------------------------
// P1: service worker install/fetch honesty.
// ---------------------------------------------------------------------------
describe('service worker', () => {
  const sw = () => code(read('public', 'sw.js'));

  it('pre-caches only files that exist (no /manifest.json)', () => {
    expect(sw()).not.toContain('/manifest.json');
  });

  it('install cannot be failed by a single missing file', () => {
    // addAll is all-or-nothing; per-file add keeps one 404 from stranding
    // the worker in "waiting" (updates never activated).
    expect(sw()).not.toContain('cache.addAll(APP_SHELL_FILES)');
  });

  it('serves navigations network-first (no stale index.html after deploy)', () => {
    const src = sw();
    // v3 contract: the navigate branch routes to a network-first shell…
    expect(src).toMatch(/request\.mode\s*===\s*'navigate'[\s\S]{0,200}networkFirst/i);
    // …and must never answer a navigation cache-first.
    expect(src).not.toMatch(/request\.mode\s*===\s*'navigate'\s*\{\s*event\.respondWith\(\s*cacheFirst/i);
  });

  it('never fabricates responses for writes (the fake-202 logout factory is gone)', () => {
    const src = sw();
    // v2 answered failed POSTs with a synthetic 202 {ok:true, queued:true},
    // which the Supabase auth client read as a dead session DURING TOKEN
    // REFRESH, deleting the JWT — the "logged out by itself" bug. v3's
    // contract is stronger than an honest queue: no queue at all, no
    // synthesized ok:true anywhere, and non-GET requests pass through
    // untouched (the app has its own IndexedDB offline queue).
    expect(src).not.toContain('queueForSync');
    expect(src).not.toContain('ok: true');
    expect(src).toMatch(/request\.method\s*!==\s*'GET'\)\s*return/);
  });

  it('never intercepts cross-origin requests (auth responses must not be cached)', () => {
    // v2 cached cross-origin GETs — including Supabase /auth/v1/user.
    expect(sw()).toMatch(/url\.origin\s*!==\s*self\.location\.origin\)\s*return/);
  });
});

// ---------------------------------------------------------------------------
// P2: CBT marks badges follow the test's marking scheme.
// ---------------------------------------------------------------------------
describe('CBT marking-scheme display', () => {
  it('has no hardcoded +4.0/-1.0 badges', () => {
    const src = code(read('src', 'components', 'test-engine', 'CBTTestEngine.tsx'));
    expect(src).not.toContain('+4.0');
    expect(src).not.toContain('-1.0');
    expect(src).toContain('activeTest.marksPerQuestion');
    expect(src).toContain('activeTest.negativeMarks');
  });

  it('clamps locally-computed timeSpentSeconds at zero', () => {
    const src = code(read('src', 'components', 'test-engine', 'CBTTestEngine.tsx'));
    expect(src).toMatch(/timeSpentSeconds:\s*Math\.max\(0,/);
  });
});

// ---------------------------------------------------------------------------
// P2: reset-password client check matches the server policy.
// ---------------------------------------------------------------------------
describe('reset-password policy consistency', () => {
  it('AuthForm validates the new password with validatePassword()', () => {
    const src = code(read('src', 'components', 'auth', 'AuthForm.tsx'));
    expect(src).toContain('validatePassword(newPassword)');
    expect(src).not.toContain('Password must be at least 6 characters.');
  });
});

// ---------------------------------------------------------------------------
// P2: custom slate shades must generate utilities (Tailwind v4 @theme).
// ---------------------------------------------------------------------------
describe('custom slate shades', () => {
  it('index.css declares slate-850/750 inside @theme', () => {
    const css = code(read('src', 'index.css'));
    const themeBlock = css.slice(css.indexOf('@theme'));
    expect(css).toContain('@theme');
    expect(themeBlock).toContain('--color-slate-850');
    expect(themeBlock).toContain('--color-slate-750');
  });
});
