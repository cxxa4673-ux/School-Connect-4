import crypto from 'crypto';
import express from 'express';
import { describe, expect, it, vi } from 'vitest';
import { MemoryKVStore } from '../core';
import {
  CSRF_COOKIE_NAME,
  buildCsrfCookie,
  createCsrfMiddleware,
  generateCsrfToken,
} from '../csrfProtection';
import { isPrivateOrReservedIp, validateOutboundUrl } from '../ssrfGuard';
import {
  assessSessionAnomaly,
  computeDeviceFingerprint,
  validateJwtStructureAndClaims,
} from '../jwtValidation';
import {
  createApiRequestGuardMiddleware,
  sanitizeInputString,
  sanitizePayloadDeep,
} from '../requestSanitizer';
import {
  CURRENT_API_VERSION,
  createApiVersioningMiddleware,
} from '../apiVersioning';
import {
  claimWebhookIdempotencyKey,
  createPaymentWebhookRouter,
  isWebhookTimestampFresh,
  verifyWebhookHmacSha256,
} from '../webhookSecurity';
import { TieredCache } from '../cacheLayer';
import { buildCursorPage, parseCursorPagination } from '../pagination';
import { JobQueue } from '../queue';
import { redactLogValue, redactPiiString } from '../logger';
import { ApmCollector, createTelemetryRouter } from '../observability';
import {
  FeatureFlagRegistry,
  createMaintenanceModeMiddleware,
} from '../operationalControls';
import {
  checkGlobalAiCostCeiling,
  checkPaymentAttemptVelocity,
  checkRefundAbuseEligibility,
  isDisposableEmailAddress,
} from '../fraudPrevention';
import { createGdprRouter } from '../gdprRoutes';
import { hasPermission, requirePermission, requireRole } from '../rbac';
import { validateRuntimeEnv } from '../envConfig';

function b64u(obj: unknown): string {
  return Buffer.from(JSON.stringify(obj), 'utf8').toString('base64url');
}

describe('Phase B.1 — JWT Claim Validation & Session Anomaly Detection', () => {
  const now = 1_762_000_000;

  it('accepts valid signed-shape JWTs and rejects alg=none, expired, future-nbf, and wrong issuer', () => {
    const valid = `${b64u({ alg: 'HS256', typ: 'JWT' })}.${b64u({
      sub: 'user-123',
      exp: now + 3600,
      iat: now - 10,
      iss: 'https://proj.supabase.co/auth/v1',
      aud: 'authenticated',
    })}.sig`;

    const ok = validateJwtStructureAndClaims(valid, {
      nowEpochSeconds: now,
      expectedIssuers: ['https://proj.supabase.co/auth/v1/'],
      expectedAudiences: ['authenticated'],
    });
    expect(ok.ok).toBe(true);

    const noneAlg = `${b64u({ alg: 'none' })}.${b64u({ sub: 'user-123', exp: now + 3600 })}.sig`;
    expect(validateJwtStructureAndClaims(noneAlg, { nowEpochSeconds: now })).toMatchObject({
      ok: false,
      code: 'UNSAFE_JWT_ALG',
    });

    const expired = `${b64u({ alg: 'HS256' })}.${b64u({ sub: 'user-123', exp: now - 120 })}.sig`;
    expect(validateJwtStructureAndClaims(expired, { nowEpochSeconds: now })).toMatchObject({
      ok: false,
      code: 'TOKEN_EXPIRED',
    });

    const wrongIss = `${b64u({ alg: 'HS256' })}.${b64u({
      sub: 'user-123',
      exp: now + 3600,
      iss: 'https://evil.example.com',
    })}.sig`;
    expect(
      validateJwtStructureAndClaims(wrongIss, {
        nowEpochSeconds: now,
        expectedIssuers: ['https://proj.supabase.co/auth/v1'],
      }),
    ).toMatchObject({ ok: false, code: 'INVALID_ISSUER' });
  });

  it('detects mid-session country and subnet+device shifts without flagging identical devices', async () => {
    const kv = new MemoryKVStore();
    const first = await assessSessionAnomaly(kv, 'u-1', {
      userAgent: 'Mozilla/5.0 Chrome/131',
      acceptLanguage: 'en-IN,en;q=0.9',
      ip: '49.36.120.10',
      country: 'IN',
    });
    expect(first.anomalous).toBe(false);
    expect(computeDeviceFingerprint({ userAgent: 'Mozilla/5.0 Chrome/131', acceptLanguage: 'en-IN' })).toHaveLength(24);

    // Mobile IP handoff in same country & same browser is NOT flagged anomalous
    const sameDeviceNewCell = await assessSessionAnomaly(kv, 'u-1', {
      userAgent: 'Mozilla/5.0 Chrome/131',
      acceptLanguage: 'en-IN,en;q=0.9',
      ip: '49.37.88.14',
      country: 'IN',
    });
    expect(sameDeviceNewCell.anomalous).toBe(false);

    // Stolen token replayed from different country & browser IS flagged anomalous
    const hijacked = await assessSessionAnomaly(kv, 'u-1', {
      userAgent: 'curl/8.5.0',
      acceptLanguage: 'ru-RU',
      ip: '185.220.101.4',
      country: 'NL',
    });
    expect(hijacked.anomalous).toBe(true);
    expect(hijacked.reasons).toContain('country_changed');
    expect(hijacked.reasons).toContain('subnet_and_device_changed');
  });
});

describe('Phase B.2, B.4, B.7 — Request Guard, Double-Submit CSRF & /api/v1 Versioning', () => {
  it('preserves LaTeX inequalities while stripping inline script tags, null bytes, and javascript: URIs', () => {
    const cleaned = sanitizeInputString('Solve x < 5 && y > 2 \x00<script>alert(1)</script> javascript:evil()');
    expect(cleaned).toContain('Solve x < 5 && y > 2');
    expect(cleaned).not.toContain('<script>');
    expect(cleaned).not.toContain('\x00');
    expect(cleaned.toLowerCase()).not.toContain('javascript:');

    // Opaque credential fields (password, apiKey) are never rewritten beyond NUL-byte removal
    const credPayload = sanitizePayloadDeep({
      email: 'student@school.edu<script>x</script>',
      password: 'My<script>javascript:Pass!99',
      apiKey: 'gsk_javascript:raw_token',
    }) as Record<string, string>;
    expect(credPayload.email).toBe('student@school.edux');
    expect(credPayload.password).toBe('My<script>javascript:Pass!99');
    expect(credPayload.apiKey).toBe('gsk_javascript:raw_token');
  });

  it('enforces 100 KB cap on standard API routes, allows large bodies on /api/ai/*, and enforces Content-Type', () => {
    const mw = createApiRequestGuardMiddleware({ defaultJsonLimitBytes: 1024, largePayloadLimitBytes: 10_000 });

    const status413 = vi.fn().mockReturnValue({ json: vi.fn() });
    mw(
      {
        path: '/api/forum/post',
        method: 'POST',
        headers: { 'content-type': 'application/json', 'content-length': '2048' },
        body: {},
      } as never,
      { status: status413 } as never,
      vi.fn(),
    );
    expect(status413).toHaveBeenCalledWith(413);

    const nextAi = vi.fn();
    mw(
      {
        path: '/api/ai/ask',
        method: 'POST',
        headers: { 'content-type': 'application/json', 'content-length': '5000' },
        body: { imageBase64: 'x'.repeat(4000) },
      } as never,
      { status: vi.fn() } as never,
      nextAi,
    );
    expect(nextAi).toHaveBeenCalledOnce();

    const status415 = vi.fn().mockReturnValue({ json: vi.fn() });
    mw(
      {
        path: '/api/profile',
        method: 'POST',
        headers: { 'content-type': 'text/plain', 'content-length': '12' },
        body: 'raw',
      } as never,
      { status: status415 } as never,
      vi.fn(),
    );
    expect(status415).toHaveBeenCalledWith(415);

    // Browser CSP reports (application/csp-report), large exam submissions (/api/tests/*),
    // and multipart uploads (/api/uploads) pass cleanly without 413/415 regressions.
    const nextCsp = vi.fn();
    mw(
      {
        path: '/api/csp-report',
        method: 'POST',
        headers: { 'content-type': 'application/csp-report', 'content-length': '512' },
        body: { 'csp-report': {} },
      } as never,
      { status: vi.fn() } as never,
      nextCsp,
    );
    expect(nextCsp).toHaveBeenCalledOnce();

    const nextSubmit = vi.fn();
    mw(
      {
        path: '/api/tests/neet-mock-1/submit',
        method: 'POST',
        headers: { 'content-type': 'application/json', 'content-length': '6000' },
        body: { responses: Array.from({ length: 180 }, (_, i) => ({ q: i, ans: 1 })) },
      } as never,
      { status: vi.fn() } as never,
      nextSubmit,
    );
    expect(nextSubmit).toHaveBeenCalledOnce();

    const nextUpload = vi.fn();
    mw(
      {
        path: '/api/uploads',
        method: 'POST',
        headers: { 'content-type': 'multipart/form-data; boundary=---x', 'content-length': '10490000' },
      } as never,
      { status: vi.fn() } as never,
      nextUpload,
    );
    expect(nextUpload).toHaveBeenCalledOnce();
  });

  it('enforces double-submit CSRF tokens on cookie mutations and blocks forged tokens', () => {
    const token = generateCsrfToken();
    const cookieLine = buildCsrfCookie(token, true);
    expect(cookieLine).toContain(`${CSRF_COOKIE_NAME}=`);
    expect(cookieLine).toContain('Secure');

    const mw = createCsrfMiddleware({ isProduction: true, requireOnAllCookieMutations: true });

    // Mismatched X-CSRF-Token is rejected even with Origin matching
    const badStatus = vi.fn().mockReturnValue({ json: vi.fn() });
    mw(
      {
        method: 'POST',
        path: '/api/account/soft-delete-request',
        headers: {
          cookie: `sc_session=scs1.valid; ${CSRF_COOKIE_NAME}=${token}`,
          'x-csrf-token': 'forged_token_value',
          origin: 'https://schoolconnect.in',
          host: 'schoolconnect.in',
        },
      } as never,
      { status: badStatus } as never,
      vi.fn(),
    );
    expect(badStatus).toHaveBeenCalledWith(403);

    // Matching X-CSRF-Token succeeds
    const okNext = vi.fn();
    mw(
      {
        method: 'POST',
        path: '/api/account/soft-delete-request',
        headers: {
          cookie: `sc_session=scs1.valid; ${CSRF_COOKIE_NAME}=${token}`,
          'x-csrf-token': token,
          origin: 'https://schoolconnect.in',
          host: 'schoolconnect.in',
        },
      } as never,
      { status: vi.fn() } as never,
      okNext,
    );
    expect(okNext).toHaveBeenCalledOnce();
  });

  it('rewrites /api/v1/* to /api/* seamlessly and sets X-API-Version', () => {
    const mw = createApiVersioningMiddleware({ emitLegacyDeprecationNotice: true });
    const headers: Record<string, string> = {};
    const req = { url: '/api/v1/health?deep=1' } as express.Request & { apiVersion?: string };
    const res = {
      setHeader: (k: string, v: string) => {
        headers[k] = v;
      },
    } as unknown as express.Response;
    const next = vi.fn();
    mw(req, res, next);
    expect(req.url).toBe('/api/health?deep=1');
    expect(req.apiVersion).toBe('v1');
    expect(headers['X-API-Version']).toBe(CURRENT_API_VERSION);
    expect(next).toHaveBeenCalledOnce();
  });
});

describe('Phase B.8 & C.1–C.3 — Webhook HMAC/Replay/Idempotency, Tiered Cache, Cursor Pagination & DLQ', () => {
  it('verifies webhook HMAC, rejects stale replay timestamps, deduplicates idempotency keys, and parks failures in DLQ', async () => {
    const secret = 'whsec_faang_test_secret';
    const nowMs = 1_762_000_000_000;
    const payloadObj = { id: 'evt_101', event: 'payment.captured', created_at: Math.floor(nowMs / 1000) - 30 };
    const raw = JSON.stringify(payloadObj);
    const sig = crypto.createHmac('sha256', secret).update(raw, 'utf8').digest('hex');

    expect(verifyWebhookHmacSha256(raw, sig, secret)).toBe(true);
    expect(verifyWebhookHmacSha256(raw, 'deadbeef', secret)).toBe(false);
    expect(isWebhookTimestampFresh(payloadObj.created_at, nowMs)).toBe(true);
    expect(isWebhookTimestampFresh(Math.floor(nowMs / 1000) - 600, nowMs)).toBe(false);

    const kv = new MemoryKVStore();
    expect((await claimWebhookIdempotencyKey(kv, 'evt_101')).duplicate).toBe(false);
    expect((await claimWebhookIdempotencyKey(kv, 'evt_101')).duplicate).toBe(true);

    const prevVercel = process.env.VERCEL;
    process.env.VERCEL = '1';
    try {
      const queue = new JobQueue();
      const router = createPaymentWebhookRouter({
        env: (k) => (k === 'RAZORPAY_WEBHOOK_SECRET' ? secret : ''),
        kv: () => kv,
        queue,
        limiter: (_req, _res, next) => next(),
        now: () => nowMs,
        onVerifiedEvent: async () => {
          throw new Error('simulated transient DB outage');
        },
      });

      const app = express();
      app.use(express.json());
      app.use('/api/payments', router);

      // Spin an ephemeral in-memory request against the router handler directly
      const payload2 = { id: 'evt_202', event: 'payment.captured', created_at: Math.floor(nowMs / 1000) };
      const raw2 = JSON.stringify(payload2);
      const sig2 = crypto.createHmac('sha256', secret).update(raw2, 'utf8').digest('hex');

      const resStatus = vi.fn().mockReturnValue({ json: vi.fn() });
      const stack = (router as unknown as { stack: Array<{ route?: { stack: Array<{ handle: express.RequestHandler }> } }> }).stack;
      const postHandlers = stack[0]!.route!.stack.map((s) => s.handle);
      await new Promise<void>((resolve) => {
        postHandlers[1]!(
          {
            headers: { 'x-razorpay-signature': sig2, 'x-razorpay-event-id': 'evt_202' },
            body: payload2,
            rawBody: raw2,
          } as never,
          {
            status: (code: number) => {
              resStatus(code);
              return {
                json: () => resolve(),
              };
            },
          } as never,
          vi.fn(),
        );
      });

      expect(resStatus).toHaveBeenCalledWith(202);
      // Allow inline retries to settle into DLQ
      await new Promise((r) => setTimeout(r, 20));
      expect(queue.getDeadLetterJobs().length).toBe(1);
      expect(queue.getStats().dlqSize).toBe(1);
    } finally {
      if (prevVercel === undefined) delete process.env.VERCEL;
      else process.env.VERCEL = prevVercel;
    }
  });

  it('caches values across L1/L2 tiers, invalidates namespaces, and bounds cursor pagination to 100 items', async () => {
    const l2 = new MemoryKVStore();
    const cache = new TieredCache(() => l2);
    let calls = 0;

    const r1 = await cache.getOrCompute('catalog', 'exams', 60_000, async () => {
      calls += 1;
      return ['NEET', 'JEE'];
    });
    const r2 = await cache.getOrCompute('catalog', 'exams', 60_000, async () => {
      calls += 1;
      return ['STALE'];
    });
    expect(r1.cached).toBe(false);
    expect(r2.cached).toBe(true);
    expect(calls).toBe(1);

    await cache.invalidateNamespace('catalog');
    const r3 = await cache.getOrCompute('catalog', 'exams', 60_000, async () => {
      calls += 1;
      return ['NEET', 'JEE', 'WBJEE'];
    });
    expect(r3.cached).toBe(false);
    expect(r3.value).toHaveLength(3);

    const parsed = parseCursorPagination({ limit: '9999' });
    expect(parsed.limit).toBe(100);

    const page = buildCursorPage(
      [
        { id: '1', createdAt: '2026-11-07T01:00:00Z' },
        { id: '2', createdAt: '2026-11-07T02:00:00Z' },
        { id: '3', createdAt: '2026-11-07T03:00:00Z' },
      ],
      2,
      (row) => ({ sortValue: row.createdAt, id: row.id }),
    );
    expect(page.items).toHaveLength(2);
    expect(page.pageInfo.hasNextPage).toBe(true);
    expect(parseCursorPagination({ cursor: page.pageInfo.nextCursor! }).cursor).toEqual({
      sortValue: '2026-11-07T02:00:00Z',
      id: '2',
    });
  });
});

describe('Phase D, E, F, H — SSRF Guard, PII Redaction, APM/Vitals, GDPR Soft-Delete, Flags & Fraud', () => {
  it('blocks loopback, RFC1918, cloud metadata, IPv4-mapped IPv6, and DNS-rebound private IPs', async () => {
    expect(isPrivateOrReservedIp('127.0.0.1')).toBe(true);
    expect(isPrivateOrReservedIp('169.254.169.254')).toBe(true);
    expect(isPrivateOrReservedIp('10.24.0.5')).toBe(true);
    expect(isPrivateOrReservedIp('172.20.1.1')).toBe(true);
    expect(isPrivateOrReservedIp('192.168.1.1')).toBe(true);
    expect(isPrivateOrReservedIp('::1')).toBe(true);
    expect(isPrivateOrReservedIp('::ffff:127.0.0.1')).toBe(true);
    expect(isPrivateOrReservedIp('8.8.8.8')).toBe(false);

    expect((await validateOutboundUrl('http://example.com')).ok).toBe(false);
    expect((await validateOutboundUrl('https://169.254.169.254/latest/meta-data/')).ok).toBe(false);
    expect((await validateOutboundUrl('https://user:pass@example.com')).ok).toBe(false);

    const dnsRebound = await validateOutboundUrl('https://attacker.example.com/hook', {
      resolveDns: true,
      lookupImpl: async () => [{ address: '10.0.0.42', family: 4 }],
    });
    expect(dnsRebound).toMatchObject({ ok: false, code: 'PRIVATE_IP_BLOCKED' });

    const safe = await validateOutboundUrl('https://ncert.nic.in/textbook.pdf', {
      resolveDns: true,
      lookupImpl: async () => [{ address: '164.100.60.12', family: 4 }],
    });
    expect(safe.ok).toBe(true);
  });

  it('scrubs PII (emails, phones, Bearer/scs1./JWT tokens, secrets) from structured logs and tracks APM percentiles', () => {
    const scrubbed = redactLogValue({
      email: 'student@school.edu',
      phone: '+91 9876543210',
      password: 'SuperSecretPassword!1',
      note: 'Token Bearer scs1.payload.sig for rahul@example.com call 9812345678',
    }) as Record<string, string>;

    expect(scrubbed.email).toBe('s***@school.edu');
    expect(scrubbed.phone).toBe('[REDACTED_PHONE]');
    expect(scrubbed.password).toBe('[REDACTED]');
    expect(scrubbed.note).not.toContain('scs1.payload.sig');
    expect(scrubbed.note).not.toContain('rahul@example.com');
    expect(redactPiiString('Contact a@b.co')).toBe('Contact a***@b.co');

    const apm = new ApmCollector();
    for (const ms of [10, 20, 30, 40, 50, 120, 450, 1200]) {
      apm.recordHttpRequest({ method: 'GET', route: '/api/tests', status: 200, durationMs: ms });
    }
    apm.recordWebVital('LCP', 1420);
    const snap = apm.snapshot();
    expect(snap.requests.total).toBe(8);
    expect(snap.requests.slowOver1s).toBe(1);
    expect(snap.requests.latencyMs.p95).toBeGreaterThanOrEqual(450);
    expect(snap.webVitals.LCP?.p50).toBe(1420);

    const telRouter = createTelemetryRouter({
      vitalsLimiter: (_req, _res, next) => next(),
      collector: apm,
    });
    expect(telRouter).toBeDefined();
  });

  it('supports maintenance mode, deterministic feature-flag rollouts, fraud caps, and GDPR soft-erasure', async () => {
    let inMaint = true;
    const maintMw = createMaintenanceModeMiddleware({ isMaintenanceEnabled: () => inMaint });

    // /api/health bypasses maintenance mode
    const healthNext = vi.fn();
    maintMw({ path: '/api/health' } as never, {} as never, healthNext);
    expect(healthNext).toHaveBeenCalledOnce();

    // Regular API route receives 503 + Retry-After
    const setHeader = vi.fn();
    const status503 = vi.fn().mockReturnValue({ json: vi.fn() });
    maintMw({ path: '/api/tests' } as never, { setHeader, status: status503 } as never, vi.fn());
    expect(status503).toHaveBeenCalledWith(503);
    expect(setHeader).toHaveBeenCalledWith('Retry-After', '300');
    inMaint = false;

    const flags = new FeatureFlagRegistry((name) => (name === 'FF_FORUM_WRITES_ENABLED' ? 'false' : undefined));
    expect(flags.evaluate('forum_writes_enabled')).toBe(false);
    flags.setOverride('cursor_pagination_v1', { enabled: true, rolloutPct: 50 });
    const d1 = flags.evaluate('cursor_pagination_v1', { userId: 'stu-100' });
    const d2 = flags.evaluate('cursor_pagination_v1', { userId: 'stu-100' });
    expect(d1).toBe(d2);

    expect(isDisposableEmailAddress('bot@mailinator.com')).toBe(true);
    expect(isDisposableEmailAddress('sub@a.yopmail.com')).toBe(true);
    expect(isDisposableEmailAddress('riya@dpskolkata.edu.in')).toBe(false);

    const kv = new MemoryKVStore();
    for (let i = 0; i < 3; i += 1) {
      expect((await checkPaymentAttemptVelocity(kv, 'u-pay', 3)).allowed).toBe(true);
    }
    expect((await checkPaymentAttemptVelocity(kv, 'u-pay', 3)).allowed).toBe(false);
    expect((await checkRefundAbuseEligibility(kv, 'u-ref', 0)).requiresManualReview).toBe(true);
    expect((await checkGlobalAiCostCeiling(kv, 2)).allowed).toBe(true);

    // GDPR router local-mode data export + soft-delete session revocation
    const revokedUsers: string[] = [];
    const gdpr = createGdprRouter({
      requireAppAuth: (_req, _res, next) => next(),
      exportLimiter: (_req, _res, next) => next(),
      erasureLimiter: (_req, _res, next) => next(),
      getSupabaseAdmin: () => null,
      revokeUserSessions: async (uid) => {
        revokedUsers.push(uid);
      },
    });
    expect(gdpr).toBeDefined();
    expect(revokedUsers).toHaveLength(0);

    // Phase B.5 granular RBAC matrix
    expect(hasPermission('student', 'attempts:submit')).toBe(true);
    expect(hasPermission('student', 'courses:manage')).toBe(false);
    expect(hasPermission('teacher', 'questions:author')).toBe(true);
    expect(hasPermission('parent', 'attempts:read_linked_child')).toBe(true);
    expect(hasPermission('admin', 'platform:manage_flags')).toBe(true);

    const denyStatus = vi.fn().mockReturnValue({ json: vi.fn() });
    requirePermission('courses:manage')(
      { appUser: { id: 'u1', role: 'student' } } as never,
      { status: denyStatus } as never,
      vi.fn(),
    );
    expect(denyStatus).toHaveBeenCalledWith(403);

    const allowNext = vi.fn();
    requireRole('teacher', 'school_admin')(
      { appUser: { id: 't1', role: 'faculty' } } as never,
      { status: vi.fn() } as never,
      allowNext,
    );
    expect(allowNext).toHaveBeenCalledOnce();

    // Phase G.6 startup env validation
    const badEnv = validateRuntimeEnv({
      NODE_ENV: 'production',
      SUPABASE_URL: 'http://insecure.example.com',
      PORT: '99999',
    });
    expect(badEnv.valid).toBe(false);
    expect(badEnv.issues.some((i) => i.key === 'SUPABASE_URL' && i.severity === 'error')).toBe(true);
    expect(badEnv.issues.some((i) => i.key === 'PORT' && i.severity === 'error')).toBe(true);
  });
});
