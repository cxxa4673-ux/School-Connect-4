/** @vitest-environment jsdom */
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { AccessibleDialog } from '../../components/ui/AccessibleDialog';

afterEach(cleanup);
describe('AccessibleDialog', () => {
  it('announces a named modal, traps Tab/Shift+Tab and restores the trigger', () => {
    const trigger = document.createElement('button');
    document.body.append(trigger); trigger.focus();
    const close = vi.fn();
    const view = render(<AccessibleDialog aria-label="Edit profile" onClose={close}><button>First</button><button>Last</button></AccessibleDialog>);
    const dialog = screen.getByRole('dialog', { name: 'Edit profile' });
    expect(dialog.getAttribute('aria-modal')).toBe('true');
    expect(document.activeElement).toBe(dialog);
    fireEvent.keyDown(dialog, { key: 'Tab' });
    expect(document.activeElement).toBe(screen.getByText('First'));
    fireEvent.keyDown(document.activeElement!, { key: 'Tab', shiftKey: true });
    expect(document.activeElement).toBe(screen.getByText('Last'));
    fireEvent.keyDown(document.activeElement!, { key: 'Tab' });
    expect(document.activeElement).toBe(screen.getByText('First'));
    fireEvent.keyDown(dialog, { key: 'Escape' });
    expect(close).toHaveBeenCalledTimes(1);
    view.unmount(); expect(document.activeElement).toBe(trigger); trigger.remove();
  });
  it('contains programmatic background focus and skips disabled/hidden controls', () => {
    render(<><button>Outside</button><AccessibleDialog aria-label="Test" onClose={() => {}}><button disabled>Disabled</button><div hidden><button>Hidden</button></div><button>Ready</button></AccessibleDialog></>);
    screen.getByText('Outside').focus();
    expect(document.activeElement).toBe(screen.getByRole('dialog'));
    fireEvent.keyDown(document.activeElement!, {key:'Tab'});
    expect(document.activeElement).toBe(screen.getByText('Ready'));
  });
  it('only dismisses the top dialog and restores focus to its parent', () => {
    const parent = vi.fn(), child = vi.fn();
    const view = render(<AccessibleDialog aria-label="Parent" onClose={parent}><button>Open</button></AccessibleDialog>);
    screen.getByText('Open').focus();
    const nested = render(<AccessibleDialog aria-label="Child" onClose={child}><button>Close</button></AccessibleDialog>);
    fireEvent.keyDown(document.activeElement!, {key:'Escape'});
    expect(child).toHaveBeenCalledOnce(); expect(parent).not.toHaveBeenCalled();
    nested.unmount(); expect(document.activeElement).toBe(screen.getByText('Open')); view.unmount();
  });
  it('does not Escape-dismiss a submission in progress', () => {
    const close = vi.fn();
    const view = render(<AccessibleDialog aria-label="Submit" onClose={close} dismissible={false}>Evaluating</AccessibleDialog>);
    fireEvent.keyDown(document.activeElement!, {key:'Escape'}); expect(close).not.toHaveBeenCalled();
    view.rerender(<AccessibleDialog aria-label="Submit" onClose={close}>Done</AccessibleDialog>);
    fireEvent.keyDown(document.activeElement!, {key:'Escape'}); expect(close).toHaveBeenCalledOnce();
  });
});
