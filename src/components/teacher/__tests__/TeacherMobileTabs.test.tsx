/** @vitest-environment jsdom */
import React from 'react';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { TeacherMobileTabs } from '../TeacherMobileTabs';

afterEach(cleanup);
describe('teacher mobile navigation', () => {
  it('uses the existing desk, batch, CBT, chat and drawer actions', () => {
    const tab = vi.fn(), chat = vi.fn(), more = vi.fn();
    render(<TeacherMobileTabs activeTab="overview" onTabChange={tab} onOpenChat={chat} onOpenMore={more} />);
    const nav = within(screen.getByRole('navigation', { name: 'Teacher mobile navigation' }));
    expect(nav.getByRole('button', { name: 'Desk' }).getAttribute('aria-current')).toBe('page');
    fireEvent.click(nav.getByRole('button', { name: 'Batches' }));
    fireEvent.click(nav.getByRole('button', { name: 'CBT Studio' }));
    fireEvent.click(nav.getByRole('button', { name: 'Doubts' }));
    fireEvent.click(nav.getByRole('button', { name: 'More' }));
    expect(tab.mock.calls).toEqual([['batches'], ['create-test']]);
    expect(chat).toHaveBeenCalledOnce();
    expect(more).toHaveBeenCalledWith(nav.getByRole('button', { name: 'More' }));
  });
  it('highlights the shared chat or library destination, not the old desk tab', () => {
    const props = { activeTab: 'overview' as const, onTabChange: vi.fn(), onOpenChat: vi.fn(), onOpenMore: vi.fn() };
    const { rerender } = render(<TeacherMobileTabs {...props} activeView="doubt-chat" />);
    expect(screen.getByRole('button', { name: 'Doubts' }).getAttribute('aria-current')).toBe('page');
    rerender(<TeacherMobileTabs {...props} activeView="ncert" />);
    expect(screen.getByRole('button', { name: 'More' }).getAttribute('aria-current')).toBe('page');
  });
});
