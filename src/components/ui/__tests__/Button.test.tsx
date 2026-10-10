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
