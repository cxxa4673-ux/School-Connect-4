import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { StudentFeeLedgerEntry } from '../../types';

const rpc = vi.hoisted(() => vi.fn());
vi.mock('../../lib/supabase', () => ({ getSupabase: () => ({ rpc }) }));

import {
  appendInstitutionStudentFeeLedgerEntry,
  readInstitutionStudentFeeLedger,
} from '../dataService';

const payment: StudentFeeLedgerEntry = {
  id: 'fee-rpc-1',
  studentId: 'SC-STU-1',
  studentName: 'Aarav Sen',
  kind: 'payment',
  amountInr: 1200,
  date: '2026-10-01',
  recordedAt: '2026-10-01T10:00:00.000Z',
};

describe('private student fee ledger RPCs', () => {
  beforeEach(() => rpc.mockReset());

  it('reads the ledger only through the capability-gated RPC', async () => {
    rpc.mockResolvedValue({ data: [payment], error: null });
    await expect(readInstitutionStudentFeeLedger()).resolves.toEqual([payment]);
    expect(rpc).toHaveBeenCalledWith('read_institution_student_fee_ledger');
  });

  it('atomically appends an entry through the server RPC and returns its new snapshot', async () => {
    rpc.mockResolvedValue({ data: [payment], error: null });
    await expect(appendInstitutionStudentFeeLedgerEntry(payment)).resolves.toEqual([payment]);
    expect(rpc).toHaveBeenCalledWith('append_institution_student_fee_ledger', { p_entry: payment });
  });

  it('returns null rather than reporting success on a denied or offline write', async () => {
    rpc.mockResolvedValue({ data: null, error: { message: 'C6 required' } });
    await expect(appendInstitutionStudentFeeLedgerEntry(payment)).resolves.toBeNull();
  });
});
