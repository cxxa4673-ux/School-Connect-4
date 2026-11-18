import { describe, expect, it, vi } from 'vitest';
import type { SupabaseClient } from '@supabase/supabase-js';
import { ensureBankExamCatalog } from '../questionBankCatalog';

describe('installed bank exam catalogue', () => {
  it('adds an exam using the same id as the admin catalogue without overwriting existing rows', async () => {
    const upsert = vi.fn().mockResolvedValue({ error: null });
    const db = { from: vi.fn().mockReturnValue({ upsert }) } as unknown as SupabaseClient;
    expect(await ensureBankExamCatalog(db, 'AP EAPCET')).toBe(true);
    expect(upsert).toHaveBeenCalledWith({ id: 'ap_eapcet', label: 'AP EAPCET', name: 'AP EAPCET' }, { onConflict: 'id', ignoreDuplicates: true });
  });
  it('supports older catalogues without name', async () => {
    const upsert = vi.fn().mockResolvedValueOnce({ error: { code: '42703' } }).mockResolvedValueOnce({ error: null });
    const db = { from: vi.fn().mockReturnValue({ upsert }) } as unknown as SupabaseClient;
    expect(await ensureBankExamCatalog(db, 'BITSAT')).toBe(true);
    expect(upsert).toHaveBeenLastCalledWith({ id: 'bitsat', label: 'BITSAT' }, { onConflict: 'id', ignoreDuplicates: true });
  });
  it('reports a failure rather than claiming the selector was updated', async () => {
    const upsert = vi.fn().mockResolvedValue({ error: { code: 'other', message: 'not available' } });
    const db = { from: vi.fn().mockReturnValue({ upsert }) } as unknown as SupabaseClient;
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    try { expect(await ensureBankExamCatalog(db, 'KCET')).toBe(false); }
    finally { spy.mockRestore(); }
  });
});
