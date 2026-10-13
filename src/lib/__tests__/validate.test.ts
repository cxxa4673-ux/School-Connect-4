import { describe, it, expect } from 'vitest';
import {
  normalizeId,
  validateQuestion,
  getRoleFromId,
  isValidIdFormat,
  roleTokenToUserRole,
  validateLinkedId,
} from '../validate';

describe('validate: normalizeId', () => {
  it('trims and uppercases', () => {
    expect(normalizeId('  sc-stu-4821 ')).toBe('SC-STU-4821');
  });
  it('handles non-strings safely', () => {
    expect(normalizeId('' as any)).toBe('');
    expect(normalizeId(undefined as any)).toBe('');
  });
});

describe('validate: format', () => {
  it('accepts valid IDs', () => {
    expect(isValidIdFormat('SC-STU-4821')).toBe(true);
    expect(isValidIdFormat('SC-PAR-1102')).toBe(true);
    expect(isValidIdFormat('SC-TCH-3120')).toBe(true);
    expect(isValidIdFormat('SC-INS-9001')).toBe(true);
    expect(isValidIdFormat('sc-ins-12345678')).toBe(true);
    expect(isValidIdFormat('SC-TCH-540573')).toBe(true); // legacy 6-digit accounts
  });
  it('rejects malformed / wrong IDs', () => {
    expect(isValidIdFormat('abc')).toBe(false);
    expect(isValidIdFormat('STU-4821')).toBe(false);
    expect(isValidIdFormat('SC-STU-48210')).toBe(false);
    expect(isValidIdFormat('SC-PAR-1234567')).toBe(false);
    expect(isValidIdFormat('SC-TCH-123456789')).toBe(false);
    expect(isValidIdFormat('SC-XXX-1234')).toBe(false);
    expect(isValidIdFormat('SC-STU-ABCD')).toBe(false);
  });
});

describe('validate: role extraction', () => {
  it('extracts the role token', () => {
    expect(getRoleFromId('SC-STU-4821')).toBe('STU');
    expect(getRoleFromId('SC-INS-9001')).toBe('INS');
    expect(getRoleFromId(' sc-par-12345678 ')).toBe('PAR');
    expect(getRoleFromId('SC-TCH-540573')).toBe('TCH');
  });
  it('returns null for invalid role tokens', () => {
    expect(getRoleFromId('SC-ZZZ-1234')).toBeNull();
  });
  it('maps token to user role', () => {
    expect(roleTokenToUserRole('STU')).toBe('student');
    expect(roleTokenToUserRole('INS')).toBe('institution_admin');
    expect(roleTokenToUserRole(null)).toBeNull();
  });
});

describe('validate: link linking', () => {
  const directory = ['SC-STU-4821', 'SC-STU-4822'];

  it('rejects empty input', () => {
    const r = validateLinkedId('', { expected: 'STU', directory });
    expect(r.valid).toBe(false);
    expect(r.message).toMatch(/enter/i);
  });

  it('rejects malformed format', () => {
    const r = validateLinkedId('12345', { expected: 'STU', directory });
    expect(r.valid).toBe(false);
    expect(r.message).toMatch(/invalid/i);
  });

  it('rejects wrong role type', () => {
    const r = validateLinkedId('SC-PAR-1102', { expected: 'STU', directory });
    expect(r.valid).toBe(false);
    expect(r.message).toMatch(/not the type/i);
  });

  it('rejects unknown ID in demo mode', () => {
    const r = validateLinkedId('SC-STU-9999', { expected: 'STU', directory });
    expect(r.valid).toBe(false);
    expect(r.message).toMatch(/does not exist/i);
  });

  it('accepts a valid, known student ID', () => {
    const r = validateLinkedId('SC-STU-4821', { expected: 'STU', directory });
    expect(r.valid).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// validateQuestion — numerical questions (pass-5 whole-app audit)
//
// A teacher's tolerance field is free text. `Number('abc')` is NaN, and
// `NaN < 0` is false, so the old check let a NaN tolerance through — and every
// `Math.abs(answer - expected) <= NaN` is false, i.e. the published question
// could never be answered correctly by anyone.
// ---------------------------------------------------------------------------
describe('validateQuestion — numerical tolerance', () => {
  const base = { questionText: 'Find n.', subject: 'Physics', chapter: 'Kinematics', questionType: 'numerical', numericalAnswer: 42 };

  it('accepts a normal tolerance', () => {
    expect(validateQuestion({ ...base, numericalTolerance: 0.5 }).valid).toBe(true);
  });

  it('accepts no tolerance at all (exact answer)', () => {
    expect(validateQuestion({ ...base }).valid).toBe(true);
  });

  it('rejects a NaN tolerance instead of silently breaking the question', () => {
    const r = validateQuestion({ ...base, numericalTolerance: Number('abc') });
    expect(r.valid).toBe(false);
    expect(r.message).toMatch(/number/i);
  });

  it('rejects Infinity', () => {
    expect(validateQuestion({ ...base, numericalTolerance: Infinity }).valid).toBe(false);
  });

  it('still rejects a negative tolerance', () => {
    expect(validateQuestion({ ...base, numericalTolerance: -1 }).valid).toBe(false);
  });

  it('still rejects a missing / NaN answer', () => {
    expect(validateQuestion({ ...base, numericalAnswer: undefined }).valid).toBe(false);
    expect(validateQuestion({ ...base, numericalAnswer: Number('x') }).valid).toBe(false);
  });
});
