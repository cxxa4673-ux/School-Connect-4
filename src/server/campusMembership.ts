import type { SupabaseClient } from '@supabase/supabase-js';
import { batchBelongsToTeacher } from '../lib/batchOwnership';

/**
 * Which campus row a code means, and whether that campus itself lists a person.
 *
 * `profiles.institution_id` is only a CLAIM for staff: the affiliation trigger
 * guards students, so a teacher or office account can still edit its own row.
 * Service-role routes must therefore ask the campus, not the caller's profile.
 */
type Row = Record<string, unknown>;

const list = (value: unknown): unknown[] => (Array.isArray(value) ? value : []);
const upper = (value: unknown): string => String(value ?? '').trim().toUpperCase();

/** Older owner accounts are linked as `inst_<owner uid>` instead of by code. */
const LEGACY_ID = /^inst_([A-Za-z0-9-]{1,64})$/;

export async function findCampusRow(db: SupabaseClient, code: string, columns: string): Promise<Row | null> {
  if (!code || code === 'indep') return null;
  const read = async (table: string, select: string, column: string, value: string, limit: number): Promise<Row[]> => {
    const { data, error } = await db.from(table).select(select).eq(column, value).limit(limit);
    if (error) throw error;
    return Array.isArray(data) ? (data as unknown as Row[]) : [];
  };
  const found = await read('institution_profile', columns, 'school_connect_id', code, 5);
  if (found.length > 1) {
    // The code is not unique on this table and an owner can edit their own row,
    // so a copied code must not win. It IS unique on `profiles`.
    const [owner] = await read('profiles', 'id', 'school_connect_id', code, 1);
    return found.find((row) => owner && String(row.id) === String(owner.id)) || null;
  }
  if (found.length) return found[0];
  const legacy = LEGACY_ID.exec(code);
  return legacy ? (await read('institution_profile', columns, 'id', legacy[1], 1))[0] || null : null;
}

/** `row` must carry `id`, `batches`, `enrolled_teachers` and `teachers`. */
export function campusListsStaff(row: Row, person: { id: string; schoolConnectId: string }): boolean {
  if (!person.id) return false;
  const code = upper(person.schoolConnectId);
  return (
    String(row.id || '') === person.id ||
    list(row.batches).some((batch) => batchBelongsToTeacher((batch || {}) as { teacherId?: string }, person)) ||
    [...list(row.enrolled_teachers), ...list(row.teachers)].some((entry) => {
      const item = (entry && typeof entry === 'object' ? entry : { id: entry }) as Row;
      return [item.id, item.teacherId, item.teacher_id, item.schoolConnectId, item.school_connect_id].some(
        (value) => value && (String(value) === person.id || upper(value) === code),
      );
    })
  );
}
