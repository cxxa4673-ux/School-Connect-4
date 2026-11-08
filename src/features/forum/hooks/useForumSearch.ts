import { SEARCH_DEBOUNCE_MS } from '../../../constants/timeouts';
import { useDebouncedValue } from '../../../shared/hooks/useDebouncedValue';

// Debounced because filtering scans every thread body, tag list, and nested
// reply array on each keystroke — noticeable once a batch crosses ~300 doubts.
export function useForumSearch(searchInput: string): string {
  return useDebouncedValue(searchInput, SEARCH_DEBOUNCE_MS);
}
