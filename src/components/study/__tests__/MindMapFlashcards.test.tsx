/** @vitest-environment jsdom */
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { isViewAllowedForRole } from '../../../lib/viewRoute';

const setCurrentView = vi.hoisted(() => vi.fn());
vi.mock('../../../context/AppContext', () => ({ useApp: () => ({ currentUser: { name: 'Aarav Sharma', role: 'student' }, setCurrentView }) }));
import { MindMapFlashcards } from '../MindMapFlashcards';

afterEach(() => { cleanup(); setCurrentView.mockClear(); });
describe('Mind Map & Flashcards design', () => {
  it('shows the example overview and filters maps and decks together', () => {
    render(<MindMapFlashcards />);
    expect(screen.getByText(/Example overview/)).toBeTruthy();
    expect(screen.getByText('77')).toBeTruthy();
    expect(screen.getByText('43')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Chemistry' }));
    expect(screen.getAllByText('Chemical Bonding')).toHaveLength(2);
    expect(screen.queryByRole('button', { name: /Open mind map workspace for Waves/ })).toBeNull();
    fireEvent.change(screen.getByRole('textbox', { name: 'Search mind maps and decks' }), { target: { value: 'not found' } });
    expect(screen.getByText(/No mind maps match/)).toBeTruthy();
    fireEvent.click(screen.getAllByRole('button', { name: /View All/ })[0]);
    expect(screen.getByRole('button', { name: /Open mind map workspace for Waves/ })).toBeTruthy();
  });
  it('keeps the existing workspace reachable and restricts the new view to students', () => {
    render(<MindMapFlashcards />);
    fireEvent.click(screen.getByRole('button', { name: /Create New Mind Map/ }));
    expect(setCurrentView).toHaveBeenCalledWith('mind-maps');
    expect(isViewAllowedForRole('mind-map-flashcards', 'student')).toBe(true);
    expect(isViewAllowedForRole('mind-map-flashcards', 'teacher')).toBe(false);
  });
});
