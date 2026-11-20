import { describe, expect, it } from 'vitest';
import { listQuestionBanks } from '../questionBanks';
import { REPOSITORY_PYQ_BANK_IDS, usesRepositoryBankStorage } from '../repositoryBankPolicy';

describe('repository bank migration guard', () => {
  it('covers every requested other-exam bank and no excluded exams', () => {
    const otherExams = ['JEE Advanced', 'BITSAT', 'MHT CET', 'KCET', 'AP EAPCET', 'TG EAPCET', 'GUJCET', 'COMEDK', 'VITEEE'];
    const banks = listQuestionBanks();
    const expected = banks.filter(b => otherExams.includes(b.exam)).map(b => b.id).sort();
    expect([...REPOSITORY_PYQ_BANK_IDS].sort()).toEqual(expected);
    for (const b of banks.filter(b => ['JEE Main', 'NEET UG', 'WBJEE'].includes(b.exam))) {
      expect(usesRepositoryBankStorage(b.id), b.id).toBe(false);
    }
  });

  it('does not match unknown or partial ids', () => {
    expect(usesRepositoryBankStorage(' bitsat-pyq-2009-2025 ')).toBe(true);
    expect(usesRepositoryBankStorage('bitsat-pyq')).toBe(false);
    expect(usesRepositoryBankStorage('unknown')).toBe(false);
  });
});
