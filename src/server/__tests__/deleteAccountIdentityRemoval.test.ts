import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Deleting an account must leave NOTHING behind.
 *
 * Live bug this file guards: a student account was deleted and the same Gmail
 * was used again for a TEACHER account — minutes later it "shifted back" to
 * student. The residue was Supabase's `auth.users.user_metadata` (written once
 * at the first sign-up) plus a best-effort `admin.deleteUser` whose failure was
 * only logged: `res.json({ ok: true, failures: ['authUser'] })`. The new
 * sign-up then inherited the old identity.
 *
 * `server.ts` is Express wiring and is not unit-tested directly, so — exactly
 * like deleteAccountPermitOrder.test.ts — these tests pin the handler source.
 */

const read = (file: string): string => fs.readFileSync(path.join(process.cwd(), file), 'utf8');

/** The DELETE /api/auth/account handler body, sliced out of server.ts. */
function deleteAccountHandler(server: string): string {
  const start = server.indexOf("app.delete('/api/auth/account'");
  expect(start, 'DELETE /api/auth/account handler must exist').toBeGreaterThan(-1);
  const next = server.indexOf('\napp.', start + 10);
  return server.slice(start, next > start ? next : start + 12000);
}

/** The POST /api/auth/confirm-signup-otp handler body. */
function confirmSignupHandler(server: string): string {
  const start = server.indexOf("app.post('/api/auth/confirm-signup-otp'");
  expect(start, 'POST /api/auth/confirm-signup-otp handler must exist').toBeGreaterThan(-1);
  const next = server.indexOf('\napp.', start + 10);
  return server.slice(start, next > start ? next : start + 12000);
}

const at = (handler: string, needle: RegExp | string, label: string): number => {
  const i = typeof needle === 'string' ? handler.indexOf(needle) : handler.search(needle);
  expect(i, `${label} must be present in the handler`).toBeGreaterThan(-1);
  return i;
};

describe('DELETE /api/auth/account leaves no identity behind', () => {
  const handler = deleteAccountHandler(read('server.ts'));

  it('scrubs user_metadata BEFORE any row is wiped', () => {
    // Metadata is the only place the deleted role can survive; clearing it first
    // means an interrupted wipe still cannot hand the old role to the next
    // sign-up on the same address.
    const metadataScrub = at(handler, /user_metadata: blanked/, 'metadata scrub');
    const firstWipe = at(handler, /await wipe\(/, 'first wipe');
    expect(metadataScrub).toBeLessThan(firstWipe);
    // Every key the client reads must be blanked, not just `role`.
    expect(handler).toMatch(/blanked\.role\s*=\s*null/);
    expect(handler).toMatch(/blanked\.accountType\s*=\s*null/);
    expect(handler).toMatch(/blanked\.name\s*=\s*null/);
  });

  it('verifies the auth identity is really gone instead of trusting deleteUser', () => {
    const identityBlock = at(
      handler,
      /--- The auth identity itself, LAST/,
      'identity-removal block'
    );
    const tail = handler.slice(identityBlock);
    const remove = at(tail, /deleteUser\(uid\)/, 'deleteUser call');
    // A missing error is not proof of success: the handler asks the auth server.
    const verify = at(tail, /getUserById\(uid\)/, 'getUserById verification');
    expect(verify).toBeGreaterThan(remove);
    expect(tail).toMatch(/identityRemoved/);
  });

  it('reports a surviving identity as a FAILURE, never as ok:true', () => {
    const partial = at(handler, /partial: true/, 'partial failure body');
    const verification = handler.indexOf('identityRemoved = !still?.user');
    expect(verification).toBeGreaterThan(-1);
    expect(partial).toBeGreaterThan(verification);
    // The response must not be the unconditional success of the old build.
    expect(handler).toMatch(/if \(!identityRemoved\) \{\s*return res\.status\(502\)\.json\(\{/);
  });

  it('removes leftover profile rows for the same address (older partial deletes)', () => {
    const residue = at(handler, /Residue rows for this address/, 'residue cleanup');
    expect(handler.slice(residue)).toMatch(/\.ilike\('email', accountEmail\)/);
    // The address must be read BEFORE the profile row is wiped.
    const contacts = at(handler, /ownedDeleteContacts\(uid, user\.email\)/, 'owned contacts');
    const profileWipe = at(handler, /wipe\('profiles', 'id', 'profile'\)/, 'profiles wipe');
    expect(contacts).toBeLessThan(profileWipe);
  });

  it('wipes the teacher/student classroom records an account owns', () => {
    // These tables are keyed by the teacher AUTH UID (teacher_id) and by the
    // student's School-Connect CODE (student_id), so both spellings are needed.
    expect(handler).toMatch(/wipe\('teacher_attendance', 'teacher_id'/);
    expect(handler).toMatch(/wipe\('teacher_assignments', 'teacher_id'/);
    expect(handler).toMatch(/wipeCode\('teacher_attendance', 'student_id'/);
    expect(handler).toMatch(/wipeCode\('teacher_assignment_submissions', 'student_id'/);
    // A timetable slot belongs to the campus: the slot stays, the teacher goes.
    expect(handler).toMatch(/from\('institution_timetable_slots'\)[\s\S]{0,120}teacher_id: ''/);
  });

  it('removes the demo school the account owns, through the normal teardown', () => {
    expect(handler).toMatch(/from\('demo_datasets'\)/);
    expect(handler).toMatch(/removeDemoDataset\(admin, String\(\(dataset as \{ id: string \}\)\.id\), uid\)/);
  });

  it('retires the storage ledger but keeps objects a buyer paid for', () => {
    expect(handler).toMatch(/from\('storage_objects'\)/);
    // `retained` = sold copies: deleting the seller's account must not take the
    // buyer's copy away.
    expect(handler).toMatch(/if \(row\.status === 'retained'\) continue;/);
    expect(handler).toMatch(/status: 'deleted', deleted_at: new Date\(\)\.toISOString\(\)/);
  });

  it('tags the "no service key" answer with a stable code the browser can act on', () => {
    // The browser only falls back to its own row-by-row wipe for THIS code;
    // every other failure must be shown as a failure.
    expect(handler).toMatch(/code: 'DELETE_UNAVAILABLE'/);
  });
});

describe('POST /api/auth/confirm-signup-otp starts from a clean slate', () => {
  const handler = confirmSignupHandler(read('server.ts'));

  it('stamps fresh metadata on the confirmed identity', () => {
    // The code flow may land on an identity created by an earlier attempt; the
    // typed identity for THIS attempt has to replace its metadata.
    expect(handler).toMatch(/user_metadata: metadata/);
  });

  it('deletes profile rows for the address that belong to another id', () => {
    const cleanup = at(handler, /Residue cleanup: a `profiles` row/, 'residue cleanup');
    const slice = handler.slice(cleanup);
    expect(slice).toMatch(/\.ilike\('email', cleanEmail\)/);
    expect(slice).toMatch(/row\.id === confirmedUserId/);
    expect(slice).toMatch(/\.delete\(\)\.eq\('id', row\.id\)/);
  });
});
