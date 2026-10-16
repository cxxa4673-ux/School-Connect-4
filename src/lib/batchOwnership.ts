/**
 * Who teaches a batch?
 *
 * THE BUG THIS FIXES
 * ------------------
 * A batch records its teacher as `teacherId`. The faculty roster stores a
 * teacher's SCHOOL-CONNECT ID ("SC-TCH-4412"), so that is what a batch got —
 * but the teacher dashboard compared it with the account's internal uid. Two
 * different strings, so the comparison could never match and "My Batches" was
 * empty for EVERYONE, the institute owner included: a teacher created a batch,
 * taught it, and their own teaching desk said they had none.
 *
 * The rule now accepts either identifier, so rows written before the fix and
 * rows written after it both resolve to the right teacher.
 */

/** The shape a batch needs for the ownership check. */
export interface BatchOwnerRef {
  id?: string;
  schoolConnectId?: string | null;
}

/** The identifier a batch should STORE for this teacher. */
export function batchTeacherKey(user: BatchOwnerRef): string {
  return String(user.schoolConnectId || user.id || '').trim();
}

/**
 * True when this batch is taught by this teacher.
 *
 * Matches the account uid OR the School-Connect ID, because the roster and
 * the batch form both work with the School-Connect ID while the account is
 * identified by its uid.
 */
export function batchBelongsToTeacher(
  batch: { teacherId?: string | null; teacher_id?: string | null } | null | undefined,
  user: BatchOwnerRef | null | undefined
): boolean {
  if (!batch || !user) return false;
  const owner = String(batch.teacherId ?? batch.teacher_id ?? '').trim();
  if (!owner) return false;
  if (user.id && owner === user.id) return true;
  const sc = String(user.schoolConnectId || '').trim();
  return !!sc && owner === sc;
}

/**
 * The batches THIS teacher teaches, and the students in them — nothing else.
 *
 * A faculty member cannot read the institute row (RLS keeps it to its owner),
 * so the server hands them exactly this. Every other batch on the campus, and
 * every other student in it, stays out of the response: a teacher is not
 * allowed to see the roster of a batch they do not teach.
 */
export function batchesAndStudentsForTeacher<TBatch extends { id?: string; teacherId?: string | null; teacher_id?: string | null }>(
  batches: TBatch[] | null | undefined,
  students: Array<{ batchId?: string; batch_id?: string }> | null | undefined,
  user: BatchOwnerRef | null | undefined
): { batches: TBatch[]; students: Array<Record<string, unknown>> } {
  const allBatches = Array.isArray(batches) ? batches : [];
  const mine = allBatches.filter((b) => batchBelongsToTeacher(b, user));
  const myIds = new Set(mine.map((b) => String(b.id || '')));
  const allStudents = Array.isArray(students) ? (students as Array<Record<string, unknown>>) : [];
  const myStudents = allStudents.filter((s) =>
    myIds.has(String((s as { batchId?: string; batch_id?: string }).batchId ?? (s as { batch_id?: string }).batch_id ?? ''))
  );
  return { batches: mine, students: myStudents };
}
