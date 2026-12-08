import { Button } from '../ui/Button';
import React from 'react';
import { ChevronRight, Search, ShieldCheck, ShoppingCart, Star } from 'lucide-react';
import { StudentNavigationPortal } from '../layout/studentMobile/StudentNavigationPortal';

/**
 * Book Store — the supplied phone designs
 * (student/mobile/BookStore.tsx + BookCheckout.tsx).
 *
 * BookStore list: title, "By author", a star rating and the price on the right.
 * BookCheckout: a detail sheet — a "DIGITAL REFERENCE BOOK" chip, title, seller
 * line, then "Total payable" with one pay action.
 *
 * Both are one `StoreItem` in this store. The phone layout therefore keeps the
 * EXACT filtering the desktop does (class / subject / category / search /
 * sort), the featured + free rails, and calls the same `openDetail` so the real
 * purchase flow (and its UPI/adapter path) is untouched.
 */

export interface StoreBookCard {
  id: string;
  title: string;
  author: string;
  price: string;
  free: boolean;
  rating: number | null;
  category: string;
  className?: string;
  subject?: string;
  owned: boolean;
}

interface BookStoreMobileProps {
  cards: StoreBookCard[];
  featured: StoreBookCard[];
  free: StoreBookCard[];
  categories: string[];
  category: string;
  setCategory: (value: string) => void;
  classOptions: number[];
  classLevel: number | 'all';
  setClassLevel: (value: number | 'all') => void;
  subjectOptions: string[];
  subject: string;
  setSubject: (value: string) => void;
  query: string;
  setQuery: (value: string) => void;
  sort: string;
  setSort: (value: string) => void;
  sorts: { id: string; label: string }[];
  ownedCount: number;
  onOpen: (id: string) => void;
  notice: { text: string; tone: 'ok' | 'err' } | null;
  onDismissNotice: () => void;
  canSell: boolean;
  onSellerPanel: () => void;
}

export function BookStoreMobile({
  cards, featured, free, categories, category, setCategory, classOptions, classLevel,
  setClassLevel, subjectOptions, subject, setSubject, query, setQuery, sort, setSort,
  sorts, ownedCount, onOpen, notice, onDismissNotice, canSell, onSellerPanel,
}: BookStoreMobileProps) {
  const card = (item: StoreBookCard) => (
    <Button
      key={item.id}
      type="button"
      variant="ghost"
      className="smp-card smp-card--pad flex w-full flex-col items-stretch gap-1 text-left"
      aria-label={`Open book: ${item.title}`}
      onClick={() => onOpen(item.id)}
    >
      <span className="flex items-start justify-between gap-2">
        <span className="min-w-0">
          <span className="block text-sm font-bold leading-snug text-smp-ink">{item.title}</span>
          <span className="mt-0.5 block truncate text-xs text-smp-ink3">By {item.author}</span>
        </span>
        {item.category && <span className="smp-pill smp-pill--muted shrink-0">{item.category}</span>}
      </span>
      <span className="mt-1 flex items-center justify-between">
        <span className="inline-flex items-center gap-1 text-xs font-bold text-smp-ink">
          {item.rating !== null ? (
            <><Star size={11} className="fill-smp-amber text-smp-amber" aria-hidden="true" />{item.rating.toFixed(1)}</>
          ) : (
            <span className="text-smp-ink4">New</span>
          )}
          {item.owned && <span className="smp-pill smp-pill--emerald">Owned</span>}
        </span>
        <span className={`text-sm font-extrabold ${item.free ? 'text-smp-emerald' : 'text-smp-brand'}`}>{item.price}</span>
      </span>
      <span className="mt-0.5 flex items-center justify-end text-xs font-bold text-smp-brand">
        View details <ChevronRight size={11} aria-hidden="true" />
      </span>
    </Button>
  );

  return (
    <StudentNavigationPortal title="Book Store" active="book-store">
      <div className="smp-page">
        <div className="smp-stack flex flex-col">
          <div>
            <p className="smp-eyebrow text-smp-brand">Book store</p>
            <h1 className="mt-0.5 text-lg font-extrabold text-smp-ink">Books &amp; study material</h1>
            <p className="mt-0.5 text-xs text-smp-ink3">
              {cards.length} material{cards.length === 1 ? '' : 's'} · {ownedCount} aapke paas
            </p>
          </div>

          {notice && (
            <div role="status" className={`smp-card smp-card--tight flex items-start justify-between gap-2 text-xs ${notice.tone === 'err' ? 'text-smp-red' : 'text-smp-emerald'}`}>
              <span>{notice.text}</span>
              <Button type="button" variant="ghost" className="shrink-0" aria-label="Dismiss" onClick={onDismissNotice}>
                <ShoppingCart size={12} aria-hidden="true" />
              </Button>
            </div>
          )}

          <label className="smp-card smp-card--tight flex items-center gap-2">
            <Search size={15} className="shrink-0 text-smp-ink3" aria-hidden="true" />
            <input
              aria-label="Search books"
              placeholder="Search books, authors, topics…"
              className="min-w-0 flex-1 bg-transparent text-xs text-smp-ink outline-none"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </label>

          <div className="smp-tabs overflow-x-auto" aria-label="Categories">
            {categories.map((name) => (
              <Button
                key={name} type="button" variant="ghost" className="smp-tab shrink-0"
                aria-pressed={category === name} onClick={() => setCategory(name)}
              >
                {name}
              </Button>
            ))}
          </div>

          <div className="smp-tabs overflow-x-auto" aria-label="Class">
            <Button type="button" variant="ghost" className="smp-tab shrink-0" aria-pressed={classLevel === 'all'} onClick={() => setClassLevel('all')}>
              Sab class
            </Button>
            {classOptions.map((value) => (
              <Button key={value} type="button" variant="ghost" className="smp-tab shrink-0" aria-pressed={classLevel === value} onClick={() => setClassLevel(value)}>
                Class {value}
              </Button>
            ))}
          </div>

          {subjectOptions.length > 0 && (
            <div className="smp-tabs overflow-x-auto" aria-label="Subject">
              <Button type="button" variant="ghost" className="smp-tab shrink-0" aria-pressed={subject === 'all'} onClick={() => setSubject('all')}>
                Sab subject
              </Button>
              {subjectOptions.map((value) => (
                <Button key={value} type="button" variant="ghost" className="smp-tab shrink-0" aria-pressed={subject === value} onClick={() => setSubject(value)}>
                  {value}
                </Button>
              ))}
            </div>
          )}

          <label className="flex items-center gap-1.5 text-xs text-smp-ink3">
            Sort
            <select aria-label="Store ka sort" className="smp-select min-w-0 flex-1" value={sort} onChange={(event) => setSort(event.target.value)}>
              {sorts.map((option) => <option key={option.id} value={option.id}>{option.label}</option>)}
            </select>
          </label>

          {featured.length > 0 && (
            <section aria-label="Featured books">
              <h2 className="mb-1.5 text-xs font-bold text-smp-ink">Featured books</h2>
              <div className="space-y-2">{featured.slice(0, 3).map(card)}</div>
            </section>
          )}

          {free.length > 0 && (
            <section aria-label="Free resources">
              <h2 className="mb-1.5 text-xs font-bold text-smp-ink">Free resources</h2>
              <ul className="space-y-1.5">
                {free.slice(0, 4).map((item) => (
                  <li key={item.id}>
                    <Button
                      type="button" variant="ghost" className="smp-card smp-card--tight flex w-full items-center gap-2"
                      onClick={() => onOpen(item.id)}
                    >
                      <span className="min-w-0 flex-1 text-left">
                        <span className="block truncate text-xs font-bold text-smp-ink">{item.title}</span>
                        <span className="block text-xs text-smp-ink4">Free · {item.category || 'Resource'}</span>
                      </span>
                      <ChevronRight size={12} className="shrink-0 text-smp-ink4" aria-hidden="true" />
                    </Button>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section aria-label="Browse books">
            <h2 className="mb-1.5 text-xs font-bold text-smp-ink">Browse books</h2>
            {cards.length === 0 ? (
              <div className="smp-card smp-card--pad smp-empty">
                <strong className="block text-sm font-bold text-smp-ink">Koi material nahi mila</strong>
                <p className="mt-1">Class, subject ya search badal kar dekhein.</p>
              </div>
            ) : (
              <div className="space-y-2">{cards.map(card)}</div>
            )}
          </section>

          {canSell && (
            <Button type="button" variant="secondary" className="smp-btn smp-btn--outline smp-btn--block" onClick={onSellerPanel}>
              Open seller panel <ChevronRight size={12} aria-hidden="true" />
            </Button>
          )}

          <p className="flex items-start gap-1.5 text-xs text-smp-ink4">
            <ShieldCheck size={12} className="mt-0.5 shrink-0" aria-hidden="true" />
            Available payment options are shown during checkout. Paid orders may require confirmation.
          </p>
        </div>
      </div>
    </StudentNavigationPortal>
  );
}

export default BookStoreMobile;
