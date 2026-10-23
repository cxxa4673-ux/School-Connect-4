/**
 * Who is allowed to see a paper?
 *
 * ONE rule, in ONE place. The teacher's composer, the student's Classroom
 * Tests feed and the institution's campus tab all ask this module, so they can
 * never disagree about which batch a paper belongs to.
 *
 * Order matters:
 *
 *   1. SCHOOL   — a school paper belongs to one institution. Public platform
 *                 papers (no institution) are visible everywhere.
 *   2. STATUS   — a draft is not a paper yet: author and campus staff only.
 *   3. CLASS    — a class-tagged paper is for that class.
 *   4. BATCH    — `batchIds: []` means the whole class. A non-empty list means
 *                 exactly those batches, plus any batch the institution admin
 *                 assigned it to (`batch.assignedTests`).
 *   5. WINDOW   — a paper closes at `closesAt`; after that it stays visible in
 *                 history but cannot be started.
 *
 * `scheduledAt` is NOT a visibility rule: the card shows with a countdown and
 * the paper stays locked (lib/testEmbargo + the `test_paper()` RPC). Hiding it
 * would make a student think the paper does not exist.
 *
 * Deliberately pure — no React, no storage, no network — so the matrix in
 * `__tests__/testAudience.test.ts` can cover every cell.
 */

export type AudienceReason =
  /** The paper is this viewer's to see. */
  | 'visible'
  /** A draft: not published, so only its author and campus staff see it. */
  | 'draft'
  /** Another institution's paper. */
  | 'other-school'
  /** This class's paper, and the viewer is not in that class. */
  | 'other-class'
  /** Batch-scoped, and the viewer is not in any selected batch. */
  | 'other-batch'
  /** The window closed. */
  | 'closed';

export type AudienceRole = 'student' | 'teacher' | 'institution_admin' | 'parent' | string;

/** The paper's scoping. Accepts app rows (camelCase) and DB rows (snake_case). */
export interface AudiencePaper {
  institutionId?: string | null;
  institution_id?: string | null;
  isPublic?: boolean | null;
  is_public?: boolean | null;
  standardClass?: string | null;
  standard_class?: string | null;
  classLevel?: string | null;
  class_level?: string | null;
  batchIds?: string[] | null;
  batch_ids?: string[] | null;
  status?: string | null;
  scheduledAt?: string | null;
  scheduled_at?: string | null;
  closesAt?: string | null;
  closes_at?: string | null;
  authorId?: string | null;
  author_id?: string | null;
}

export interface AudienceViewer {
  id?: string | null;
  role?: AudienceRole;
  institutionId?: string | null;
  institution_id?: string | null;
  standardClass?: string | null;
  standard_class?: string | null;
  /** The batches this viewer belongs to (a student normally has one). */
  batchIds?: string[] | null;
  batch_ids?: string[] | null;
  /** A teacher is recognised by either identifier — see batchOwnership. */
  schoolConnectId?: string | null;
}

export interface AudienceInput {
  paper: AudiencePaper;
  viewer: AudienceViewer;
  /**
   * Batches the CAMPUS ADMIN assigned this paper to. The institution's assign
   * button writes `batch.assignedTests`; this is that list, resolved to batch
   * ids for the paper's school.
   */
  assignedBatchIds?: string[] | null;
  /** Injectable clock, so the window is testable. */
  now?: number;
}

export interface AudienceVerdict {
  visible: boolean;
  reason: AudienceReason;
  /** When a scheduled paper opens (ms). Null when it is open already. */
  opensAt: number | null;
  /** When the window closes (ms). Null when it never closes. */
  closesAt: number | null;
  /** True when the viewer may sit the paper right now. */
  startable: boolean;
}

const clean = (value: unknown): string =>
  typeof value === 'string' ? value.trim() : value === null || value === undefined ? '' : String(value).trim();

const pick = <T>(a: T | null | undefined, b: T | null | undefined): T | null | undefined =>
  a === null || a === undefined ? b : a;

const idList = (value: unknown): string[] =>
  Array.isArray(value)
    ? Array.from(new Set(value.map((entry) => clean(entry)).filter(Boolean)))
    : [];

/** The institution that owns a paper ('' when it is a platform paper). */
export const paperInstitution = (paper: AudiencePaper): string =>
  clean(pick(paper.institutionId, paper.institution_id));

/** The institution a viewer belongs to ('' when none). */
export const viewerInstitution = (viewer: AudienceViewer): string =>
  clean(pick(viewer.institutionId, viewer.institution_id));

/** The class a paper is tagged with ('' when it is class-wide). */
export const paperClass = (paper: AudiencePaper): string =>
  clean(pick(paper.standardClass, pick(paper.classLevel, pick(paper.standard_class, paper.class_level))));

/** The class a viewer is in. */
export const viewerClass = (viewer: AudienceViewer): string =>
  clean(pick(viewer.standardClass, viewer.standard_class));

/** Batches a paper targets. Empty = the whole class. */
export const paperBatches = (paper: AudiencePaper): string[] =>
  idList(pick(paper.batchIds, paper.batch_ids));

/** Batches a viewer sits in. */
export const viewerBatches = (viewer: AudienceViewer): string[] =>
  idList(pick(viewer.batchIds, viewer.batch_ids));

/** Lifecycle state, defaulting to published for every pre-migration row. */
export const paperStatus = (paper: AudiencePaper): 'draft' | 'published' | 'closed' => {
  const value = clean(paper.status).toLowerCase();
  return value === 'draft' || value === 'closed' ? value : 'published';
};

const timeOf = (value: unknown): number | null => {
  const text = clean(value);
  if (!text) return null;
  const parsed = Date.parse(text);
  return Number.isFinite(parsed) ? parsed : null;
};

/** True for the roles that run the campus rather than sit in it. */
export const isStaffRole = (role: AudienceRole): boolean =>
  role === 'teacher' || role === 'institution_admin';

/**
 * Is this viewer the paper's author (or a staff member of its school)?
 *
 * Matches the account uid and the School-Connect id, exactly like
 * `batchBelongsToTeacher`, because author ids are written from both.
 */
export function isPaperStaff(paper: AudiencePaper, viewer: AudienceViewer): boolean {
  const author = clean(pick(paper.authorId, paper.author_id));
  if (author) {
    const uid = clean(viewer.id);
    const sc = clean(viewer.schoolConnectId);
    if ((uid && author === uid) || (sc && author === sc)) return true;
  }
  if (viewer.role !== 'institution_admin') return false;
  const paperSchool = paperInstitution(paper);
  return !!paperSchool && paperSchool === viewerInstitution(viewer);
}

/**
 * The single decision. See the header for the rule order.
 */
export function resolveAudience({
  paper,
  viewer,
  assignedBatchIds,
  now = Date.now(),
}: AudienceInput): AudienceVerdict {
  const opensAt = timeOf(pick(paper.scheduledAt, paper.scheduled_at));
  const closesAt = timeOf(pick(paper.closesAt, paper.closes_at));
  const author = clean(pick(paper.authorId, paper.author_id));
  const uid = clean(viewer.id);
  const sc = clean(viewer.schoolConnectId);
  const isAuthor = !!author && ((!!uid && author === uid) || (!!sc && author === sc));

  const verdict = (visible: boolean, reason: AudienceReason, sitting = false): AudienceVerdict => ({
    visible,
    reason,
    opensAt: visible && opensAt !== null && opensAt > now ? opensAt : null,
    closesAt,
    startable:
      visible &&
      reason === 'visible' &&
      sitting &&
      !(opensAt !== null && opensAt > now) &&
      !(closesAt !== null && closesAt < now),
  });

  // Nothing to show for an account without a role.
  if (!clean(viewer.role)) return verdict(false, 'other-school');

  // The author sees their own paper in every state — that is the preview path.
  if (isAuthor) return verdict(true, 'visible');

  // ── 1. School ────────────────────────────────────────────────────────────
  const paperSchool = paperInstitution(paper);
  const publicPaper = Boolean(pick(paper.isPublic, paper.is_public)) && !paperSchool;
  const viewerSchool = viewerInstitution(viewer);
  if (paperSchool && paperSchool !== viewerSchool) {
    return verdict(false, 'other-school');
  }
  // A paper with neither a school nor the public flag is unpublished private
  // material: only its author could open it, and that is handled above.
  if (!paperSchool && !publicPaper) {
    return verdict(false, 'other-school');
  }

  // ── Staff of that school: preview, never an attempt ──────────────────────
  if (isStaffRole(viewer.role || '')) return verdict(true, 'visible');

  // ── 2. Status ────────────────────────────────────────────────────────────
  const status = paperStatus(paper);
  if (status === 'draft') return verdict(false, 'draft');
  if (status === 'closed') return verdict(false, 'closed');

  // ── 3. Class ─────────────────────────────────────────────────────────────
  // A parent reads through the child's mirror, which is scoped separately
  // (`linkedChildIds`), so the class filter does not apply to them here.
  const paperClassValue = paperClass(paper);
  if (paperClassValue && viewer.role !== 'parent') {
    if (viewerClass(viewer) !== paperClassValue) return verdict(false, 'other-class');
  }

  // ── 4. Batch ─────────────────────────────────────────────────────────────
  const targetBatches = paperBatches(paper);
  if (targetBatches.length && viewer.role === 'student') {
    const allowed = new Set([...targetBatches, ...idList(assignedBatchIds)]);
    const mine = viewerBatches(viewer);
    if (!mine.length || !mine.some((batch) => allowed.has(batch))) {
      return verdict(false, 'other-batch');
    }
  }

  // ── 5. Window ────────────────────────────────────────────────────────────
  if (closesAt !== null && closesAt < now) return verdict(false, 'closed');

  return verdict(true, 'visible', viewer.role !== 'parent');
}

/** Convenience: keep only the papers this viewer may see. */
export function filterForAudience<T extends AudiencePaper>(
  papers: T[],
  input: Omit<AudienceInput, 'paper'>,
): T[] {
  return papers.filter((paper) => resolveAudience({ ...input, paper }).visible);
}

/**
 * The line a card shows under its title: "Class 11 · 12A, 12B".
 *
 * Batch ids are resolved through `batchName` — the caller already holds the
 * roster, and a raw `b_1732…` on a student's card would be noise.
 * Returns '' for a platform-wide paper with no scoping.
 */
export function audienceLabel(
  paper: AudiencePaper,
  batchName: (id: string) => string | undefined = () => undefined,
): string {
  const parts: string[] = [];
  const klass = paperClass(paper);
  if (klass) parts.push(klass);
  const batches = paperBatches(paper)
    .map((id) => clean(batchName(id)) || '')
    .filter(Boolean);
  if (batches.length) parts.push(batches.join(', '));
  return parts.join(' · ');
}

/** Short, honest sentence for a paper the viewer cannot see or start. */
export function audienceReasonText(reason: AudienceReason): string {
  switch (reason) {
    case 'draft':
      return 'Not published yet.';
    case 'other-school':
      return 'This paper belongs to another school.';
    case 'other-class':
      return 'This paper is for another class.';
    case 'other-batch':
      return 'This paper is not assigned to your batch.';
    case 'closed':
      return 'This paper has closed.';
    default:
      return '';
  }
}

/**
 * Attempt policy. `maxAttempts` 0 = unlimited (every pre-migration paper).
 * Returns the number of attempts left, or null when unlimited.
 */
export function attemptsLeft(maxAttempts: number | null | undefined, used: number): number | null {
  const cap = Number(maxAttempts);
  if (!Number.isFinite(cap) || cap <= 0) return null;
  return Math.max(0, Math.floor(cap) - Math.max(0, Math.floor(used || 0)));
}

/** "Attempt 1 of 2" / "Unlimited attempts" — the card's small print. */
export function attemptsLabel(maxAttempts: number | null | undefined, used: number): string {
  const left = attemptsLeft(maxAttempts, used);
  const cap = Number(maxAttempts);
  if (left === null) return used > 0 ? `Attempt ${used + 1}` : '';
  const total = Math.floor(cap);
  const taken = Math.max(0, Math.floor(used || 0));
  if (left <= 0) return `${taken} of ${total} attempts used`;
  return `Attempt ${taken + 1} of ${total}`;
}
