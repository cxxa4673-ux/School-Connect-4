/** @vitest-environment jsdom */
import React from 'react';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { Button } from '../Button';

afterEach(cleanup);

describe('shared Button legacy palette bridge', () => {
  it.each([
    ['Revoke', 'bg-slate-800 border-slate-700 text-amber-300 hover:bg-amber-500/10'],
    ['Reject', 'bg-slate-800 border-slate-700 text-rose-300 hover:bg-rose-500/10'],
  ])('keeps a slate action secondary when only its hover fill is %s', (label, className) => {
    render(<Button variant="ghost" className={className}>{label}</Button>);
    const button = screen.getByRole('button', { name: label });
    const classes = button.className.split(/\s+/);

    expect(classes).toContain('bg-slate-800');
    expect(classes).not.toContain('bg-blue-600');
    expect(classes).not.toContain('bg-rose-600');
    expect(classes).not.toContain('bg-amber-600');
  });

  it('keeps gradient publish calls on the explicit primary variant', () => {
    render(<Button variant="primary">Publish</Button>);
    expect(screen.getByRole('button', { name: 'Publish' }).className.split(/\s+/)).toContain('bg-blue-600');
  });
});

describe('shared Button positioning', () => {
  /**
   * Tailwind v4 emits the position utilities as
   * `.absolute → .fixed → .relative → .static → .sticky`, so a base recipe
   * that carries `relative` beats a caller's `absolute` on equal
   * specificity. The "show password" eye therefore sat in the normal flow
   * BELOW its input instead of floating over the right edge. The base
   * `relative` is dropped when the caller supplies a position of its own.
   */
  it('lets a caller that positions the button own the position', () => {
    render(
      <Button
        variant="ghost"
        data-glyph-cell="password-toggle"
        className="absolute right-1.5 top-1/2 -translate-y-1/2 h-9 w-9"
        aria-label="Show password"
      >
        eye
      </Button>
    );
    const classes = screen.getByRole('button', { name: 'Show password' }).className.split(/\s+/);
    expect(classes).toContain('absolute');
    expect(classes).not.toContain('relative');
  });

  it('keeps the base position for a button the caller did not position', () => {
    render(<Button variant="primary">Save</Button>);
    const classes = screen.getByRole('button', { name: 'Save' }).className.split(/\s+/);
    expect(classes).toContain('relative');
    expect(classes).not.toContain('absolute');
  });
});
