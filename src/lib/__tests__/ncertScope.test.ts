import { describe, expect, it } from 'vitest';
import {
  ncertClassesFor,
  ncertSubjectsFor,
  ncertSubjectsForClass,
  ncertProxySrc,
  ncertArchiveSrc,
  parseClassNumber,
} from '../ncertScope';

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
  it('Class 6–10 me NCERT ke subjects Science + Mathematics hain', () => {
    expect(ncertSubjectsFor({ targetExam: 'CBSE Class 10' })).toEqual([
      'Science',
      'Mathematics',
    ]);
    expect(ncertSubjectsFor({ standardClass: 'Class 10' })).toEqual([
      'Science',
      'Mathematics',
    ]);
    expect(ncertSubjectsFor({ standardClass: 'Class 6' })).toEqual([
      'Science',
      'Mathematics',
    ]);
    // Class ke hisaab se helper: 10 tak junior set, 11 se chaar
    expect(ncertSubjectsForClass(10)).toEqual(['Science', 'Mathematics']);
    expect(ncertSubjectsForClass(11)).toEqual([
      'Physics',
      'Chemistry',
      'Mathematics',
      'Biology',
    ]);
    expect(ncertSubjectsForClass(12, { targetExam: 'NEET UG' })).toEqual([
      'Physics',
      'Chemistry',
      'Biology',
    ]);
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
  it('Class 9/10 foundation student who selects JEE or NEET keeps own class alongside 11 and 12', () => {
    expect(
      ncertClassesFor({ standardClass: 'Class 9', targetExam: 'JEE Main' }),
    ).toEqual([9, 11, 12]);
    expect(
      ncertClassesFor({ standardClass: 'Class 10', targetExam: 'NEET UG' }),
    ).toEqual([10, 11, 12]);
  });
  it('parses Class 1 through Class 12 numbers accurately without matching Class 1 to Class 10/11/12', () => {
    expect(parseClassNumber('Class 1')).toBe(1);
    expect(parseClassNumber('Class 5')).toBe(5);
    expect(parseClassNumber('Class 10')).toBe(10);
    expect(parseClassNumber('Class 12')).toBe(12);
    expect(parseClassNumber('Dropper')).toBeNull();
  });
});
