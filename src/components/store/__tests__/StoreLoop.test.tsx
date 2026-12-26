/**
 * Poora marketplace loop, ek hi device par (local/demo mode):
 *
 *   teacher book publish karta hai → student Store me leta/kharidta hai →
 *   seller panel me order dikhta hai → "Payment received" → student ki
 *   Meri Study me item aa jata hai.
 *
 * Yahi loop cloud mode me RLS + server endpoint se chalta hai; yahan local
 * par pin kiya gaya hai kyunki isi me sabse zyada chup-chaap tootne ke mauke
 * hain (order device log me jata hai ya nahi, status merge sahi hota hai ya
 * nahi).
 */
/** @vitest-environment jsdom */
import React from 'react';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ResourceItem } from '../../../types';

const state = vi.hoisted(() => ({
  currentUser: {
    id: 'stu-1',
    name: 'Aarav',
    role: 'student',
    standardClass: 'Class 12',
    institutionId: 'sch-1',
    purchasedItems: [] as string[],
  },
  marketplaceItems: [] as ResourceItem[],
  currentExam: 'JEE Main',
  triggerAIQuickPrompt: vi.fn(),
  launchAIFormulaSheet: vi.fn(),
  setCurrentView: vi.fn(),
  updateUserProfile: vi.fn(),
  updateMarketplaceItem: vi.fn(),
  addMarketplaceItem: vi.fn(),
  removeMarketplaceItem: vi.fn(),
}));

vi.mock('../../../context/AppContext', () => ({ useApp: () => state }));

import { BookStore } from '../BookStore';
import { SellerPanel } from '../SellerPanel';
import { StudyHub } from '../../study/StudyHub';

const book: ResourceItem = {
  id: 'bk-paid',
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
  url: 'https://example.com/book.pdf',
  storeVisible: true,
  approvalStatus: 'approved',
  audience: 'global',
};

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  state.marketplaceItems = [book];
  state.currentUser = {
    id: 'stu-1',
    name: 'Aarav',
    role: 'student',
    standardClass: 'Class 12',
    institutionId: 'sch-1',
    purchasedItems: [],
  };
  state.updateUserProfile = vi.fn();
  state.setCurrentView = vi.fn();
});

afterEach(cleanup);

describe('Book Store loop: le lo → bika → padho', () => {
  it('Nayi book publish seller ko Library ke upload form tak bhejta hai', async () => {
    state.currentUser = { ...state.currentUser, id: 'tea-1', name: 'Ravi Sir', role: 'teacher' };
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('offline (test)'));
    try {
      render(<SellerPanel />);
      await waitFor(() => expect(screen.getByText(/Abhi koi order nahi aaya/)).toBeTruthy());
      fireEvent.click(screen.getByRole('tab', { name: '+ Publish' }));
      fireEvent.click(screen.getByRole('button', { name: 'Nayi book publish karo' }));
      expect(state.setCurrentView).toHaveBeenCalledWith('ncert');
      expect(sessionStorage.getItem('sc:libraryManageIntent')).toBe(
        JSON.stringify({ contentType: 'Book', publishToStore: true }),
      );
    } finally {
      fetchSpy.mockRestore();
    }
  });

  it('seller ko buyer ka order dikhta hai aur paid mark karne par student ko access milta hai', async () => {
    // 1) Student book leta hai (paid → order pending).
    render(<BookStore />);
    fireEvent.click(screen.getByRole('button', { name: /Kharido ₹299/ }));
    await waitFor(() => expect(screen.getByText('Payment pending')).toBeTruthy());

    // Order device log me gaya (seller panel isi se padhta hai).
    const deviceOrders = JSON.parse(localStorage.getItem('sc_store_orders_v1_all') || '[]');
    expect(deviceOrders).toHaveLength(1);
    expect(deviceOrders[0]).toMatchObject({
      itemId: 'bk-paid',
      sellerId: 'tea-1',
      buyerId: 'stu-1',
      amountPaise: 29900,
      status: 'pending',
    });
    // Pending order par access nahi milta.
    expect(state.updateUserProfile.mock.calls.at(-1)?.[0].purchasedItems).toEqual([]);
    cleanup();

    // 2) Teacher apne panel me wahi order dekhta hai aur payment confirm karta hai.
    //
    // "Payment received" ab local list ko turant paid nahi maan leta — server
    // (asli source-of-truth) se PEHLE confirm leta hai, tabhi local badalta
    // hai. Isliye yahan wahi shape ka fake "ok" jawab dena zaroori hai, warna
    // panel real network par fetch chhod deta aur test hang/timeout ho jata.
    const orderId = JSON.parse(localStorage.getItem('sc_store_orders_v1_all') || '[]')[0].id;
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes('/store/orders/mark-paid')) {
        return new Response(
          JSON.stringify({ ok: true, orderId, status: 'paid' }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      // /api/payments/status, fetchOrders/Reviews/Payouts (cloud sync) — panel
      // already RUNS OFFLINE gracefully on a rejected/failed fetch (local
      // storage stays the source of truth), so a simple reject is realistic
      // and keeps this test focused on the mark-paid contract above.
      throw new Error('offline (test)');
    });
    try {
      state.currentUser = { ...state.currentUser, id: 'tea-1', name: 'Ravi Sir', role: 'teacher' };
      render(<SellerPanel />);
      // Order pending list me + apni books me — dono jagah wahi title.
      expect(screen.getAllByText('Organic Chemistry Deep Dive').length).toBeGreaterThan(0);
      fireEvent.click(screen.getByRole('button', { name: 'Payment received' }));
      await waitFor(() =>
        expect(JSON.parse(localStorage.getItem('sc_store_orders_v1_all') || '[]')[0].status).toBe(
          'paid',
        ),
      );
    } finally {
      fetchSpy.mockRestore();
    }
    cleanup();

    // 3) Student ki taraf: order paid ho gaya → Store usko apna batata hai...
    state.currentUser = { ...state.currentUser, id: 'stu-1', name: 'Aarav', role: 'student' };
    render(<BookStore />);
    expect(screen.getByText('Aapke paas hai')).toBeTruthy();
    cleanup();

    // ...aur Study ki "Meri Study" me bhi item aa jata hai.
    render(<StudyHub />);
    fireEvent.click(screen.getByRole('button', { name: /Meri Study/ }));
    expect(screen.getByText('Organic Chemistry Deep Dive')).toBeTruthy();
    expect(screen.getByText('MERI STUDY')).toBeTruthy();
  });

  it('free material lene par usi waqt Meri Study me chala jata hai', async () => {
    state.marketplaceItems = [{ ...book, id: 'bk-free', title: 'Free Formula Sheet', price: 'Free' }];
    render(<BookStore />);
    fireEvent.click(screen.getByRole('button', { name: /Free me lo/ }));
    await waitFor(() =>
      expect(state.updateUserProfile.mock.calls.at(-1)?.[0].purchasedItems).toContain('bk-free'),
    );
    cleanup();

    // Profile me access gayi — Study usi se Meri Study banata hai.
    state.currentUser = { ...state.currentUser, purchasedItems: ['bk-free'] };
    render(<StudyHub />);
    fireEvent.click(screen.getByRole('button', { name: /Meri Study/ }));
    expect(screen.getByText('Free Formula Sheet')).toBeTruthy();
  });
});
