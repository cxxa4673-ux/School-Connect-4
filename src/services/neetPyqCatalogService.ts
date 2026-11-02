import { getStorageMode } from '../lib/config';
import { getSupabase } from '../lib/supabase';

/** Metadata ONLY, never a question row or a claim that the answer key was checked. */
export interface NeetPaperReference {
  paperId: string;
  year: number;
  examDate: string;
  historicalExam: string;
  sitting: string;
  candidateScope: string;
  status: string;
  shiftOrSet: string;
  printedQuestionSlots: number;
  testTitle: string;
  paperSourceUrl: string;
  sourceKind: string;
  officialNoticeUrl: string;
  createdBy?: string;
}

/** Admin list prefers the SQL-editor catalog; older deployments use the bundled CSV. */
export async function fetchNeetPaperReferences(): Promise<NeetPaperReference[] | null> {
  if (getStorageMode() !== 'supabase') return null;
  const client = getSupabase();
  if (!client) return null;
  try {
    const { data, error } = await client.from('neet_pyq_papers')
      .select('paper_id,year,exam_date,historical_exam,sitting,candidate_scope,status,shift_or_set,printed_question_slots,test_title,paper_source_url,source_kind,official_notice_url,created_by')
      .order('exam_date', { ascending: true }).limit(100);
    if (error || !data?.length) return null;
    return data.map((row) => ({
      paperId: row.paper_id, year: row.year,
      // `exam_date` is nullable; the type says string and every consumer sorts
      // or prints it, so a null became `null.localeCompare` (a TypeError that
      // killed the admin paper list). Empty string = "no date recorded".
      examDate: row.exam_date || '',
      historicalExam: row.historical_exam, sitting: row.sitting,
      candidateScope: row.candidate_scope, status: row.status,
      shiftOrSet: row.shift_or_set, printedQuestionSlots: row.printed_question_slots,
      testTitle: row.test_title, paperSourceUrl: row.paper_source_url,
      sourceKind: row.source_kind, officialNoticeUrl: row.official_notice_url || '',
      createdBy: row.created_by || undefined,
    }));
  } catch {
    return null;
  }
}
