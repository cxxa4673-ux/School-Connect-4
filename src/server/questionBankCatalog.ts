import type { SupabaseClient } from '@supabase/supabase-js';
import { catalogEntryId, normalizeExamName, MAX_EXAM_NAME_LENGTH } from '../lib/examCatalog';

/** Add the installed exam to the shared selector without overwriting an admin's existing row. */
export async function ensureBankExamCatalog(db: SupabaseClient, exam: string): Promise<boolean> {
  const label = normalizeExamName(exam);
  if (!label || label.length > MAX_EXAM_NAME_LENGTH) return false;
  const id = catalogEntryId(label);
  if (!id) return false;
  try {
    let result = await db.from('exam_options').upsert({ id, label, name: label }, { onConflict: 'id', ignoreDuplicates: true });
    if (result.error && (result.error.code === '42703' || result.error.code === 'PGRST204')) {
      result = await db.from('exam_options').upsert({ id, label }, { onConflict: 'id', ignoreDuplicates: true });
    }
    if (result.error) {
      console.error('[question-banks] exam catalog update failed:', result.error.message);
      return false;
    }
    return true;
  } catch (error) {
    console.error('[question-banks] exam catalog update failed:', error);
    return false;
  }
}
