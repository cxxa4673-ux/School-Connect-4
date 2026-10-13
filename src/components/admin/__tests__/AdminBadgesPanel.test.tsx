/** @vitest-environment jsdom */
import React from 'react';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  fetchAdminListings: vi.fn(),
  reviewAdminListing: vi.fn(),
  toggleInstituteFeatured: vi.fn(),
}));

vi.mock('../../../services/discoveryService', () => ({
  fetchAdminListings: (...args: unknown[]) => mocks.fetchAdminListings(...args),
  reviewAdminListing: (...args: unknown[]) => mocks.reviewAdminListing(...args),
}));
vi.mock('../../../services/platformContentService', () => ({
  toggleInstituteFeatured: (...args: unknown[]) => mocks.toggleInstituteFeatured(...args),
}));
vi.mock('../../../context/AppContext', () => ({
  useApp: () => ({ currentUser: { id: 'admin-1', email: 'owner@example.test', role: 'student' } }),
}));

import { AdminBadgesPanel } from '../AdminBadgesPanel';

const profile = { id: 'admin-1', email: 'owner@example.test', role: 'student' };
const listings = [
  {
    id: 'pending-1', name: 'North Star School', type: 'school', schoolConnectId: 'SC-INS-1001', logo: '',
    city: 'Kolkata', contactPhone: '', batches: [], listingStatus: 'pending', featured: false,
  },
  {
    id: 'approved-1', name: 'Riverdale Institute', type: 'coaching', schoolConnectId: 'SC-INS-1002', logo: '',
    city: 'Howrah', contactPhone: '', batches: [], listingStatus: 'approved', featured: false,
  },
  {
    id: 'featured-1', name: 'East Point Academy', type: 'school', schoolConnectId: 'SC-INS-1003', logo: '',
    city: 'Kolkata', contactPhone: '', batches: [], listingStatus: 'approved', featured: true,
  },
];

const openPanel = async () => {
  render(<AdminBadgesPanel />);
  await screen.findByText('North Star School');
};

beforeEach(() => {
  mocks.fetchAdminListings.mockReset().mockResolvedValue({ ok: true, data: { listings, pendingConfigured: true } });
  mocks.reviewAdminListing.mockReset().mockResolvedValue({ ok: true });
  mocks.toggleInstituteFeatured.mockReset().mockResolvedValue({ ok: true });
});
afterEach(cleanup);

describe('Admin institute badge and featured actions', () => {
  it('loads real listing rows and exposes the action that matches each status', async () => {
    await openPanel();
    expect(mocks.fetchAdminListings).toHaveBeenCalledWith(profile);
    expect(screen.getByRole('button', { name: /Verify/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: /Reject/ })).toBeTruthy();
    expect(screen.getAllByRole('button', { name: /Revoke/ })).toHaveLength(2);
    expect(screen.getByRole('button', { name: /Feature/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: /Unfeature/ })).toBeTruthy();
  });

  it('verifies or rejects only the selected pending listing and supplies the rejection note', async () => {
    const { container } = render(<AdminBadgesPanel />);
    await screen.findByText('North Star School');
    const pendingRow = screen.getByText('North Star School').closest('div.rounded-2xl') as HTMLElement;

    fireEvent.click(screen.getByRole('button', { name: /Verify/ }));
    await waitFor(() => expect(mocks.reviewAdminListing).toHaveBeenCalledWith('pending-1', true, '', profile, false));
    await waitFor(() => expect(container.textContent).toContain('North Star School is now VERIFIED and live.'));

    mocks.reviewAdminListing.mockClear();
    fireEvent.click(withinRow(pendingRow, /Reject/));
    await waitFor(() => expect(mocks.reviewAdminListing).toHaveBeenCalledWith(
      'pending-1',
      false,
      'Platform admin rejected the listing — please review your details and resubmit.',
      profile,
      false,
    ));
  });

  it('revokes the verified badge through the revoke path, not generic rejection', async () => {
    await openPanel();
    const approvedRow = screen.getByText('Riverdale Institute').closest('div.rounded-2xl') as HTMLElement;
    fireEvent.click(withinRow(approvedRow, /Revoke/));

    await waitFor(() => expect(mocks.reviewAdminListing).toHaveBeenCalledWith(
      'approved-1',
      false,
      'Platform admin revoked the VERIFIED badge.',
      profile,
      true,
    ));
    await waitFor(() => expect(screen.getByText(/Revoked badge for Riverdale Institute/)).toBeTruthy());
  });

  it('features and unfeatures approved listings through the dedicated service', async () => {
    await openPanel();
    const approvedRow = screen.getByText('Riverdale Institute').closest('div.rounded-2xl') as HTMLElement;
    fireEvent.click(withinRow(approvedRow, /Feature/));
    await waitFor(() => expect(mocks.toggleInstituteFeatured).toHaveBeenCalledWith('approved-1', true, profile));

    const featuredRow = screen.getByText('East Point Academy').closest('div.rounded-2xl') as HTMLElement;
    fireEvent.click(withinRow(featuredRow, /Unfeature/));
    await waitFor(() => expect(mocks.toggleInstituteFeatured).toHaveBeenCalledWith('featured-1', false, profile));
  });

  it('reports server failures without claiming a listing was changed', async () => {
    mocks.reviewAdminListing.mockResolvedValue({ ok: false, message: 'Permission was denied.' });
    await openPanel();

    fireEvent.click(screen.getByRole('button', { name: /Verify/ }));
    expect(await screen.findByText('Permission was denied.')).toBeTruthy();
    expect(screen.queryByText(/North Star School is now VERIFIED and live/)).toBeNull();
  });

  it('refreshes from the protected listing endpoint', async () => {
    await openPanel();
    fireEvent.click(screen.getByRole('button', { name: /Refresh/ }));
    await waitFor(() => expect(mocks.fetchAdminListings).toHaveBeenCalledTimes(2));
  });
});

function withinRow(row: HTMLElement, name: RegExp): HTMLElement {
  const button = Array.from(row.querySelectorAll('button')).find((candidate) => name.test(candidate.textContent || ''));
  if (!button) throw new Error(`Button ${name} was not found in the selected listing row.`);
  return button;
}
