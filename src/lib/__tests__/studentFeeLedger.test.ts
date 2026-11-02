import { describe, expect, it } from 'vitest';
import type { Batch, EnrolledStudent, StudentFeeLedgerEntry } from '../../types';
import { buildStudentFeeRows, feeEntriesForStudent, formatInr, studentFeeRowsToCsv, summarizeStudentFees } from '../studentFeeLedger';

const entry = (overrides: Partial<StudentFeeLedgerEntry> = {}): StudentFeeLedgerEntry => ({
  id: 'e-1',
  studentId: 'SC-STU-1',
  studentName: 'Aarav Sen',
  kind: 'charge',
  amountInr: 1200,
  date: '2026-10-01',
  recordedAt: '2026-10-01T10:00:00.000Z',
  ...overrides,
});

const roster: EnrolledStudent[] = [
  { studentId: 'SC-STU-1', studentName: 'Aarav Sen', batchId: 'b1', enrolledAt: '2026-04-01' },
  { studentId: 'SC-STU-2', studentName: 'Ira Bose', batchId: 'b2', enrolledAt: '2026-04-01' },
];
const batches: Batch[] = [
  { id: 'b1', institutionId: 'i1', name: '10-A', targetExam: 'Boards', standardClass: 'Class 10', teacherName: '', teacherId: '', studentCount: 1, schedule: '' },
  { id: 'b2', institutionId: 'i1', name: '9-B', targetExam: 'Boards', standardClass: 'Class 9', teacherName: '', teacherId: '', studentCount: 1, schedule: '' },
];

describe('student fee ledger arithmetic', () => {
  it('calculates charges, payments, remaining balance, months and last payment from saved entries', () => {
    const summary = summarizeStudentFees([
      entry({ amountInr: 2400 }),
      entry({ id: 'p-1', kind: 'payment', amountInr: 900, date: '2026-10-03', monthsCovered: 1, method: 'upi' }),
      entry({ id: 'p-2', kind: 'payment', amountInr: 300, date: '2026-10-12', monthsCovered: 1, method: 'cash' }),
    ]);
    expect(summary).toMatchObject({
      hasRecords: true,
      hasCharges: true,
      totalChargedInr: 2400,
      totalPaidInr: 1200,
      balanceInr: 1200,
      creditInr: 0,
      monthsCovered: 2,
      lastPaymentDate: '2026-10-12',
      status: 'due',
    });
  });

  it('marks an explicitly settled charge as paid and keeps overpayment as credit', () => {
    expect(summarizeStudentFees([entry({ amountInr: 1000 }), entry({ id: 'p', kind: 'payment', amountInr: 1000 })]).status).toBe('paid');
    expect(summarizeStudentFees([entry({ amountInr: 1000 }), entry({ id: 'p', kind: 'payment', amountInr: 1200 })])).toMatchObject({ balanceInr: 0, creditInr: 200, status: 'paid' });
  });

  it('does not invent a balance or claim zero payments when no payment entry exists', () => {
    expect(summarizeStudentFees([])).toMatchObject({ hasRecords: false, hasCharges: false, hasPayments: false, balanceInr: null, status: 'no-records' });
    expect(summarizeStudentFees([entry({ kind: 'payment', amountInr: 300 })])).toMatchObject({ hasRecords: true, hasCharges: false, hasPayments: true, totalPaidInr: 300, balanceInr: null, status: 'fee-not-set' });
    expect(summarizeStudentFees([entry()])).toMatchObject({ hasRecords: true, hasCharges: true, hasPayments: false, totalPaidInr: 0, status: 'due' });
  });

  it('ignores malformed amounts, sub-paise values, and unsafe monetary precision', () => {
    const invalid = entry({ id: 'bad', amountInr: Number.NaN });
    const booleanAmount = { ...entry({ id: 'boolean-amount' }), amountInr: true } as unknown as StudentFeeLedgerEntry;
    const unsafePaise = entry({ id: 'unsafe-paise', amountInr: 1e15 });
    expect(summarizeStudentFees([
      entry({ amountInr: -10 }), invalid, booleanAmount,
      entry({ id: 'sub-cent', amountInr: 0.001 }), unsafePaise,
    ]).hasRecords).toBe(false);
  });

  it('ignores malformed dates and never rounds fractional months into covered months', () => {
    expect(summarizeStudentFees([
      entry(),
      entry({ id: 'bad-date', date: '2026-02-30' }),
      entry({ id: 'fractional', kind: 'payment', amountInr: 900, monthsCovered: 1.5 }),
      entry({ id: 'too-many', kind: 'payment', amountInr: 100, monthsCovered: 121 }),
      { ...entry({ id: 'boolean-months', kind: 'payment', amountInr: 1 }), monthsCovered: true } as unknown as StudentFeeLedgerEntry,
    ])).toMatchObject({ hasRecords: true, monthsCovered: 0, totalChargedInr: 1200, totalPaidInr: 1001 });
  });

  it('normalizes malformed optional identity and receipt metadata without losing valid money records', () => {
    const malformed = {
      ...entry({ id: 'weird-metadata' }),
      studentName: { unexpected: true },
      recordedAt: { unexpected: true },
      classLevel: { unexpected: true },
      batchName: null,
      period: [],
      method: 'bitcoin',
      reference: {},
      note: {},
    } as unknown as StudentFeeLedgerEntry;
    const rows = buildStudentFeeRows([], [], [malformed]);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ studentId: 'SC-STU-1', studentName: 'SC-STU-1', totalChargedInr: 1200, hasRecords: true });
    expect(rows[0].entries[0].method).toBeUndefined();
    expect(rows[0].entries[0].recordedAt).toBe('');
  });

  it('returns one row per current student and keeps historical identity snapshots', () => {
    const rows = buildStudentFeeRows(roster, batches, [
      entry({ studentName: 'Old Aarav Name', classLevel: 'Class 8', batchName: 'Old batch' }),
      entry({ id: 'old-student', studentId: 'SC-STU-OLD', studentName: 'Former Student', classLevel: 'Class 7', batchName: '7-C' }),
    ]);
    expect(rows).toHaveLength(3);
    expect(rows.find((row) => row.studentId === 'SC-STU-1')).toMatchObject({ studentName: 'Aarav Sen', classLevel: 'Class 10', batchName: '10-A', hasCharges: true });
    expect(rows.find((row) => row.studentId === 'SC-STU-2')).toMatchObject({ studentName: 'Ira Bose', status: 'no-records', balanceInr: null });
    expect(rows.find((row) => row.studentId === 'SC-STU-OLD')).toMatchObject({ studentName: 'Former Student', classLevel: 'Class 7', batchName: '7-C' });
  });

  it('uses the newest identity snapshot for an unenrolled student even when ledger order is stale', () => {
    const rows = buildStudentFeeRows([], [], [
      entry({ id: 'new-snapshot', studentId: 'SC-STU-OLD', studentName: 'Former Student', classLevel: 'Class 8', batchName: '8-A', date: '2026-10-12' }),
      entry({ id: 'old-snapshot', studentId: 'SC-STU-OLD', studentName: 'Former Student', classLevel: 'Class 7', batchName: '7-C', date: '2026-04-12' }),
    ]);
    expect(rows[0]).toMatchObject({ studentId: 'SC-STU-OLD', classLevel: 'Class 8', batchName: '8-A' });
  });

  it('sorts one student’s history newest-first and formats INR', () => {
    const rows = feeEntriesForStudent([
      entry({ date: '2026-10-01' }),
      entry({ id: 'new', kind: 'payment', date: '2026-10-12', amountInr: 99 }),
    ], 'sc-stu-1');
    expect(rows.map((row) => row.id)).toEqual(['new', 'e-1']);
    expect(formatInr(29700)).toBe('₹29,700');
  });

  it('exports missing payments honestly, distinguishes credit, and neutralizes spreadsheet formulas', () => {
    const rows = buildStudentFeeRows([], [], [
      entry({ studentName: '=HYPERLINK("https://bad.test")', classLevel: '+CMD', batchName: '@SUM(1,1)', amountInr: 1000 }),
      entry({ id: 'credit', kind: 'payment', studentName: '=HYPERLINK("https://bad.test")', amountInr: 1500 }),
      entry({ id: 'no-payment', studentId: 'SC-STU-2', studentName: 'Ira Bose', amountInr: 200 }),
    ]);
    const csv = studentFeeRowsToCsv(rows);
    expect(csv).toContain('"Not recorded"');
    expect(csv).toContain('"500"');
    expect(csv).toContain('"\'=HYPERLINK(');
    expect(csv).toContain('"\'+CMD"');
    expect(csv).toContain('"\'@SUM(1,1)"');
  });
});
