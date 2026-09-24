/** @vitest-environment jsdom */
import React from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LibraryQuickCard } from '../LibraryQuickCard';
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
  setCurrentView: vi.fn(),
}));

vi.mock('../../../context/AppContext', () => ({ useApp: () => state }));

const teacherItem = (patch: Partial<ResourceItem>): ResourceItem => ({
  id: 'lib_1',
  title: 'Thermodynamics Notes',
  tag: 'Class 12 • Physics',
  price: 'Free',
  downloads: 0,
  rating: 0,
  authorName: 'Ravi Sir',
  authorId: 'tea-1',
  createdAt: '2026-09-24T00:00:00.000Z',
  contentType: 'Notes',
  subject: 'Physics',
  classLevel: 'Class 12',
  chapter: 'Thermodynamics',
  audience: 'global',
  ...patch,
});

beforeEach(() => {
  localStorage.clear();
  state.setCurrentView = vi.fn();
  state.marketplaceItems = [];
  state.currentUser = { ...state.currentUser, purchasedItems: [] };
});

afterEach(cleanup);

describe('Dashboard ka Library & Store card', () => {
  it('teen tiles dikhata hai aur har tile apni jagah kholta hai', () => {
    render(<LibraryQuickCard />);
    expect(screen.getByText('Padhai ka saara saamaan')).toBeTruthy();
    expect(screen.getByText('Library')).toBeTruthy();
    expect(screen.getByText('Book Store')).toBeTruthy();
    expect(screen.getByText('Meri Study')).toBeTruthy();

    fireEvent.click(screen.getByText('Library'));
    expect(state.setCurrentView).toHaveBeenCalledWith('ncert');
    fireEvent.click(screen.getByText('Book Store'));
    expect(state.setCurrentView).toHaveBeenCalledWith('book-store');
    fireEvent.click(screen.getByText('Meri Study'));
    expect(state.setCurrentView).toHaveBeenCalledWith('study');
  });

  it('counts sach hote hain: class material, store books, meri study', () => {
    state.marketplaceItems = [
      teacherItem({ id: 'a' }),
      teacherItem({ id: 'b', classLevel: 'Class 9', title: 'Class 9 notes' }),
      teacherItem({ id: 'c', storeVisible: true, approvalStatus: 'approved', price: '₹99' }),
      // Dusre school ka private material yahan bhi count nahi hota.
      teacherItem({ id: 'd', schoolId: 'sch-9', audience: 'school' }),
    ];
    state.currentUser = { ...state.currentUser, purchasedItems: ['repo_guide_ray_optics'] };
    render(<LibraryQuickCard />);

    // Class 12 ke material: a + c (+ bundled Class 12 items) — d kisi bhi case me nahi.
    expect(screen.getByText(/^\d+ material$/)).toBeTruthy();
    expect(screen.getByText('1 books')).toBeTruthy();
    expect(screen.getByText('1 apke paas')).toBeTruthy();
  });

  it('teacher ka upload turant count me aata hai (ek hi store)', () => {
    render(<LibraryQuickCard />);
    const before = screen.getByText(/^\d+ material$/).textContent;

    state.marketplaceItems = [teacherItem({ id: 'new-one' })];
    cleanup();
    render(<LibraryQuickCard />);
    const after = screen.getByText(/^\d+ material$/).textContent;
    expect(after).not.toBe(before);
  });

  it('Book Store ka paid order Meri Study me ginta hai', () => {
    localStorage.setItem(
      'sc_store_orders_v1_stu-1',
      JSON.stringify([
        {
          id: 'ord_1',
          itemId: 'repo_notes_genetics',
          itemTitle: 'Molecular Basis of Inheritance — NCERT Notes',
          buyerId: 'stu-1',
          sellerId: 'tea-1',
          amountPaise: 29900,
          currency: 'INR',
          status: 'paid',
          gateway: 'manual',
          platformFeePaise: 4485,
          sellerEarningPaise: 25415,
          createdAt: '2026-09-01T00:00:00.000Z',
          updatedAt: '2026-09-01T00:00:00.000Z',
        },
      ]),
    );
    render(<LibraryQuickCard />);
    expect(screen.getByText('1 apke paas')).toBeTruthy();
  });
});
