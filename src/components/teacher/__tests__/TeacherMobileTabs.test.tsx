/**
 * @vitest-environment jsdom
 */
import React from 'react';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, fireEvent, cleanup } from '@testing-library/react';

vi.mock('../../teacher/TeacherPortalShell', async () => {
  const actual = await vi.importActual<typeof import('../../teacher/TeacherPortalShell')>(
    '../../teacher/TeacherPortalShell',
  );
  return { TeacherGlyph: actual.TeacherGlyph };
});

import { TeacherMobileTabs } from '../TeacherMobileTabs';

/**
 * The faculty desk had no phone tab bar at all (every other role had one), so
 * these tests pin the two things that broke before: which destination a tap
 * actually opens, and whether the current tab is announced rather than only
 * coloured.
 */
describe('TeacherMobileTabs — faculty desk ka phone bar', () => {
  beforeEach(() => cleanup());

  it('paanch core destinations ek tap par deta hai', () => {
    const onSelect = vi.fn();
    render(<TeacherMobileTabs activeTab="overview" activeView={null} onSelect={onSelect} />);
    for (const [id, tab] of [
      ['gb-mobile-tab-overview', 'overview'],
      ['gb-mobile-tab-batches', 'batches'],
      ['gb-mobile-tab-create-test', 'create-test'],
      ['gb-mobile-tab-library', 'library'],
      ['gb-mobile-tab-store', 'store'],
    ] as const) {
      fireEvent.click(document.getElementById(id)!);
      expect(onSelect).toHaveBeenLastCalledWith(tab);
    }
    expect(onSelect).toHaveBeenCalledTimes(5);
  });

  it('current desk tab aria-current se announce hota hai, sirf colour se nahi', () => {
    render(<TeacherMobileTabs activeTab="batches" activeView={null} onSelect={vi.fn()} />);
    expect(document.getElementById('gb-mobile-tab-batches')!.getAttribute('aria-current')).toBe('page');
    for (const id of ['gb-mobile-tab-overview', 'gb-mobile-tab-create-test']) {
      expect(document.getElementById(id)!.getAttribute('aria-current')).toBeNull();
    }
  });

  it('embedded view khula ho to Library/Store highlight hote hain, desk tab nahi', () => {
    render(<TeacherMobileTabs activeTab="overview" activeView="ncert" onSelect={vi.fn()} />);
    expect(document.getElementById('gb-mobile-tab-library')!.getAttribute('aria-current')).toBe('page');
    expect(document.getElementById('gb-mobile-tab-overview')!.getAttribute('aria-current')).toBeNull();

    cleanup();
    render(<TeacherMobileTabs activeTab="overview" activeView="book-store" onSelect={vi.fn()} />);
    expect(document.getElementById('gb-mobile-tab-store')!.getAttribute('aria-current')).toBe('page');
  });

  it('seller panel bhi Store tab ke andar ginti hai (wahi ghar hai)', () => {
    render(<TeacherMobileTabs activeTab="overview" activeView="seller-panel" onSelect={vi.fn()} />);
    expect(document.getElementById('gb-mobile-tab-store')!.getAttribute('aria-current')).toBe('page');
  });

  it('poora bar ek named navigation landmark hai', () => {
    render(<TeacherMobileTabs activeTab="overview" activeView={null} onSelect={vi.fn()} />);
    const nav = document.querySelector('nav.gb-mobile-tabs');
    expect(nav).toBeTruthy();
    expect(nav!.getAttribute('aria-label')).toContain('Faculty desk');
  });
});
