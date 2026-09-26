/**
 * Scheduled-test embargo — the one place that decides whether a paper is open.
 *
 * `scheduledAt` used to be decoration: the card sorted by it and the dashboard
 * printed it, but a student could start Sunday's mock on Friday, and the paper
 * itself (`tests.questions` — WHICH questions were picked) came down with the
 * test row, so it could be read straight out of the API days early.
 *
 * Migration 043 is the real gate (the column is revoked and the paper only
 * comes from the `test_paper()` RPC, which refuses until the time passes).
 * This module is the client half: it keeps the UI honest — a lock, a countdown
 * and a refusal to open the engine — so an embargoed test never even reaches a
 * request the server is going to deny.
 *
 * Who is exempt: the author, teachers and institution admins (they have to be
 * able to proof-read the paper they are about to set).
 */

export interface EmbargoTest {
  id?: string;
  title?: string;
  scheduledAt?: string | null;
  authorId?: string | null;
}

export interface EmbargoViewer {
  id?: string;
  role?: string;
}

/** Epoch ms the paper opens at, or null when there is no schedule. */
export function embargoOpensAt(test: EmbargoTest | null | undefined): number | null {
  const raw = test?.scheduledAt;
  if (!raw) return null;
  const at = Date.parse(String(raw));
  return Number.isFinite(at) ? at : null;
}

/** Staff and the paper's own author may always preview. */
export function canPreviewEmbargo(
  test: EmbargoTest | null | undefined,
  viewer: EmbargoViewer | null | undefined
): boolean {
  const role = String(viewer?.role || '');
  if (role === 'teacher' || role === 'institution_admin') return true;
  return Boolean(viewer?.id && test?.authorId && viewer.id === test.authorId);
}

/** True when this viewer must NOT see or start the paper yet. */
export function isTestEmbargoed(
  test: EmbargoTest | null | undefined,
  viewer: EmbargoViewer | null | undefined,
  now: number = Date.now()
): boolean {
  const opensAt = embargoOpensAt(test);
  if (opensAt === null || opensAt <= now) return false;
  return !canPreviewEmbargo(test, viewer);
}

/** "Sat, 28 Sep, 10:00 am" in the reader's own timezone. */
export function formatEmbargoTime(opensAt: number): string {
  try {
    return new Date(opensAt).toLocaleString([], {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return new Date(opensAt).toISOString();
  }
}

/** "opens in 2 days" / "opens in 3h 20m" / "opens in 4 min". */
export function embargoCountdown(opensAt: number, now: number = Date.now()): string {
  const ms = opensAt - now;
  if (ms <= 0) return 'opening now';
  const minutes = Math.ceil(ms / 60000);
  if (minutes < 60) return `opens in ${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) {
    const rest = minutes % 60;
    return rest ? `opens in ${hours}h ${rest}m` : `opens in ${hours}h`;
  }
  const days = Math.round(hours / 24);
  return `opens in ${days} day${days === 1 ? '' : 's'}`;
}

/** The single message the list, the engine and the blocked-view banner share. */
export function embargoMessage(
  test: EmbargoTest | null | undefined,
  now: number = Date.now()
): string {
  const opensAt = embargoOpensAt(test);
  if (opensAt === null) return '';
  return `🔒 "${test?.title || 'This paper'}" ${formatEmbargoTime(opensAt)} ko khulega (${embargoCountdown(opensAt, now)}).`;
}

/**
 * The server speaks one error for this: `paper_locked_until <ISO>`.
 * Turn it back into the same sentence the UI already shows.
 */
export function parseLockedUntil(errorMessage: unknown): number | null {
  const match = /paper_locked_until\s+(\S+)/.exec(String(errorMessage || ''));
  if (!match) return null;
  const at = Date.parse(match[1]);
  return Number.isFinite(at) ? at : null;
}
