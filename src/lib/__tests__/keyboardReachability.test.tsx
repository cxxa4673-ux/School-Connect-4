/** @vitest-environment jsdom */
/**
 * KEYBOARD REACHABILITY for card-shaped controls.
 *
 * The audit found a class of defect the click sweeps could never see: controls
 * built from a `<div onClick>` — a forum thread card, a role card in the mobile
 * role sheet, a chapter header in the syllabus studio, an AI-chat row, a goal
 * row. The mouse worked, so every "click every button" sweep passed; a keyboard
 * user could not focus any of them, and Enter/Space did nothing. That is WCAG
 * 2.1.1 (Keyboard) failing on main paths of the app.
 *
 * They cannot simply become `<button>`s: each one contains its own layout and
 * other controls (an upvote chip, a dropdown). `src/lib/a11yClickable.ts`
 * supplies the missing semantics instead — role, tab stop, Enter/Space — and
 * this suite pins both the helper and the component that use it.
 */
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { clickableProps } from '../a11yClickable';
import { GoalRow } from '../../components/goals/GoalUI';

afterEach(() => cleanup());

const READ = (rel: string) => readFileSync(resolve(process.cwd(), rel), 'utf8');

/** A minimal card using the helper, plus a nested control (the real shape). */
function Card({ onClick, childClick }: { onClick: () => void; childClick: () => void }) {
  return (
    <div data-testid="card" {...clickableProps(onClick, 'Open thread: Fractions')}>
      <span>Fractions</span>
      <button
        type="button"
        data-testid="inner"
        onClick={(event) => {
          // The real chips stop here — opening the thread is the CARD's job.
          event.stopPropagation();
          childClick();
        }}
      >
        Upvote
      </button>
    </div>
  );
}

describe('clickableProps', () => {
  it('makes the element a focusable button with an accessible name', () => {
    render(<Card onClick={vi.fn()} childClick={vi.fn()} />);
    const card = screen.getByRole('button', { name: 'Open thread: Fractions' });
    expect(card.getAttribute('tabindex')).toBe('0');
    expect(card).toBe(document.activeElement === card ? card : card); // focusable by contract
    (card as HTMLElement).focus();
    expect(document.activeElement).toBe(card);
  });

  it('activates on Enter and Space, exactly once each', () => {
    const onClick = vi.fn();
    render(<Card onClick={onClick} childClick={vi.fn()} />);
    const card = screen.getByTestId('card');
    fireEvent.keyDown(card, { key: 'Enter' });
    expect(onClick).toHaveBeenCalledTimes(1);
    fireEvent.keyDown(card, { key: ' ' });
    expect(onClick).toHaveBeenCalledTimes(2);
    // Other keys must not fire the action.
    fireEvent.keyDown(card, { key: 'a' });
    fireEvent.keyDown(card, { key: 'Tab' });
    expect(onClick).toHaveBeenCalledTimes(2);
  });

  it('leaves a nested control’s own keys alone', () => {
    const onClick = vi.fn();
    const childClick = vi.fn();
    render(<Card onClick={onClick} childClick={childClick} />);
    fireEvent.keyDown(screen.getByTestId('inner'), { key: 'Enter' });
    expect(childClick).not.toHaveBeenCalled(); // keydown alone is not a click
    expect(onClick).not.toHaveBeenCalled(); // and it must not bubble into the card
    fireEvent.click(screen.getByTestId('inner'));
    expect(childClick).toHaveBeenCalledTimes(1);
    expect(onClick).not.toHaveBeenCalled(); // inner click stops at the control
  });
});

describe('GoalRow — a goal is a checkbox, not a mouse-only row', () => {
  it('is announced with its state and can be toggled from the keyboard', () => {
    const onToggle = vi.fn();
    render(<GoalRow title="Solve 20 questions" meta="Physics" tone="emerald" onToggle={onToggle} />);

    const row = screen.getByRole('checkbox');
    expect(row.getAttribute('aria-checked')).toBe('false');
    expect(row.getAttribute('tabindex')).toBe('0');

    fireEvent.keyDown(row, { key: ' ' });
    expect(onToggle).toHaveBeenCalledTimes(1);
    fireEvent.keyDown(row, { key: 'Enter' });
    expect(onToggle).toHaveBeenCalledTimes(2);

    cleanup();
    render(<GoalRow title="Solve 20 questions" tone="emerald" done onToggle={() => {}} />);
    expect(screen.getByRole('checkbox').getAttribute('aria-checked')).toBe('true');
  });

  it('a display-only row (no onToggle) is NOT a checkbox', () => {
    render(<GoalRow title="30 questions" tone="cyan" />);
    expect(screen.queryByRole('checkbox')).toBeNull();
  });
});

describe('source guards — the fixed controls stay keyboard-reachable', () => {
  const SITES: Array<[string, string]> = [
    ['src/components/forum/ForumView.tsx', 'forum thread card'],
    ['src/components/forum/ForumViewDesk.tsx', 'forum thread card (desk)'],
    ['src/components/layout/RoleSwitcherBottomSheet.tsx', 'role card'],
    ['src/components/admin/SyllabusStudio.tsx', 'chapter header'],
    ['src/components/ai/ConnectAIAssistant.tsx', 'AI chat rows'],
    ['src/components/ai/ConnectAIAssistantDesk.tsx', 'AI chat rows (desk)'],
    ['src/components/goals/GoalUI.tsx', 'goal row'],
  ];

  for (const [file, what] of SITES) {
    it(`${what}: ${file} uses the shared keyboard helper`, () => {
      const source = READ(file);
      expect(source, `${file} must import clickableProps`).toContain('clickableProps');
      // And it must be SPREAD onto an element, not merely imported.
      expect(source, `${file} must apply clickableProps`).toMatch(/\.\.\.clickableProps\(/);
    });
  }

  it('the helper keeps Enter, Space and the nested-control guard', () => {
    const source = READ('src/lib/a11yClickable.ts');
    expect(source).toContain("event.key === 'Enter'");
    expect(source).toContain("event.key === ' '");
    expect(source).toContain('event.target !== event.currentTarget');
    expect(source).toContain('role: \'button\'');
    expect(source).toContain('tabIndex: 0');
  });
});
