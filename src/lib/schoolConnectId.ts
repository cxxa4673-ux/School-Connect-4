import type { ScIdRole } from './validate';

/** New accounts use 90 million codes per role; 4/6-digit legacy codes stay valid. */
export function makeSchoolConnectId(role: ScIdRole = 'STU'): string {
  return `SC-${role}-${Math.floor(10_000_000 + Math.random() * 90_000_000)}`;
}

type WriteError = { code?: string | null; message?: string | null; details?: string | null };
export const MAX_SCHOOL_ID_ATTEMPTS = 5;

/** Only retry a duplicate School-Connect code, never a duplicate account/row ID. */
function isSchoolIdCollision(error: WriteError): boolean {
  if (error.code !== '23505') return false;
  const detail = `${error.message || ''} ${error.details || ''}`.trim();
  return !detail || /school_connect_id/i.test(detail);
}

/**
 * Insert a NEW profile with a bounded retry on the database's unique constraint.
 * The caller supplies the write and regeneration so the server and browser both
 * return the code that ACTUALLY landed (including any linked institution ID).
 */
export async function persistWithUniqueSchoolConnectId<T extends { schoolConnectId: string }>(
  profile: T,
  write: (candidate: T) => PromiseLike<{ error: WriteError | null }>,
  regenerate: (candidate: T) => T
): Promise<{ profile: T; error: WriteError | null }> {
  let candidate = profile;
  for (let attempt = 0; attempt < MAX_SCHOOL_ID_ATTEMPTS; attempt++) {
    const { error } = await write(candidate);
    if (!error || !isSchoolIdCollision(error) || attempt === MAX_SCHOOL_ID_ATTEMPTS - 1) {
      return { profile: candidate, error };
    }
    candidate = regenerate(candidate);
  }
  throw new Error('School-Connect ID retry budget was not respected.');
}
