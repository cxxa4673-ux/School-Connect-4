// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { useClientPage } from '../useClientPage';

describe('useClientPage', () => {
  const items = Array.from({ length: 45 }, (_, i) => i);

  it('slices the list and clamps when it shrinks', () => {
    const { result, rerender } = renderHook(({ list }) => useClientPage(list, 20, 'k'), { initialProps: { list: items } });
    expect(result.current.visible).toHaveLength(20);
    expect(result.current.totalPages).toBe(3);
    act(() => result.current.setPage(2));
    expect(result.current.visible).toEqual([40, 41, 42, 43, 44]);
    rerender({ list: items.slice(0, 5) });
    expect(result.current.page).toBe(0);
    expect(result.current.visible).toEqual([0, 1, 2, 3, 4]);
  });

  it('resets to the first page when the filter key changes', () => {
    const { result, rerender } = renderHook(({ key }) => useClientPage(items, 10, key), { initialProps: { key: 'a' } });
    act(() => result.current.setPage(3));
    expect(result.current.page).toBe(3);
    rerender({ key: 'b' });
    expect(result.current.page).toBe(0);
  });
});
