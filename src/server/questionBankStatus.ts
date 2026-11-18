import type { SupabaseClient } from '@supabase/supabase-js';
import type { QuestionBankSummary } from './questionBanks';

// Keep PostgREST URLs comfortably below common proxy limits, even when the
// catalogue grows to hundreds of papers. No response can hit its row cap.
export const BANK_STATUS_BATCH_SIZE = 40;
const batches = <T,>(items: T[], size = BANK_STATUS_BATCH_SIZE): T[][] => {
  const result: T[][] = [];
  for (let i = 0; i < items.length; i += size) result.push(items.slice(i, i + size));
  return result;
};

/** Query the installed papers and question totals without interpreting DB errors as zero. */
export async function questionBankStatuses(db: SupabaseClient, banks: QuestionBankSummary[]) {
  const ids = [...new Set(banks.flatMap((bank) => bank.tests.map((test) => test.id)))];
  const present = new Set<string>();
  for (const chunk of batches(ids)) {
    let response: { data: Array<{ id: string; deleted_at?: string | null }> | null; error: { message: string; code?: string } | null } =
      await db.from('tests').select('id, deleted_at').in('id', chunk);
    if (response.error && (response.error.code === '42703' || response.error.code === 'PGRST204')) {
      response = await db.from('tests').select('id').in('id', chunk);
    }
    if (response.error) throw new Error(`Could not read installed papers: ${response.error.message}`);
    for (const row of response.data || []) {
      const item = row as { id: string; deleted_at?: string | null };
      if (!item.deleted_at) present.add(item.id);
    }
  }
  return Promise.all(banks.map(async (bank) => {
    const installedIds = bank.tests.map((test) => test.id).filter((id) => present.has(id));
    if (!installedIds.length) return { ...bank, installed: { tests: 0, questions: 0 } };
    let total = 0;
    for (const chunk of batches(installedIds)) {
      let response = await db.from('questions').select('id', { count: 'exact', head: true }).in('test_id', chunk).is('deleted_at', null);
      // Older schemas without deleted_at are supported, as in the paper lookup.
      if (response.error && (response.error.code === '42703' || response.error.code === 'PGRST204')) {
        response = await db.from('questions').select('id', { count: 'exact', head: true }).in('test_id', chunk);
      }
      if (response.error || response.count == null) {
        console.error('[question-banks] status count failed:', response.error?.message || 'missing count');
        return { ...bank, installed: null };
      }
      total += response.count;
    }
    return { ...bank, installed: { tests: installedIds.length, questions: total } };
  }));
}
