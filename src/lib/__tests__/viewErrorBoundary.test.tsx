/**
 * The contained screen boundary.
 *
 * The global boundary answers a crash with a full-page "Something went wrong"
 * and takes the sidebar, the demo strip and every other screen with it. For the
 * demo that was fatal: one bad screen (the demo read the wrong row shape) threw
 * the visitor out of the school, and the only way back was clearing storage.
 *
 * These tests pin the replacement contract:
 *   1. the failing screen is named, and the shell is not asked to die;
 *   2. the demo escape hatch ("Exit demo") is offered while a lens is active;
 *   3. navigating to another screen clears the failure instead of sticking.
 *
 * @vitest-environment jsdom
 */
import React from 'react';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';

const state = vi.hoisted(() => ({
  setCurrentView: vi.fn(),
  exitDemoLens: vi.fn(),
}));

vi.mock('../../context/AppContext', () => ({
  useApp: () => ({
    currentUser: { id: 'demo_x', role: 'teacher' },
    demo: { activeLens: 'teacher' },
    setCurrentView: state.setCurrentView,
    exitDemoLens: state.exitDemoLens,
  }),
}));

import { ViewErrorBoundary } from '../../components/layout/ViewErrorBoundary';

function Boom(): React.ReactElement {
  throw new Error('duration_minutes is not defined');
}

beforeEach(() => {
  cleanup();
  state.setCurrentView.mockReset();
  state.exitDemoLens.mockReset();
  // React logs the caught error; keep the test output readable.
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
});

describe('ViewErrorBoundary', () => {
  it('contains the failure, names the screen, and keeps the app alive', () => {
    render(
      <ViewErrorBoundary view="teacher-create-test">
        <Boom />
      </ViewErrorBoundary>
    );

    expect(screen.getByTestId('view-error')).toBeTruthy();
    expect(document.body.textContent).toMatch(/teacher create test/i);
    // The global boundary's copy would be a failure in every sweep in this repo.
    expect(document.body.textContent).not.toMatch(/Something went wrong/i);
    // The escape hatches a stuck visitor needs.
    expect(screen.getByRole('button', { name: /try this screen again/i })).toBeTruthy();
    expect(screen.getByRole('button', { name: /go to my dashboard/i })).toBeTruthy();
    expect(screen.getByRole('button', { name: /exit demo/i })).toBeTruthy();
  });

  it('offers the way home and the way out of the demo', () => {
    render(
      <ViewErrorBoundary view="teacher-portal">
        <Boom />
      </ViewErrorBoundary>
    );
    fireEvent.click(screen.getByRole('button', { name: /go to my dashboard/i }));
    expect(state.setCurrentView).toHaveBeenCalledWith('teacher-portal');
    fireEvent.click(screen.getByRole('button', { name: /exit demo/i }));
    expect(state.exitDemoLens).toHaveBeenCalledTimes(1);
  });

  it('clears the failure when the visitor opens another screen', () => {
    const { rerender } = render(
      <ViewErrorBoundary view="teacher-portal">
        <Boom />
      </ViewErrorBoundary>
    );
    expect(screen.getByTestId('view-error')).toBeTruthy();

    rerender(
      <ViewErrorBoundary view="dashboard">
        <div>another screen</div>
      </ViewErrorBoundary>
    );
    expect(screen.queryByTestId('view-error')).toBeNull();
    expect(screen.getByText('another screen')).toBeTruthy();
  });
});
