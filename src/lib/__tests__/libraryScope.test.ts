import { describe, expect, it } from 'vitest';
import {
  isLibraryStaff,
  itemMatchesShelf,
  itemsForClass,
  libraryChaptersFor,
  libraryClassesFor,
  visibleLibraryItems,
} from '../libraryScope';
import type { ResourceItem } from '../../types';

const item = (patch: Partial<ResourceItem>): ResourceItem => ({
  id: `r_${Math.random()}`,
  title: 'T',
  tag: 'General',
  price: 'Free',
  downloads: 0,
  rating: 0,
  authorName: 'Teacher',
  createdAt: '2026-09-01T00:00:00.000Z',
  contentType: 'Notes',
  ...patch,
});

describe('Library — kaun kya dekhta hai', () => {
  it('student ko sirf usi class ki library dikhti hai', () => {
    expect(
      libraryClassesFor({ role: 'student', standardClass: 'Class 11' }).map((c) => c.value),
    ).toEqual([11]);
  });

  it('JEE/NEET wale student ko 11 aur 12 dono', () => {
    expect(
      libraryClassesFor({ role: 'student', standardClass: 'Class 12', targetExam: 'JEE Main' }).map(
        (c) => c.value,
      ),
    ).toEqual([11, 12]);
  });

  it('teacher/admin/platformAdmin sab classes (1..12) browse kar sakta hai', () => {
    expect(isLibraryStaff({ role: 'teacher' })).toBe(true);
    expect(isLibraryStaff({ role: 'student', platformAdmin: true })).toBe(true);
    expect(libraryClassesFor({ role: 'teacher' }).map((c) => c.value)).toEqual([
      1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12,
    ]);
    expect(
      libraryClassesFor({ role: 'student', platformAdmin: true }).map((c) => c.value),
    ).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
  });

  it('school se juda student: apne school + global material (audience school ya institution dono)', () => {
    const items = [
      item({ id: 'a', schoolId: 'sch-1', audience: 'school' }),
      item({ id: 'a_inst', institutionId: 'sch-1', audience: 'institution' }),
      item({ id: 'b', schoolId: 'sch-2', audience: 'school' }),
      item({ id: 'b_inst', institutionId: 'sch-2', audience: 'institution' }),
      item({ id: 'c', audience: 'global' }),
    ];
    const seen = visibleLibraryItems(items, { role: 'student', institutionId: 'sch-1' }).map(
      (i) => i.id,
    );
    expect(seen).toEqual(['a', 'a_inst', 'c']);
  });

  it('independent student ko kisi school ka private material nahi dikhta', () => {
    const items = [
      item({ id: 'a', schoolId: 'sch-1', audience: 'school' }),
      item({ id: 'b', institutionId: 'sch-1', audience: 'institution' }),
      item({ id: 'c', audience: 'global' }),
    ];
    expect(visibleLibraryItems(items, { role: 'student' }).map((i) => i.id)).toEqual(['c']);
  });
});

describe('Library — browse filters', () => {
  it('class ke hisaab se filter hota hai', () => {
    const items = [
      item({ id: 'a', classLevel: 'Class 12' }),
      item({ id: 'b', classLevel: 'Class 11' }),
      item({ id: 'c' }),
    ];
    expect(itemsForClass(items, 12).map((i) => i.id)).toEqual(['a']);
  });

  it('chapter list NCERT order + uploaded chapter mila kar banti hai', () => {
    const chapters = libraryChaptersFor(
      [item({ classLevel: 'Class 12', subject: 'Physics', chapter: 'Semiconductor Devices' })],
      12,
      'Physics',
    );
    const titles = chapters.map((c) => c.title);
    expect(titles[0]).toBe('Electric Charges and Fields'); // NCERT pehla chapter
    expect(titles).toContain('Semiconductor Devices'); // teacher ka upload
    const nos = chapters.map((c) => c.no);
    expect([...nos].sort((a, b) => a - b)).toEqual(nos); // badhta hua order
  });

  it('shelves wahi categories hain jo Study Repository me dikhti hain', () => {
    expect(itemMatchesShelf(item({ contentType: 'Practice Set' }), 'Practice')).toBe(true);
    expect(itemMatchesShelf(item({ contentType: 'Book' }), 'Books')).toBe(true);
    expect(itemMatchesShelf(item({ contentType: 'Revision Paper' }), 'Revision Papers')).toBe(true);
    expect(itemMatchesShelf(item({ contentType: 'Notes' }), 'Practice')).toBe(false);
  });
});
