// @vitest-environment jsdom
import React, { createRef } from 'react';
import { describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { TemplateButton } from '../TemplateButton';

describe('TemplateButton', () => {
  it('preserves native form behavior, attributes, styling and refs', () => {
    const submit = vi.fn((event: React.FormEvent) => event.preventDefault());
    const ref = createRef<HTMLButtonElement>();
    render(<form onSubmit={submit}><TemplateButton ref={ref} className="template-action" name="action" value="save">Save</TemplateButton></form>);
    const button = screen.getByRole('button', { name: 'Save' });
    expect(ref.current).toBe(button);
    expect(button.className).toBe('template-action');
    expect(button.getAttribute('name')).toBe('action');
    fireEvent.click(button);
    expect(submit).toHaveBeenCalledTimes(1);
  });

  it('honors disabled and exposes an opt-in busy state', () => {
    const click = vi.fn();
    const { rerender } = render(<TemplateButton disabled onClick={click}>Go</TemplateButton>);
    fireEvent.click(screen.getByRole('button', { name: 'Go' }));
    expect(click).not.toHaveBeenCalled();
    rerender(<TemplateButton busy onClick={click}>Go</TemplateButton>);
    expect(screen.getByRole('button', { name: 'Go' }).getAttribute('aria-busy')).toBe('true');
    fireEvent.click(screen.getByRole('button', { name: 'Go' }));
    expect(click).not.toHaveBeenCalled();
    rerender(<TemplateButton type="button" aria-busy={false} onClick={click}>Go</TemplateButton>);
    expect(screen.getByRole('button', { name: 'Go' }).getAttribute('aria-busy')).toBe('false');
    fireEvent.click(screen.getByRole('button', { name: 'Go' }));
    expect(click).toHaveBeenCalledTimes(1);
  });
});
