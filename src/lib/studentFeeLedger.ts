import type { Batch, EnrolledStudent, StudentFeeLedgerEntry } from '../types';

export type StudentFeeStatus = 'no-records' | 'fee-not-set' | 'due' | 'paid';

export interface StudentFeeSummary {
  hasRecords: boolean;
  hasCharges: boolean;
  hasPayments: boolean;
  totalChargedInr: number;
  totalPaidInr: number;
  balanceInr: number | null;
  creditInr: number;
  monthsCovered: number;
  lastPaymentDate: string | null;
  status: StudentFeeStatus;
  entries: StudentFeeLedgerEntry[];
}

export interface StudentFeeRow extends StudentFeeSummary {
  studentId: string;
  studentName: string;
  classLevel: string;
  batchName: string;
}

const cleanId = (value: unknown): string => String(value || '').trim().toUpperCase();
const cents = (value: number): number => Math.round((value + Number.EPSILON) * 100) / 100;
const newestFirst = (a: StudentFeeLedgerEntry, b: StudentFeeLedgerEntry): number =>
  b.date.localeCompare(a.date) || String(b.recordedAt || '').localeCompare(String(a.recordedAt || ''));
const PAYMENT_METHODS = new Set<StudentFeeLedgerEntry['method']>(['cash', 'upi', 'bank', 'card', 'other']);
const optionalText = (value: unknown, maxLength: number): string | undefined => {
  if (typeof value !== 'string') return undefined;
  const text = value.trim().slice(0, maxLength);
  return text || undefined;
};

/**
 * Validate and normalize persisted JSON before it reaches the UI or totals.
 * This keeps malformed local/legacy values from throwing during sorting or
 * rendering and prevents bogus values from being rounded into valid months.
 */
export function validStudentFeeEntries(
  entries: StudentFeeLedgerEntry[] | null | undefined,
): StudentFeeLedgerEntry[] {
  if (!Array.isArray(entries)) return [];

  return entries.flatMap((raw) => {
    if (!raw || typeof raw !== 'object') return [];
    const value = raw as StudentFeeLedgerEntry;
    const studentId = cleanId(value.studentId);
    const id = String(value.id || '').trim();
    if (!id || !studentId || (value.kind !== 'charge' && value.kind !== 'payment')) return [];

    const rawAmount = value.amountInr;
    if (typeof rawAmount !== 'number' || !Number.isFinite(rawAmount) || rawAmount <= 0) return [];
    // INR ledger precision is paise. Reject values that cannot be represented
    // as a safe integer number of paise instead of silently rounding an unsafe
    // JavaScript float into a plausible-looking financial record.
    const amountInPaise = Math.round(rawAmount * 100);
    if (!Number.isSafeInteger(amountInPaise) || amountInPaise <= 0) return [];
    const amountInr = amountInPaise / 100;

    const date = typeof value.date === 'string' ? value.date : '';
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return [];
    const parsedDate = new Date(`${date}T00:00:00.000Z`);
    if (Number.isNaN(parsedDate.getTime()) || parsedDate.toISOString().slice(0, 10) !== date) return [];

    const months = value.monthsCovered;
    const entry: StudentFeeLedgerEntry = {
      id,
      studentId,
      studentName: optionalText(value.studentName, 120) || studentId,
      kind: value.kind,
      amountInr: cents(amountInr),
      date,
      recordedAt: optionalText(value.recordedAt, 64) || '',
      ...(optionalText(value.classLevel, 60) ? { classLevel: optionalText(value.classLevel, 60) } : {}),
      ...(optionalText(value.batchName, 80) ? { batchName: optionalText(value.batchName, 80) } : {}),
      ...(optionalText(value.period, 80) ? { period: optionalText(value.period, 80) } : {}),
      ...(value.kind === 'payment' && typeof months === 'number' && Number.isInteger(months) && months >= 1 && months <= 120
        ? { monthsCovered: months }
        : {}),
      ...(value.kind === 'payment' && PAYMENT_METHODS.has(value.method) ? { method: value.method } : {}),
      ...(optionalText(value.reference, 100) ? { reference: optionalText(value.reference, 100) } : {}),
      ...(optionalText(value.note, 240) ? { note: optionalText(value.note, 240) } : {}),
      ...(optionalText(value.recordedBy, 120) ? { recordedBy: optionalText(value.recordedBy, 120) } : {}),
    };
    return [entry];
  });
}

export function feeEntriesForStudent(
  entries: StudentFeeLedgerEntry[] | null | undefined,
  studentId: string,
): StudentFeeLedgerEntry[] {
  const key = cleanId(studentId);
  return validStudentFeeEntries(entries)
    .filter((entry) => cleanId(entry.studentId) === key)
    .sort(newestFirst);
}

export function summarizeStudentFees(
  entries: StudentFeeLedgerEntry[] | null | undefined,
): StudentFeeSummary {
  const valid = validStudentFeeEntries(entries);
  const charges = valid.filter((entry) => entry.kind === 'charge');
  const payments = valid.filter((entry) => entry.kind === 'payment');
  const totalChargedInr = cents(charges.reduce((sum, entry) => sum + Number(entry.amountInr), 0));
  const totalPaidInr = cents(payments.reduce((sum, entry) => sum + Number(entry.amountInr), 0));
  const rawBalance = cents(totalChargedInr - totalPaidInr);
  const hasRecords = valid.length > 0;
  const hasCharges = charges.length > 0;
  const hasPayments = payments.length > 0;
  const status: StudentFeeStatus = !hasRecords
    ? 'no-records'
    : !hasCharges
      ? 'fee-not-set'
      : rawBalance > 0
        ? 'due'
        : 'paid';

  return {
    hasRecords,
    hasCharges,
    hasPayments,
    totalChargedInr,
    totalPaidInr,
    balanceInr: hasCharges ? Math.max(0, rawBalance) : null,
    creditInr: hasCharges ? Math.max(0, -rawBalance) : 0,
    monthsCovered: payments.reduce((sum, entry) => {
      const months = Number(entry.monthsCovered);
      return Number.isInteger(months) && months > 0 && months <= 120 ? sum + months : sum;
    }, 0),
    lastPaymentDate: payments.map((entry) => entry.date).sort().at(-1) || null,
    status,
    entries: valid.sort(newestFirst),
  };
}

/**
 * One row per current student, plus ledger-only historical students. Identity
 * snapshots preserve the old rows when a student is no longer enrolled.
 */
export function buildStudentFeeRows(
  enrolledStudents: EnrolledStudent[] | null | undefined,
  batches: Batch[] | null | undefined,
  ledger: StudentFeeLedgerEntry[] | null | undefined,
): StudentFeeRow[] {
  const roster = Array.isArray(enrolledStudents) ? enrolledStudents : [];
  const batchList = Array.isArray(batches) ? batches : [];
  const validEntries = validStudentFeeEntries(ledger);
  const students = new Map<string, { studentId: string; studentName: string; classLevel: string; batchName: string }>();
  const rosterStudentIds = new Set<string>();

  for (const student of roster) {
    const studentId = cleanId(student.studentId);
    if (!studentId) continue;
    rosterStudentIds.add(studentId);
    const batch = batchList.find((item) => String(item.id) === String(student.batchId));
    students.set(studentId, {
      studentId,
      studentName: optionalText(student.studentName, 120) || studentId,
      classLevel: optionalText(batch?.standardClass, 60) || '',
      batchName: optionalText(batch?.name, 80) || optionalText(student.batchName, 80) || '',
    });
  }

  // If a student is no longer enrolled, retain the latest identity snapshot.
  // Sort oldest-first so a newer batch/class snapshot wins even if entries were
  // imported or merged in a different array order. Current roster data wins.
  const identityEntries = [...validEntries].sort(
    (a, b) => a.date.localeCompare(b.date) || String(a.recordedAt || '').localeCompare(String(b.recordedAt || '')),
  );
  for (const entry of identityEntries) {
    const studentId = cleanId(entry.studentId);
    const previous = students.get(studentId);
    if (!previous) {
      students.set(studentId, {
        studentId,
        studentName: entry.studentName || studentId,
        classLevel: entry.classLevel || '',
        batchName: entry.batchName || '',
      });
      continue;
    }

    const currentRosterRow = rosterStudentIds.has(studentId);
    students.set(studentId, {
      ...previous,
      studentName: currentRosterRow
        ? previous.studentName
        : entry.studentName !== studentId ? entry.studentName : previous.studentName,
      classLevel: currentRosterRow ? previous.classLevel || entry.classLevel || '' : entry.classLevel || previous.classLevel,
      batchName: currentRosterRow ? previous.batchName || entry.batchName || '' : entry.batchName || previous.batchName,
    });
  }

  return [...students.values()]
    .map((student) => ({
      ...student,
      ...summarizeStudentFees(validEntries.filter((entry) => cleanId(entry.studentId) === student.studentId)),
    }))
    .sort((a, b) => a.studentName.localeCompare(b.studentName) || a.studentId.localeCompare(b.studentId));
}

/** Build a spreadsheet-safe CSV export without making absent values look recorded. */
export function studentFeeRowsToCsv(rows: StudentFeeRow[]): string {
  const quote = (value: unknown): string => {
    let text = String(value ?? '');
    // CSV quoting alone does not stop spreadsheet formula evaluation. Prefix
    // potentially executable cells, including values with leading whitespace.
    if (/^[\s\u0000-\u001f]*[=+@-]/.test(text)) text = `'${text}`;
    return `"${text.replace(/"/g, '""')}"`;
  };
  const header = [
    'Student', 'School-Connect ID', 'Class', 'Batch', 'Fees charged (INR)',
    'Paid (INR)', 'Balance (INR)', 'Credit (INR)', 'Months paid',
    'Last payment', 'Status',
  ];
  const data = rows.map((row) => [
    row.studentName,
    row.studentId,
    row.classLevel || '—',
    row.batchName || '—',
    row.hasCharges ? row.totalChargedInr : 'Not recorded',
    row.hasPayments ? row.totalPaidInr : 'Not recorded',
    row.balanceInr === null ? 'Not calculated' : row.balanceInr,
    row.creditInr || 0,
    row.monthsCovered,
    row.lastPaymentDate || '—',
    ({ 'no-records': 'Not recorded', 'fee-not-set': 'Fee not set', due: 'Balance due', paid: 'Paid' } as const)[row.status],
  ]);
  return [header, ...data].map((line) => line.map(quote).join(',')).join('\r\n');
}

export function formatInr(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(amount);
}
