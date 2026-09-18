/** @vitest-environment jsdom */
import React from 'react';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

const updateUserProfile = vi.fn();

vi.mock('../../context/AppContext', () => ({
  useApp: () => ({
    marketplaceItems: [],
    currentUser: {
      id: 'real-student',
      name: 'Real Student',
      email: 'student@example.test',
      role: 'student',
      accountType: 'independent',
      schoolConnectId: 'SC-STU-9000',
      avatar: '',
      purchasedItems: [],
      createdAt: '2026-09-01T00:00:00.000Z',
    },
    updateUserProfile,
  }),
}));
vi.mock('../../lib/analytics', () => ({ trackEvent: vi.fn() }));

import { StudentMarketplaceView } from '../../components/marketplace/StudentMarketplaceView';

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('Study Repository', () => {
  it('searches topic-level bundled content for a real account and opens the guide', () => {
    render(<StudentMarketplaceView />);
    expect(screen.getByText('Study Repository')).toBeTruthy();

    fireEvent.change(screen.getByLabelText('Search Study Repository topics'), {
      target: { value: 'total internal reflection' },
    });
    expect(screen.getByText('Ray Optics: NCERT-to-JEE Study Guide')).toBeTruthy();
    expect(screen.queryByText('Definite Integration Strategy Guide')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Open Ray Optics: NCERT-to-JEE Study Guide' }));
    const dialog = screen.getByRole('dialog', { name: /Ray Optics: NCERT-to-JEE Study Guide/i });
    expect(within(dialog).getByText('Start with the sign convention')).toBeTruthy();
    expect(within(dialog).getByText(/Critical angle is defined only/i)).toBeTruthy();
  });

  it('offers Guides and Concept Maps as working collections', () => {
    render(<StudentMarketplaceView />);

    fireEvent.click(screen.getByRole('button', { name: 'Concept Maps' }));
    expect(screen.getByText('Organic Chemistry Functional-Group Concept Map')).toBeTruthy();
    expect(screen.getByText('Human Physiology Systems Concept Map')).toBeTruthy();
    expect(screen.queryByText('Ray Optics: NCERT-to-JEE Study Guide')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Guides' }));
    expect(screen.getByText('Ray Optics: NCERT-to-JEE Study Guide')).toBeTruthy();
    expect(screen.getByText('Organic Chemistry Reaction-Mechanism Guide')).toBeTruthy();
  });

  it('combines subject and Notes filters', () => {
    render(<StudentMarketplaceView />);
    fireEvent.click(screen.getByRole('button', { name: 'Notes' }));
    fireEvent.click(screen.getByRole('button', { name: 'Biology' }));

    expect(screen.getByText('Molecular Basis of Inheritance — NCERT Notes')).toBeTruthy();
    expect(screen.queryByText('Electrostatics Core Notes and Formula Links')).toBeNull();
  });
});
