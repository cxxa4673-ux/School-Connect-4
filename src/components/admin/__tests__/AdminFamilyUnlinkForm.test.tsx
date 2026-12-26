/** @vitest-environment jsdom */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';

const unlink = vi.fn();
vi.mock('../../../services/platformFamilyLinkService', () => ({ unlinkFamilyChild: (...a: unknown[]) => unlink(...a) }));

import AdminFamilyUnlinkForm from '../AdminFamilyUnlinkForm';

afterEach(() => { cleanup(); unlink.mockReset(); vi.restoreAllMocks(); });

function fill(parent: string, child: string, reason: string) {
  fireEvent.change(screen.getByLabelText('Parent account ID'), { target: { value: parent } });
  fireEvent.change(screen.getByLabelText('Child account ID'), { target: { value: child } });
  fireEvent.change(screen.getByLabelText('Reason for unlinking'), { target: { value: reason } });
}

describe('AdminFamilyUnlinkForm', () => {
  it('keeps the submit button disabled until both IDs differ and the reason is 3+ characters', () => {
    render(<AdminFamilyUnlinkForm />);
    const isDisabled = () => (screen.getByRole('button', { name: 'Unlink child' }) as HTMLButtonElement).disabled;
    expect(isDisabled()).toBe(true);
    fill('par1', 'par1', 'reason');
    expect(isDisabled()).toBe(true);
    fill('par1', 'chd1', 'ok');
    expect(isDisabled()).toBe(true);
    fill('par1', 'chd1', 'Parent asked');
    expect(isDisabled()).toBe(false);
  });

  it('does not call the API when the admin cancels the confirmation', () => {
    vi.spyOn(window, 'confirm').mockReturnValue(false);
    render(<AdminFamilyUnlinkForm />);
    fill('par1', 'chd1', 'Parent asked');
    fireEvent.click(screen.getByRole('button', { name: 'Unlink child' }));
    expect(unlink).not.toHaveBeenCalled();
  });

  it('sends trimmed IDs and reason, and shows the server result', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    unlink.mockResolvedValue({ ok: true, message: 'Child unlinked from the parent account.', auditRecorded: true });
    render(<AdminFamilyUnlinkForm />);
    fill(' par1 ', ' chd1 ', '  Parent asked  ');
    fireEvent.click(screen.getByRole('button', { name: 'Unlink child' }));
    await waitFor(() => expect(screen.getByRole('status').textContent).toBe('Child unlinked from the parent account.'));
    expect(unlink).toHaveBeenCalledWith({ parentId: 'par1', childId: 'chd1', reason: 'Parent asked' });
  });

  it('shows the server error and keeps the form filled', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    unlink.mockResolvedValue({ ok: false, code: 'LINK_NOT_FOUND', message: 'This child is not linked to that parent.' });
    render(<AdminFamilyUnlinkForm />);
    fill('par1', 'chd9', 'Parent asked');
    fireEvent.click(screen.getByRole('button', { name: 'Unlink child' }));
    await waitFor(() => expect(screen.getByRole('status').textContent).toContain('not linked'));
    expect((screen.getByLabelText('Child account ID') as HTMLInputElement).value).toBe('chd9');
  });
});
