import { describe, expect, it } from 'vitest';
import { examMatches, findBankExamLabel, normExamKey } from '../pyqExamMatch';

/**
 * Yahi bug tha: admin bank me 'NEET' likh deta tha aur student ka profile
 * 'NEET UG' tha — exact match me student ko zero PYQ dikhte the.
 */
describe('pyqExamMatch', () => {
  it('exact labels match', () => {
    expect(examMatches('JEE Main', 'JEE Main')).toBe(true);
    expect(examMatches('NEET UG', 'NEET UG')).toBe(true);
  });

  it('case / spaces / dashes ignore hote hain', () => {
    expect(examMatches('jee main', 'JEE Main')).toBe(true);
    expect(examMatches('NEET   UG', 'neet-ug')).toBe(true);
    expect(examMatches('NeetUg', 'NEET UG')).toBe(true);
  });

  it('NEET / AIPMT family ek hi hai', () => {
    expect(examMatches('NEET', 'NEET UG')).toBe(true);
    expect(examMatches('NEET UG', 'NEET')).toBe(true);
    expect(examMatches('AIPMT', 'NEET UG')).toBe(true);
  });

  it('JEE Main / JEE Mains family ek hai, par JEE Advance alag', () => {
    expect(examMatches('JEE Mains', 'JEE Main')).toBe(true);
    expect(examMatches('JEE', 'JEE Main')).toBe(true);
    expect(examMatches('JEE Advance', 'JEE Main')).toBe(false);
    expect(examMatches('JEE Advance', 'JEE Advanced')).toBe(true);
  });

  it('alag exam alag hi rahega', () => {
    expect(examMatches('NEET UG', 'JEE Main')).toBe(false);
    expect(examMatches('CBSE Class 12', 'NEET UG')).toBe(false);
  });

  it('All sab kuch match karta hai, khali label kuch nahi', () => {
    expect(examMatches('anything', 'All')).toBe(true);
    expect(examMatches(null, 'NEET UG')).toBe(false);
    expect(examMatches('', 'NEET UG')).toBe(false);
  });

  it('normExamKey deterministic hai', () => {
    expect(normExamKey(' NEET - UG ')).toBe(normExamKey('neetug'));
    expect(normExamKey(undefined)).toBe('');
  });

  it('findBankExamLabel bank ki asli label lauta hai', () => {
    const bank = ['JEE Mains', 'NEET', 'CBSE'];
    expect(findBankExamLabel(bank, 'JEE Main')).toBe('JEE Mains');
    expect(findBankExamLabel(bank, 'NEET UG')).toBe('NEET');
    expect(findBankExamLabel(bank, 'CAT')).toBeNull();
    expect(findBankExamLabel(bank, 'All')).toBeNull();
  });
});
