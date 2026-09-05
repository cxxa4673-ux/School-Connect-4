/**
 * @vitest-environment jsdom
 */
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';

// canvas-confetti is a side-effecting DOM lib; stub it so we can assert calls.
vi.mock('canvas-confetti', () => ({
  default: vi.fn(() => ({})),
}));

import confetti from 'canvas-confetti';
import {
  PageLoadFade,
  AnimatedButton,
  AnimatedCard,
  StaggerList,
  StaggerItem,
  StreakCounter,
  NavbarSlideDown,
  PageTransition,
  fireGoalConfetti,
} from '../../components/ui/animations';

describe('animation primitives', () => {
  it('PageLoadFade renders children', () => {
    render(
      <PageLoadFade>
        <div>dashboard content</div>
      </PageLoadFade>
    );
    expect(screen.getByText('dashboard content')).toBeTruthy();
  });

  it('AnimatedButton renders and forwards native props', () => {
    render(
      <AnimatedButton type="submit" aria-label="save" data-testid="ab">
        Save
      </AnimatedButton>
    );
    const btn = screen.getByTestId('ab');
    expect(btn.tagName).toBe('BUTTON');
    expect(btn.getAttribute('type')).toBe('submit');
    expect(btn.getAttribute('aria-label')).toBe('save');
  });

  it('AnimatedCard renders children as a motion element', () => {
    render(
      <AnimatedCard data-testid="card">
        <span>stat</span>
      </AnimatedCard>
    );
    expect(screen.getByTestId('card').textContent).toBe('stat');
  });

  it('StaggerList + StaggerItem render their rows', () => {
    render(
      <StaggerList>
        <StaggerItem>row one</StaggerItem>
        <StaggerItem>row two</StaggerItem>
      </StaggerList>
    );
    expect(screen.getByText('row one')).toBeTruthy();
    expect(screen.getByText('row two')).toBeTruthy();
  });

  it('StreakCounter shows the current streak value', () => {
    render(<StreakCounter value={7} data-testid="streak" />);
    expect(screen.getByTestId('streak').textContent).toBe('7');
  });

  it('NavbarSlideDown + PageTransition render children', () => {
    render(
      <NavbarSlideDown>
        <nav>nav</nav>
      </NavbarSlideDown>
    );
    expect(screen.getByText('nav')).toBeTruthy();
    render(<PageTransition>view</PageTransition>);
    expect(screen.getByText('view')).toBeTruthy();
  });

  it('fireGoalConfetti triggers a 100-particle burst at origin y 0.6', () => {
    fireGoalConfetti();
    expect(confetti).toHaveBeenCalled();
    const firstCall = vi.mocked(confetti).mock.calls[0][0] as Record<string, unknown>;
    expect(firstCall.particleCount).toBe(100);
    expect(firstCall.spread).toBe(70);
    expect((firstCall.origin as { y: number }).y).toBe(0.6);
  });
});
