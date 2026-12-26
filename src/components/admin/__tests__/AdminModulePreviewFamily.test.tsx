/** @vitest-environment jsdom */
import { cleanup, render, screen } from '@testing-library/react';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

vi.mock('../../../services/platformFamilyLinkService', () => ({
  unlinkFamilyChild: vi.fn(async () => ({ ok: true, message: 'x', auditRecorded: true })),
}));

import { AdminModulePreview } from '../AdminModulePreview';

const width = window.innerWidth;
function setWidth(w: number) {
  Object.defineProperty(window, 'innerWidth', { configurable: true, writable: true, value: w });
  window.dispatchEvent(new Event('resize'));
}

beforeAll(() => setWidth(1280));
afterAll(() => setWidth(width));
afterEach(() => cleanup());

describe('AdminModulePreview family kind', () => {
  it('desktop: shows the connected unlink form, not "integration required" for unlink', () => {
    setWidth(1280);
    render(<AdminModulePreview kind="family" onNavigate={vi.fn()} />);
    expect(screen.getByLabelText('Parent account ID')).toBeTruthy();
    expect(screen.getByLabelText('Child account ID')).toBeTruthy();
    expect(screen.getByLabelText('Reason for unlinking')).toBeTruthy();
    expect(screen.getByText(/Parent unlink connected/)).toBeTruthy();
    expect(screen.getAllByText('Connected').length).toBeGreaterThan(0);
    expect(screen.queryByText(/dedicated protected API aur consent checks required/)).toBeNull();
  });

  it('phone: also renders the unlink form with a Connected badge', () => {
    setWidth(390);
    const { container } = render(<AdminModulePreview kind="family" onNavigate={vi.fn()} />);
    // Both shells mount in jsdom; CSS hides the desk one. Assert inside the phone shell.
    const shell = container.querySelector('[data-mobile-shell-root]');
    expect(shell?.textContent).toContain('Connected');
    expect(shell?.querySelector('input[aria-label="Parent account ID"]')).toBeTruthy();
    expect(shell?.querySelector('input[aria-label="Child account ID"]')).toBeTruthy();
    expect(shell?.querySelector('input[aria-label="Reason for unlinking"]')).toBeTruthy();
  });

  it('other kinds stay honestly "Not connected"', () => {
    setWidth(1280);
    render(<AdminModulePreview kind="support" onNavigate={vi.fn()} />);
    expect(screen.queryByLabelText('Parent account ID')).toBeNull();
    expect(screen.queryByText('Connected')).toBeNull();
  });
});
