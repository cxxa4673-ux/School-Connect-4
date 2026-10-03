import { ResourceItem } from '../types';
import { ncertChaptersFor } from '../data/ncertBooks';
import { ncertClassesFor } from './ncertScope';

/**
 * Library = ek hi jagah se sab study material.
 *
 * Yahan se likhi/gayi har cheez poore app me dikhti hai (Study page,
 * AI suggestions, dashboard) kyunki sab usi `ResourceItem` store
 * (STUDY_REPOSITORY_ITEMS + marketplaceItems) ko padhte hain — Library sirf
 * usi store par class → subject → chapter ka naya nazariya hai.
 *
 * Ownership rules (user ke hisaab se):
 * - School se juda student: NCERT + apne school ka material + global material.
 * - Independent student (school se juda nahi): NCERT + global material hi —
 *   kisi school ka private upload nahi dikhta.
 * - Teacher / institution admin: apne school ka material manage karta hai,
 *   aur browsing me saari classes dekh sakta hai.
 */

export type LibraryClassOption = { value: number; label: string };

const ALL_CLASSES: LibraryClassOption[] = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((c) => ({
  value: c,
  label: `Class ${c}`,
}));

export type LibraryViewer = {
  id?: string;
  role?: string;
  standardClass?: string;
  targetExam?: string;
  institutionId?: string;
  platformAdmin?: boolean;
};

/** Student apni (ya exam scope ki) class dekhta hai; teacher/admin sab. */
export const libraryClassesFor = (u: LibraryViewer): LibraryClassOption[] => {
  if (isLibraryStaff(u)) return ALL_CLASSES;
  const levels = ncertClassesFor(u as never);
  return levels.map((c) => ({ value: c, label: `Class ${c}` }));
};

export const isLibraryStaff = (u: LibraryViewer): boolean =>
  u.role === 'teacher' || u.role === 'institution_admin' || Boolean(u.platformAdmin);

/**
 * Viewer ke liye kaunsa material dikhana chahiye:
 * school uploads ('school' / 'institution' ya schoolId/institutionId) sirf usi
 * school ko, global ('global' / 'all') sabko.
 */
export const visibleLibraryItems = (
  items: ResourceItem[],
  u: LibraryViewer,
): ResourceItem[] => {
  const mySchool = (u.institutionId || '').trim();
  return items.filter((item) => {
    const itemSchool = (item.schoolId || item.institutionId || '').trim();
    const isSchoolScoped =
      item.audience === 'school' ||
      item.audience === 'institution' ||
      (Boolean(itemSchool) && item.audience !== 'global' && item.audience !== 'all');
    if (!isSchoolScoped) return true; // global
    if (u.id && item.authorId && item.authorId === u.id) return true; // own upload
    if (!mySchool) return false; // independent → school ka material nahi
    return itemSchool === mySchool;
  });
};

/** Class ke hisaab se item filter (bina classLevel wale rows hamesha dikhen). */
export const itemsForClass = (
  items: ResourceItem[],
  classLevel: number,
): ResourceItem[] =>
  items.filter((item) => {
    if (!item.classLevel) return false;
    const n = parseInt(String(item.classLevel).replace(/\D/g, ''), 10);
    return n === classLevel;
  });

export type LibraryChapter = { no: number; title: string };

/**
 * Chapter list = NCERT ke chapters (syllabus order) + jo chapter teacher ne
 * upload ke waqt likha ho. Dono mila kar ek hi select bar deta hai.
 */
export const libraryChaptersFor = (
  items: ResourceItem[],
  classLevel: number,
  subject: string,
): LibraryChapter[] => {
  const out: LibraryChapter[] = [];
  const seen = new Set<string>();
  for (const ref of ncertChaptersFor(classLevel, subject)) {
    const key = ref.title.trim().toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ no: ref.globalNo, title: ref.title });
  }
  let next = (out[out.length - 1]?.no || 0) + 1;
  for (const item of items) {
    const title = (item.chapter || '').trim();
    if (!title) continue;
    const key = title.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    const n = item.chapterNumber && item.chapterNumber > 0 ? item.chapterNumber : next;
    out.push({ no: n, title });
    if (n >= next) next = n + 1;
  }
  return out.sort((a, b) => a.no - b.no);
};

export const LIBRARY_SHELVES = [
  'All',
  'Books',
  'Guides',
  'Notes',
  'Concept Maps',
  'Formula Sheets',
  'Practice',
  'Revision Papers',
] as const;
export type LibraryShelf = (typeof LIBRARY_SHELVES)[number];

/** Shelf → contentType mapping (Study page wali categories hi yahan). */
export const itemMatchesShelf = (item: ResourceItem, shelf: LibraryShelf): boolean => {
  switch (shelf) {
    case 'All':
      return true;
    case 'Books':
      return item.contentType === 'Book' || item.contentType === 'Course';
    case 'Guides':
      return item.contentType === 'Guide';
    case 'Notes':
      return item.contentType === 'Notes';
    case 'Concept Maps':
      return item.contentType === 'Concept Map';
    case 'Formula Sheets':
      return item.contentType === 'Formula Sheet';
    case 'Practice':
      return item.contentType === 'Practice Set' || item.contentType === 'Test Series';
    case 'Revision Papers':
      return item.contentType === 'Revision Paper';
    default:
      return true;
  }
};
