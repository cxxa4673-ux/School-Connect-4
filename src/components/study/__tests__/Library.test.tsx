/** @vitest-environment jsdom */
import React from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PreparationProvider } from '../../../context/PreparationContext';
import { Library } from '../Library';
import type { ResourceItem } from '../../../types';

const state = vi.hoisted(() => ({
  currentUser: {
    id: 'student-a',
    name: 'A',
    role: 'student',
    standardClass: 'Class 12',
    institutionId: '',
  },
  marketplaceItems: [] as ResourceItem[],
  ncertResources: [],
  triggerAIQuickPrompt: vi.fn(),
  launchAIFormulaSheet: vi.fn(),
}));

vi.mock('../../../context/AppContext', () => ({ useApp: () => state }));
vi.mock('../../../lib/config', () => ({
  getStorageMode: () => 'local',
  serverDataPlaneAvailable: () => false,
}));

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

const mount = () =>
  render(
    <PreparationProvider>
      <Library />
    </PreparationProvider>,
  );

describe('Library page', () => {
  beforeEach(() => {
    state.currentUser = {
      id: 'student-a',
      name: 'A',
      role: 'student',
      standardClass: 'Class 12',
      institutionId: '',
    };
    state.marketplaceItems = [
      item({
        id: 'own',
        title: 'Ray Optics Practice Set',
        contentType: 'Practice Set',
        subject: 'Physics',
        classLevel: 'Class 12',
        chapter: 'Ray Optics and Optical Instruments',
        audience: 'global',
      }),
      item({
        id: 'other-class',
        title: 'Class 11 Notes',
        subject: 'Physics',
        classLevel: 'Class 11',
        audience: 'global',
      }),
      item({
        id: 'other-school',
        title: 'Private school paper',
        subject: 'Physics',
        classLevel: 'Class 12',
        schoolId: 'sch-9',
        audience: 'school',
      }),
    ];
  });
  afterEach(cleanup);

  it('do sections: NCERT Hub aur School Library', () => {
    mount();
    expect(screen.getByText('Library')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'NCERT Hub' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'School Library' })).toBeTruthy();
  });

  it('School Library: class → subject → chapter → material dikhta hai', () => {
    mount();
    fireEvent.click(screen.getByRole('button', { name: 'School Library' }));
    // apni class ka material hi (Class 11 wala nahi)
    expect(screen.queryByText('Class 11 Notes')).toBeNull();
    expect(screen.getByText('Ray Optics Practice Set')).toBeTruthy();

    // subject badlo → Physics ka material gayab
    fireEvent.click(screen.getByRole('button', { name: 'Chemistry' }));
    expect(screen.queryByText('Ray Optics Practice Set')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Physics' }));

    // chapter choose karke detail kholo
    fireEvent.change(screen.getByRole('combobox'), {
      target: { value: 'Ray Optics and Optical Instruments' },
    });
    fireEvent.click(screen.getByText('Ray Optics Practice Set'));
    // detail sheet khul gaya (title card + sheet dono me hota hai)
    expect(screen.getByRole('button', { name: 'Band karo' })).toBeTruthy();
  });

  it('independent student ko dusre school ka private paper nahi dikhta', () => {
    mount();
    fireEvent.click(screen.getByRole('button', { name: 'School Library' }));
    expect(screen.queryByText('Private school paper')).toBeNull();
  });

  it('apne school se juda student ko apne school ka paper dikhta hai', () => {
    state.currentUser = { ...state.currentUser, institutionId: 'sch-9' };
    mount();
    fireEvent.click(screen.getByRole('button', { name: 'School Library' }));
    expect(screen.getByText('Private school paper')).toBeTruthy();
  });

  it('shelves wahi hain jo Study Repository me: Practice / Notes', () => {
    mount();
    fireEvent.click(screen.getByRole('button', { name: 'School Library' }));
    fireEvent.click(screen.getByRole('button', { name: /^Notes/ }));
    expect(screen.queryByText('Ray Optics Practice Set')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /^Practice/ }));
    expect(screen.getByText('Ray Optics Practice Set')).toBeTruthy();
  });
});
