import type { MindChapter } from '../components/mindmap/types';

/**
 * Paged loading for the 142-chapter mind-map dataset.
 *
 * The library used to import the whole ~21MB `jee-chapters.json` on tab
 * open, even though the first page shows only 10 chapters. Now:
 *  - `loadChapterIndex()` fetches a ~120KB index (id/num/part/title/subtitle,
 *    first-branch title, node count, flashcard-deck node ids) — enough to
 *    render, filter, search and paginate the chapter lists instantly.
 *  - `loadChapterChunk(page)` fetches one page of FULL chapter data
 *    (~2MB) on demand — the current page's chapters, and whichever chapter
 *    the user opens.
 *
 * Files are generated from the master `jee-chapters.json` by
 * `scripts/generate-chapter-pages.ts` (10 chapters per chunk, same order).
 */
export interface ChapterIndexEntry {
  id: string;
  num: string;
  part: number;
  title: string;
  subtitle?: string;
  firstBranchTitle: string;
  nodeCount: number;
  deckIds: string[];
}

const CHUNK_LOADERS: Array<() => Promise<unknown>> = [
  () => import('./jee-chapters-pages/page-01.json'),
  () => import('./jee-chapters-pages/page-02.json'),
  () => import('./jee-chapters-pages/page-03.json'),
  () => import('./jee-chapters-pages/page-04.json'),
  () => import('./jee-chapters-pages/page-05.json'),
  () => import('./jee-chapters-pages/page-06.json'),
  () => import('./jee-chapters-pages/page-07.json'),
  () => import('./jee-chapters-pages/page-08.json'),
  () => import('./jee-chapters-pages/page-09.json'),
  () => import('./jee-chapters-pages/page-10.json'),
  () => import('./jee-chapters-pages/page-11.json'),
  () => import('./jee-chapters-pages/page-12.json'),
  () => import('./jee-chapters-pages/page-13.json'),
  () => import('./jee-chapters-pages/page-14.json'),
  () => import('./jee-chapters-pages/page-15.json'),
];

/** Total number of chapter chunks (142 chapters / 10 per chunk). */
export const CHAPTER_PAGE_COUNT = CHUNK_LOADERS.length;

/** Lightweight metadata for every chapter (library lists, search, counts). */
export async function loadChapterIndex(): Promise<ChapterIndexEntry[]> {
  const mod = (await import('./jee-chapters-index.json')) as { default: ChapterIndexEntry[] };
  return Array.isArray(mod.default) ? mod.default : [];
}

/** Full chapter objects for one 1-based page chunk. */
export async function loadChapterChunk(page: number): Promise<MindChapter[]> {
  const loader = CHUNK_LOADERS[page - 1];
  if (!loader) return [];
  const mod = (await loader()) as { default: MindChapter[] };
  return Array.isArray(mod.default) ? mod.default : [];
}
