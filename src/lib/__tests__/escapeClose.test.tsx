/** @vitest-environment jsdom */
/**
 * Escape must close every sheet — and only the top-most one.
 *
 * Twelve hand-rolled `role="dialog"` panels ignored the keyboard entirely: a
 * keyboard user who opened the join-request sheet, the store detail sheet or a
 * campus modal had no way out except finding a small × with a mouse. A naive
 * per-dialog listener would instead close ALL of them at once.
 */
import React from 'react';
import { act, render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { useEscapeClose } from '../useEscapeClose';

const Sheet: React.FC<{ open: boolean; onClose: () => void; label: string }> = ({ open, onClose, label }) => {
  useEscapeClose(open, onClose);
  return open ? <div role="dialog" aria-label={label} /> : null;
};

const pressEscape = () => {
  act(() => {
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  });
};

describe('useEscapeClose', () => {
  it('closes the open sheet on Escape', () => {
    let closed = 0;
    const { rerender } = render(<Sheet open onClose={() => { closed += 1; }} label="join" />);
    pressEscape();
    expect(closed).toBe(1);
    rerender(<Sheet open={false} onClose={() => { closed += 1; }} label="join" />);
    pressEscape();
    expect(closed).toBe(1); // closed sheet no longer listens
  });

  it('a closed sheet ignores Escape', () => {
    let closed = 0;
    render(<Sheet open={false} onClose={() => { closed += 1; }} label="join" />);
    pressEscape();
    expect(closed).toBe(0);
  });

  it('only the top-most sheet closes', () => {
    let outer = 0;
    let inner = 0;
    render(
      <>
        <Sheet open onClose={() => { outer += 1; }} label="outer" />
        <Sheet open onClose={() => { inner += 1; }} label="inner" />
      </>,
    );
    pressEscape();
    expect(inner).toBe(1);
    expect(outer).toBe(0);
  });

  it('the disabled flag suppresses Escape (e.g. a request in flight)', () => {
    let closed = 0;
    const Disabled = () => {
      useEscapeClose(true, () => { closed += 1; }, false);
      return <div />;
    };
    render(<Disabled />);
    pressEscape();
    expect(closed).toBe(0);
  });
});
