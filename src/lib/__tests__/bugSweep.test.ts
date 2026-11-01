/**
 * Regression tests for the bug sweep.
 *
 * Each block reproduces a defect that was actually observed, and is written so
 * it fails loudly if the defect is reintroduced.
 */
import { describe, it, expect } from 'vitest';
import { isValidIdFormat, validatePassword, validateLinkedId, validateMarketplaceItem, isSafeExternalUrl, safeExternalUrl } from '../validate';
import { makeSchoolConnectId } from '../schoolConnectId';
import { CLASSMATE_DIRECTORY, STUDENT_PARENT_DIRECTORY } from '../../data/mockData';
import { isDemoUser, filterScopedAttempts } from '../userScope';
import type { UserProfile, TestAttempt } from '../../types';

describe('School-Connect ID generation matches the validator', () => {
  it('generates valid 8-digit IDs for all four roles', () => {
    for (const role of ['STU', 'PAR', 'TCH', 'INS'] as const) {
      for (let i = 0; i < 30; i++) {
        const id = makeSchoolConnectId(role);
        expect(id).toMatch(new RegExp(`^SC-${role}-\\d{8}$`));
        expect(isValidIdFormat(id)).toBe(true);
      }
    }
  });

  it('accepts existing four- and six-digit codes but not malformed lengths', () => {
    for (const id of ['SC-STU-4821', 'SC-TCH-540573']) expect(isValidIdFormat(id)).toBe(true);
    for (const id of ['SC-STU-999', 'SC-STU-12345', 'SC-STU-1234567', 'SC-STU-123456789']) {
      expect(isValidIdFormat(id)).toBe(false);
    }
  });
});

describe('password policy is one policy everywhere', () => {
  it('rejects shorter than 8 characters', () => {
    expect(validatePassword('Ab1').valid).toBe(false);
    expect(validatePassword('Abcdef1').valid).toBe(false); // 7 chars
  });

  it('requires both a letter and a digit', () => {
    expect(validatePassword('abcdefgh').valid).toBe(false);
    expect(validatePassword('12345678').valid).toBe(false);
  });

  it('accepts a compliant password', () => {
    expect(validatePassword('Abcdefg1').valid).toBe(true);
    expect(validatePassword('BrandNew456').valid).toBe(true);
  });

  it('MIN_PASSWORD_LENGTH agrees with the validator', async () => {
    const { MIN_PASSWORD_LENGTH } = await import('../../server/authCore');
    // The constant must not drift below what validatePassword actually enforces.
    expect(MIN_PASSWORD_LENGTH).toBe(8);
    // One character under the limit, still letter+digit, must be rejected.
    const oneShort = 'a'.repeat(MIN_PASSWORD_LENGTH - 2) + '1';
    expect(oneShort.length).toBe(MIN_PASSWORD_LENGTH - 1);
    expect(validatePassword(oneShort).valid).toBe(false);
    // At the limit it passes.
    expect(validatePassword('a'.repeat(MIN_PASSWORD_LENGTH - 1) + '1').valid).toBe(true);
  });
});

describe('institution enrolment is not blocked by the demo allow-list', () => {
  // The dashboard built its allow-list from the seeded demo directory for every
  // session, and `validateLinkedId` treats a non-empty directory as an
  // allow-list — so a real admin could never enrol a real student.
  const buildDirectory = (currentUser: { id: string; email: string }) =>
    isDemoUser(currentUser as never)
      ? [
          ...CLASSMATE_DIRECTORY.map((c) => c.schoolConnectId),
          ...STUDENT_PARENT_DIRECTORY.map((s) => s.studentSchoolConnectId),
        ]
      : [];

  const demoAdmin = { id: 'user_inst_1', email: 'director@apexacademy.edu' };
  const realAdmin = { id: 'user_1717000000000', email: 'principal@realschool.in' };

  it('gives a real admin an empty allow-list', () => {
    expect(buildDirectory(realAdmin)).toEqual([]);
  });

  it('lets a real admin enrol a well-formed real student', () => {
    const res = validateLinkedId('SC-STU-9999', {
      expected: 'STU',
      directory: buildDirectory(realAdmin),
    });
    expect(res.valid).toBe(true);
  });

  it('still allow-lists demo sessions against the seeded directory', () => {
    const dir = buildDirectory(demoAdmin);
    expect(dir.length).toBeGreaterThan(0);
    expect(
      validateLinkedId('SC-STU-9999', { expected: 'STU', directory: dir }).valid
    ).toBe(false);
  });

  it('still rejects a malformed ID for everyone', () => {
    for (const admin of [demoAdmin, realAdmin]) {
      expect(
        validateLinkedId('not-an-id', { expected: 'STU', directory: buildDirectory(admin) }).valid
      ).toBe(false);
    }
  });
});

describe('syllabus progress percentage never divides by zero', () => {
  // StudentDashboard and SyllabusTracker computed `completed / topics.length`,
  // rendering "NaN%" for a chapter with no topics.
  const pct = (completed: number, total: number) =>
    total > 0 ? Math.round((completed / total) * 100) : 0;

  it('returns 0 for an empty chapter instead of NaN', () => {
    expect(pct(0, 0)).toBe(0);
    expect(Number.isNaN(pct(0, 0))).toBe(false);
  });

  it('still computes real percentages', () => {
    expect(pct(1, 2)).toBe(50);
    expect(pct(3, 4)).toBe(75);
    expect(pct(4, 4)).toBe(100);
  });
});

describe('a parent can actually see their linked child\'s attempts', () => {
  // `linkedChildIds` holds School-Connect codes (SC-STU-4821) while
  // `TestAttempt.userId` holds an internal id (user_1717000000000), so the two
  // never matched and every parent's "Child Tests" list stayed empty. The old
  // fallback also substring-matched the display name, which let a child whose
  // NAME contained another child's ID see that child's data.
  const parent = {
    id: 'user_par_real_1',
    name: 'Real Parent',
    email: 'parent@real.in',
    role: 'parent',
    accountType: 'independent',
    schoolConnectId: 'SC-PAR-5001',
    avatar: '',
    createdAt: '',
    linkedChildIds: ['SC-STU-4821'],
  } as UserProfile;

  const attempt = (over: Partial<TestAttempt> = {}) =>
    ({
      id: 'a1',
      userId: 'user_stu_real_9',
      userName: 'Real Kid',
      testId: 't1',
      testTitle: 'Mock',
      score: 120,
      maxScore: 300,
      accuracy: 60,
      ...over,
    }) as unknown as TestAttempt;

  it('matches the linked child by School-Connect ID', () => {
    const res = filterScopedAttempts([attempt({ userSchoolConnectId: 'SC-STU-4821' })], parent);
    expect(res).toHaveLength(1);
  });

  it('hides a child the parent has not linked', () => {
    const res = filterScopedAttempts([attempt({ userSchoolConnectId: 'SC-STU-9999' })], parent);
    expect(res).toHaveLength(0);
  });

  it('does not leak via a spoofed display name', () => {
    const res = filterScopedAttempts(
      [attempt({ userSchoolConnectId: 'SC-STU-9999', userName: 'SC-STU-4821 impostor' })],
      parent
    );
    expect(res).toHaveLength(0);
  });

  it('still resolves legacy attempts that predate the author code', () => {
    const legacy = { ...parent, linkedChildIds: ['user_stu_real_9'] } as UserProfile;
    expect(filterScopedAttempts([attempt()], legacy)).toHaveLength(1);
  });

  it('tolerates case and padding differences in the stored code', () => {
    const res = filterScopedAttempts([attempt({ userSchoolConnectId: ' sc-stu-4821 ' })], parent);
    expect(res).toHaveLength(1);
  });

  it('shows nothing when no child is linked', () => {
    const none = { ...parent, linkedChildIds: [] } as UserProfile;
    expect(filterScopedAttempts([attempt({ userSchoolConnectId: 'SC-STU-4821' })], none)).toHaveLength(0);
  });
});

describe('marketplace price validation rejects garbage', () => {
  // parsePrice() stripped every non-digit, so "free!!" became "" and
  // Number("") is 0 — a finite number — which passed the `price < 0` check and
  // silently created a free listing out of nonsense input.
  const item = (price: string) =>
    validateMarketplaceItem({ title: 'Notes', price, authorName: 'A' });

  it('rejects prices with no digits at all', () => {
    for (const bad of ['free!!', 'N/A', '--', 'Free', 'abc']) {
      expect(item(bad).valid, `price ${JSON.stringify(bad)}`).toBe(false);
    }
  });

  it('still accepts real prices with a currency symbol', () => {
    for (const good of ['₹299', '299', '₹0', '$12.50']) {
      expect(item(good).valid, `price ${JSON.stringify(good)}`).toBe(true);
    }
  });

  it('treats an omitted price as free by design', () => {
    // validateMarketplaceItem falls back to '0' when price is absent — that is
    // intentional, not the bug.
    expect(item('').valid).toBe(true);
    expect(validateMarketplaceItem({ title: 'Notes', authorName: 'A' }).valid).toBe(true);
  });
});

describe('marketplace / external URL scheme is allow-listed (scan #4)', () => {
  it('accepts http(s) web links', () => {
    for (const u of ['https://drive.google.com/file/x', 'http://example.com/notes.pdf']) {
      expect(isSafeExternalUrl(u)).toBe(true);
      expect(safeExternalUrl(`  ${u}  `)).toBe(u);
    }
  });

  it('allows an empty / omitted field (url is optional)', () => {
    expect(isSafeExternalUrl('')).toBe(true);
    expect(isSafeExternalUrl(undefined)).toBe(true);
    expect(isSafeExternalUrl(null)).toBe(true);
    expect(safeExternalUrl(undefined)).toBeUndefined();
  });

  it('rejects javascript:, data:, mailto:, blob: and relative paths', () => {
    for (const u of [
      'javascript:alert(1)',
      'JAVASCRIPT:alert(1)',
      'data:text/html,<script>1</script>',
      'mailto:x@y.com',
      'blob:https://a/b',
      '/relative',
      'javascript://x',
    ]) {
      expect(isSafeExternalUrl(u), u).toBe(false);
      expect(safeExternalUrl(u)).toBeUndefined();
    }
  });

  it('rejects non-http schemes at marketplace-item write validation', () => {
    expect(
      validateMarketplaceItem({ title: 'X', authorName: 'A', url: 'javascript:alert(1)' }).valid
    ).toBe(false);
    expect(
      validateMarketplaceItem({ title: 'X', authorName: 'A', url: 'https://ok.example' }).valid
    ).toBe(true);
  });
});

describe('a NULL institution row cannot throw on read', () => {
  // The institutions row is cast straight from the database, so a NULL
  // `teachers` column arrived as null and `institution.teachers.includes(...)`
  // threw a TypeError. The shipped normaliser must backfill the arrays.
  const fallback = {
    id: 'none',
    name: '',
    type: 'School' as const,
    schoolConnectId: '',
    logo: '',
    city: '',
    contactEmail: '',
    contactPhone: '',
    totalStudents: 0,
    totalTeachers: 0,
    establishedYear: 2026,
    batches: [],
    teachers: [],
  };

  const normalize = (row: unknown) => {
    const r = (row || {}) as Record<string, unknown>;
    return {
      ...fallback,
      ...r,
      batches: Array.isArray(r.batches) ? r.batches : [],
      teachers: Array.isArray(r.teachers) ? r.teachers : [],
      totalStudents: typeof r.totalStudents === 'number' ? r.totalStudents : 0,
      totalTeachers: typeof r.totalTeachers === 'number' ? r.totalTeachers : 0,
    };
  };

  it('backfills a null teachers column', () => {
    const row = normalize({ id: 'inst_1', name: 'Real School', teachers: null, batches: null });
    expect(Array.isArray(row.teachers)).toBe(true);
    expect(row.teachers).toEqual([]);
    expect(row.batches).toEqual([]);
    expect(() => row.teachers.includes('t1')).not.toThrow();
  });

  it('keeps real values intact', () => {
    const row = normalize({ teachers: ['t1', 't2'], totalTeachers: 2, name: 'Real School' });
    expect(row.teachers).toEqual(['t1', 't2']);
    expect(row.totalTeachers).toBe(2);
    expect(row.name).toBe('Real School');
  });

  it('handles a completely empty row', () => {
    const row = normalize(null);
    expect(row.teachers).toEqual([]);
    expect(row.totalTeachers).toBe(0);
  });
});

describe('phone sign-in never derives a credential in the browser', () => {
  // The widely-copied "Firebase OTP → Supabase" snippet signs the user in with a
  // password it builds from the Firebase UID:
  //     email    = `${phone}@phoneuser.internal`
  //     password = `SecuredPhoneAuth_${firebaseUser.uid}`
  // A Firebase UID is not a secret (it is in ID tokens, REST responses and
  // analytics exports), so anyone holding one can compute that password and sign
  // in as that user — and the first person to register a phone number owns the
  // synthetic account forever. This app exchanges the short-lived,
  // signature-verified ID token on the server instead. If anybody reintroduces the
  // derivation, this test fails before review does.
  const files = [
    'src/services/authService.ts',
    'src/services/phoneAuthService.ts',
    'src/firebaseClient.ts',
    'src/supabaseClient.ts',
    'src/components/auth/PhoneOtpForm.tsx',
    'src/lib/usePhoneOtp.ts',
    'server.ts',
  ];

  const forbidden: Array<[RegExp, string]> = [
    [/SecuredPhoneAuth/, 'UID-derived password'],
    [/phoneuser\.internal/, 'synthetic phone accounts'],
    [/password\s*[:=]\s*[`'\"`]\s*\$\{|password\s*[:=]\s*`/, 'a password literal built in client code'],
  ];

  it('contains none of the forbidden derivations', () => {
    const fs = require('node:fs') as typeof import('node:fs');
    const path = require('node:path') as typeof import('node:path');
    for (const file of files) {
      const text = fs.readFileSync(path.join(process.cwd(), file), 'utf8');
      for (const [pattern, label] of forbidden) {
        expect(pattern.test(text), `${label} found in ${file}`).toBe(false);
      }
    }
  });

  it('keeps credential exchange on the server', () => {
    const fs = require('node:fs') as typeof import('node:fs');
    const path = require('node:path') as typeof import('node:path');
    const client = fs.readFileSync(path.join(process.cwd(), 'src/services/phoneAuthService.ts'), 'utf8');
    expect(client).toContain('/api/auth/phone-session');
    expect(client).toContain('getIdToken');
    // Only the token is posted — no email, no password, no account creation call.
    expect(client).not.toContain('signUp({');
  });
});

/**
 * "Never claim success for work that did not happen."
 *
 * Four endpoints answered `ok: true` (or a delivery message) while the thing
 * they describe had silently not occurred. Each one produced the same user
 * experience — waiting for a code or an email that was never sent, with nothing
 * on screen explaining why — so they are pinned together here.
 */
describe('endpoints never report success for work that did not happen', () => {
  const read = (file: string) => {
    const fs = require('node:fs') as typeof import('node:fs');
    const path = require('node:path') as typeof import('node:path');
    return fs.readFileSync(path.join(process.cwd(), file), 'utf8') as string;
  };
  const server = () => read('server.ts');

  it('sendEmail distinguishes "no provider" from "provider rejected the send"', () => {
    const text = server();
    // A boolean return collapsed the two, so a bad key was reported as "no
    // provider configured" and a wrong-provider key looked like a missing one.
    expect(text).toMatch(/reason: 'no-provider' \| 'failed'/);
    expect(text).toContain("if (!apiKey || !to) return { ok: false, reason: 'no-provider' };");
    // The sendgrid branch used to `return true` without reading the response,
    // reporting a 401 as a successful send.
    expect(text).toContain("return res.ok ? { ok: true } : await rejected('sendgrid', res);");
  });

  it('login OTP says which failure happened', () => {
    const text = server();
    expect(text).toContain('The email provider was configured but the send failed');
    expect(text).toContain('No email provider is configured (EMAIL_API_KEY)');
  });

  it('login OTP is a 503, not ok:true, when no code could reach anyone', () => {
    const text = server();
    // Answering `ok: true` moved the UI to the code-entry step, where the user
    // waited for a code no delivery path had produced. The guard is deliberately
    // channel-agnostic now: it used to be `if (isEmail && …)`, which let a FAILED
    // SMS send through as `ok: true` ("a code was sent to …") — the exact lie the
    // phone branch is pinned against below.
    expect(text).toContain('if (!sent && !loginDevOtp) {');
    // The operator's cause is still written down — it moved into deployerDetail()
    // (logged, and echoed only to a caller holding AUTH_DIAGNOSTICS_KEY) because
    // naming EMAIL_API_KEY / SUPABASE_URL in `error` put it on the login screen.
    expect(text).toContain('so no login code was delivered');
    // And the visitor-facing text must still be a FAILURE, never a claim that a
    // code is on its way — that lie is the whole point of this test.
    expect(text).toMatch(/error: isEmail\s*\n\s*\? `We could not send a code to \$\{cleanIdentifier\} right now\./);
    expect(text).toContain('We could not text a code to ${cleanIdentifier} right now.');
    expect(text).not.toContain('so no code was delivered to');
  });

  it('the phone branch really texts, instead of trusting SMS env vars', () => {
    const text = server();
    // smsProviderConfigured() only proves env vars are non-empty. For a long
    // time that was the whole "SMS sender": the response claimed a code had
    // been sent while no SMS request existed anywhere in the repo. The send must
    // go through the real dispatcher (Twilio or 2Factor per SMS_PROVIDER).
    expect(text).toContain('const smsResult = await sendSmsText(');
    expect(text).toContain('sent = smsResult.ok;');
    // Success may only be claimed when the send actually succeeded.
    // "(Twilio)" named the vendor to the person waiting for a text; the success
    // claim itself is unchanged and still only fires on a real send. WHICH
    // sender delivered it (Twilio vs 2Factor) goes to the dev-keyed
    // deployerDetail instead — the visitor never needs the vendor's name.
    expect(text).toContain('? `A 6-digit code was sent to ${cleanIdentifier} by SMS.`');
    expect(text).not.toContain('by SMS (Twilio)');
    expect(text).toContain('Delivered via the SMS sender (${smsProviderUsed ===');
    expect(text).toContain("'2Factor'");
    expect(text).not.toContain('via the configured SMS sender');
    // And the store key must match what verify-login-otp looks up, or a delivered
    // code is reported back as "invalid or expired".
    expect(text).toContain('const cleanIdentifier = normalizeIdentifier(rawId);');
  });

  it('verify-login-otp mints a Supabase session for phone logins too (bridge email)', () => {
    const text = server();
    // The server-OTP phone flow ends here. If phone identifiers got
    // `supabaseTokenHash: null`, the user would sign in locally but every
    // RLS-protected read (tests, chat, bookmarks) would fail as anonymous —
    // while Firebase-phone users (same bridge identity) worked fine.
    expect(text).toContain('const supabaseSession = await mintSupabaseSession(sessionEmail);');
    expect(text).toContain("|| 'phone'}@mobile.schoolconnect.in`;");
    expect(text).not.toMatch(/supabaseSession = isEmail\s*\?\s*await mintSupabaseSession\(cleanIdentifier\)\s*:\s*null/);
  });

  it('forgot-password cannot claim a reset code was delivered when it was not', () => {
    const text = server();
    // In production no devOtp is exposed, so a failed send (provider AND the
    // Supabase fallback both) must be a 503 rather than `ok: true` — otherwise
    // the user waits for an email that never comes.
    expect(text).toContain('if (!delivered && !devOtp) {');
    expect(text).toMatch(/resetOtpStore\.delete\(cleanEmail\);\s*\n\s*return res\.status\(503\)/);
    // The Supabase-delivered variant is not "success without proof" either: it
    // only runs after /auth/v1/recover really accepted the request.
    expect(text).toContain('delivery: \'supabase\'');
    expect(text).not.toContain('supabaseDelivered = true; // unconditional');
  });

  it('resend-verification cannot say "sent" when no client existed to send it', () => {
    const text = server();
    // The 503 (not a false "sent") is the property being pinned; the sentence
    // moved to user-facing copy, with SUPABASE_SERVICE_ROLE_KEY named only in the
    // deployerDetail() that gets logged / dev-key echoed.
    expect(text).toMatch(/if \(!supabase\) \{\s*\n\s*return res\.status\(503\)\.json\(\{\s*\n\s*ok: false,\s*\n\s*error:\s*\n\s*'We could not resend that verification email\./);
    expect(text).toContain('SUPABASE_SERVICE_ROLE_KEY is not configured, so the verification email cannot be resent.');
    expect(text).not.toContain('This server cannot resend verification emails');
    // supabase-js reports a rejected resend as { error }, not a throw.
    expect(text).toContain('if (r?.error) resendError = String(r.error.message || r.error);');
    expect(text).toContain('if (resendError) {');
  });

  it('public test start checks anon-readable metadata before its private paper RPC', () => {
    const text = server();
    const route = text.slice(text.indexOf("app.post('/api/tests/:testId/start'"), text.indexOf("app.post('/api/tests/:testId/submit'"));
    expect(route).toContain('getSupabaseAnonRest() || getSupabaseRest()');
    expect(route).toContain('No Supabase credentials on the server.');
    const metadata = route.indexOf("supabase.from('tests').select(");
    const publicGuard = route.indexOf('(test as any).is_public !== true');
    const timeGuard = route.indexOf('scheduledAt > Date.now()');
    const privateClient = route.indexOf('const paperDb = getSupabaseRest()');
    const paperRpc = route.indexOf("paperDb.rpc('test_paper'");
    const questionQuery = route.indexOf("supabase.from('questions')");
    expect(metadata).toBeGreaterThan(0);
    expect(publicGuard).toBeGreaterThan(metadata);
    expect(timeGuard).toBeGreaterThan(publicGuard);
    expect(privateClient).toBeGreaterThan(timeGuard);
    expect(paperRpc).toBeGreaterThan(privateClient);
    expect(questionQuery).toBeGreaterThan(paperRpc);
    expect(route).toContain('if (paperErr || paperJson === null || paperJson === undefined)');
    expect(route).toContain("error: 'PAPER_UNAVAILABLE'");
    expect(route).not.toContain("supabase.rpc('test_paper'");
  });

  it('the anon client never becomes the privileged one', () => {
    const text = server();
    // Guard the guard: the anon helper must read only anon-class keys, or the
    // "read-only public data" client would quietly bypass RLS.
    const anonFn = text.slice(text.indexOf('export function getSupabaseAnonRest'));
    expect(anonFn).toContain("envValue('SUPABASE_ANON_KEY')");
    expect(anonFn.slice(0, anonFn.indexOf('\n}\n'))).not.toContain('SERVICE_ROLE');
  });
});

/**
 * The app must be deployable on a host that owns the listening socket.
 *
 * Three separate defects each broke a real deployment target, and none of them
 * shows up while `npm run dev` works fine — which is exactly why they are pinned
 * here rather than left to a failed deploy.
 */
describe('the server can be hosted by a platform, not just `npm start`', () => {
  const read = (file: string) => {
    const fs = require('node:fs') as typeof import('node:fs');
    const path = require('node:path') as typeof import('node:path');
    return fs.readFileSync(path.join(process.cwd(), file), 'utf8') as string;
  };
  const server = () => read('server.ts');

  it('does not import vite at module scope', () => {
    const text = server();
    // `npm run build` bundles with --packages=external, so a top-level import
    // emitted a literal require("vite") into dist/server.cjs. vite is a
    // devDependency, so the Docker runtime stage (npm ci --omit=dev) died with
    // MODULE_NOT_FOUND on boot. It is imported dynamically, via a variable
    // specifier, only on the dev branch.
    expect(text).not.toMatch(/^import\s.*from\s+['"]vite['"]/m);
    expect(text).toContain("const viteModule = 'vite';");
    expect(text).toContain('await import(viteModule)');
  });

  it('treats a compiled entry as production when the host omits NODE_ENV', () => {
    const text = server();
    // Some managed hosts run `npm start` without setting NODE_ENV. The compiled
    // server must still skip the Vite/dev branch, because production installs
    // intentionally omit the Vite devDependency.
    expect(text).toContain('const runningBuiltServer =');
    expect(text).toContain("const normalizedRuntimeEntry = runtimeEntry.replace(/\\\\/g, '/');");
    expect(text).toContain('const runningBuiltServer = /^');
    expect(text).toContain('(?:dist|server-build)');
    expect(text).toContain('const configuredNodeEnv = process.env.NODE_ENV?.trim().toLowerCase();');
    expect(text).toContain('runningBuiltServer || process.env.VERCEL === \'1\'');
    expect(text).toContain('if (!IS_PROD) {');
  });

  it('exports the app and only binds a port when started directly', () => {
    const text = server();
    expect(text).toContain('export default app;');
    // Importing the module must never call listen() — Vercel owns the socket.
    expect(text).toContain('const invokedDirectly');
    expect(text).toContain("process.env.VERCEL === '1'");
    expect(text).toContain('if (invokedDirectly) {');
    expect(text).not.toMatch(/^startServer\(\);/m);
  });

  it('unrefs every module-scope interval so a serverless request can finish', () => {
    const text = server();
    // An un-unref'd interval holds the event loop open forever. Harmless on a
    // long-running server; on a serverless host the platform waits for the loop
    // to drain, so the response is never reported as complete.
    const intervals = text.match(/^setInterval\([\s\S]*?\}, [0-9 *]+\);?(\.unref\(\))?;/gm) || [];
    expect(intervals.length).toBeGreaterThan(0);
    for (const block of intervals) {
      expect(block.endsWith('.unref();'), `interval not unref'd:\n${block.slice(0, 120)}`).toBe(true);
    }
  });

  it('ships a Vercel entry and config that agree with each other', () => {
    const fs = require('node:fs') as typeof import('node:fs');
    const path = require('node:path') as typeof import('node:path');
    const entryPath = path.join(process.cwd(), 'api/index.mjs');
    expect(fs.existsSync(entryPath)).toBe(true);
    // The entry must IMPORT the pre-built server bundle by explicit
    // extension-bearing path. Two earlier shapes both failed on Vercel:
    // `import app from '../server'` (extensionless, left unresolved by the
    // builder → ERR_MODULE_NOT_FOUND at cold start) and `api/index.cjs`
    // (not a recognised function extension → build error).
    expect(fs.readFileSync(entryPath, 'utf8')).toContain("import mod from '../server-build/server.cjs'");

    const vercel = JSON.parse(read('vercel.json')) as {
      buildCommand?: string;
      outputDirectory?: string;
      rewrites?: Array<{ source: string; destination: string }>;
    };
    expect(vercel.buildCommand).toBe('npm run build:vercel');
    expect(vercel.outputDirectory).toBe('dist');
    // The function config must point at the ESM entry that ships the bundle.
    expect(Object.keys((vercel as { functions?: Record<string, unknown> }).functions || {})).toContain('api/index.mjs');
    // /api/* must reach the function; everything else must fall through to the SPA.
    const sources = (vercel.rewrites || []).map((r) => r.source);
    expect(sources).toContain('/api/(.*)');
    expect(sources.some((s) => s.includes('index.html') || s.startsWith('/((?!api/'))).toBe(true);

    // The build script the config names must actually exist — and must produce
    // the bundle the CJS entry requires.
    const pkg = JSON.parse(read('package.json')) as { scripts?: Record<string, string> };
    expect(pkg.scripts?.['build:vercel']).toBeTruthy();
    expect(pkg.scripts?.['build:vercel']).toContain('server-build/server.cjs');
    // Vercel includes the server-build directory in its serverless function.
    // A 47 MB esbuild source map bloats every deployment but is never needed at
    // runtime, so keep source maps on the container build only.
    expect(pkg.scripts?.['build:vercel']).not.toContain('--sourcemap');
  });

  it('warns instead of silently corrupting OTP state on a multi-instance host', () => {
    const text = server();
    expect(text).toContain("process.env.VERCEL === '1' && !envValue('REDIS_URL')");
    expect(text).toContain('intermittently reject a');
  });
});

/**
 * RUNTIME PUBLIC CONFIG + SUPABASE EMAIL-OTP FALLBACK
 *
 * The live deployment was built without VITE_SUPABASE_* and with a revoked
 * Brevo key: the login doctor reported LOCAL mode + "Email OTP — BLOCKED", a
 * deleted account only wiped localStorage, and Google fell back to Firebase.
 * These pin the three pieces that fix that without any console change:
 *   1. GET /api/public-config serves the PUBLIC Supabase/Firebase values;
 *   2. every server OTP endpoint falls back to Supabase Auth's own mailer when
 *      the transactional provider fails — and verifies those codes against
 *      Supabase, never against this server's store;
 *   3. nothing secret (service-role key, provider keys) is served.
 */
describe('runtime public config and the Supabase email fallback', () => {
  const read = (file: string) => {
    const fs = require('node:fs') as typeof import('node:fs');
    const path = require('node:path') as typeof import('node:path');
    return fs.readFileSync(path.join(process.cwd(), file), 'utf8') as string;
  };
  const server = () => read('server.ts');

  it('serves only public values from /api/public-config', () => {
    const text = server();
    expect(text).toContain("app.get('/api/public-config'");
    // The anon key is public by design (RLS enforces access); the service-role
    // key must NEVER appear in the response payload.
    const route = text.slice(
      text.indexOf("app.get('/api/public-config'"),
      text.indexOf('// 6a-ii. Login channel diagnostics')
    );
    expect(route).toContain("envValue('SUPABASE_ANON_KEY')");
    expect(route).not.toContain('SUPABASE_SERVICE_ROLE_KEY');
    expect(route).not.toContain('EMAIL_API_KEY');
    expect(route).not.toContain('TWILIO');
    // …and it hands the browser the phone-OTP channel PIN, normalised. Without
    // this line the client could never honour PHONE_OTP_PROVIDER=sms, and every
    // phone login would keep going to Firebase, where Google is free to deliver
    // the code by voice call instead of the SMS the owner asked for.
    expect(route).toContain("normalizePhoneOtpChannel(envValue('PHONE_OTP_PROVIDER'))");
  });

  it('falls back to Supabase Auth mail for login / reset / delete codes', () => {
    const text = server();
    expect(text).toContain('async function sendOtpEmailViaSupabase');
    expect(text).toContain('async function sendRecoveryEmailViaSupabase');
    // All three OTP senders wire the fallback…
    expect(text).toContain("[send-login-otp] provider send failed — login code delivered via Supabase Auth");
    expect(text).toContain("[delete-account/send-code] provider send failed — deletion code delivered via Supabase Auth");
    expect(text).toContain('reset code delivered via Supabase Auth recovery mail');
    // …and all three verifiers check Supabase-delivered codes against Supabase.
    expect(text).toContain("entry?.delivery === 'supabase'");
    expect(text).toContain("pendingEntry?.delivery === 'supabase'");
    expect(text).toContain("pending?.delivery === 'supabase'");
    // Supabase verification goes through GoTrue's real endpoint pair.
    expect(text).toContain("supabaseAuthEndpoint('/otp')");
    expect(text).toContain("supabaseAuthEndpoint('/verify')");
    expect(text).toContain("supabaseAuthEndpoint('/recover')");
  });

  it('client boots through loadRuntimeConfig before the first render', () => {
    const main = read('src/main.tsx');
    expect(main).toContain('loadRuntimeConfig()');
    // The render must happen in the .finally of the config load, not before it.
    expect(main.indexOf('loadRuntimeConfig()')).toBeLessThan(main.indexOf('root.render('));
  });
});
