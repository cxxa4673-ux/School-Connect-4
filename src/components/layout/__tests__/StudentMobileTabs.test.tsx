/** @vitest-environment jsdom */
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { UserProfile } from '../../../types';

const state = vi.hoisted(() => ({ currentView: 'dashboard', currentUser: {} as UserProfile, setCurrentView: vi.fn(), isAIAssistantOpen: false, setIsAIAssistantOpen: vi.fn() }));
vi.mock('../../../context/AppContext', () => ({ useApp: () => state }));
import { StudentMobileTabs } from '../StudentMobileTabs';

const user: UserProfile = { id: 's1', name: 'Student', email: 's@example.com', role: 'student', accountType: 'independent', schoolConnectId: 'SC-STU-1', avatar: '', createdAt: '2026-01-01' };
afterEach(cleanup);
beforeEach(() => { state.currentUser = { ...user }; state.currentView = 'dashboard'; state.isAIAssistantOpen = false; vi.clearAllMocks(); });

describe('student mobile tabs', () => {
  it('uses the real navigation and assistant actions', () => {
    render(<StudentMobileTabs />);
    expect(screen.getByRole('button', { name: 'Home' }).getAttribute('aria-current')).toBe('page');
    fireEvent.click(screen.getByRole('button', { name: 'Practice' }));
    expect(state.setCurrentView).toHaveBeenCalledWith('pyq');
    fireEvent.click(screen.getByRole('button', { name: 'Library' }));
    expect(state.setCurrentView).toHaveBeenCalledWith('ncert');
    fireEvent.click(screen.getByRole('button', { name: 'Messages' }));
    expect(state.setCurrentView).toHaveBeenCalledWith('doubt-chat');
    fireEvent.click(screen.getByRole('button', { name: 'AI Mentor' }));
    expect(state.setIsAIAssistantOpen).toHaveBeenCalledWith(true);
  });
  it('routes the AI tab to AI tools where the assistant is not mounted', () => {
    state.currentView = 'doubt-chat';
    render(<StudentMobileTabs />);
    fireEvent.click(screen.getByRole('button', { name: 'AI Mentor' }));
    expect(state.setCurrentView).toHaveBeenCalledWith('ai-tools');
    expect(state.setIsAIAssistantOpen).not.toHaveBeenCalled();
  });
  it('routes school-only students to syllabus rather than forbidden PYQs', () => {
    state.currentUser = { ...user, accountType: 'institution', standardClass: 'Class 8' };
    state.currentView = 'syllabus';
    render(<StudentMobileTabs />);
    fireEvent.click(screen.getByRole('button', { name: 'Practice' }));
    expect(state.setCurrentView).toHaveBeenCalledWith('syllabus');
    expect(screen.getByRole('button', { name: 'Practice' }).getAttribute('aria-current')).toBe('page');
  });
  it('does not render for other roles or in a test session', () => {
    state.currentUser = { ...user, role: 'parent' };
    const { rerender, container } = render(<StudentMobileTabs />);
    expect(container.firstChild).toBeNull();
    state.currentUser = user; state.currentView = 'cbt-engine'; rerender(<StudentMobileTabs />);
    expect(container.firstChild).toBeNull();
  });
});
