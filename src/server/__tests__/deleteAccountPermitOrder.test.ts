import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * `DELETE /api/auth/account` — single-use deletion permit kis ORDER me burn hota
 * hai, uska guard.
 *
 * Kyun zaroori hai (live server par mila asli bug):
 *   Handler pehle permit burn karta tha, phir dekhta tha ki server wipe karne ke
 *   kaabil hai bhi ya nahi (`getSupabaseRest()`). Jab SUPABASE_SERVICE_ROLE_KEY
 *   configured nahi hota, request 503 lautata tha — kuch delete hua hi nahi —
 *   par permit jal chuka hota tha. Natija: jis insaan ne sab sahi kiya tha
 *   (password ya 6-digit code daala, permit paaya, final delete dabaya), use
 *   server ki apni misconfiguration ki saza me poori verification dobara karni
 *   padti thi. Live reproduce: attempt 1 → 503, attempt 2 (wahi token) → 403
 *   "Verification required".
 *
 *   Fix: capability check ab burn se PEHLE hai. Burn abhi bhi har `wipe()` call
 *   se pehle hai, isliye anti-double-wipe guarantee (jo burn-before-wipe ka
 *   asli maqsad tha) bilkul barkaraar hai.
 *
 * server.ts directly unit-test nahi hota (Express wiring), isliye ye test source
 * padh kar order pin karta hai — wahi tarika jo devDiagnosticsGate.test.ts aur
 * bugSweep.test.ts use karte hain.
 */

const read = (file: string): string =>
  fs.readFileSync(path.join(process.cwd(), file), 'utf8');

/** The DELETE /api/auth/account handler body, sliced out of server.ts. */
function deleteAccountHandler(server: string): string {
  const start = server.indexOf("app.delete('/api/auth/account'");
  expect(start, "DELETE /api/auth/account handler must exist").toBeGreaterThan(-1);
  // The handler is long (it wipes every owned table). Slice to the next top-level
  // route registration so the ordering checks below stay scoped to THIS handler
  // and cannot accidentally match something elsewhere in a 7000-line file.
  const next = server.indexOf('\napp.', start + 10);
  return server.slice(start, next > start ? next : start + 12000);
}

/** Index of the first occurrence of `needle`, asserted to exist. */
function at(handler: string, needle: RegExp | string, label: string): number {
  const i = typeof needle === 'string' ? handler.indexOf(needle) : handler.search(needle);
  expect(i, `${label} must be present in the DELETE /api/auth/account handler`).toBeGreaterThan(-1);
  return i;
}

describe('account deletion burns its single-use permit in the right order', () => {
  const handler = deleteAccountHandler(read('server.ts'));

  const permitCheck = at(handler, /deleteTokenStore\.get\(deleteToken\)/, 'permit lookup');
  const capability = at(handler, /const admin = getSupabaseRest\(\)/, 'capability check');
  const unavailable = at(handler, /Account deletion is not available on this server/, '503 body');
  const firstWipe = at(handler, /await wipe\(/, 'first wipe call');

  // `deleteTokenStore.delete(deleteToken)` occurs TWICE in this handler, and they
  // mean different things:
  //   • the EXPIRED-permit branch drops a dead permit and answers 403 — that one
  //     legitimately sits before the capability check;
  //   • the MAIN burn is the single-use consumption that guards the wipe.
  // Matching the first occurrence would assert on the wrong one (it caught exactly
  // this on the first run), so anchor on the comment that introduces the main burn
  // and take the delete that follows it.
  const burnComment = at(handler, /Single-use — burn BEFORE wiping/, 'main-burn comment');
  const burn = at(
    handler.slice(burnComment),
    /deleteTokenStore\.delete\(deleteToken\)/,
    'main permit burn'
  ) + burnComment;
  const expiryBurn = at(handler, /deleteTokenStore\.delete\(deleteToken\)/, 'expired-permit burn');

  it('rejects a missing/foreign permit before anything else', () => {
    // The 403 "Verification required" guard is what stops an unverified caller,
    // so it must precede both the capability check and the burn.
    const guard = at(handler, /Verification required\. Confirm your password/, '403 guard');
    expect(guard).toBeLessThan(capability);
    expect(guard).toBeLessThan(burn);
    expect(permitCheck).toBeLessThan(guard);
  });

  it('checks the server can wipe BEFORE burning the permit (the fix)', () => {
    // A 503 here deletes nothing, so it must not consume the one-time permit.
    // This is the exact ordering that was wrong: burn came first, so a
    // misconfigured server cost the caller their verification.
    expect(capability).toBeLessThan(burn);
    expect(unavailable).toBeLessThan(burn);
  });

  it('still burns the permit before any wipe (anti-double-wipe preserved)', () => {
    // The burn exists to stop a retried request wiping twice, so moving it after
    // the capability check must NOT have moved it after the wipes.
    expect(burn).toBeLessThan(firstWipe);
  });

  it('the 503 explains itself and names the missing key for the deployer', () => {
    expect(handler).toMatch(
      /Account deletion is not available on this server right now\. Please contact an administrator\./
    );
    expect(handler).toMatch(/SUPABASE_SERVICE_ROLE_KEY is not configured/);
  });

  it('an expired permit is rejected, not silently accepted', () => {
    const expiry = at(handler, /permit\.expiresAt/, 'permit expiry check');
    expect(expiry).toBeLessThan(burn);
    expect(handler).toMatch(/That verification has expired\. Confirm again to delete your account\./);
    // The expired branch drops the dead permit on its own, and that drop is a
    // DIFFERENT occurrence from the main burn — proving the anchor above is not
    // accidentally pointing at the expiry path.
    expect(expiryBurn).toBeLessThan(burnComment);
    expect(expiryBurn).not.toBe(burn);
  });
});
