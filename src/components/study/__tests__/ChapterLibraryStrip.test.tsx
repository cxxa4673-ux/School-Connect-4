/** @vitest-environment jsdom */
import React from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ChapterLibraryStrip } from '../ChapterLibraryStrip';
import { setLibraryFocus, takeLibraryFocus } from '../../../lib/libraryFocus';
import type { ResourceItem } from '../../../types';

const state = vi.hoisted(() => ({
  currentUser: {
    id: 's1',
    name: 'Student',
    role: 'student',
    standardClass: 'Class 12',
    institutionId: 'sch-1',
  },
  marketplaceItems: [] as ResourceItem[],
  setCurrentView: vi.fn(),
}));

vi.mock('../../../context/AppContext', () => ({ useApp: () => state }));

const item = (patch: Partial<ResourceItem>): ResourceItem => ({
  id: patch.id || 'x',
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

describe('Chapter Library strip (PYQ chapter page)', () => {
  beforeEach(() => {
    sessionStorage.clear();
    state.setCurrentView = vi.fn();
    state.marketplaceItems = [
      item({
        id: 'mine',
        title: 'Ray Optics Practice Set',
        contentType: 'Practice Set',
        subject: 'Physics',
        classLevel: 'Class 12',
        chapter: 'Ray Optics and Optical Instruments',
        audience: 'global',
      }),
    ];
  });
  afterEach(cleanup);

  it('us chapter ka Library material dikhta hai', () => {
    render(
      <ChapterLibraryStrip
        subject="Physics"
        chapter="Ray Optics and Optical Instruments"
      />,
    );
    expect(screen.getByText('Ray Optics Practice Set')).toBeTruthy();
  });

  it('dusre chapter ka material nahi dikhta (aur khali hone par strip hi nahi)', () => {
    render(<ChapterLibraryStrip subject="Physics" chapter="Semiconductor Electronics" />);
    expect(screen.queryByText('Ray Optics Practice Set')).toBeNull();
    expect(screen.queryByText('Library material')).toBeNull();
  });

  it('"Library me kholo" usi chapter par Library kholta hai', () => {
    render(
      <ChapterLibraryStrip
        subject="Physics"
        chapter="Ray Optics and Optical Instruments"
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: /Library me kholo/ }));
    expect(state.setCurrentView).toHaveBeenCalledWith('ncert');
    expect(takeLibraryFocus()).toEqual({
      classLevel: 12,
      subject: 'Physics',
      chapter: 'Ray Optics and Optical Instruments',
    });
  });

  it('dusre school ka private material strip me bhi nahi dikhta', () => {
    state.marketplaceItems = [
      item({
        id: 'other',
        title: 'Private paper',
        subject: 'Physics',
        classLevel: 'Class 12',
        chapter: 'Ray Optics and Optical Instruments',
        schoolId: 'sch-9',
        audience: 'school',
      }),
    ];
    render(
      <ChapterLibraryStrip
        subject="Physics"
        chapter="Ray Optics and Optical Instruments"
      />,
    );
    expect(screen.queryByText('Private paper')).toBeNull();
  });
});

describe('Library focus hand-off', () => {
  it('ek baar padhne ke baad clear ho jata hai', () => {
    sessionStorage.clear();
    setLibraryFocus({ classLevel: 11, subject: 'Chemistry', chapter: 'Some p-Block' });
    expect(takeLibraryFocus()?.chapter).toBe('Some p-Block');
    expect(takeLibraryFocus()).toBeNull();
  });
});
