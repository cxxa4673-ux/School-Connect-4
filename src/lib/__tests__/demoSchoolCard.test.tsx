/**
 * @vitest-environment jsdom
 */
import React from 'react';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';

/**
 * The demo card is the ONLY place a visitor can load or remove a school, so the
 * tests are about the two things that go wrong with such a button:
 *
 *   1. it appears for an account the server never allowed,
 *   2. it claims a success the server did not report.
 */

const state = vi.hoisted(() => ({
  demo: {
    canUseDemo: true,
    dataset: null as null | { id: string; schoolName: string; counts: Record<string, number>; failures: unknown[] },
    migrationMissing: false,
    activeLens: null as null | 'admin' | 'teacher' | 'student' | 'parent',
    loading: false,
    error: '',
    ownerId: 'owner-1',
  },
  loadDemoSchool: vi.fn(),
  removeDemoSchool: vi.fn(),
  switchDemoLens: vi.fn(),
  exitDemoLens: vi.fn(),
}));

vi.mock('../../context/AppContext', () => ({
  useApp: () => ({ ...state }),
}));

import { DemoSchoolCard } from '../../components/demo/DemoSchoolCard';

beforeEach(() => {
  cleanup();
  state.demo = {
    canUseDemo: true,
    dataset: null,
    migrationMissing: false,
    activeLens: null,
    loading: false,
    error: '',
    ownerId: 'owner-1',
  };
  state.loadDemoSchool.mockReset().mockResolvedValue({ ok: true });
  state.removeDemoSchool.mockReset().mockResolvedValue({ ok: true });
  state.switchDemoLens.mockReset().mockResolvedValue({ ok: true });
  state.exitDemoLens.mockReset();
});

describe('DemoSchoolCard', () => {
  it('renders nothing for an account without demo access', () => {
    state.demo.canUseDemo = false;
    const { container } = render(<DemoSchoolCard />);
    expect(container.innerHTML).toBe('');
  });

  it('offers one button to build the school', () => {
    render(<DemoSchoolCard />);
    expect(screen.getByRole('button', { name: /load demo school/i })).toBeTruthy();
    // Nothing is claimed before the data exists.
    expect(screen.queryByText(/students/i)).not.toBeTruthy();
  });

  it('loads the school and says what happened', async () => {
    render(<DemoSchoolCard />);
    fireEvent.click(screen.getByRole('button', { name: /load demo school/i }));
    await waitFor(() => expect(state.loadDemoSchool).toHaveBeenCalledTimes(1));
    expect(await screen.findByText(/demo school ready/i)).toBeTruthy();
  });

  it('shows the failure the server reported, not a fake success', async () => {
    state.loadDemoSchool.mockResolvedValue({ ok: false, message: 'This account does not have demo access.' });
    render(<DemoSchoolCard />);
    fireEvent.click(screen.getByRole('button', { name: /load demo school/i }));
    expect(await screen.findByText(/does not have demo access/i)).toBeTruthy();
  });

  it('never asks the visitor to run SQL for a demo that cannot touch a database', () => {
    // The demo is built in the browser, so there is no migration it could be
    // waiting for. If this flag ever comes back true, saying nothing is still
    // better than sending a visitor into the Supabase SQL editor.
    state.demo.migrationMissing = true;
    render(<DemoSchoolCard />);
    expect(screen.queryByText(/20261023120000_demo_school/)).toBeNull();
    expect(screen.getByRole('button', { name: /load demo school/i })).toBeTruthy();
  });

  it('lists the four lenses once a school exists, and marks the active one', () => {
    state.demo.dataset = { id: 'demo_1', schoolName: 'Sunrise Public School (Demo)', counts: { students: 195 }, failures: [] };
    state.demo.activeLens = 'teacher';
    render(<DemoSchoolCard />);

    expect(screen.getByText('Sunrise Public School (Demo)')).toBeTruthy();
    expect(screen.getByText('195')).toBeTruthy();

    const teacher = screen.getByRole('button', { name: /teacher/i });
    expect(teacher.getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByRole('button', { name: /student/i }).getAttribute('aria-pressed')).toBe('false');
  });

  it('switches lens through the context, never by itself', async () => {
    state.demo.dataset = { id: 'demo_1', schoolName: 'Demo', counts: {}, failures: [] };
    render(<DemoSchoolCard />);
    fireEvent.click(screen.getByRole('button', { name: /parent/i }));
    await waitFor(() => expect(state.switchDemoLens).toHaveBeenCalledWith('parent'));
  });

  it('removes the demo through the server, and says so', async () => {
    state.demo.dataset = { id: 'demo_1', schoolName: 'Demo', counts: {}, failures: [] };
    render(<DemoSchoolCard />);
    fireEvent.click(screen.getByRole('button', { name: /^remove$/i }));
    await waitFor(() => expect(state.removeDemoSchool).toHaveBeenCalledTimes(1));
    expect(await screen.findByText(/demo school removed/i)).toBeTruthy();
  });
});
