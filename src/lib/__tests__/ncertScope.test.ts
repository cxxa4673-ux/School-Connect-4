import { describe, expect, it } from 'vitest';
import {
  ncertClassesFor,
  ncertSubjectsFor,
  ncertProxySrc,
  ncertArchiveSrc, } from '../ncertScope';

/** Syllabus scope rules: every learner sees exactly the NCERT class levels
 *  their exam (or own class) needs — JEE/NEET span 11+12, boards their own. */
describe('NCERT syllabus scope', () => {
  it('JEE and NEET learners get both Class 11 and 12 books', () => {
    expect(ncertClassesFor({ targetExam: 'JEE Main' })).toEqual([11, 12]);
    expect(ncertClassesFor({ targetExam: 'NEET UG' })).toEqual([11, 12]);
    expect(ncertSubjectsFor({ targetExam: 'JEE Main' })).toEqual([
      'Physics',
      'Chemistry',
      'Mathematics',
    ]);
    expect(ncertSubjectsFor({ targetExam: 'NEET UG' })).toEqual([
      'Physics',
      'Chemistry',
      'Biology',
    ]);
  });
  it('board learners get exactly their own class', () => {
    expect(ncertClassesFor({ targetExam: 'CBSE Class 10' })).toEqual([10]);
    expect(ncertClassesFor({ targetExam: 'CBSE Class 12' })).toEqual([12]);
  });
  it('NCERT down ho to archive copy hi reader me chalti hai', () => {
    const official = 'https://ncert.nic.in/textbook/pdf/leph101.pdf';
    expect(ncertProxySrc(official, 3)).toBe(
      '/api/ncert/book?src=' +
        encodeURIComponent(official) +
        '#page=3',
    );
    expect(ncertArchiveSrc(official)).toBe(
      'https://web.archive.org/web/2024id_/' + official,
    );
  });
  it('without a target exam the learner sees their own class only', () => {
    expect(ncertClassesFor({ standardClass: 'Class 8' })).toEqual([8]);
    expect(ncertSubjectsFor({})).toEqual([
      'Physics',
      'Chemistry',
      'Mathematics',
      'Biology',
    ]);
  });
});
