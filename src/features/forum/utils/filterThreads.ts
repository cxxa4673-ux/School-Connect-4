import { sortThreads, type ForumSort } from '../../../lib/studyKit';
import type { ForumThread } from '../../../types';

export function filterAndSortForumThreads(
  threads: readonly ForumThread[],
  selectedCategory: ForumThread['category'] | 'All',
  rawSearchQuery: string,
  sortMode: ForumSort,
  viewerUserId: string,
): ForumThread[] {
  const normalizedQuery = rawSearchQuery.trim().toLowerCase();

  const matchingThreads = threads.filter((thread) => {
    if (selectedCategory !== 'All' && thread.category !== selectedCategory) return false;
    if (!normalizedQuery) return true;

    return (
      thread.title.toLowerCase().includes(normalizedQuery) ||
      thread.body.toLowerCase().includes(normalizedQuery) ||
      thread.authorName.toLowerCase().includes(normalizedQuery) ||
      thread.tags.some((tag) => tag.toLowerCase().includes(normalizedQuery)) ||
      (thread.replies || []).some((reply) =>
        reply.text.toLowerCase().includes(normalizedQuery),
      )
    );
  });

  return sortThreads(matchingThreads, sortMode, viewerUserId);
}

export function countThreadsByCategory(
  threads: readonly ForumThread[],
): Record<string, number> {
  const categoryTotals: Record<string, number> = {};
  for (const thread of threads) {
    categoryTotals[thread.category] = (categoryTotals[thread.category] || 0) + 1;
  }
  return categoryTotals;
}
