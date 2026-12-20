/**
 * @vitest-environment jsdom
 *
 * The 1-tap module rail: a nav landmark with one active pill, per role.
 *
 * It is the only way a phone reaches the modules the 5-slot dock has no room
 * for, so a missing role (student was missing) or a rail that does not mark
 * itself silently strands those screens.
 */
import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { render, fireEvent, screen, cleanup } from '@testing-library/react';
import { RoleMobilePillStrip } from '../../components/mobile/RoleMobilePillStrip';

const TABS = [
  { id: 'syllabus', label: 'Syllabus' },
  { id: 'analytics', label: 'Analytics' },
  { id: 'forum', label: 'Forum', count: 3 },
];

describe('RoleMobilePillStrip', () => {
  it('is a labelled nav landmark with one aria-current pill', () => {
    const { container } = render(
      <RoleMobilePillStrip
        role="student"
        label="Student modules"
        tabs={TABS}
        activeTab="analytics"
        onSelect={() => {}}
      />,
    );
    const nav = container.querySelector('nav');
    expect(nav?.getAttribute('aria-label')).toBe('Student modules');
    const current = container.querySelectorAll('[aria-current="page"]');
    expect(current).toHaveLength(1);
    expect(current[0].textContent).toBe('Analytics');
    // It must never paint on the desktop surface.
    expect(nav?.className).toContain('md:hidden');
    cleanup();
  });

  it('reports the tapped module and shows real counts only', () => {
    const onSelect = vi.fn();
    render(<RoleMobilePillStrip role="student" tabs={TABS} activeTab="syllabus" onSelect={onSelect} />);
    fireEvent.click(screen.getByRole('button', { name: /forum/i }));
    expect(onSelect).toHaveBeenCalledWith('forum');
    // count 3 renders, absent counts render nothing — no "(0)" badges.
    expect(screen.getByRole('button', { name: /forum/i }).textContent).toContain('(3)');
    expect(screen.getByRole('button', { name: /syllabus/i }).textContent).toBe('Syllabus');
    cleanup();
  });

  it.each(['student', 'teacher', 'parent', 'institution', 'admin'] as const)(
    'gives the %s role its own accent on the active pill',
    (role) => {
      const { container } = render(
        <RoleMobilePillStrip role={role} tabs={TABS} activeTab="syllabus" onSelect={() => {}} />,
      );
      const active = container.querySelector('[aria-current="page"]') as HTMLElement;
      expect(active.className, `${role} has no accent`).toMatch(/bg-\[#|bg-indigo/);
      cleanup();
    },
  );
});
