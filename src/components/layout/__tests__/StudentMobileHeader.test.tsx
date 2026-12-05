/** @vitest-environment jsdom */
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { StudentMobileHeader } from '../StudentMobileHeader';

const state = vi.hoisted(() => ({ currentUser: { role: 'student', name: 'Asha', avatar: '' }, currentView: 'syllabus', toggleSidebar: vi.fn(), setIsProfileModalOpen: vi.fn() }));
const theme = vi.hoisted(() => ({ theme: 'light', toggleTheme: vi.fn() }));
vi.mock('../../../context/AppContext', () => ({ useApp: () => state }));
vi.mock('../../../context/ThemeContext', () => ({ useOptionalTheme: () => theme }));
afterEach(() => { cleanup(); vi.clearAllMocks(); state.currentUser.role = 'student'; state.currentView = 'syllabus'; });
describe('student mobile header', () => {
  it('uses the real navigation, theme, and profile actions', () => {
    render(<StudentMobileHeader />);
    expect(screen.getByText('Syllabus Tracker')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Open student menu' }));
    fireEvent.click(screen.getByRole('button', { name: 'Open student account' }));
    fireEvent.click(screen.getByRole('button', { name: 'Use dark appearance' }));
    expect(state.toggleSidebar).toHaveBeenCalledOnce();
    expect(state.setIsProfileModalOpen).toHaveBeenCalledWith(true);
    expect(theme.toggleTheme).toHaveBeenCalledOnce();
  });
  it('does not render for other roles or in the live exam', () => {
    state.currentUser.role = 'parent';
    const { rerender, container } = render(<StudentMobileHeader />);
    expect(container.firstChild).toBeNull();
    state.currentUser.role = 'student'; state.currentView = 'cbt-engine';
    rerender(<StudentMobileHeader />);
    expect(container.firstChild).toBeNull();
  });
});
