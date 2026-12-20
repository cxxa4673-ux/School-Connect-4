/**
 * Security audit Run 1 remediation regression suite.
 *
 * Pins every confirmed vulnerability fixed in Run 1 so none can regress:
 * - FND-001: Local auth account-creation overwrite & device-adoption ATO
 * - FND-002/004: Monetization config key redaction & KV self-escalation
 * - FND-003: Signed upload channel-attachment binding & short TTL
 * - FND-005: Razorpay replay, cross-user order hijack, authorized & currency guards
 * - FND-006: Refresh token revocation, rotation, and soft-delete check
 * - FND-007: PYQ instant-check anti-cheat scope guard
 * - FND-008: Reset-permit high-entropy token binding
 * - FND-009: Global exam/class catalog restricted to platform admins + migration
 * - FND-010: Vercel framing headers (X-Frame-Options: DENY, frame-ancestors 'none')
 * - FND-011: Cookie CSRF enforcement & GDPR soft-delete re-authentication
 * - FND-012: Designation fail-closed & faculty invite consent
 * - FND-013: NCERT proxy port restriction & 25 MB byte cap
 */
import { describe, expect, it } from 'vitest';
import express from 'express';
import http from 'node:http';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

import { createAppSessionManager } from '../appSession';
import { createCsrfMiddleware } from '../csrfProtection';
import { isSafeCookieRequest } from '../sessionCookie';
import { createGdprRouter } from '../gdprRoutes';
import { decideDesignationChange } from '../institutionPolicy';
import { isAllowedNcertPdfUrl, MAX_NCERT_PDF_BYTES, fetchNcertPdf } from '../ncertProxy';
import { createPaymentRouter } from '../paymentRoutes';
import { createPlanPaymentRouter } from '../planPaymentRoutes';
import { loadScorablePaper, PaperError } from '../preparationPaper';
import { verifyFirebaseIdToken } from '../firebaseAuth';
import { DEFAULT_MONETIZATION_CONFIG, type PlatformMonetizationConfig } from '../../lib/monetization';

const ROOT = path.resolve(__dirname, '../../..');

const startApp = (app: express.Express) =>
  new Promise<{ server: http.Server; base: string }>((resolve) => {
    const server = app.listen(0, '127.0.0.1', () => {
      const addr = server.address() as { port: number };
      resolve({ server, base: `http://127.0.0.1:${addr.port}` });
    });
  });

const closeServer = (server: http.Server) =>
  new Promise<void>((resolve) => server.close(() => resolve()));

describe('FND-001: appSession createAccount preserves credentials & role', () => {
  it('never overwrites an existing account password or role', async () => {
    const map = new Map<string, string>();
    const sessions = createAppSessionManager({
      key: crypto.randomBytes(32),
      store: {
        get: async (k) => map.get(k) ?? null,
        set: async (k, v) => { map.set(k, v); },
        del: async (k) => { map.delete(k); },
      },
    });
    const email = `victim_${crypto.randomBytes(6).toString('hex')}@example.com`;
    const created = await sessions.createAccount({
      id: 'usr_victim_1',
      email,
      profile: { role: 'teacher' },
      password: 'VictimPassword1!',
    });
    expect(created?.hasPassword).toBe(true);
    expect(created?.role).toBe('teacher');

    // Attacker attempts to overwrite via createAccount with new password & admin role
    const updated = await sessions.createAccount({
      id: 'usr_attacker_9',
      email,
      profile: { role: 'institution_admin' },
      password: 'AttackerPassword9!',
    });
    expect(updated?.id).toBe('usr_victim_1');
    expect(updated?.role).toBe('teacher');
    expect(await sessions.verifyPassword(email, 'VictimPassword1!')).not.toBeNull();
    expect(await sessions.verifyPassword(email, 'AttackerPassword9!')).toBeNull();
  });
});

describe('FND-005: Razorpay replay, authorized-status, currency & cross-user guards', () => {
  const KEY_ID = 'rzp_test_sec';
  const KEY_SECRET = 'sec_secret_123';
  const env = (n: string) =>
    n === 'RAZORPAY_KEY_ID'
      ? KEY_ID
      : n === 'RAZORPAY_KEY_SECRET'
        ? KEY_SECRET
        : '';
  const sign = (orderId: string, paymentId: string) =>
    crypto.createHmac('sha256', KEY_SECRET).update(`${orderId}|${paymentId}`).digest('hex');

  it('planPaymentRoutes rejects uncaptured authorized status, non-INR currency, cross-user order reuse, and payment replay', async () => {
    const config: PlatformMonetizationConfig = JSON.parse(JSON.stringify(DEFAULT_MONETIZATION_CONFIG));
    const plan = config.independentPlans.find((p) => p.enabled && p.priceInr > 0)!;
    const planPaise = Math.round(plan.priceInr * 100);

    let mockPayment = { amount: planPaise, status: 'captured', currency: 'INR', order_id: 'order_sec_1' };
    let currentUser = 'user_A';

    const fetchImpl: typeof fetch = async (input) => {
      const url = String(input);
      if (url.includes('/v1/orders')) {
        return new Response(JSON.stringify({ id: 'order_sec_1', amount: planPaise, currency: 'INR' }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      if (url.includes('/v1/payments/')) {
        return new Response(JSON.stringify(mockPayment), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      return new Response('{}', { status: 404 });
    };

    const app = express();
    app.use(express.json());
    app.use((req: any, _res, next) => {
      req.user = { id: currentUser };
      next();
    });
    app.use(
      '/api/payments',
      createPlanPaymentRouter({
        requireAuth: (_req, _res, next) => next(),
        limiter: (_req, _res, next) => next(),
        env,
        loadConfig: async () => config,
        fetchImpl,
      }),
    );

    const { server, base } = await startApp(app);
    try {
      const orderRes = await fetch(`${base}/api/payments/plan/order`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ planId: plan.id, kind: 'plan' }),
      });
      expect(orderRes.status).toBe(200);

      // User B tries to verify User A's order -> 403 order_mismatch
      currentUser = 'user_B';
      const crossUser = await fetch(`${base}/api/payments/plan/verify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          planId: plan.id,
          kind: 'plan',
          razorpay_order_id: 'order_sec_1',
          razorpay_payment_id: 'pay_sec_1',
          razorpay_signature: sign('order_sec_1', 'pay_sec_1'),
        }),
      });
      expect(crossUser.status).toBe(403);
      expect(((await crossUser.json()) as any).error).toBe('order_mismatch');

      // User A tries uncaptured 'authorized' status -> 400 payment_not_captured
      currentUser = 'user_A';
      mockPayment = { amount: planPaise, status: 'authorized', currency: 'INR', order_id: 'order_sec_1' };
      const authOnly = await fetch(`${base}/api/payments/plan/verify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          planId: plan.id,
          kind: 'plan',
          razorpay_order_id: 'order_sec_1',
          razorpay_payment_id: 'pay_sec_1',
          razorpay_signature: sign('order_sec_1', 'pay_sec_1'),
        }),
      });
      expect(authOnly.status).toBe(400);
      expect(((await authOnly.json()) as any).error).toBe('payment_not_captured');

      // User A tries USD currency -> 400 currency_mismatch
      mockPayment = { amount: planPaise, status: 'captured', currency: 'USD', order_id: 'order_sec_1' };
      const wrongCur = await fetch(`${base}/api/payments/plan/verify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          planId: plan.id,
          kind: 'plan',
          razorpay_order_id: 'order_sec_1',
          razorpay_payment_id: 'pay_sec_1',
          razorpay_signature: sign('order_sec_1', 'pay_sec_1'),
        }),
      });
      expect(wrongCur.status).toBe(400);
      expect(((await wrongCur.json()) as any).error).toBe('currency_mismatch');

      // Valid captured INR succeeds once
      mockPayment = { amount: planPaise, status: 'captured', currency: 'INR', order_id: 'order_sec_1' };
      const ok1 = await fetch(`${base}/api/payments/plan/verify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          planId: plan.id,
          kind: 'plan',
          razorpay_order_id: 'order_sec_1',
          razorpay_payment_id: 'pay_sec_1',
          razorpay_signature: sign('order_sec_1', 'pay_sec_1'),
        }),
      });
      expect(ok1.status).toBe(200);

      // Replaying same payment_id fails with 409 payment_already_used
      const replay = await fetch(`${base}/api/payments/plan/verify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          planId: plan.id,
          kind: 'plan',
          razorpay_order_id: 'order_sec_1',
          razorpay_payment_id: 'pay_sec_1',
          razorpay_signature: sign('order_sec_1', 'pay_sec_1'),
        }),
      });
      expect(replay.status).toBe(409);
      expect(((await replay.json()) as any).error).toBe('payment_already_used');
    } finally {
      await closeServer(server);
    }
  });

  it('paymentRoutes rejects uncaptured authorized status and non-INR currency on /razorpay/verify', async () => {
    let mockPayment = { amount: 50000, status: 'authorized', currency: 'INR', order_id: 'order_st_1' };
    const fetchImpl: typeof fetch = async (input) => {
      if (String(input).includes('/v1/payments/')) {
        return new Response(JSON.stringify(mockPayment), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      return new Response('[]', { status: 200, headers: { 'Content-Type': 'application/json' } });
    };

    const app = express();
    app.use(express.json());
    app.use((req: any, _res, next) => {
      req.user = { id: 'buyer_1' };
      next();
    });
    app.use(
      '/api/payments',
      createPaymentRouter({
        requireAuth: (_req, _res, next) => next(),
        limiter: (_req, _res, next) => next(),
        env,
        fetchImpl,
      }),
    );

    const { server, base } = await startApp(app);
    try {
      const r1 = await fetch(`${base}/api/payments/razorpay/verify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          razorpay_order_id: 'order_st_1',
          razorpay_payment_id: 'pay_st_1',
          razorpay_signature: sign('order_st_1', 'pay_st_1'),
        }),
      });
      expect(r1.status).toBe(400);
      expect(((await r1.json()) as any).error).toBe('payment_not_captured');

      mockPayment = { amount: 50000, status: 'captured', currency: 'EUR', order_id: 'order_st_1' };
      const r2 = await fetch(`${base}/api/payments/razorpay/verify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          razorpay_order_id: 'order_st_1',
          razorpay_payment_id: 'pay_st_1',
          razorpay_signature: sign('order_st_1', 'pay_st_1'),
        }),
      });
      expect(r2.status).toBe(400);
      expect(((await r2.json()) as any).error).toBe('currency_mismatch');
    } finally {
      await closeServer(server);
    }
  });
});

describe('FND-010: Vercel framing & CSP headers', () => {
  it('enforces X-Frame-Options: DENY and frame-ancestors none without wildcard vercel.app', () => {
    const raw = fs.readFileSync(path.join(ROOT, 'vercel.json'), 'utf8');
    const cfg = JSON.parse(raw) as {
      headers: Array<{ source: string; headers: Array<{ key: string; value: string }> }>;
    };
    const ROOT_SOURCE = '/((?!mobile-app\\.html$).*)';
    const rootHeaders = cfg.headers.find((h) => h.source === ROOT_SOURCE)?.headers || [];
    const byKey = new Map(rootHeaders.map((h) => [h.key.toLowerCase(), h.value]));
    expect(byKey.get('x-frame-options')).toBe('DENY');
    const csp = byKey.get('content-security-policy') || '';
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).not.toContain('*.vercel.app');

    // Exactly one path may relax framing: the static mobile shell that the
    // sub-768px React tree embeds same-origin. Anything wider (a wildcard, a
    // second exception) reopens clickjacking and must fail here.
    const framingRules = cfg.headers.filter((h) => h.headers.some((x) => x.key.toLowerCase() === 'x-frame-options'));
    expect(framingRules.map((h) => h.source).sort()).toEqual([ROOT_SOURCE, '/mobile-app.html'].sort());
    const mobile = new Map(
      (cfg.headers.find((h) => h.source === '/mobile-app.html')?.headers || []).map((h) => [h.key.toLowerCase(), h.value]),
    );
    expect(mobile.get('x-frame-options')).toBe('SAMEORIGIN');
    const mobileCsp = mobile.get('content-security-policy') || '';
    expect(mobileCsp).toContain("frame-ancestors 'self'");
    expect(mobileCsp).not.toContain('*');
    // The shell pulls Tailwind and Lucide from public CDNs, so script-src has to
    // name them; anything else (including a scheme wildcard) stays blocked.
    expect(mobileCsp).toContain("script-src 'self' 'unsafe-inline' https://cdn.tailwindcss.com https://unpkg.com");
    expect(mobileCsp).toContain("object-src 'none'");
    expect(mobileCsp).toContain("base-uri 'self'");
  });
});

describe('FND-011: Cookie CSRF enforcement & GDPR soft-delete re-auth', () => {
  it('fails closed on cookie-authenticated mutations missing Origin/Sec-Fetch-Site and missing CSRF token', async () => {
    expect(
      isSafeCookieRequest('POST', { host: 'app.schoolconnect.in' }),
    ).toBe(false);

    expect(
      isSafeCookieRequest('POST', {
        host: 'app.schoolconnect.in',
        'sec-fetch-site': 'cross-site',
      }),
    ).toBe(false);

    expect(
      isSafeCookieRequest('POST', {
        host: 'app.schoolconnect.in',
        referer: 'https://evil.example/csrf',
      }),
    ).toBe(false);

    expect(
      isSafeCookieRequest('POST', {
        host: 'app.schoolconnect.in',
        origin: 'https://app.schoolconnect.in',
      }),
    ).toBe(true);

    const app = express();
    app.use(express.json());
    app.use(createCsrfMiddleware({ isProduction: false, requireOnAllCookieMutations: true }));
    app.post('/api/test-mutation', (_req, res) => res.json({ ok: true }));

    const { server, base } = await startApp(app);
    try {
      // Cookie-authenticated mutation without x-csrf-token must be blocked (403)
      const blocked = await fetch(`${base}/api/test-mutation`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Cookie: 'sc_session=fake.jwt.token',
        },
        body: '{}',
      });
      expect(blocked.status).toBe(403);
      expect(((await blocked.json()) as any).code).toBe('CSRF_TOKEN_REQUIRED');

      // Matching cookie + header CSRF token passes
      const token = 'a'.repeat(40);
      const allowed = await fetch(`${base}/api/test-mutation`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Cookie: `sc_session=fake.jwt.token; sc_csrf=${token}`,
          'x-csrf-token': token,
        },
        body: '{}',
      });
      expect(allowed.status).toBe(200);
    } finally {
      await closeServer(server);
    }
  });

  it('POST /soft-delete-request rejects requests without valid re-authentication', async () => {
    let deleteCalled = false;
    const pass = (_req: express.Request, _res: express.Response, next: express.NextFunction) => next();
    const fakeAdmin = {
      from: (table: string) => ({
        update: () => ({
          eq: async () => {
            if (table === 'profiles') deleteCalled = true;
            return { error: null };
          },
        }),
        insert: async () => ({ error: null }),
      }),
    };
    const app = express();
    app.use(express.json());
    app.use((req: any, _res, next) => {
      req.user = { id: 'user_1', email: 'user1@example.com' };
      next();
    });
    app.use(
      '/api/gdpr',
      createGdprRouter({
        requireAppAuth: pass,
        exportLimiter: pass,
        erasureLimiter: pass,
        getSupabaseAdmin: () => fakeAdmin as any,
        verifyReauth: async (req) =>
          req.body?.password === 'CorrectPass1!'
            ? { ok: true }
            : { ok: false, code: 'REAUTH_REQUIRED', message: 'Re-auth required.' },
      }),
    );

    const { server, base } = await startApp(app);
    try {
      const noReauth = await fetch(`${base}/api/gdpr/soft-delete-request`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ confirm: 'DELETE' }),
      });
      expect(noReauth.status).toBe(403);
      expect(((await noReauth.json()) as any).code).toBe('REAUTH_REQUIRED');
      expect(deleteCalled).toBe(false);

      const withReauth = await fetch(`${base}/api/gdpr/soft-delete-request`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ confirm: 'DELETE', password: 'CorrectPass1!' }),
      });
      expect(withReauth.status).toBe(200);
      expect(deleteCalled).toBe(true);
    } finally {
      await closeServer(server);
    }
  });
});

describe('FND-012: Designation fail-closed on missing institution context', () => {
  it('refuses designation change when instituteCode or targetInstitutionCode is absent or mismatched', () => {
    const res1 = decideDesignationChange({
      callerId: 'owner_1',
      targetUid: 'staff_2',
      targetRole: 'institution_admin',
      next: 'principal',
      actor: { ownsInstitute: true, instituteCode: null },
      targetInstitutionCode: 'SCH-01',
    });
    expect(res1.ok).toBe(false);
    if (!res1.ok) expect(res1.status).toBe(403);

    const res2 = decideDesignationChange({
      callerId: 'owner_1',
      targetUid: 'staff_2',
      targetRole: 'institution_admin',
      next: 'principal',
      actor: { ownsInstitute: true, instituteCode: 'SCH-01' },
      targetInstitutionCode: null,
    });
    expect(res2.ok).toBe(false);
    if (!res2.ok) expect(res2.status).toBe(403);

    const resMismatch = decideDesignationChange({
      callerId: 'owner_1',
      targetUid: 'staff_2',
      targetRole: 'institution_admin',
      next: 'principal',
      actor: { ownsInstitute: true, instituteCode: 'SCH-01' },
      targetInstitutionCode: 'SCH-99',
    });
    expect(resMismatch.ok).toBe(false);
    if (!resMismatch.ok) expect(resMismatch.status).toBe(403);

    const res3 = decideDesignationChange({
      callerId: 'owner_1',
      targetUid: 'staff_2',
      targetRole: 'institution_admin',
      next: 'principal',
      actor: { ownsInstitute: true, instituteCode: 'SCH-01' },
      targetInstitutionCode: 'SCH-01',
    });
    expect(res3.ok).toBe(true);
  });
});

describe('FND-013: NCERT proxy port restriction & byte cap', () => {
  it('rejects non-443 ports on ncert.nic.in and enforces MAX_NCERT_PDF_BYTES', async () => {
    expect(isAllowedNcertPdfUrl(new URL('https://ncert.nic.in/textbook/pdf/leph101.pdf'))).toBe(true);
    expect(isAllowedNcertPdfUrl(new URL('https://ncert.nic.in:443/textbook/pdf/leph101.pdf'))).toBe(true);
    expect(isAllowedNcertPdfUrl(new URL('https://ncert.nic.in:8443/textbook/pdf/leph101.pdf'))).toBe(false);
    expect(isAllowedNcertPdfUrl(new URL('http://ncert.nic.in/textbook/pdf/leph101.pdf'))).toBe(false);
    expect(MAX_NCERT_PDF_BYTES).toBe(25 * 1024 * 1024);

    // Oversized Content-Length rejected with 413
    const oversizedHeader = await fetchNcertPdf('https://ncert.nic.in/textbook/pdf/huge.pdf', {
      fetchImpl: async () =>
        new Response(new Uint8Array([0x25, 0x50, 0x44, 0x46]), {
          status: 200,
          headers: {
            'Content-Type': 'application/pdf',
            'Content-Length': String(MAX_NCERT_PDF_BYTES + 1),
          },
        }),
    });
    expect(oversizedHeader.ok).toBe(false);
    if (!oversizedHeader.ok) expect(oversizedHeader.status).toBe(413);
  });
});

describe('Server route & SQL migration structural invariants (FND-002/003/006/007/008/009/012)', () => {
  const serverSrc = fs.readFileSync(path.join(ROOT, 'server.ts'), 'utf8');

  it('includes additive migrations for payment uniqueness (FND-005) and global catalog RLS lock (FND-009)', () => {
    const payMig = fs.readFileSync(
      path.join(ROOT, 'supabase/migrations/20261204000000_unique_gateway_payment_ids.sql'),
      'utf8',
    );
    expect(payMig).toContain('uq_store_orders_gateway_payment_id');
    expect(payMig).toContain('plan_payment_redemptions');

    const catMig = fs.readFileSync(
      path.join(ROOT, 'supabase/migrations/20261204000001_lock_global_catalog_to_platform_admin.sql'),
      'utf8',
    );
    expect(catMig).toContain('DROP POLICY IF EXISTS "eo_insert_admin"');
    expect(catMig).toContain('DROP POLICY IF EXISTS "co_insert_admin"');
  });

  it('enforces refresh revocation, resetToken hashing, PYQ scoping, upload attachment check, and faculty invite consent', () => {
    expect(serverSrc).toContain('issuedBeforeInvalidation(claims.id, claims.iat)');
    expect(serverSrc).toContain('tokenHash');
    expect(serverSrc).toContain('NOT_A_PUBLIC_PYQ');
    expect(serverSrc).toContain('const ttlSeconds = isPublicBranding ? 60 * 60 : 15 * 60;');
    expect(serverSrc).not.toContain('400 * 24 * 3600');
    expect(serverSrc).toContain('/api/institution/faculty/accept');
    expect(serverSrc).toContain('sanitizeMonetizationConfigForClient');
    expect(serverSrc).toContain("outcome.claims.firebase?.sign_in_provider !== 'phone'");
  });
});

describe('Run 2 security findings: embargoed test submit & Firebase provider/email_verified', () => {
  it('blocks non-author submission of future scheduled tests (409 PAPER_LOCKED)', async () => {
    const futureIso = new Date(Date.now() + 60 * 60 * 1000).toISOString();
    const fakeDb = {
      from: (table: string) => ({
        select: () => ({
          eq: () => ({
            maybeSingle: async () =>
              table === 'tests'
                ? {
                    data: {
                      id: 'test_future_1',
                      title: 'Scheduled Exam',
                      is_public: true,
                      author_id: 'teacher_1',
                      institution_id: null,
                      deleted_at: null,
                      scheduled_at: futureIso,
                      questions: ['q1'],
                    },
                    error: null,
                  }
                : { data: null, error: null },
          }),
        }),
      }),
    };

    await expect(
      loadScorablePaper(fakeDb as any, null, {
        testId: 'test_future_1',
        userId: 'student_1',
      }),
    ).rejects.toMatchObject({ status: 409, code: 'PAPER_LOCKED' } satisfies Partial<PaperError>);
  });

  it('rejects Firebase google.com ID tokens whose email_verified is false', async () => {
    const b64u = (obj: unknown) =>
      Buffer.from(JSON.stringify(obj), 'utf8').toString('base64url');
    const nowSec = Math.floor(Date.now() / 1000);
    const fakeToken = `${b64u({ alg: 'RS256', kid: 'k1' })}.${b64u({
      sub: 'uid_1',
      aud: 'proj-test',
      iss: 'https://securetoken.google.com/proj-test',
      iat: nowSec - 10,
      exp: nowSec + 3600,
      email: 'victim@school.edu',
      email_verified: false,
      firebase: { sign_in_provider: 'google.com' },
    })}.sig`;

    const res = await verifyFirebaseIdToken(fakeToken, {
      projectId: 'proj-test',
      fetchCerts: async () => ({ k1: 'unused' }),
    });
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.error).toMatch(/verified/i);
  });
});
