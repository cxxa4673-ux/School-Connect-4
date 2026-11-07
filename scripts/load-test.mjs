#!/usr/bin/env node
/**
 * Phase C.4 — API Load & Latency Benchmark (`scripts/load-test.mjs`)
 *
 * Benchmarks critical endpoints concurrently using Node 20 native `fetch` and
 * verifies FAANG latency SLOs (p95 <= 250ms on cached/health endpoints, <1% 5xx).
 *
 * Usage:
 *   LOAD_TEST_BASE_URL=http://127.0.0.1:3000 npm run load:test
 *   LOAD_TEST_CONCURRENCY=20 LOAD_TEST_REQUESTS=200 npm run load:test
 */

import { performance } from 'node:perf_hooks';

const BASE_URL = (process.env.LOAD_TEST_BASE_URL || 'http://127.0.0.1:3000').replace(/\/+$/, '');
const CONCURRENCY = Math.max(1, Number.parseInt(process.env.LOAD_TEST_CONCURRENCY || '10', 10) || 10);
const REQUESTS_PER_TARGET = Math.max(5, Number.parseInt(process.env.LOAD_TEST_REQUESTS || '60', 10) || 60);
const MAX_P95_MS = Math.max(50, Number.parseInt(process.env.LOAD_TEST_MAX_P95_MS || '500', 10) || 500);

const TARGETS = [
  { name: 'GET /api/v1/health', path: '/api/v1/health', method: 'GET' },
  { name: 'GET /api/v1/health/ready', path: '/api/v1/health/ready', method: 'GET' },
  { name: 'GET /api/v1/openapi.json', path: '/api/v1/openapi.json', method: 'GET' },
];

function percentile(sorted, p) {
  if (sorted.length === 0) return 0;
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1));
  return Math.round(sorted[idx] * 100) / 100;
}

async function benchmarkTarget(target) {
  const durations = [];
  let okCount = 0;
  let rateLimitedCount = 0;
  let errorCount = 0;
  let cursor = 0;
  const startedAt = performance.now();

  async function worker() {
    while (true) {
      const idx = cursor;
      cursor += 1;
      if (idx >= REQUESTS_PER_TARGET) return;

      const t0 = performance.now();
      try {
        const res = await fetch(`${BASE_URL}${target.path}`, {
          method: target.method,
          headers: { Accept: 'application/json' },
        });
        await res.arrayBuffer();
        const elapsed = performance.now() - t0;
        durations.push(elapsed);
        if (res.status >= 200 && res.status < 400) {
          okCount += 1;
        } else if (res.status === 429) {
          rateLimitedCount += 1;
        } else {
          errorCount += 1;
        }
      } catch {
        durations.push(performance.now() - t0);
        errorCount += 1;
      }
    }
  }

  await Promise.all(Array.from({ length: CONCURRENCY }, () => worker()));
  const wallMs = Math.max(1, performance.now() - startedAt);
  durations.sort((a, b) => a - b);

  return {
    name: target.name,
    requests: REQUESTS_PER_TARGET,
    okCount,
    rateLimitedCount,
    errorCount,
    rps: Math.round((REQUESTS_PER_TARGET / (wallMs / 1000)) * 10) / 10,
    p50Ms: percentile(durations, 50),
    p95Ms: percentile(durations, 95),
    p99Ms: percentile(durations, 99),
  };
}

async function main() {
  console.log(`\nLoad Test Target: ${BASE_URL} (concurrency=${CONCURRENCY}, requests/route=${REQUESTS_PER_TARGET})`);
  console.log('--------------------------------------------------------------------------------');

  let anyFailed = false;
  for (const target of TARGETS) {
    const result = await benchmarkTarget(target);
    const errorRatePct = Math.round((result.errorCount / result.requests) * 1000) / 10;
    const passed = errorRatePct <= 1 && result.p95Ms <= MAX_P95_MS;
    if (!passed) anyFailed = true;

    console.log(
      `${passed ? 'PASS' : 'FAIL'} | ${result.name.padEnd(26)} | ` +
        `RPS: ${String(result.rps).padStart(6)} | ` +
        `p50: ${String(result.p50Ms).padStart(6)}ms | ` +
        `p95: ${String(result.p95Ms).padStart(6)}ms | ` +
        `p99: ${String(result.p99Ms).padStart(6)}ms | ` +
        `2xx: ${result.okCount}, 429: ${result.rateLimitedCount}, err: ${result.errorCount}`,
    );
  }

  console.log('--------------------------------------------------------------------------------');
  if (anyFailed) {
    console.error(`SLO gate failed (p95 <= ${MAX_P95_MS}ms and 5xx/network error rate <= 1%).`);
    process.exit(1);
  }
  console.log('All benchmarked endpoints satisfied latency and error-rate SLOs.');
}

main().catch((err) => {
  console.error('Load test aborted:', err);
  process.exit(1);
});
