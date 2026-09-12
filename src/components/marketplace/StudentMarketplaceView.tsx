import React, { useMemo, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { trackEvent } from '../../lib/analytics';
import { isSafeExternalUrl, safeExternalUrl } from '../../lib/validate';
import { ResourceItem } from '../../types';
import { ShoppingBag, Search, Download, CreditCard, Star, FileText, BadgeCheck, X, CheckCircle2 } from 'lucide-react';
import { isDevPanelEnabled } from '../../lib/devPanel';

type ContentFilter = 'All' | ResourceItem['contentType'];

const CONTENT_TYPES: ContentFilter[] = ['All', 'Notes', 'Course', 'Test Series', 'Formula Sheet', 'Practice Set'];

export const StudentMarketplaceView: React.FC = () => {
  const { marketplaceItems, currentUser, updateUserProfile } = useApp();

  const [search, setSearch] = useState('');
  const [contentFilter, setContentFilter] = useState<ContentFilter>('All');
  const [tab, setTab] = useState<'browse' | 'library'>('browse');
  const [confirmItem, setConfirmItem] = useState<ResourceItem | null>(null);
  const [purchaseDone, setPurchaseDone] = useState<ResourceItem | null>(null);

  const purchased = currentUser.purchasedItems || [];
  const libraryItems = useMemo(
    () => marketplaceItems.filter((item) => purchased.includes(item.id)),
    [marketplaceItems, purchased]
  );

  // Filter + search across title, tag and author.
  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return marketplaceItems.filter((item) => {
      if (contentFilter !== 'All' && item.contentType !== contentFilter) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.tag.toLowerCase().includes(q) ||
        item.authorName.toLowerCase().includes(q)
      );
    });
  }, [marketplaceItems, search, contentFilter]);

  const isFree = (item: ResourceItem) => String(item.price ?? '').trim().toLowerCase() === 'free';
  const alreadyOwned = (item: ResourceItem) => purchased.includes(item.id);

  const confirmPurchase = () => {
    if (!confirmItem) return;
    const next = purchased.includes(confirmItem.id)
      ? purchased
      : [...purchased, confirmItem.id];
    updateUserProfile({ purchasedItems: next });
    setPurchaseDone(confirmItem);
    setConfirmItem(null);
    trackEvent('marketplace_purchase', { itemId: confirmItem.id, price: confirmItem.price });
    // Fire a (best-effort) receipt email to the buyer if their email is set.
    // M5: the endpoint requires the buyer's own session (receipts only go to
    // the signed-in account's address), so authorizedFetch() carries whichever
    // credential this login produced and retries once if it went stale — a
    // receipt used to fail silently with a 401 for exactly that reason.
    if (currentUser.email) {
      const item = confirmItem;
      void (async () => {
        try {
          const { authorizedFetch } = await import('../../services/serverAuth');
          // Best-effort receipt email: even a 401 must never block the purchase
          // itself. `profile` is what lets authorizedFetch re-mint an app
          // session when that (not a Supabase JWT) is the credential in play.
          await authorizedFetch(
            '/api/marketplace/purchase',
            {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ email: currentUser.email, itemTitle: item.title, price: item.price }),
            },
            { profile: currentUser as unknown as Record<string, unknown> }
          ).catch(() => {});
        } catch {
          // ignore — email is best-effort, never break the purchase UI
        }
      })();
    }
  };

  const accessNow = (item: ResourceItem) => {
    // Free/owned access instantly — just record it as owned.
    if (!purchased.includes(item.id)) {
      updateUserProfile({ purchasedItems: [...purchased, item.id] });
    }
    setPurchaseDone(item);
    trackEvent('marketplace_access', { itemId: item.id, price: item.price });
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-10">
      {/* Banner */}
      <div className="p-5 rounded-xl bg-gradient-to-r from-emerald-950/60 via-slate-900 to-slate-900 border border-emerald-500/30 text-white shadow-lg">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                Content Marketplace
              </span>
              <span className="text-xs font-mono font-semibold px-2 py-0.5 rounded bg-blue-500/20 text-blue-300 border border-blue-500/30">
                New
              </span>
            </div>
            <h1 className="text-xl sm:text-2xl font-black text-white mt-1">
              Browse Study Materials ({marketplaceItems.length})
            </h1>
            <p className="text-xs text-slate-300">
              Curated notes, courses, test series &amp; formula sheets from top faculty.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <ShoppingBag className="w-5 h-5 text-emerald-400" />
            <span className="text-xs text-slate-300">
              {purchased.length} item{purchased.length === 1 ? '' : 's'} in your library
            </span>
          </div>
        </div>
      </div>

      {/* Browse / Library tabs */}
      <div className="flex items-center gap-2 text-xs font-semibold">
        <button
          onClick={() => setTab('browse')}
          className={`px-3.5 py-1.5 rounded-lg transition ${tab === 'browse' ? 'bg-emerald-600 text-white font-bold' : 'text-slate-400 hover:text-slate-200'}`}
        >
          Browse All
        </button>
        <button
          onClick={() => setTab('library')}
          className={`px-3.5 py-1.5 rounded-lg transition ${tab === 'library' ? 'bg-emerald-600 text-white font-bold' : 'text-slate-400 hover:text-slate-200'}`}
        >
          My Library ({purchased.length})
        </button>
      </div>

      {tab === 'library' ? (
        libraryItems.length === 0 ? (
          <div className="p-8 text-center bg-slate-900 border border-slate-800 rounded-xl space-y-3">
            <ShoppingBag className="w-8 h-8 text-slate-600 mx-auto" />
            <p className="text-sm font-bold text-white">Your library is empty</p>
            <p className="text-slate-400 text-xs">Free materials land here instantly; paid ones appear here after checkout.</p>
            <button
              onClick={() => setTab('browse')}
              className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold"
            >
              Browse materials
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {libraryItems.map((item) => (
              <div key={item.id} className="flex flex-col p-4 rounded-xl bg-slate-900 border border-emerald-500/30 shadow-sm">
                <span className="text-[10px] font-mono font-semibold uppercase tracking-wider text-emerald-300 border border-emerald-500/30 bg-emerald-500/10 px-1.5 py-0.5 rounded self-start">
                  {item.contentType}
                </span>
                <h3 className="mt-2 text-sm font-bold text-white leading-snug line-clamp-3">{item.title}</h3>
                <p className="mt-1 text-[11px] text-slate-400">by {item.authorName} • {item.tag}</p>
                <div className="mt-4 pt-3 border-t border-slate-800">
                  {item.url && isSafeExternalUrl(item.url) ? (
                    <a
                      href={safeExternalUrl(item.url)!}
                      target="_blank"
                      rel="noreferrer"
                      className="flex items-center justify-center gap-2 text-xs font-bold text-white w-full py-2 rounded-lg bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 transition"
                    >
                      <Download className="w-4 h-4" />
                      Open / Download
                    </a>
                  ) : (
                    <p className="text-[11px] text-amber-300 bg-amber-950/40 border border-amber-500/30 rounded-lg px-3 py-2">
                      The author has not attached a file or link yet — check back soon.
                    </p>
                  )}
                </div>
              </div>
            ))}
          </div>
        )
      ) : (
      <>
      {/* Search + Filter */}
      <div className="space-y-3">
        <div className="flex items-center gap-2 bg-slate-900 border border-slate-800 rounded-xl px-3 py-2.5">
          <Search className="w-4 h-4 text-slate-500 shrink-0" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by title, subject (JEE/NEET) or author…"
            className="bg-transparent text-sm text-slate-200 placeholder:text-slate-500 outline-none flex-1 min-w-0"
          />
          {search && (
            <button onClick={() => setSearch('')} className="text-slate-500 hover:text-slate-300" aria-label="Clear search">
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-2 flex-wrap border-b border-slate-800 pb-2 text-xs font-semibold">
          {CONTENT_TYPES.map((ct) => (
            <button
              key={ct}
              onClick={() => setContentFilter(ct)}
              className={`px-3.5 py-1.5 rounded-lg transition ${
                contentFilter === ct ? 'bg-emerald-600 text-white font-bold' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {ct}
            </button>
          ))}
        </div>
      </div>

      {/* Grid */}
      {filteredItems.length === 0 ? (
        <div className="p-8 text-center bg-slate-900 border border-slate-800 rounded-xl space-y-3">
          <ShoppingBag className="w-8 h-8 text-slate-600 mx-auto" />
          <p className="text-slate-400 text-xs">No study materials match your search.</p>
          <button
            onClick={() => { setSearch(''); setContentFilter('All'); }}
            className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-semibold"
          >
            Clear filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredItems.map((item) => {
            const free = isFree(item);
            const owned = alreadyOwned(item);
            return (
              <div
                key={item.id}
                className="flex flex-col p-4 rounded-xl bg-slate-900 border border-slate-800 shadow-sm hover:border-emerald-500/40 hover:shadow-lg hover:shadow-emerald-900/20 transition"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <div className="w-9 h-9 rounded-lg bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center shrink-0">
                      <FileText className="w-4 h-4 text-emerald-400" />
                    </div>
                    <div className="min-w-0">
                      <span className="text-[10px] font-mono font-semibold uppercase tracking-wider text-emerald-300 border border-emerald-500/30 bg-emerald-500/10 px-1.5 py-0.5 rounded">
                        {item.contentType}
                      </span>
                    </div>
                  </div>
                  <span className="text-sm font-black text-white shrink-0">{item.price}</span>
                </div>

                <h3 className="mt-3 text-sm font-bold text-white leading-snug line-clamp-3">{item.title}</h3>

                <div className="mt-2 flex items-center gap-2 flex-wrap">
                  <span className="text-[10px] px-2 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700">
                    {item.tag}
                  </span>
                  <span className="flex items-center gap-1 text-[11px] text-slate-400">
                    <Star className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />
                    {item.rating}
                  </span>
                </div>

                <div className="mt-3 flex items-center justify-between">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="text-[11px] text-slate-300 truncate">by {item.authorName}</span>
                  </div>
                  <span className="text-[11px] text-slate-500 shrink-0">
                    {item.downloads} downloads
                  </span>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-800 flex items-center gap-2">
                  {owned ? (
                    <span className="flex items-center gap-1.5 text-xs font-semibold text-emerald-300 w-full justify-center py-2 rounded-lg bg-emerald-500/10 border border-emerald-500/30">
                      <CheckCircle2 className="w-4 h-4" />
                      In Your Library
                    </span>
                  ) : free ? (
                    <button
                      onClick={() => accessNow(item)}
                      className="flex items-center justify-center gap-2 text-xs font-bold text-white w-full py-2 rounded-lg bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 transition active:scale-[0.98]"
                    >
                      <Download className="w-4 h-4" />
                      Download / Access Now
                    </button>
                  ) : (
                    <button
                      onClick={() => setConfirmItem(item)}
                      className="flex items-center justify-center gap-2 text-xs font-bold text-white w-full py-2 rounded-lg bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 transition active:scale-[0.98]"
                    >
                      <CreditCard className="w-4 h-4" />
                      Buy Now · {item.price}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      </>
      )}

      {/* Buy Now confirm modal */}
      {confirmItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-fadeIn">
          <div className="w-full max-w-md rounded-2xl bg-slate-900 border border-slate-700 shadow-2xl overflow-hidden">
            <div className="p-5 border-b border-slate-800 flex items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <CreditCard className="w-4 h-4 text-blue-400" />
                  <span className="text-xs font-bold uppercase tracking-wider text-blue-300">Checkout</span>
                </div>
                <h3 className="text-base font-black text-white mt-1">
                  {isDevPanelEnabled() ? 'Checkout — demo purchase (no charge)' : 'Add to your library (no charge)'}
                </h3>
                <p className="text-xs text-slate-400 mt-1">
                  {isDevPanelEnabled()
                    ? "Live Razorpay / Stripe checkout is outside this demo's scope. Confirm below to add this title to your library."
                    : 'Card and UPI payments are not open yet. Confirm below to add this title to your library for now — no charge is made.'}
                </p>
              </div>
              <button onClick={() => setConfirmItem(null)} className="text-slate-400 hover:text-white p-1" aria-label="Close">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-400">{confirmItem.title}</span>
                <span className="font-bold text-white">{confirmItem.price}</span>
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-400">Author</span>
                <span className="text-slate-200">{confirmItem.authorName}</span>
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-400">Type</span>
                <span className="text-slate-200">{confirmItem.contentType}</span>
              </div>
              {purchased.includes(confirmItem.id) && (
                <p className="text-[11px] text-emerald-300">This item is already in your library.</p>
              )}
            </div>

            <div className="p-4 pt-0 flex items-center gap-2">
              <button
                onClick={() => setConfirmItem(null)}
                className="flex-1 px-4 py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-sm font-semibold"
              >
                Cancel
              </button>
              <button
                onClick={confirmPurchase}
                className="flex items-center justify-center gap-2 flex-1 px-4 py-2.5 rounded-lg bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white text-sm font-bold active:scale-[0.98] transition"
              >
                <BadgeCheck className="w-4 h-4" />
                {purchased.includes(confirmItem.id)
                  ? 'Already Owned'
                  : isDevPanelEnabled()
                  ? 'Confirm Demo Purchase'
                  : 'Add to my library'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Success toast */}
      {purchaseDone && (
        <div className="fixed bottom-24 md:bottom-6 right-4 z-50 animate-fadeIn">
          <div className="flex items-center gap-2.5 px-4 py-3 rounded-xl bg-emerald-600 text-white shadow-lg shadow-emerald-900/40 border border-emerald-400/40">
            <CheckCircle2 className="w-5 h-5 shrink-0" />
            <span className="text-xs font-semibold">
              Added "{purchaseDone.title.slice(0, 40)}{purchaseDone.title.length > 40 ? '…' : ''}" to your library.
            </span>
            <button onClick={() => setPurchaseDone(null)} className="ml-1 text-emerald-100 hover:text-white" aria-label="Dismiss">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
