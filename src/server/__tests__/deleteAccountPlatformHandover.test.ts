import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  OFFICIAL_AUTHOR_NAME,
  PLATFORM_CONTENT_OWNER_ID,
  PLATFORM_QUESTION_ID_PREFIX,
  PLATFORM_TEST_ID_PREFIX,
} from '../../lib/platformContentOwnership';

/**
 * `DELETE /api/auth/account` must HAND OVER platform content, never delete it.
 *
 * THE BUG (reported live, 2026-10):
 *   The owner deleted the Gmail account that held platform-admin access, then
 *   signed up again with the same address. Admin access came back — but
 *   📚 Question Bank and 🧪 Test Composer were empty, and every student lost
 *   the official papers.
 *
 *   Reason: the handler treats "rows whose author_id = this uid" as personal
 *   property and HARD deletes them (`wipe('questions', 'author_id', …)`,
 *   `wipe('tests', …)`, `wipe('marketplace_items', …)`). The platform bank,
 *   the official tests and the official notes are authored BY the admin
 *   account, so a personal account deletion wiped the deployment's own
 *   content. Those are row DELETEs — no `deleted_at`, no restore.
 *
 *   Fix: before any wipe runs, platform content is re-owned by the stable
 *   `platform` sentinel (src/lib/platformContentOwnership.ts). The rows then
 *   no longer match `author_id = uid`, so the wipes below cannot reach them,
 *   and the next admin — any Gmail with admin access — inherits a full bank.
 *
 * server.ts is Express wiring and is not unit-testable in isolation, so this
 * guard reads the handler source, exactly like deleteAccountPermitOrder.test.ts.
 */

const read = (file: string): string => fs.readFileSync(path.join(process.cwd(), file), 'utf8');

/** The DELETE /api/auth/account handler body, sliced out of server.ts. */
function deleteAccountHandler(server: string): string {
  const start = server.indexOf("app.delete('/api/auth/account'");
  expect(start, 'DELETE /api/auth/account handler must exist').toBeGreaterThan(-1);
  const next = server.indexOf('\napp.', start + 10);
  return server.slice(start, next > start ? next : start + 20000);
}

function at(handler: string, needle: RegExp | string, label: string): number {
  const i = typeof needle === 'string' ? handler.indexOf(needle) : handler.search(needle);
  expect(i, `${label} must be present in the DELETE /api/auth/account handler`).toBeGreaterThan(-1);
  return i;
}

describe('account deletion never destroys platform content', () => {
  const server = read('server.ts');
  const handler = deleteAccountHandler(server);

  it('re-owns platform content to the platform sentinel instead of deleting it', () => {
    const update = at(
      handler,
      new RegExp(`update\\(\\{ \\[column\\]: PLATFORM_CONTENT_OWNER_ID \\}`),
      'handover UPDATE'
    );
    expect(update).toBeGreaterThan(-1);
    // The sentinel is a shared constant, so client, routes and this wipe agree.
    expect(PLATFORM_CONTENT_OWNER_ID).toBe('platform');
  });

  it('hands over the question bank, official tests and official material', () => {
    at(handler, /handover\('questions', 'author_id'/, 'questions handover');
    at(handler, /handover\('tests', 'author_id'/, 'tests handover');
    at(handler, /handover\('marketplace_items', 'author_id'/, 'marketplace handover');
    // Console-minted ids and the official author name identify platform rows
    // even when the departing email is no longer in PLATFORM_ADMIN_EMAILS.
    expect(handler).toContain('PLATFORM_QUESTION_ID_PREFIX');
    expect(handler).toContain('PLATFORM_TEST_ID_PREFIX');
    expect(handler).toContain('OFFICIAL_AUTHOR_NAME');
    expect(PLATFORM_QUESTION_ID_PREFIX).toBe('q_pf_');
    expect(PLATFORM_TEST_ID_PREFIX).toBe('test_pf_');
    expect(OFFICIAL_AUTHOR_NAME).toBe('School-Connect Official');
  });

  it('hands over EVERYTHING a platform admin authored, not only prefixed rows', () => {
    const adminBranch = at(handler, /const departingIsPlatformAdmin = isPlatformAdminEmail\(user\.email\)/, 'admin check');
    const broadHandover = at(handler, /if \(departingIsPlatformAdmin\) \{/, 'admin-scoped handover branch');
    expect(adminBranch).toBeLessThan(broadHandover);
    expect(handler).toContain("handover('questions', 'teacher_id', 'platformQuestionsByTeacher')");
  });

  it('runs every handover BEFORE the first wipe, so no wipe can reach those rows', () => {
    const firstHandover = at(handler, /await handover\(/, 'first handover');
    const firstWipe = at(handler, /await wipe\(/, 'first wipe');
    expect(firstHandover).toBeLessThan(firstWipe);

    const lastHandover = handler.lastIndexOf('await handover(');
    const questionWipe = at(handler, /await wipe\('questions', 'author_id'/, 'questions wipe');
    const testWipe = at(handler, /await wipe\('tests', 'author_id'/, 'tests wipe');
    const itemWipe = at(handler, /await wipe\('marketplace_items', 'author_id'/, 'marketplace wipe');
    expect(lastHandover).toBeLessThan(questionWipe);
    expect(lastHandover).toBeLessThan(testWipe);
    expect(lastHandover).toBeLessThan(itemWipe);
  });

  it('keeps personal data deletion intact', () => {
    // The handover must not have turned account deletion into a no-op: the
    // things that ARE personal still go, and the auth identity goes last.
    at(handler, /await wipe\('test_attempts', 'user_id'/, 'attempts wipe');
    at(handler, /await wipe\('profiles', 'id'/, 'profile wipe');
    const profileWipe = at(handler, /await wipe\('profiles', 'id'/, 'profile wipe');
    const authDelete = at(handler, /auth\.admin as any\)\.deleteUser\(uid\)/, 'auth user delete');
    expect(profileWipe).toBeLessThan(authDelete);
  });

  it('reports what was handed over so the audit log is honest', () => {
    at(handler, /handedOverToPlatform=/, 'handover log line');
    at(handler, /res\.json\(\{ ok: true, wiped, handedOver, failures \}\)/, 'handover in response');
  });

  it('never leaves a missing optional column as a hard failure', () => {
    // `author_name` / `is_official` do not exist on older deploys; a schema gap
    // must not abort a deletion the user already verified twice.
    at(handler, /missingColumn/, 'missing-column tolerance');
  });
});
