/** @vitest-environment jsdom */
import React from 'react';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ResourceItem } from '../../../types';

const state = vi.hoisted(() => ({
  currentUser: { id: 'tea-1', name: 'Ravi Sir', role: 'teacher' },
  marketplaceItems: [] as ResourceItem[],
  setCurrentView: vi.fn(),
}));

vi.mock('../../../context/AppContext', () => ({ useApp: () => state }));

import { SellerPanel } from '../SellerPanelDesk';

const book = (patch: Partial<ResourceItem>): ResourceItem => ({
  id: 'bk-1',
  title: 'Organic Chemistry Deep Dive',
  tag: 'Class 12 • Chemistry',
  price: '₹299',
  downloads: 0,
  rating: 0,
  authorName: 'Ravi Sir',
  authorId: 'tea-1',
  createdAt: '2026-09-24T00:00:00.000Z',
  contentType: 'Book',
  subject: 'Chemistry',
  classLevel: 'Class 12',
  storeVisible: true,
  approvalStatus: 'approved',
  audience: 'global',
  ...patch,
});

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  state.currentUser = { id: 'tea-1', name: 'Ravi Sir', role: 'teacher' };
  state.setCurrentView = vi.fn();
  state.marketplaceItems = [book({})];
  localStorage.setItem('sc_store_orders_v1_all', JSON.stringify([{
    id: 'o1', itemId: 'bk-1', itemTitle: 'Organic Chemistry Deep Dive',
    buyerId: 'stu-1', buyerName: 'Aarav', sellerId: 'tea-1',
    amountPaise: 29900, currency: 'INR', status: 'paid', gateway: 'manual',
    platformFeePaise: 4485, sellerEarningPaise: 25415,
    createdAt: '2026-09-24T00:00:00.000Z', updatedAt: '2026-09-24T00:00:00.000Z',
  }]));
  vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('offline (test)'));
});

afterEach(() => { cleanup(); vi.restoreAllMocks(); });

describe('SellerPanelDesk — Author Studio tabs (v4 layout)', () => {
  it('shows Author Studio + My Books by default with the real catalogue, sold count and earnings', () => {
    render(<SellerPanel />);
    expect(screen.getByText('Author Studio')).toBeTruthy();
    expect(screen.getByText('Meri Books / Bikri')).toBeTruthy();
    for (const label of ['My Books', '+ Publish', 'Payouts']) {
      expect(screen.getByRole('tab', { name: label })).toBeTruthy();
    }
    expect(screen.getAllByText('Organic Chemistry Deep Dive').length).toBeGreaterThan(0);
    expect(screen.getByText(/1 bik gayi/)).toBeTruthy();
    expect(screen.getByText('₹254.15')).toBeTruthy();
    // Payout + gateway detail belongs to the Payouts tab, not the books tab.
    expect(screen.queryByText('Payment gateway')).toBeNull();
  });

  it('+ Publish tab carries the real Library publish action', async () => {
    render(<SellerPanel />);
    fireEvent.click(screen.getByRole('tab', { name: '+ Publish' }));
    fireEvent.click(screen.getByRole('button', { name: 'Nayi book publish karo' }));
    expect(state.setCurrentView).toHaveBeenCalledWith('ncert');
    expect(sessionStorage.getItem('sc:libraryManageIntent')).toBe(
      JSON.stringify({ contentType: 'Book', publishToStore: true }),
    );
    await waitFor(() => expect(screen.queryByText('Organic Chemistry Deep Dive')).toBeNull());
  });

  it('Payouts tab shows the claimable amount, gateway, and payout requests', async () => {
    render(<SellerPanel />);
    fireEvent.click(screen.getByRole('tab', { name: 'Payouts' }));
    expect(await screen.findByRole('button', { name: /Payout maango \(₹254\.15\)/ })).toBeTruthy();
    await waitFor(() => expect(screen.getByText('Payment gateway')).toBeTruthy());
    expect(screen.getByText('Payout requests (0)')).toBeTruthy();
  });
});
