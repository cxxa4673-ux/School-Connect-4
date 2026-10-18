/** @vitest-environment jsdom */
import React from 'react';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BookStore } from '../BookStore';
import { SellerPanel } from '../SellerPanel';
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
  updateUserProfile: vi.fn(),
  updateMarketplaceItem: vi.fn(),
  addMarketplaceItem: vi.fn(),
  removeMarketplaceItem: vi.fn(),
  setCurrentView: vi.fn(),
}));

vi.mock('../../../context/AppContext', () => ({ useApp: () => state }));

const book = (patch: Partial<ResourceItem>): ResourceItem => ({
  id: 'bk-1',
  title: 'Organic Chemistry Deep Dive',
  tag: 'Class 12 • Chemistry',
  price: 'Free',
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
  ...patch,
});

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  state.updateUserProfile = vi.fn();
  state.updateMarketplaceItem = vi.fn();
  state.addMarketplaceItem = vi.fn();
  state.removeMarketplaceItem = vi.fn();
  state.setCurrentView = vi.fn();
  state.marketplaceItems = [book({})];
});

afterEach(cleanup);

describe('Book Store browse', () => {
  it('har book par FREE ya PAID badge dikhta hai', () => {
    state.marketplaceItems = [
      book({ id: 'free-1', title: 'Free notes' }),
      book({ id: 'paid-1', title: 'Paid guide', price: '₹299' }),
    ];
    render(<BookStore />);
    expect(screen.getByText('FREE')).toBeTruthy();
    expect(screen.getByText('PAID · ₹299')).toBeTruthy();
    expect(screen.getByRole('button', { name: /Kharido ₹299/ })).toBeTruthy();
  });

  it('class prefix se filter hota hai', () => {
    state.marketplaceItems = [
      book({ id: 'c12', title: 'Class 12 book' }),
      book({ id: 'c9', title: 'Class 9 book', classLevel: 'Class 9' }),
    ];
    render(<BookStore />);
    expect(screen.getByText('Class 12 book')).toBeTruthy();
    expect(screen.getByText('Class 9 book')).toBeTruthy();

    // Class and subject live behind the Filters control now.
    fireEvent.click(screen.getByRole('button', { name: /^Filters/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Class 9' }));
    expect(screen.queryByText('Class 12 book')).toBeNull();
    expect(screen.getByText('Class 9 book')).toBeTruthy();
  });

  it('subject aur search filter chalte hain', () => {
    state.marketplaceItems = [
      book({ id: 'chem', title: 'Organic Chemistry Deep Dive' }),
      book({ id: 'phy', title: 'Ray Optics Master Guide', subject: 'Physics' }),
    ];
    render(<BookStore />);
    fireEvent.click(screen.getByRole('button', { name: /^Filters/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Physics' }));
    expect(screen.getByText('Ray Optics Master Guide')).toBeTruthy();
    expect(screen.queryByText('Organic Chemistry Deep Dive')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Sab subject' }));
    fireEvent.change(screen.getByLabelText('Book Store me dhoondo'), {
      target: { value: 'organic' },
    });
    expect(screen.getByText('Organic Chemistry Deep Dive')).toBeTruthy();
    expect(screen.queryByText('Ray Optics Master Guide')).toBeNull();
  });

  it('filter sirf wahi class aur subject dikhata hai jinme book hai', () => {
    state.marketplaceItems = [
      book({ id: 'c9', title: 'Class 9 book', classLevel: 'Class 9', subject: 'Science' }),
      book({ id: 'c11', title: 'Class 11 book', classLevel: 'Class 11', subject: 'Physics' }),
    ];
    render(<BookStore />);
    fireEvent.click(screen.getByRole('button', { name: /^Filters/ }));

    expect(screen.getByRole('button', { name: 'Class 9' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Class 11' })).toBeTruthy();
    // Classes with nothing on the shelf are not offered.
    expect(screen.queryByRole('button', { name: 'Class 6' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Class 12' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Science' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Physics' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Chemistry' })).toBeNull();
  });

  it('store ke liye publish na hui cheez store me nahi dikhti (draft)', () => {
    state.marketplaceItems = [
      book({ id: 'draft-1', title: 'Adhuri listing', storeVisible: false, approvalStatus: 'draft' }),
    ];
    render(<BookStore />);
    expect(screen.queryByText('Adhuri listing')).toBeNull();
  });
});

describe('Free book lena aur paid book kharidna', () => {
  it('free book turant mil jati hai aur Meri Study me chali jati hai', async () => {
    render(<BookStore />);
    fireEvent.click(screen.getByRole('button', { name: /Free me lo/ }));
    await waitFor(() => expect(state.updateUserProfile).toHaveBeenCalled());
    expect(state.updateUserProfile.mock.calls[0][0].purchasedItems).toContain('bk-1');
    expect(screen.getByRole('status').textContent).toContain('Meri Study');
    // Order localStorage me bhi likha gaya (offline/mock mode ka source of truth).
    const saved = JSON.parse(localStorage.getItem('sc_store_orders_v1_stu-1') || '[]');
    expect(saved[0].status).toBe('paid');
    expect(saved[0].amountPaise).toBe(0);
  });

  it('paid book ka order pending rehta hai jab tak payment confirm na ho', async () => {
    state.marketplaceItems = [book({ price: '₹299' })];
    render(<BookStore />);
    fireEvent.click(screen.getByRole('button', { name: /Kharido ₹299/ }));
    await waitFor(() => expect(screen.getByRole('status').textContent).toMatch(/Payment confirm/));
    const saved = JSON.parse(localStorage.getItem('sc_store_orders_v1_stu-1') || '[]');
    expect(saved[0].status).toBe('pending');
    expect(saved[0].amountPaise).toBe(29900);
    // Pending order ka access nahi milta.
    expect(state.updateUserProfile.mock.calls[0][0].purchasedItems).toEqual([]);
    expect(screen.getByText('Payment pending')).toBeTruthy();
  });
});

describe('Rating sirf kharidne wale ki', () => {
  it('bina kharide rating form nahi khulta', () => {
    render(<BookStore />);
    fireEvent.click(screen.getByRole('button', { name: 'Dekho' }));
    expect(screen.getByText('Rating wahi de sakta hai jisne ye book li ho.')).toBeTruthy();
  });

  it('kharidne ke baad rating bhej sakta hai aur average save hota hai', async () => {
    state.marketplaceItems = [book({ price: '₹299' })];
    render(<BookStore />);
    fireEvent.click(screen.getByRole('button', { name: /Kharido/ }));
    await waitFor(() =>
      expect(localStorage.getItem('sc_store_orders_v1_stu-1')).toBeTruthy(),
    );
    // Seller ne payment confirm kar diya (offline settlement).
    const orders = JSON.parse(localStorage.getItem('sc_store_orders_v1_stu-1') || '[]');
    orders[0].status = 'paid';
    localStorage.setItem('sc_store_orders_v1_stu-1', JSON.stringify(orders));
    cleanup();
    render(<BookStore />);

    fireEvent.click(screen.getByRole('button', { name: 'Dekho' }));
    fireEvent.click(screen.getByRole('button', { name: '5 star' }));
    fireEvent.click(screen.getByRole('button', { name: /Rating bhejo/ }));
    await waitFor(() => expect(screen.getByText(/Rating de di/)).toBeTruthy());

    // Rating device log me gayi (doosre student bhi padh saken).
    const saved = JSON.parse(localStorage.getItem('sc_store_reviews_v1_all') || '[]');
    expect(saved).toHaveLength(1);
    expect(saved[0]).toMatchObject({ itemId: 'bk-1', rating: 5, userId: 'stu-1' });

    // Item ka average rating client se NAHI likha jata — wo cloud par trigger se
    // banta hai (sc_sync_item_rating), warna koi author apni rating badha leta.
    expect(state.updateMarketplaceItem).not.toHaveBeenCalledWith(
      'bk-1',
      expect.objectContaining({ rating: expect.anything() }),
    );
  });
});

describe('Seller panel', () => {
  it('teacher apni books, bikri aur kamai dekhta hai', async () => {
    state.currentUser = {
      ...state.currentUser,
      id: 'tea-1',
      name: 'Ravi Sir',
      role: 'teacher',
    } as never;
    state.marketplaceItems = [book({ id: 'mine', authorId: 'tea-1', price: '₹299' })];
    localStorage.setItem(
      'sc_store_orders_v1_all',
      JSON.stringify([
        {
          id: 'o1',
          itemId: 'mine',
          itemTitle: 'Organic Chemistry Deep Dive',
          buyerId: 'stu-1',
          buyerName: 'Aarav',
          sellerId: 'tea-1',
          amountPaise: 29900,
          currency: 'INR',
          status: 'paid',
          gateway: 'manual',
          platformFeePaise: 4485,
          sellerEarningPaise: 25415,
          createdAt: '2026-09-24T00:00:00.000Z',
          updatedAt: '2026-09-24T00:00:00.000Z',
        },
      ]),
    );
    render(<SellerPanel />);
    expect(screen.getByText('Meri Books / Bikri')).toBeTruthy();
    expect(screen.getByText('₹254.15')).toBeTruthy(); // net earning (25415 paise)
    // paid order isliye "Meri Books" list ke alawa "Refund karo" section me bhi dikhega
    expect(screen.getAllByText('Organic Chemistry Deep Dive').length).toBeGreaterThan(0);
    expect(screen.getByText(/1 bik gayi/)).toBeTruthy();
  });

  it('pending payment par "Payment received" se order paid ho jata hai', async () => {
    state.currentUser = {
      ...state.currentUser,
      id: 'tea-1',
      name: 'Ravi Sir',
      role: 'teacher',
    } as never;
    localStorage.setItem(
      'sc_store_orders_v1_all',
      JSON.stringify([
        {
          id: 'o2',
          itemId: 'mine',
          itemTitle: 'Paid guide',
          buyerId: 'stu-1',
          buyerName: 'Aarav',
          sellerId: 'tea-1',
          amountPaise: 10000,
          currency: 'INR',
          status: 'pending',
          gateway: 'manual',
          platformFeePaise: 1500,
          sellerEarningPaise: 8500,
          createdAt: '2026-09-24T00:00:00.000Z',
          updatedAt: '2026-09-24T00:00:00.000Z',
        },
      ]),
    );
    // Server ka jawab ab genuinely await/check hota hai (fire-and-forget nahi
    // raha) — isliye local list tabhi "paid" hoti hai jab server 'ok: true'
    // kahe.
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockImplementation(async () =>
        new Response(JSON.stringify({ ok: true, orderId: 'o2', status: 'paid' }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      );
    try {
      render(<SellerPanel />);
      fireEvent.click(screen.getByRole('button', { name: 'Payment received' }));
      await waitFor(() => expect(screen.getByRole('status')).toBeTruthy());
      const saved = JSON.parse(localStorage.getItem('sc_store_orders_v1_all') || '[]');
      expect(saved[0].status).toBe('paid');
    } finally {
      fetchSpy.mockRestore();
    }
  });

  // REGRESSION — pehle "Payment received" bilkul fire-and-forget tha: local
  // list turant "paid" dikha deta tha bhale hi server ne reject kar diya ho
  // (race/already-refunded/network error), aur seller ko "student ko access
  // mil gaya" wala jhoota success message dikhta rehta. Ab server 'ok:false'
  // kahe to list 'pending' hi rehni chahiye aur ek saaf error dikhna chahiye.
  it('server "Payment received" reject kare (race/already-refunded) to local list "pending" hi rehti hai', async () => {
    state.currentUser = {
      ...state.currentUser,
      id: 'tea-1',
      name: 'Ravi Sir',
      role: 'teacher',
    } as never;
    localStorage.setItem(
      'sc_store_orders_v1_all',
      JSON.stringify([
        {
          id: 'o2',
          itemId: 'mine',
          itemTitle: 'Paid guide',
          buyerId: 'stu-1',
          buyerName: 'Aarav',
          sellerId: 'tea-1',
          amountPaise: 10000,
          currency: 'INR',
          status: 'pending',
          gateway: 'manual',
          platformFeePaise: 1500,
          sellerEarningPaise: 8500,
          createdAt: '2026-09-24T00:00:00.000Z',
          updatedAt: '2026-09-24T00:00:00.000Z',
        },
      ]),
    );
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockImplementation(async () =>
        new Response(JSON.stringify({ ok: false, error: 'not_payable', status: 'refunded' }), {
          status: 409,
          headers: { 'Content-Type': 'application/json' },
        }),
      );
    try {
      render(<SellerPanel />);
      fireEvent.click(screen.getByRole('button', { name: 'Payment received' }));
      await waitFor(() => expect(screen.getByText(/Payment mark nahi ho paya/)).toBeTruthy());
      const saved = JSON.parse(localStorage.getItem('sc_store_orders_v1_all') || '[]');
      // Local list badla hi nahi — server ne mana kiya to student ko galti se
      // "access mil gaya" wala jhoota bharosa nahi dena.
      expect(saved[0].status).toBe('pending');
    } finally {
      fetchSpy.mockRestore();
    }
  });
});

describe('Seller panel — payment gateway status', () => {
  it('kaunsa gateway live hai wahi dikhata hai (keys lagne par apne aap update)', async () => {
    state.currentUser = {
      ...state.currentUser,
      id: 'tea-1',
      name: 'Ravi Sir',
      role: 'teacher',
    } as never;
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({
          ok: true,
          active: 'manual',
          gateways: [
            { id: 'manual', label: 'Offline / manual settlement', configured: true },
            {
              id: 'razorpay',
              label: 'Razorpay (UPI / Card / Netbanking)',
              configured: false,
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    );
    try {
      render(<SellerPanel />);
      // "Offline / manual settlement" do jagah dikhta hai: active chip + list.
      await waitFor(() =>
        expect(screen.getAllByText('Offline / manual settlement').length).toBeGreaterThan(0),
      );
      expect(screen.getByText('Razorpay (UPI / Card / Netbanking)')).toBeTruthy();
      expect(screen.getByText('Live')).toBeTruthy();
      expect(screen.getByText('Configure nahi hai')).toBeTruthy();
      // Server ka jawab hi ye batata hai ki checkout dikhana hai ya offline.
      expect(screen.getByText(/Is waqt active:/)).toBeTruthy();
    } finally {
      fetchSpy.mockRestore();
    }
  });

  it('status fetch fail ho to panel chalta rehta hai (koi crash nahi)', async () => {
    state.currentUser = { ...state.currentUser, id: 'tea-1', role: 'teacher' } as never;
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('offline'));
    try {
      render(<SellerPanel />);
      expect(screen.getByText('Meri Books / Bikri')).toBeTruthy();
      await waitFor(() => expect(screen.getByText('Payment gateway')).toBeTruthy());
    } finally {
      fetchSpy.mockRestore();
    }
  });
});

describe('Payout — kamai claim karna', () => {
  const paidOrder = (id: string, itemId: string) => ({
    id,
    itemId,
    itemTitle: 'Book',
    buyerId: 'stu-1',
    buyerName: 'Aarav',
    sellerId: 'tea-1',
    amountPaise: 29900,
    currency: 'INR',
    status: 'paid',
    gateway: 'manual',
    platformFeePaise: 4485,
    sellerEarningPaise: 25415,
    createdAt: '2026-09-01T00:00:00.000Z',
    updatedAt: '2026-09-01T00:00:00.000Z',
  });

  beforeEach(() => {
    state.currentUser = { ...state.currentUser, id: 'tea-1', name: 'Ravi Sir', role: 'teacher' } as never;
    localStorage.setItem('sc_store_orders_v1_all', JSON.stringify([paidOrder('o1', 'bk-1')]));
  });

  it('claim karne layak rakam dikhti hai aur payout maangne par record banta hai', async () => {
    render(<SellerPanel />);
    const btn = await screen.findByRole('button', { name: /Payout maango \(₹254\.15\)/ });
    fireEvent.click(btn);
    await waitFor(() => expect(screen.getByRole('status')).toBeTruthy());
    expect(screen.getByRole('status').textContent).toMatch(/Payout request ban gayi/);

    const saved = JSON.parse(localStorage.getItem('sc_store_payouts_v1_tea-1') || '[]');
    expect(saved).toHaveLength(1);
    expect(saved[0]).toMatchObject({ sellerId: 'tea-1', amountPaise: 25415, status: 'pending' });
  });

  it('ek baar maangne ke baad dobara wahi rakam claim nahi hoti', async () => {
    render(<SellerPanel />);
    fireEvent.click(await screen.findByRole('button', { name: /Payout maango/ }));
    await waitFor(() => expect(localStorage.getItem('sc_store_payouts_v1_tea-1')).toBeTruthy());
    cleanup();
    render(<SellerPanel />);
    expect(await screen.findByRole('button', { name: /kuch pending nahi/ })).toHaveProperty(
      'disabled',
      true,
    );
  });
});

describe('Store me sort aur "Padho" ka rasta', () => {
  it('sort dropdown se daam/rating par order badalta hai', () => {
    state.marketplaceItems = [
      book({ id: 'cheap', title: 'Sasta notes', price: 'Free' }),
      book({ id: 'pricey', title: 'Mehngi guide', price: '₹499' }),
    ];
    render(<BookStore />);
    const titles = () =>
      screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent || '');

    fireEvent.change(screen.getByLabelText('Store ka sort'), { target: { value: 'price-low' } });
    expect(titles()[0]).toBe('Sasta notes');

    fireEvent.change(screen.getByLabelText('Store ka sort'), { target: { value: 'price-high' } });
    expect(titles()[0]).toBe('Mehngi guide');
  });

  it('jo book apne paas hai, uspar Padho button Study kholta hai', async () => {
    render(<BookStore />);
    fireEvent.click(screen.getByRole('button', { name: /Free me lo/ }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Padho' })).toBeTruthy());
    fireEvent.click(screen.getByRole('button', { name: 'Padho' }));
    expect(state.setCurrentView).toHaveBeenCalledWith('study');
  });

  it('detail sheet me file aur Meri Study dono ke raste hain', async () => {
    state.currentUser = { ...state.currentUser, purchasedItems: ['bk-1'] } as never;
    const openSpy = vi.fn();
    vi.stubGlobal('open', openSpy);
    render(<BookStore />);
    fireEvent.click(screen.getByRole('button', { name: 'Dekho' }));

    // File link listing se nahi, resolve ho kar khulta hai (local mode me
    // item.url hi file hai; cloud par private table se aata hai).
    fireEvent.click(screen.getByRole('button', { name: /File kholo/ }));
    await waitFor(() =>
      expect(openSpy).toHaveBeenCalledWith(
        'https://example.com/book.pdf',
        '_blank',
        'noopener,noreferrer',
      ),
    );

    fireEvent.click(screen.getByRole('button', { name: /Meri Study me padho/ }));
    expect(state.setCurrentView).toHaveBeenCalledWith('study');
    vi.unstubAllGlobals();
  });
});

describe('Seller panel — latest ratings', () => {
  it('apni books par aayi ratings kisne di, yahi dikhta hai', async () => {
    state.currentUser = { ...state.currentUser, id: 'tea-1', name: 'Ravi Sir', role: 'teacher' } as never;
    state.marketplaceItems = [book({ id: 'mine', authorId: 'tea-1', price: '₹299' })];
    localStorage.setItem(
      'sc_store_reviews_v1_seller',
      JSON.stringify([
        {
          id: 'rev_1',
          itemId: 'mine',
          orderId: 'o1',
          userId: 'stu-1',
          userName: 'Aarav',
          rating: 5,
          text: 'Bahut badhiya notes',
          createdAt: '2026-09-20T00:00:00.000Z',
        },
        {
          id: 'rev_other',
          itemId: 'someone-else-book',
          orderId: 'o9',
          userId: 'stu-2',
          userName: 'Diya',
          rating: 4,
          createdAt: '2026-09-19T00:00:00.000Z',
        },
      ]),
    );
    render(<SellerPanel />);
    expect(await screen.findByText('Latest ratings (1)')).toBeTruthy();
    expect(screen.getByText('Aarav')).toBeTruthy();
    expect(screen.getByText(/Bahut badhiya notes/)).toBeTruthy();
    // Dusre seller ki book ka review yahan nahi aata.
    expect(screen.queryByText('Diya')).toBeNull();
  });
});

describe('Dobara order nahi hota', () => {
  it('pending order ke baad detail sheet bhi buy button nahi dikhata', async () => {
    // Pehle ke test se purchasedItems carry na ho.
    state.currentUser = { ...state.currentUser, purchasedItems: [] };
    state.marketplaceItems = [book({ price: '₹299' })];
    render(<BookStore />);
    fireEvent.click(screen.getByRole('button', { name: /Kharido ₹299/ }));
    await waitFor(() => expect(screen.getByText('Payment pending')).toBeTruthy());

    // Card par: pending chip. Sheet me bhi dobara kharidne ka option nahi.
    fireEvent.click(screen.getByRole('button', { name: 'Dekho' }));
    expect(screen.getByText('Payment pending — seller confirm karega')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Kharido/ })).toBeNull();

    // Ek hi order bana.
    const orders = JSON.parse(localStorage.getItem('sc_store_orders_v1_all') || '[]');
    expect(orders).toHaveLength(1);
  });
});

describe('Order cancel — seller cancel kare, student dobara kharide', () => {
  it('seller pending order cancel karta hai aur pending list saaf hoti hai', async () => {
    state.currentUser = {
      ...state.currentUser,
      id: 'tea-1',
      name: 'Ravi Sir',
      role: 'teacher',
    } as never;
    localStorage.setItem(
      'sc_store_orders_v1_all',
      JSON.stringify([
        {
          id: 'o9',
          itemId: 'mine',
          itemTitle: 'Paid guide',
          buyerId: 'stu-1',
          buyerName: 'Aarav',
          sellerId: 'tea-1',
          amountPaise: 10000,
          currency: 'INR',
          status: 'pending',
          gateway: 'manual',
          platformFeePaise: 1500,
          sellerEarningPaise: 8500,
          createdAt: '2026-09-24T00:00:00.000Z',
          updatedAt: '2026-09-24T00:00:00.000Z',
        },
      ]),
    );
    // Server ka jawab ab genuinely await/check hota hai (fire-and-forget
    // nahi raha) — isliye local list tabhi "cancelled" hoti hai jab server
    // 'ok: true' kahe.
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockImplementation(async () =>
        new Response(JSON.stringify({ ok: true, orderId: 'o9', status: 'cancelled' }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      );
    try {
      render(<SellerPanel />);
      fireEvent.click(screen.getByRole('button', { name: 'Cancel Paid guide' }));
      await waitFor(() => expect(screen.getByRole('status')).toBeTruthy());
      expect(screen.getByText(/order cancel kar diya/)).toBeTruthy();
      expect(screen.getByText('Sab clear hai — koi payment pending nahi.')).toBeTruthy();
      const saved = JSON.parse(localStorage.getItem('sc_store_orders_v1_all') || '[]');
      expect(saved[0].status).toBe('cancelled');
    } finally {
      fetchSpy.mockRestore();
    }
  });

  // REGRESSION — pehle Cancel bhi fire-and-forget tha: local list turant
  // "cancelled" dikha deta tha bhale hi server ne reject kar diya ho (jaise
  // ek race me order isi beech 'paid' ho chuka ho). Seller ko galat bharosa
  // mil jaata ki "student dobara kharid sakta hai" jabki asli order abhi bhi
  // paid/active hi hai.
  it('server cancel reject kare (race — order isi beech paid ho chuka) to local list "pending" hi rehti hai', async () => {
    state.currentUser = {
      ...state.currentUser,
      id: 'tea-1',
      name: 'Ravi Sir',
      role: 'teacher',
    } as never;
    localStorage.setItem(
      'sc_store_orders_v1_all',
      JSON.stringify([
        {
          id: 'o9',
          itemId: 'mine',
          itemTitle: 'Paid guide',
          buyerId: 'stu-1',
          buyerName: 'Aarav',
          sellerId: 'tea-1',
          amountPaise: 10000,
          currency: 'INR',
          status: 'pending',
          gateway: 'manual',
          platformFeePaise: 1500,
          sellerEarningPaise: 8500,
          createdAt: '2026-09-24T00:00:00.000Z',
          updatedAt: '2026-09-24T00:00:00.000Z',
        },
      ]),
    );
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockImplementation(async () =>
        new Response(JSON.stringify({ ok: false, error: 'not_cancellable', status: 'paid' }), {
          status: 409,
          headers: { 'Content-Type': 'application/json' },
        }),
      );
    try {
      render(<SellerPanel />);
      fireEvent.click(screen.getByRole('button', { name: 'Cancel Paid guide' }));
      await waitFor(() => expect(screen.getByText(/Order cancel nahi ho paya/)).toBeTruthy());
      const saved = JSON.parse(localStorage.getItem('sc_store_orders_v1_all') || '[]');
      expect(saved[0].status).toBe('pending');
    } finally {
      fetchSpy.mockRestore();
    }
  });

  it('cancel ke baad student ko note dikhta hai aur dobara kharid sakta hai', async () => {
    state.currentUser = {
      ...state.currentUser,
      id: 'stu-1',
      role: 'student',
      purchasedItems: [],
    };
    state.marketplaceItems = [book({ price: '₹299' })];
    localStorage.setItem(
      'sc_store_orders_v1_all',
      JSON.stringify([
        {
          id: 'o10',
          itemId: 'bk-1',
          itemTitle: 'Organic Chemistry Deep Dive',
          buyerId: 'stu-1',
          buyerName: 'A',
          sellerId: 'tea-1',
          amountPaise: 29900,
          currency: 'INR',
          status: 'cancelled',
          gateway: 'manual',
          platformFeePaise: 4485,
          sellerEarningPaise: 25415,
          createdAt: '2026-09-24T00:00:00.000Z',
          updatedAt: '2026-09-24T09:00:00.000Z',
        },
      ]),
    );
    render(<BookStore />);
    // Cancel ka pata detail sheet me chalta hai, aur kharidne ka rasta khula hai.
    fireEvent.click(screen.getByRole('button', { name: 'Dekho' }));
    expect(
      screen.getByText(/Pichhla order seller ne cancel kar diya tha/),
    ).toBeTruthy();
    expect(screen.getAllByRole('button', { name: /Kharido ₹299/ }).length).toBeGreaterThan(0);

    // Dobara kharidne par naya order banta hai (purana cancelled hi rehta hai).
    // Sheet khuli hai to card + sheet dono me button hai → sheet wala (aakhri) dabao.
    const buys = screen.getAllByRole('button', { name: /Kharido ₹299/ });
    fireEvent.click(buys[buys.length - 1]);
    await waitFor(() => expect(screen.getByText('Payment pending')).toBeTruthy());
    const orders = JSON.parse(localStorage.getItem('sc_store_orders_v1_all') || '[]');
    const mine = orders.filter((o: { buyerId: string }) => o.buyerId === 'stu-1');
    expect(mine).toHaveLength(2);
    expect(mine.filter((o: { status: string }) => o.status === 'pending')).toHaveLength(1);
    expect(mine.filter((o: { status: string }) => o.status === 'cancelled')).toHaveLength(1);
  });
});

describe('Mere orders — student ko apne order ka haal ek jagah dikhe', () => {
  it('kharidne par order list me status dikhta hai', async () => {
    state.currentUser = { ...state.currentUser, purchasedItems: [] };
    state.marketplaceItems = [book({ price: 'Free' })];
    render(<BookStore />);
    fireEvent.click(screen.getByRole('button', { name: /Free me lo/ }));
    await waitFor(() => expect(screen.getByText('Mere orders (1)')).toBeTruthy());

    fireEvent.click(screen.getByRole('button', { name: /Mere orders \(1\)/ }));
    expect(screen.getByText('Paid')).toBeTruthy();
    // Title card par bhi hai aur order row me bhi — dono jagah dikhna sahi hai.
    expect(screen.getAllByText(/Organic Chemistry Deep Dive/).length).toBeGreaterThan(1);
  });

  it('cancel hua order list me saaf dikhta hai (dobara kharidne ka hint ke saath)', async () => {
    state.currentUser = { ...state.currentUser, purchasedItems: [] };
    state.marketplaceItems = [book({ price: '₹299' })];
    localStorage.setItem(
      'sc_store_orders_v1_all',
      JSON.stringify([
        {
          id: 'oc-1',
          itemId: 'bk-1',
          itemTitle: 'Organic Chemistry Deep Dive',
          buyerId: 'stu-1',
          buyerName: 'A',
          sellerId: 'tea-1',
          amountPaise: 29900,
          currency: 'INR',
          status: 'cancelled',
          gateway: 'manual',
          platformFeePaise: 4485,
          sellerEarningPaise: 25415,
          createdAt: '2026-09-24T00:00:00.000Z',
          updatedAt: '2026-09-24T09:00:00.000Z',
        },
      ]),
    );
    render(<BookStore />);
    fireEvent.click(screen.getByRole('button', { name: /Mere orders \(1\)/ }));
    expect(screen.getByText('Cancel hua')).toBeTruthy();
    expect(screen.getByText(/dobara kharid sakte ho/)).toBeTruthy();
  });

  it('explains that refund_review is unresolved and is not proof of a refund', () => {
    localStorage.setItem('sc_store_orders_v1_all', JSON.stringify([{
      id: 'refund-review-1',
      itemId: 'bk-1',
      itemTitle: 'Organic Chemistry Deep Dive',
      buyerId: 'stu-1',
      buyerName: 'Aarav',
      sellerId: 'tea-1',
      amountPaise: 29900,
      currency: 'INR',
      status: 'refund_review',
      gateway: 'razorpay',
      createdAt: '2026-10-08T10:00:00.000Z',
      updatedAt: '2026-10-08T11:00:00.000Z',
    }]));
    render(<BookStore />);
    fireEvent.click(screen.getByRole('button', { name: /Mere orders \(1\)/ }));
    expect(screen.getAllByText('Refund under review').length).toBeGreaterThan(0);
    expect(screen.getByText(/not a refund confirmation/i)).toBeTruthy();
    expect(screen.getByText(/Contact your school if you need help/i)).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Free me lo/ })).toBeNull();
  });

  it('doosre ke order apne "Mere orders" me nahi dikhte', () => {
    state.currentUser = {
      ...state.currentUser,
      id: 'stu-9',
      role: 'student',
      purchasedItems: [],
    };
    localStorage.setItem(
      'sc_store_orders_v1_all',
      JSON.stringify([
        {
          id: 'oc-2',
          itemId: 'bk-1',
          itemTitle: 'Organic Chemistry Deep Dive',
          buyerId: 'stu-1',
          buyerName: 'A',
          sellerId: 'tea-1',
          amountPaise: 29900,
          currency: 'INR',
          status: 'pending',
          gateway: 'manual',
          platformFeePaise: 4485,
          sellerEarningPaise: 25415,
          createdAt: '2026-09-24T00:00:00.000Z',
          updatedAt: '2026-09-24T00:00:00.000Z',
        },
      ]),
    );
    state.marketplaceItems = [book({ price: '₹299' })];
    render(<BookStore />);
    expect(screen.queryByText(/Mere orders/)).toBeNull();
  });
});

describe('Ratings sabko dikhti hain (sirf likhne wala kharidne wala ho)', () => {
  it('doosre student ki likhi rating detail sheet me dikhti hai', () => {
    state.currentUser = { ...state.currentUser, purchasedItems: [] };
    state.marketplaceItems = [book({ price: '₹299' })];
    // Dusre device/student ki rating device log me padi hai.
    localStorage.setItem(
      'sc_store_reviews_v1_all',
      JSON.stringify([
        {
          id: 'rev-1',
          itemId: 'bk-1',
          orderId: 'o-1',
          userId: 'stu-2',
          userName: 'Diya',
          rating: 5,
          text: 'Har chapter ka summary bahut kaam aaya',
          createdAt: '2026-09-24T00:00:00.000Z',
        },
      ]),
    );
    render(<BookStore />);
    fireEvent.click(screen.getByRole('button', { name: 'Dekho' }));
    expect(screen.getByText('Students ne kya likha')).toBeTruthy();
    expect(screen.getByText('Diya')).toBeTruthy();
    expect(screen.getByText('Har chapter ka summary bahut kaam aaya')).toBeTruthy();
    // Likhne ka form ab bhi sirf kharidne wale ko milta hai.
    expect(screen.getByText(/Rating wahi de sakta hai jisne ye book li ho/)).toBeTruthy();
  });
});

describe('Refund aur complaints — seller panel', () => {
  const paidOrderFixture = {
    id: 'o-refund-1',
    itemId: 'mine',
    itemTitle: 'Paid guide',
    buyerId: 'stu-1',
    buyerName: 'Aarav',
    sellerId: 'tea-1',
    amountPaise: 10000,
    currency: 'INR',
    status: 'paid',
    gateway: 'manual',
    platformFeePaise: 1500,
    sellerEarningPaise: 8500,
    createdAt: '2026-09-24T00:00:00.000Z',
    updatedAt: '2026-09-24T00:00:00.000Z',
  };

  beforeEach(() => {
    state.currentUser = {
      ...state.currentUser,
      id: 'tea-1',
      name: 'Ravi Sir',
      role: 'teacher',
    } as never;
  });

  it('seller paid order ko refund kar sakta hai', async () => {
    localStorage.setItem('sc_store_orders_v1_all', JSON.stringify([paidOrderFixture]));
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockImplementation(async () =>
        new Response(JSON.stringify({ ok: true, status: 'refunded' }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      );
    try {
      render(<SellerPanel />);
      const refundButtons = await screen.findAllByRole('button', { name: 'Refund' });
      fireEvent.click(refundButtons[0]);
      await waitFor(() => expect(screen.getByText(/refund ho gaya/)).toBeTruthy());
      const saved = JSON.parse(localStorage.getItem('sc_store_orders_v1_all') || '[]');
      expect(saved[0].status).toBe('refunded');
    } finally {
      fetchSpy.mockRestore();
    }
  });

  it('open complaint dikhta hai aur seller resolve kar sakta hai', async () => {
    localStorage.setItem(
      'sc_store_orders_v1_all',
      JSON.stringify([
        { ...paidOrderFixture, supportStatus: 'open', supportNote: 'Access nahi mila' },
      ]),
    );
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockImplementation(async () =>
        new Response(JSON.stringify({ ok: true, supportStatus: 'resolved' }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      );
    try {
      render(<SellerPanel />);
      expect(screen.getByText('Customer complaints (1)')).toBeTruthy();
      expect(screen.getByText('“Access nahi mila”')).toBeTruthy();
      fireEvent.change(screen.getByPlaceholderText('Apna jawab likho…'), {
        target: { value: 'Access de diya' },
      });
      fireEvent.click(screen.getByRole('button', { name: 'Resolve' }));
      await waitFor(() => expect(screen.getByText(/issue resolve kar diya/)).toBeTruthy());
      const saved = JSON.parse(localStorage.getItem('sc_store_orders_v1_all') || '[]');
      expect(saved[0].supportStatus).toBe('resolved');
      expect(saved[0].supportResolution).toBe('Access de diya');
    } finally {
      fetchSpy.mockRestore();
    }
  });
});

describe('Report a problem aur auto-expire — buyer side', () => {
  it('paid order par buyer complaint bhej sakta hai', async () => {
    state.currentUser = { ...state.currentUser, id: 'stu-1', role: 'student' };
    state.marketplaceItems = [book({ price: '₹299' })];
    localStorage.setItem(
      'sc_store_orders_v1_all',
      JSON.stringify([
        {
          id: 'o-issue-1',
          itemId: 'bk-1',
          itemTitle: 'Organic Chemistry Deep Dive',
          buyerId: 'stu-1',
          buyerName: 'Aarav',
          sellerId: 'tea-1',
          amountPaise: 29900,
          currency: 'INR',
          status: 'paid',
          gateway: 'manual',
          platformFeePaise: 4485,
          sellerEarningPaise: 25415,
          createdAt: '2026-09-24T00:00:00.000Z',
          updatedAt: '2026-09-24T00:00:00.000Z',
        },
      ]),
    );
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockImplementation(async () =>
        new Response(JSON.stringify({ ok: true, supportStatus: 'open' }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      );
    try {
      render(<BookStore />);
      fireEvent.click(screen.getByRole('button', { name: /Mere orders \(1\)/ }));
      fireEvent.click(screen.getByRole('button', { name: 'Problem hai?' }));
      fireEvent.change(screen.getByPlaceholderText(/Kya problem hai/), {
        target: { value: 'Access nahi mila' },
      });
      fireEvent.click(screen.getByRole('button', { name: 'Bhejo' }));
      await waitFor(() =>
        expect(screen.getByText(/Complaint seller tak pahunch gayi/)).toBeTruthy(),
      );
      const saved = JSON.parse(localStorage.getItem('sc_store_orders_v1_all') || '[]');
      expect(saved[0].supportStatus).toBe('open');
      expect(saved[0].supportNote).toBe('Access nahi mila');
    } finally {
      fetchSpy.mockRestore();
    }
  });

  it('48 ghante se pura pending order buyer khud cancel kar sakta hai', async () => {
    state.currentUser = { ...state.currentUser, id: 'stu-1', role: 'student' };
    state.marketplaceItems = [book({ price: '₹299' })];
    localStorage.setItem(
      'sc_store_orders_v1_all',
      JSON.stringify([
        {
          id: 'o-stuck-1',
          itemId: 'bk-1',
          itemTitle: 'Organic Chemistry Deep Dive',
          buyerId: 'stu-1',
          buyerName: 'Aarav',
          sellerId: 'tea-1',
          amountPaise: 29900,
          currency: 'INR',
          status: 'pending',
          gateway: 'manual',
          platformFeePaise: 4485,
          sellerEarningPaise: 25415,
          createdAt: '2020-01-01T00:00:00.000Z',
          updatedAt: '2020-01-01T00:00:00.000Z',
        },
      ]),
    );
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockImplementation(async () =>
        new Response(JSON.stringify({ ok: true, status: 'cancelled' }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      );
    try {
      render(<BookStore />);
      fireEvent.click(screen.getByRole('button', { name: /Mere orders \(1\)/ }));
      fireEvent.click(screen.getByRole('button', { name: 'Cancel karo, dobara try karo' }));
      await waitFor(() =>
        expect(screen.getByText(/ka pending order cancel ho gaya/)).toBeTruthy(),
      );
      const saved = JSON.parse(localStorage.getItem('sc_store_orders_v1_all') || '[]');
      expect(saved[0].status).toBe('cancelled');
    } finally {
      fetchSpy.mockRestore();
    }
  });
});


describe('Book Store sell desk', () => {
  it('teacher publish karta hai, aur wahi book store me live dikhti hai', async () => {
    state.currentUser = { ...state.currentUser, id: 'tea-1', name: 'Ravi Sir', role: 'teacher' };
    state.marketplaceItems = [];
    render(<BookStore />);

    fireEvent.click(screen.getByRole('button', { name: /Nayi book/i }));
    fireEvent.change(screen.getByLabelText('Title'), {
      target: { value: 'Rotational Motion Notes' },
    });
    fireEvent.change(screen.getByLabelText('Price'), { target: { value: '299' } });
    fireEvent.click(screen.getByRole('button', { name: /Publish to Book Store/i }));

    expect(state.addMarketplaceItem).toHaveBeenCalledTimes(1);
    const created = state.addMarketplaceItem.mock.calls[0][0] as ResourceItem;
    expect(created).toMatchObject({
      title: 'Rotational Motion Notes',
      price: '299',
      authorId: 'tea-1',
    });
    expect(screen.getByRole('status').textContent).toMatch(/Book Store me live hai/i);
  });

  it('nonsense price ko reject karta hai, silently store nahi karta', () => {
    state.currentUser = { ...state.currentUser, id: 'tea-1', name: 'Ravi Sir', role: 'teacher' };
    state.marketplaceItems = [];
    render(<BookStore />);

    fireEvent.click(screen.getByRole('button', { name: /Nayi book/i }));
    fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'Bad price book' } });
    fireEvent.change(screen.getByLabelText('Price'), { target: { value: 'abc' } });
    fireEvent.click(screen.getByRole('button', { name: /Publish to Book Store/i }));

    expect(state.addMarketplaceItem).not.toHaveBeenCalled();
    expect(screen.getByRole('alert').textContent).toMatch(/Price sirf number/i);
  });

  it('student ko sell desk nahi dikhta', () => {
    state.currentUser = { ...state.currentUser, role: 'student', id: 'stu-1' };
    state.marketplaceItems = [];
    render(<BookStore />);
    expect(screen.queryByText(/Book Store me becho/i)).toBeNull();
    expect(screen.queryByRole('button', { name: /Nayi book/i })).toBeNull();
  });
});
