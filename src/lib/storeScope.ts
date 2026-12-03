import type { ResourceItem } from '../types';
import type { StoreItem } from '../types.store';
import { formatPrice, isFreeItem, parsePriceToPaise } from '../types.store';

/**
 * Book Store ke browse rules — sab pure functions, isliye UI aur test dono
 * ek hi sach par chalte hain.
 */

/**
 * Store me wahi cheez dikhti hai jo publish-checklist pass kar chuki ho.
 * Bundled editorial material Library me rehta hai — store **marketplace** hai
 * (teacher/admin ki apni books), isliye wahan nahi dikhata.
 */
export const isStoreListed = (item: StoreItem): boolean =>
  item.storeVisible === true && item.approvalStatus !== 'rejected';

export const listedStoreItems = (items: StoreItem[]): StoreItem[] =>
  items.filter(isStoreListed);

export const classNumberOf = (value?: string | number): number => {
  const n = parseInt(String(value ?? '').replace(/\D/g, ''), 10);
  return Number.isFinite(n) && n >= 1 && n <= 12 ? n : 0;
};

export const STORE_CLASS_RANGE = [6, 7, 8, 9, 10, 11, 12] as const;

/** Store me jo classes maujood hain (+ hamesha 6–12 range). */
export const storeClassOptions = (items: StoreItem[]): number[] => {
  const found = new Set<number>(STORE_CLASS_RANGE);
  items.forEach((i) => {
    const n = classNumberOf(i.classLevel);
    if (n) found.add(n);
  });
  return [...found].sort((a, b) => a - b);
};

export const storeSubjectOptions = (items: StoreItem[]): string[] =>
  [...new Set(items.map((i) => (i.subject || '').trim()).filter(Boolean))].sort();

export type StoreSort = 'new' | 'rating' | 'price-low' | 'price-high';

export const STORE_SORTS: Array<{ id: StoreSort; label: string }> = [
  { id: 'new', label: 'Naye pehle' },
  { id: 'rating', label: 'Rating' },
  { id: 'price-low', label: 'Daam: kam se zyada' },
  { id: 'price-high', label: 'Daam: zyada se kam' },
];

/** Store ka sort — rating/daam par, aur barabar hone par naye pehle. */
export const sortStoreItems = (items: StoreItem[], sort: StoreSort): StoreItem[] => {
  const byNew = (a: StoreItem, b: StoreItem) =>
    String(b.createdAt || '').localeCompare(String(a.createdAt || ''));
  const list = [...items];
  switch (sort) {
    case 'rating':
      return list.sort(
        (a, b) => (Number(b.rating) || 0) - (Number(a.rating) || 0) || byNew(a, b),
      );
    case 'price-low':
      return list.sort(
        (a, b) => parsePriceToPaise(a.price) - parsePriceToPaise(b.price) || byNew(a, b),
      );
    case 'price-high':
      return list.sort(
        (a, b) => parsePriceToPaise(b.price) - parsePriceToPaise(a.price) || byNew(a, b),
      );
    case 'new':
    default:
      return list.sort(byNew);
  }
};

export type StoreFilter = {
  classLevel: number | 'all';
  subject: string | 'all';
  query?: string;
};

export const filterStoreItems = (
  items: StoreItem[],
  filter: StoreFilter,
): StoreItem[] => {
  const q = (filter.query || '').trim().toLowerCase();
  return items.filter((item) => {
    if (filter.classLevel !== 'all') {
      const n = classNumberOf(item.classLevel);
      // Class na batayi ho to sab classes me dikhao (purane/bundled items).
      if (n && n !== filter.classLevel) return false;
    }
    if (filter.subject !== 'all' && (item.subject || '') !== filter.subject) return false;
    if (q) {
      const hay = `${item.title} ${item.authorName || ''} ${item.subject || ''} ${item.description || ''} ${item.chapter || ''} ${item.tag || ''} ${(item.topics || []).join(' ')}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
};

/** Card par badge: FREE (emerald) ya PAID · ₹299 (amber). */
export type StoreBadge = { kind: 'free' | 'paid'; label: string; priceLabel: string };

export const storeBadge = (item: Pick<ResourceItem, 'price'>): StoreBadge =>
  isFreeItem(item)
    ? { kind: 'free', label: 'FREE', priceLabel: 'Free' }
    : { kind: 'paid', label: `PAID · ${formatPrice(item.price)}`, priceLabel: formatPrice(item.price) };

/* --------------------------------------------------------- publish checklist */

/**
 * Does this listing's price text MEAN free?
 *
 * `parsePriceToPaise` folds unreadable text ("Contact me", "abc", "—") to 0, and
 * 0 means settled/free in `buildOrder`. The publish checklist and the seller
 * forms now refuse such text, but listings created BEFORE that guard are still
 * in the store — so the buy path must not turn "₹299" or "Contact me" into a
 * free download either. Only an empty price or an explicit free word is free;
 * anything else must parse to a positive amount.
 */
export const priceMeansFree = (price?: string | null): boolean => {
  const raw = String(price ?? '').trim();
  if (!raw) return true;
  if (/^(free|nil|none|0|—|-)$/i.test(raw)) return true;
  return parsePriceToPaise(raw) === 0;
};

/** A paid-looking price the parser cannot read — the seller must be asked. */
export const priceIsUnreadable = (price?: string | null): boolean => {
  const raw = String(price ?? '').trim();
  if (!raw) return false;
  if (/^(free|nil|none|0|—|-)$/i.test(raw)) return false;
  return parsePriceToPaise(raw) === 0;
};

export type PublishCheck = { ok: boolean; problems: string[] };

/**
 * Auto-checklist — moderation queue nahi, bas publish ke waqt check.
 * Isse store me adhura ya galat listing nahi jata, aur NCERT (jo free hai)
 * kisi bhi haal me paid mark nahi ho sakti.
 */
export const publishChecklist = (
  item: Partial<StoreItem>,
): PublishCheck => {
  const problems: string[] = [];
  const title = (item.title || '').trim();
  if (title.length < 4) problems.push('Book ka naam kam se kam 4 letter ka ho.');
  if (!item.contentType) problems.push('Material ka type chuno (Book / Notes / Practice Set…).');
  if (!(item.subject || '').trim()) problems.push('Subject likhna zaroori hai.');
  if (!(item.classLevel || '').trim()) problems.push('Class chunna zaroori hai.');

  const url = (item.url || '').trim();
  if (!/^https?:\/\/\S+\.\S+/i.test(url)) {
    // PDF hi nahi — video lectures aur baaki media bhi store me ja sakte hain,
    // isliye message type-neutral rakha hai.
    problems.push('Sahi link daalo (https:// se shuru) — PDF, video ya Drive ka.');
  }

  /**
   * A price the parser cannot read is ZERO, and zero means free.
   *
   * The checklist only asked "is it positive?" — so a teacher who typed "abc",
   * "₹ 299/-" or "Contact me" published a listing that passed every check and
   * then handed the PDF to every student for free (`parsePriceToPaise` returns 0,
   * the order is created settled). Same rule as the seller form: empty or the
   * word "free" means free; anything else must contain a number.
   */
  if (priceIsUnreadable(item.price)) {
    problems.push('Price me sirf number likho (jaise 299 ya ₹299) — warna listing free ban jayegi.');
  }
  const paise = parsePriceToPaise(item.price);
  if (paise > 0 && /ncert/i.test(`${title} ${item.description || ''}`)) {
    problems.push('NCERT material free hi rahega — uski keemat nahi lag sakti.');
  }
  if (paise > 0 && !(item.authorName || '').trim()) {
    problems.push('Paid book par teacher/admin ka naam dikhna chahiye.');
  }
  return { ok: problems.length === 0, problems };
};

/** Publish ke baad item ke flags (checklist pass ho tabhi approved). */
export const publishedFlags = (item: Partial<StoreItem>) => {
  const check = publishChecklist(item);
  return {
    storeVisible: check.ok,
    approvalStatus: check.ok ? ('approved' as const) : ('draft' as const),
  };
};
