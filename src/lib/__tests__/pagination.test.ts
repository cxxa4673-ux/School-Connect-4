import { describe, expect, it } from 'vitest';
import { clampPage, pageRangeLabel, pageWindow, totalPagesFor } from '../pagination';

describe('pageWindow', () => {
  it('lists every page when there are few', () => {
    expect(pageWindow(2, 5)).toEqual([0, 1, 2, 3, 4]);
    expect(pageWindow(0, 1)).toEqual([0]);
    expect(pageWindow(0, 0)).toEqual([]);
  });
  it('keeps first/last and a gap on either side of the window', () => {
    expect(pageWindow(5, 10)).toEqual([0, 'gap', 4, 5, 6, 'gap', 9]);
  });
  it('does not shrink the window at the edges', () => {
    expect(pageWindow(0, 10)).toEqual([0, 1, 2, 3, 'gap', 9]);
    expect(pageWindow(9, 10)).toEqual([0, 'gap', 6, 7, 8, 9]);
  });
  it('replaces a one-page gap with the page itself', () => {
    expect(pageWindow(3, 10)).toEqual([0, 1, 2, 3, 4, 'gap', 9]);
  });
  it('clamps an out-of-range page', () => {
    expect(pageWindow(50, 10)).toEqual([0, 'gap', 6, 7, 8, 9]);
    expect(pageWindow(-3, 10)).toEqual([0, 1, 2, 3, 'gap', 9]);
  });
});

describe('page maths', () => {
  it('computes totals and clamps', () => {
    expect(totalPagesFor(0, 25)).toBe(0);
    expect(totalPagesFor(25, 25)).toBe(1);
    expect(totalPagesFor(26, 25)).toBe(2);
    expect(clampPage(7, 3)).toBe(2);
    expect(clampPage(-1, 3)).toBe(0);
    expect(clampPage(2, 0)).toBe(0);
  });
  it('labels the visible range', () => {
    expect(pageRangeLabel(0, 25, 1034)).toBe('1–25 of 1,034');
    expect(pageRangeLabel(41, 25, 1034)).toBe('1,026–1,034 of 1,034');
    expect(pageRangeLabel(0, 25, 0)).toBe('0');
  });
});
