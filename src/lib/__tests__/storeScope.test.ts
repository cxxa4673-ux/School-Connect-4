/** @vitest-environment jsdom */
import { describe, expect, it } from 'vitest';
import {
  filterStoreItems,
  isStoreListed,
  listedStoreItems,
  publishChecklist,
  publishedFlags,
  storeBadge,
  sortStoreItems,
  storeClassOptions,
  storeSubjectOptions,
} from '../storeScope';
import type { StoreItem } from '../../types.store';

const item = (patch: Partial<StoreItem>): StoreItem => ({
  id: 'x',
  title: 'Organic Chemistry Deep Dive',
  tag: 'Class 12',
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

describe('store listing rules', () => {
  it('sirf published (storeVisible) items list hote hain', () => {
    expect(isStoreListed(item({}))).toBe(true);
    expect(isStoreListed(item({ storeVisible: false, approvalStatus: 'draft' }))).toBe(false);
    expect(isStoreListed(item({ approvalStatus: 'rejected' }))).toBe(false);
  });

  it('bundled editorial material store me nahi jata (wo Library me rehta hai)', () => {
    expect(isStoreListed(item({ isBundled: true, storeVisible: false }))).toBe(false);
    expect(listedStoreItems([item({ id: 'a' }), item({ id: 'b', storeVisible: false })])).toHaveLength(1);
  });
});

describe('filters', () => {
  const items = [
    item({ id: 'c12chem', classLevel: 'Class 12', subject: 'Chemistry' }),
    item({ id: 'c9phy', classLevel: 'Class 9', subject: 'Physics', title: 'Ray Optics Guide' }),
    item({ id: 'noclass', classLevel: undefined, subject: 'Chemistry', title: 'General Chemistry Notes' }),
  ];

  it('class chips 6–12 hamesha dete hain (items se aage)', () => {
    const classes = storeClassOptions(items);
    expect(classes).toEqual([6, 7, 8, 9, 10, 11, 12]);
  });

  it('subject options items se aate hain', () => {
    expect(storeSubjectOptions(items)).toEqual(['Chemistry', 'Physics']);
  });

  it('class filter ke saath class-na-bataye items bhi rehte hain', () => {
    const out = filterStoreItems(items, { classLevel: 12, subject: 'all' });
    expect(out.map((i) => i.id).sort()).toEqual(['c12chem', 'noclass']);
  });

  it('subject + search dono lagte hain', () => {
    expect(filterStoreItems(items, { classLevel: 'all', subject: 'Physics' }).map((i) => i.id)).toEqual(['c9phy']);
    expect(
      filterStoreItems(items, { classLevel: 'all', subject: 'all', query: 'organic' }).map((i) => i.id),
    ).toEqual(['c12chem']);
    expect(
      filterStoreItems(items, { classLevel: 'all', subject: 'all', query: 'quantum tunnelling' }),
    ).toEqual([]);
    expect(
      filterStoreItems(items, { classLevel: 'all', subject: 'all', query: 'ray optics' }).map((i) => i.id),
    ).toEqual(['c9phy']);
  });
});

describe('badge: FREE ya PAID · ₹', () => {
  it('free aur paid alag dikhte hain', () => {
    expect(storeBadge({ price: 'Free' })).toEqual({ kind: 'free', label: 'FREE', priceLabel: 'Free' });
    const paid = storeBadge({ price: '₹299' });
    expect(paid.kind).toBe('paid');
    expect(paid.label).toBe('PAID · ₹299');
  });
});

describe('publish checklist (moderation queue nahi — bas publish ke waqt check)', () => {
  const good = {
    title: 'Organic Chemistry Deep Dive',
    contentType: 'Book' as const,
    subject: 'Chemistry' as const,
    classLevel: 'Class 12',
    url: 'https://example.com/book.pdf',
    price: 'Free',
    authorName: 'Ravi Sir',
  };

  it('poori listing pass hoti hai', () => {
    expect(publishChecklist(good)).toEqual({ ok: true, problems: [] });
  });

  it('adhuri listing ke problems batate hain', () => {
    const check = publishChecklist({ ...good, title: 'X', subject: '' as never, url: 'drive' });
    expect(check.ok).toBe(false);
    expect(check.problems.join(' ')).toMatch(/naam/);
    expect(check.problems.join(' ')).toMatch(/Subject/);
    expect(check.problems.join(' ')).toMatch(/link/);
  });

  it('NCERT material paid nahi ho sakta (wo free hai)', () => {
    // A price with no number in it is parsed as ₹0, i.e. a free download. The
    // checklist used to pass it because it only asked "is it positive?".
    // (\`₹ 299/-\` is deliberately NOT in this list: the parser reads the number
    // out of it, so it is a real ₹299 listing, not a free one.)
    for (const price of ['abc', 'Contact me', 'N/A']) {
      const bad = publishChecklist({ ...good, price });
      expect(bad.ok, price).toBe(false);
      expect(bad.problems.join(' ')).toMatch(/sirf number/);
    }
    expect(publishChecklist({ ...good, price: 'Free' }).ok).toBe(true);
    expect(publishChecklist({ ...good, price: '' }).ok).toBe(true);
    expect(publishChecklist({ ...good, price: '299' }).ok).toBe(true);
    const check = publishChecklist({ ...good, title: 'NCERT Physics Class 12', price: '₹299' });
    expect(check.ok).toBe(false);
    expect(check.problems.join(' ')).toMatch(/NCERT/);
    // Free rakhne par chal jata hai.
    expect(publishChecklist({ ...good, title: 'NCERT Physics Class 12', price: 'Free' }).ok).toBe(true);
  });

  it('paid book par naam likhna zaroori hai', () => {
    const check = publishChecklist({ ...good, price: '₹99', authorName: '' });
    expect(check.ok).toBe(false);
    expect(check.problems.join(' ')).toMatch(/naam/);
  });

  it('publishedFlags checklist ke hisaab se decide hote hain', () => {
    expect(publishedFlags(good)).toEqual({ storeVisible: true, approvalStatus: 'approved' });
    expect(publishedFlags({ ...good, url: '' })).toEqual({
      storeVisible: false,
      approvalStatus: 'draft',
    });
  });
});

describe('sort — naye / rating / daam', () => {
  const items = [
    item({ id: 'old-cheap', price: 'Free', rating: 3, createdAt: '2026-01-01T00:00:00.000Z' }),
    item({ id: 'new-pricey', price: '₹299', rating: 4.9, createdAt: '2026-09-01T00:00:00.000Z' }),
    item({ id: 'mid', price: '₹99', rating: 4.2, createdAt: '2026-05-01T00:00:00.000Z' }),
  ];

  it('naye pehle (default)', () => {
    expect(sortStoreItems(items, 'new').map((i) => i.id)).toEqual(['new-pricey', 'mid', 'old-cheap']);
  });

  it('rating sabse zyada pehle', () => {
    expect(sortStoreItems(items, 'rating').map((i) => i.id)).toEqual(['new-pricey', 'mid', 'old-cheap']);
  });

  it('daam kam se zyada (free sabse pehle)', () => {
    expect(sortStoreItems(items, 'price-low').map((i) => i.id)).toEqual(['old-cheap', 'mid', 'new-pricey']);
  });

  it('daam zyada se kam', () => {
    expect(sortStoreItems(items, 'price-high').map((i) => i.id)).toEqual(['new-pricey', 'mid', 'old-cheap']);
  });

  it('barabar rating/daam par naya pehle, aur original list nahi badalti', () => {
    const same = [
      item({ id: 'a', price: '₹10', createdAt: '2026-01-01T00:00:00.000Z' }),
      item({ id: 'b', price: '₹10', createdAt: '2026-06-01T00:00:00.000Z' }),
    ];
    expect(sortStoreItems(same, 'price-low').map((i) => i.id)).toEqual(['b', 'a']);
    expect(same.map((i) => i.id)).toEqual(['a', 'b']);
  });
});

describe('priceIsUnreadable / priceMeansFree', () => {
  it('flags a price that would silently become a free download', async () => {
    const { priceIsUnreadable } = await import('../storeScope');
    // `parsePriceToPaise` keeps the digits, so "₹299" is a genuine ₹299 — only
    // a price with NO digits at all loses its meaning and becomes free.
    expect(priceIsUnreadable('₹?')).toBe(true);
    expect(priceIsUnreadable('Contact me')).toBe(true);
    expect(priceIsUnreadable('N/A')).toBe(true);
  });

  it('leaves genuinely free and genuinely paid prices alone', async () => {
    const { priceIsUnreadable } = await import('../storeScope');
    for (const price of ['', '   ', 'Free', 'FREE', '0', '—', '299', '₹299', '1,499']) {
      expect(priceIsUnreadable(price)).toBe(false);
    }
  });

  it('knows which prices mean free', async () => {
    const { priceMeansFree } = await import('../storeScope');
    expect(priceMeansFree('')).toBe(true);
    expect(priceMeansFree('free')).toBe(true);
    expect(priceMeansFree('299')).toBe(false);
  });
});
