import { useEffect, useState } from 'react';
import { SEARCH_DEBOUNCE_MS } from '../../constants/timeouts';

export function useDebouncedValue<T>(value: T, delayMs: number = SEARCH_DEBOUNCE_MS): T {
  const [debouncedValue, setDebouncedValue] = useState<T>(value);

  useEffect(() => {
    // Clearing a search box should snap back immediately instead of lagging 250ms.
    if (value === '' || delayMs <= 0) {
      setDebouncedValue(value);
      return undefined;
    }

    const timerId = globalThis.setTimeout(() => {
      setDebouncedValue(value);
    }, delayMs);

    return () => globalThis.clearTimeout(timerId);
  }, [value, delayMs]);

  return debouncedValue;
}
