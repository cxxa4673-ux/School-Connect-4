/**
 * WHO OWNS PLATFORM CONTENT — the question bank, official tests and official
 * study material.
 *
 * The bug this module exists for (reported live, 2026-10):
 *   The owner deleted the Gmail account that held platform-admin access and
 *   signed up again with the same address. The new account received admin
 *   access, but 📚 Question Bank and 🧪 Test Composer were EMPTY — every
 *   uploaded PYQ was gone.
 *
 *   Cause: `DELETE /api/auth/account` treats "rows this uid authored" as
 *   personal property and hard-deletes them — `questions.author_id`,
 *   `tests.author_id`, `marketplace_items.author_id`. The platform bank is
 *   authored BY the admin account, so deleting that account deleted the
 *   platform's own content for every student on the deployment.
 *
 *   Fix: platform content does not belong to a Gmail. On deletion it is
 *   HANDED OVER to this stable sentinel owner instead of being deleted, and
 *   any account that currently holds platform-admin access can manage it —
 *   whatever email that admin signs in with, however many times the account
 *   is recreated.
 *
 * The sentinel is a plain text id (the columns are `text`, not FKs to
 * auth.users), so no schema change and no auth user is needed for it to be a
 * valid owner. It also doubles as anonymisation: the departing person's uid
 * stops being attached to the row.
 */

/** Stable owner id for content that belongs to the platform, not to a person. */
export const PLATFORM_CONTENT_OWNER_ID = 'platform';

/** Author name stamped on everything the Admin Console publishes. */
export const OFFICIAL_AUTHOR_NAME = 'School-Connect Official';

/** Id prefixes minted by the platform-content routes (see src/server/platformContent.ts). */
export const PLATFORM_QUESTION_ID_PREFIX = 'q_pf_';
export const PLATFORM_TEST_ID_PREFIX = 'test_pf_';
export const PLATFORM_NOTE_ID_PREFIX = 'res_pf_';

/** Legacy sentinels seen on older deploys — all mean "the platform owns this". */
const PLATFORM_OWNER_ALIASES = new Set([
  PLATFORM_CONTENT_OWNER_ID,
  'platform-admin',
  'school-connect',
  'school-connect-official',
  OFFICIAL_AUTHOR_NAME.toLowerCase(),
]);

/** True when the row is owned by the platform itself rather than by a person. */
export function isPlatformOwnedAuthorId(authorId: unknown): boolean {
  const id = String(authorId ?? '').trim().toLowerCase();
  if (!id) return false;
  return PLATFORM_OWNER_ALIASES.has(id);
}

/**
 * May the signed-in platform admin edit/withdraw this row without the extra
 * "this belongs to another admin" confirmation?
 *
 * Yes when: nobody owns it, THEY own it, or the PLATFORM owns it. The last
 * case is the handover: after the authoring account is deleted, the bank must
 * stay fully manageable by whoever holds admin access now — otherwise every
 * inherited row would demand a confirmation that protects nobody.
 */
export function canPlatformAdminManage(authorId: unknown, adminId: unknown): boolean {
  const owner = String(authorId ?? '').trim();
  if (!owner) return true;
  if (owner === String(adminId ?? '').trim()) return true;
  return isPlatformOwnedAuthorId(owner);
}

/** Does this id look like a row the Admin Console itself created? */
export function isPlatformContentId(id: unknown, prefix: string): boolean {
  return String(id ?? '').startsWith(prefix);
}
