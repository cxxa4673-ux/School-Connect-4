import { beforeEach, describe, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({ mode: 'supabase', client: null as unknown }));
vi.mock('../../lib/config', () => ({ getStorageMode: () => mocks.mode }));
vi.mock('../../lib/supabase', () => ({ getSupabase: () => mocks.client }));
import { fetchNeetPaperReferences } from '../neetPyqCatalogService';

describe('admin Supabase NEET catalog', () => {
  beforeEach(() => { mocks.mode = 'supabase'; mocks.client = null; });
  it('loads safe metadata fields, including the real admin id, without loading questions or keys', async () => {
    const query = { order: vi.fn(), limit: vi.fn() };
    query.order.mockReturnValue(query);
    query.limit.mockResolvedValue({ data: [{
      paper_id: 'neet-ug-2022-09-04-re-test', year: 2022, exam_date: '2022-09-04',
      historical_exam: 'NEET-UG', sitting: 'Re-test', candidate_scope: 'Affected',
      status: 'conducted', shift_or_set: '2022-09-04 | NEET-UG | Re-test',
      printed_question_slots: 200, test_title: 'NEET 2022 retest',
      paper_source_url: 'https://example.org/paper', source_kind: 'year-page',
      official_notice_url: null, created_by: 'real-admin-id',
    }], error: null });
    const select = vi.fn().mockReturnValue(query);
    const from = vi.fn().mockReturnValue({ select });
    mocks.client = { from };
    const rows = await fetchNeetPaperReferences();
    expect(from).toHaveBeenCalledWith('neet_pyq_papers');
    expect(select).not.toHaveBeenCalledWith('*');
    expect(rows?.[0]).toMatchObject({ year: 2022, createdBy: 'real-admin-id', printedQuestionSlots: 200 });
    expect(rows?.[0]).not.toHaveProperty('correctOptionIndex');
  });
  it('returns null for an older site without the SQL so the bundled CSV remains visible', async () => {
    mocks.client = { from: () => ({ select: () => ({ order: () => ({ limit: async () => ({ data: null, error: { message: 'relation not found' } }) }) }) }) };
    expect(await fetchNeetPaperReferences()).toBeNull();
  });
});
