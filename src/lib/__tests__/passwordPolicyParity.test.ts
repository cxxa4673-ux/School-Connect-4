/**
 * @vitest-environment jsdom
 *
 * QA-STU-02 / QA-STU-03 (2026-09-14 student sweep) — one policy, everywhere.
 *
 * The bug had two halves:
 *   • the sign-up forms PROMISED 6 characters (`minLength={6}`, "At least 6
 *     characters.") while `validatePassword` — the rule the service and the
 *     server both enforce — says 8 + a letter + a digit; submit was not gated,
 *     so the mismatch surfaced as a late red error after the button press;
 *   • `updatePassword()` (Profile → change password) enforced NOTHING in local
 *     mode, so a 5-char password could become an account's real credential.
 */
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { validatePassword } from '../validate';

vi.stubEnv('VITE_SUPABASE_URL', '');
vi.stubEnv('VITE_SUPABASE_ANON_KEY', '');

const PASSWORD = 'Str0ng!passw0rd';

async function freshAuth() {
  vi.resetModules();
  return import('../../services/authService');
}

/** Read a source file so the copy itself is under test, not just the logic. */
function srcOf(rel: string): string {
  return readFileSync(resolve(process.cwd(), rel), 'utf8');
}

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
});

describe('the service is the policy’s home, not the form', () => {
  it('rejects a weak password in local mode instead of storing it', async () => {
    const auth = await freshAuth();
    const res = await auth.signup({
      email: 'parity.stu@local.test',
      password: PASSWORD,
      name: 'Parity Student',
      role: 'student',
      accountType: 'independent',
      targetExam: 'JEE Main',
    });
    expect(res.ok).toBe(true);
    const verified = await auth.verifyEmailOtp('parity.stu@local.test', res.devOtp as string);
    expect(verified.ok).toBe(true);

    for (const weak of ['abc12', 'abcdef', 'abcdefgh', '12345678']) {
      const out = await auth.updatePassword(weak);
      expect(out.ok, `"${weak}" must not become a credential`).toBe(false);
      expect(out.error).toMatch(/8 characters|letter and one number/);
    }
  });

  it('still accepts a policy-valid password', async () => {
    const auth = await freshAuth();
    const res = await auth.signup({
      email: 'parity2.stu@local.test',
      password: PASSWORD,
      name: 'Parity Two',
      role: 'student',
      accountType: 'independent',
      targetExam: 'JEE Main',
    });
    expect(res.ok).toBe(true);
    const verified = await auth.verifyEmailOtp('parity2.stu@local.test', res.devOtp as string);
    expect(verified.ok).toBe(true);
    const out = await auth.updatePassword('An0ther!good-pass');
    expect(out).toMatchObject({ ok: true });
  });

  it('the same validatePassword is what the forms and the server use', () => {
    expect(validatePassword('abcdef').valid).toBe(false); // 6, no digit
    expect(validatePassword('abcdefg1').valid).toBe(true); // 8, letter + digit
    const server = srcOf('server.ts');
    expect(server).toMatch(/const check = validatePassword\(password\);/);
    expect(srcOf('src/server/authCore.ts')).toMatch(/const pwCheck = validatePassword\(password\);/);
  });
});

describe('no screen promises a weaker rule than the app enforces', () => {
  const forms = [
    'src/components/auth/AuthCard.tsx',
    'src/components/AuthForm.tsx',
    'src/components/auth/AuthForm.tsx',
    'src/components/modals/ProfileModal.tsx',
  ];

  it.each(forms)('%s has no "min 6" / "at least 6" copy left', (file) => {
    const s = srcOf(file);
    expect(s, `${file} still advertises a 6-character password`).not.toMatch(/[Mm]in(imum)? 6 char/);
    // (OTP inputs legitimately check `code.length < 6` — only a PASSWORD floor
    //  below the policy is a bug.)
    expect(s, `${file} still has a sub-8 password floor`).not.toMatch(/[Pp]assword\.length < 6/);
  });

  it.each(forms)('%s mentions the shared validator', (file) => {
    expect(srcOf(file)).toMatch(/validatePassword/);
  });

  it('the sign-up form blocks submit on the policy instead of after it', () => {
    const s = srcOf('src/components/auth/AuthCard.tsx');
    expect(s).toMatch(/if \(!strength\.valid\) \{/);
    const standalone = srcOf('src/components/AuthForm.tsx');
    expect(standalone).toMatch(/const pw = validatePassword\(password\);/);
  });

  it('an inline AI attachment is capped below the base64-inflated transport limit', () => {
    const assistant = srcOf('src/components/ai/ConnectAIAssistant.tsx');
    expect(assistant).toMatch(/MAX_INLINE_IMAGE_BYTES/);
    // 10 MB of JSON is the express limit; a base64 image must arrive smaller.
    expect(assistant).not.toMatch(/if \(file\.size > 10 \* 1024 \* 1024\) \{/);
    const ai = srcOf('src/services/aiService.ts');
    // A framework's HTML page is swapped for a real sentence; a plain-text body
    // from our own route is still forwarded (the repo pins that in
    // `src/services/__tests__/aiService.test.ts`).
    expect(ai, 'an HTML error page must never reach the chat').toMatch(/looksLikeHtml.*transportErrorMessage\(res\.status\)/s);
  });
});
