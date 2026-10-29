import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';

/**
 * The per-user DAILY TOKEN cap has to cover every AI route, not just chat.
 *
 * It was written for `/api/ai/chat` and lived inside that one handler, so the
 * five analysis routes — weakness-analysis, smart-revision, study-content,
 * progress-report, explain-question — spent provider tokens with no cap at all
 * AND never recorded what they spent. A student who exhausted the chat budget
 * simply used another button, and the "50,000 tokens used today" number the
 * 429 quotes was wrong for everybody.
 *
 * This is a source-level contract (the routes live inside the 456 KB
 * `server.ts`, which cannot be imported in a unit test without booting the
 * whole app), and it pins exactly the three things that broke:
 *   1. every AI route passes through the cap,
 *   2. every provider answer is counted against it,
 *   3. the daily total is summed in the database, not by reading rows.
 */
const server = readFileSync('server.ts', 'utf8');
const lines = server.split('\n');

describe('AI daily token cap covers every AI route', () => {
  it('every /api/ai and /api/freeai POST goes through the cap', () => {
    const routes = lines
      .map((line, i) => ({ line, i }))
      .filter(({ line }) => /^app\.post\('\/api\/(ai|freeai)\//.test(line));

    // 9 today. It was 11 before /api/freeai/image and /api/freeai/translate
    // were removed with the "More AI tools" cards (2026-10-23); every route
    // that is still registered must still be capped, which is what the
    // assertion below checks. Raise this number when a new AI route lands.
    expect(routes.length).toBeGreaterThanOrEqual(9);

    const uncapped = routes
      .filter(({ line, i }) => {
        if (line.includes('claimAiBudgetMw')) return false;
        // `/api/ai/key-check` deliberately sits outside the token cap: it makes
        // one tiny generation with the CALLER's BYOK key, so it spends the
        // caller's Google quota, not platform tokens. It has its own 30/hour
        // limiter (`aiKeyCheckLimiter`) so it still cannot be used as a free
        // relay. Every other AI route must remain capped.
        if (line.includes("'/api/ai/key-check'")) return false;
        // The chat route keeps its own inline check (it also reports the
        // numbers in the 429 body) — accept that, but only that.
        const body = lines.slice(i, i + 220).join('\n');
        return !body.includes('aiUserOverTokenCap(');
      })
      .map(({ line }) => line.slice(0, 60));

    expect(uncapped, 'these AI routes can spend tokens without the daily cap').toEqual([]);
  });

  it('every provider answer is recorded against the caller budget', () => {
    const calls = lines
      .map((line, i) => ({ line, i }))
      .filter(({ line }) => line.includes('await generateWithFallback({'));

    expect(calls.length).toBeGreaterThanOrEqual(6);

    const unrecorded = calls
      .filter(({ i }) => {
        const after = lines.slice(i, i + 130).join('\n');
        return !/recordAiUsageFrom\(req, result\)|recordAiTokenUsage\(/.test(after);
      })
      .map(({ i }) => `line ${i + 1}`);

    expect(unrecorded, 'these provider calls spend tokens nobody counts').toEqual([]);
  });

  it('the daily total is summed by the database, not by paging rows', () => {
    const fn = server.slice(
      server.indexOf('async function aiTokenUsedToday'),
      server.indexOf('async function aiUserOverTokenCap')
    );
    // PostgREST caps a response at 1000 rows and the client cannot raise it,
    // so a pure row scan under-counts exactly the heaviest users.
    expect(fn).toContain("rpc('ai_tokens_used_today'");
    expect(fn).toContain('p_date');
  });

  it('the summing function is service-role only', () => {
    const sql = readFileSync('supabase/migrations/044_ai_tokens_used_today.sql', 'utf8');
    expect(sql).toContain('SECURITY DEFINER');
    expect(sql).toMatch(/REVOKE ALL ON FUNCTION public\.ai_tokens_used_today\(text, text\) FROM PUBLIC, anon, authenticated/);
    expect(sql).toMatch(/GRANT EXECUTE ON FUNCTION public\.ai_tokens_used_today\(text, text\) TO service_role/);
  });
});
