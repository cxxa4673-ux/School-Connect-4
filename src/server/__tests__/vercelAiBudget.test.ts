/**
 * @vitest-environment node
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/**
 * The serverless timeout invariant.
 *
 * A whole provider-chain walk has to finish inside the platform's function
 * budget. When it does not, the platform kills the function mid-call: the student
 * sees a canned fallback (or a 504), every server log line looks healthy, and the
 * only symptom is "the AI is configured but answers garbage". That is exactly how
 * `maxDuration: 30` with a 45s default provider timeout behaved, so the numbers
 * are pinned here instead of left to memory.
 *
 * `.env.example` documents `AI_TIMEOUT_MS=45000` as the default — that default is
 * fine on a container (Docker/`npm start`, where there is no hard kill) and wrong
 * on Vercel Hobby. This test therefore checks the two committed numbers against
 * each other, not against a runtime env var.
 */
const repoRoot = new URL('../../../', import.meta.url).pathname;
const vercel = JSON.parse(readFileSync(`${repoRoot}vercel.json`, 'utf8'));
const envExample = readFileSync(`${repoRoot}.env.example`, 'utf8');

const fn = vercel.functions?.['api/index.mjs'] || {};
const documentedTimeoutMs = Number(
  (envExample.match(/^AI_TIMEOUT_MS=(\d+)$/m) || [])[1] || 45000
);
// AI routes have to survive the longest call in the chain plus the reply itself.
const MIN_HEADROOM = 1.2;

describe('vercel function budget vs AI timeout', () => {
  it('declares an explicit maxDuration for the API function', () => {
    expect(typeof fn.maxDuration).toBe('number');
    expect(fn.maxDuration).toBeGreaterThanOrEqual(30);
  });

  it('leaves the documented AI timeout headroom inside the function budget', () => {
    expect(fn.maxDuration * 1000).toBeGreaterThanOrEqual(documentedTimeoutMs * MIN_HEADROOM);
  });

  it('documents the serverless caveat next to AI_TIMEOUT_MS', () => {
    // The comment block directly above the assignment, not the whole file: the
    // point of the test is that whoever edits `.env.example` cannot silently
    // restore a timeout that exceeds the function budget without the caveat
    // disappearing next to it.
    const at = envExample.indexOf('\nAI_TIMEOUT_MS=');
    const blockStart = envExample.lastIndexOf('# Per-provider network timeout', at);
    const section = envExample.slice(blockStart >= 0 ? blockStart : Math.max(0, at - 900), at);
    expect(section).toMatch(/maxDuration|function timeout/i);
    expect(section).toMatch(/fallback/i);
  });

  it('keeps the AI answer cache longer than one function call (a repeat must be servable)', () => {
    const server = readFileSync(`${repoRoot}server.ts`, 'utf8');
    const ttlMinutes = Number((server.match(/AI_CACHE_TTL_MS = (\d+) \* 60 \* 1000/) || [])[1] || 0);
    expect(ttlMinutes * 60 * 1000).toBeGreaterThan(fn.maxDuration * 1000);
  });
});
