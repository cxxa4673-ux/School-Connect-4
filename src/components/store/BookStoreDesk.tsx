import React, { useEffect, useMemo, useState } from 'react';
import { useEscapeClose } from '../../lib/useEscapeClose';
import { motion, AnimatePresence } from 'motion/react';
import { useApp } from '../../context/AppContext';
import { canUserAccessView } from '../../lib/viewRoute';
import { STUDY_REPOSITORY_ITEMS } from '../../data/studyRepository';
import {
  filterStoreItems,
  listedStoreItems,
  sortStoreItems,
  priceIsUnreadable,
  STORE_SORTS,
  storeBadge,
  classNumberOf,
  storeSubjectOptions,
  type StoreSort,
} from '../../lib/storeScope';
import { dateInAppZoneFromIso } from '../../lib/appDate';
import { logger } from '../../lib/logger';
import { userFacingMessage } from '../../lib/userFacingError';
import {
  buildReview,
  canReview,
  createOrder,
  cancelledOrderFor,
  contentUrlFor,
  entitledItemIds,
  ownedItemIds,
  revokedItemIds,
  isExpiredPending,
  loadOrders,
  loadReviews,
  reviewsForItem,
  pendingOrderFor,
  raiseOrderIssueLocal,
  ratingForItem,
  fetchOrders,
  saveOrders,
  saveReviews,
  updateOrderStatus,
} from '../../services/storeService';
import {
  formatPaise,
  formatPrice,
  parsePriceToPaise,
  type StoreItem,
  type StoreOrder,
  type StoreReview,
} from '../../types.store';
import { buildUpiCheckoutFromNote } from '../../services/payments/adapters/upi';
import { StaggerItem, StaggerList } from '../ui/animations';
import { StoreSellerDesk } from './StoreSellerDesk';
import { PurchasedShelf } from './PurchasedShelf';
import {
  BookOpen,
  ChevronDown,
  Filter,
  Search,
  Star,
  ShoppingCart,
  CheckCircle2,
  Clock,
  X,
  Store,
  Loader2,
} from 'lucide-react';

/**
 * Book Store — koi bhi teacher/apni book bech sake.
 *
 * Library (school material) se alag: yahan **sab** books hain (global), free
 * ya paid. Kharidne/le lene par wahi item "Meri Study" (Study page) me chala
 * jata hai — Library ek hi base rehti hai.
 *
 * Payment: gateway configured ho to wahi checkout khulta hai; warna manual
 * (offline) flow — order `pending` rehta hai aur seller apne panel se
 * "Payment received" mark karta hai.
 */

/** Template button vocabulary for this screen (see ChapterPage's adapter). */
type StoreButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  size?: 'sm' | 'md';
  fullWidth?: boolean;
  stateful?: boolean;
};

const Btn: React.FC<StoreButtonProps> = ({
  variant = 'secondary',
  size = 'md',
  fullWidth,
  stateful: _stateful,
  className,
  children,
  ...rest
}) => (
  <button
    type="button"
    className={[
      'btn',
      variant === 'primary'
        ? 'btn-primary'
        : variant === 'ghost'
          ? 'btn-quiet'
          : variant === 'danger'
            ? 'btn-danger-text'
            : 'btn-outline',
      size === 'sm' ? 'btn-sm' : '',
      fullWidth ? 'w-full' : '',
      className ?? '',
    ]
      .filter(Boolean)
      .join(' ')}
    {...rest}
  >
    {children}
  </button>
);
/**
 * Sirf wo classes jinki inventory me asli me hai — desk ke store filter ke
 * liye. Ye helper desk-owned hai, shared `storeScope` ka contract nahi badalta.
 */
const storeClassFacets = (items: StoreItem[]): number[] => {
  const found = new Set<number>();
  items.forEach((item) => {
    const n = classNumberOf(item.classLevel);
    if (n) found.add(n);
  });
  return [...found].sort((a, b) => a - b);
};

export const BookStore: React.FC = () => {
  const { currentUser, marketplaceItems, setCurrentView, updateUserProfile, updateMarketplaceItem } =
    useApp();
  // "Meri Study" is the learner's own hub. A teacher or institute admin does
  // not have it, so every one of these shortcuts used to bounce them back to
  // their own home with a "blocked screen" notice. The book itself still opens
  // from the reading dialog; only the dead jumps are gone.
  const canOpenStudy = canUserAccessView(currentUser, 'study');

  const [classLevel, setClassLevel] = useState<number | 'all'>('all');
  const [subject, setSubject] = useState<string>('all');
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<StoreSort>('new');
  const [orders, setOrders] = useState<StoreOrder[]>(() => loadOrders(currentUser?.id || 'guest'));
  const [reviews, setReviews] = useState<StoreReview[]>(() => loadReviews(currentUser?.id || 'guest'));
  const [openItem, setOpenItem] = useState<StoreItem | null>(null);
  // Escape closes the book detail sheet (the backdrop already clicks closed).
  useEscapeClose(Boolean(openItem), () => setOpenItem(null));
  const [busyItemId, setBusyItemId] = useState<string | null>(null);
  const [notice, setNoticeText] = useState<string>('');
  /** Same split as the mobile store: failures must not read as success. */
  const [noticeTone, setNoticeTone] = useState<'ok' | 'err'>('ok');
  const setNotice = (text: string, tone: 'ok' | 'err' = 'ok') => {
    setNoticeText(text);
    setNoticeTone(tone);
  };
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [stars, setStars] = useState(0);
  const [reviewText, setReviewText] = useState('');

  useEffect(() => {
    const uid = currentUser?.id || 'guest';
    let cancelled = false;
    setOrders(loadOrders(uid));
    setReviews(loadReviews(uid));
    // The buyer's local copy can predate a server-side refund/reconciliation.
    // Refresh their RLS-scoped cloud orders on entry so Refund review is visible
    // without requiring a privileged/admin action in the browser.
    void fetchOrders().then((fresh) => {
      if (cancelled || fresh.length === 0) return;
      const mine = fresh.filter((order) => order.buyerId === uid);
      if (mine.length === 0) return;
      // The server row is authoritative even if an old local device timestamp
      // is ahead of the DB clock; keep only locally cached orders absent from
      // this buyer-scoped feed.
      setOrders((current) => {
        const serverById = new Map(mine.map((order) => [order.id, order]));
        const currentIds = new Set(current.map((order) => order.id));
        return [
          ...current.map((order) => serverById.get(order.id) || order),
          ...mine.filter((order) => !currentIds.has(order.id)),
        ];
      });
    }).catch(() => {
      // Local order history remains available if the protected store feed is offline.
    });
    return () => { cancelled = true; };
  }, [currentUser?.id]);

  const allItems = useMemo<StoreItem[]>(() => {
    const authored = Array.isArray(marketplaceItems) ? marketplaceItems : [];
    const authoredIds = new Set(authored.map((i) => i.id));
    return [
      ...STUDY_REPOSITORY_ITEMS.filter((i) => !authoredIds.has(i.id)),
      ...authored,
    ].map((i) => i as StoreItem);
  }, [marketplaceItems]);

  const listed = useMemo(() => listedStoreItems(allItems), [allItems]);
  /* Filter facets come from the books actually on this role's shelf. */
  const classOptions = useMemo(() => storeClassFacets(listed), [listed]);
  const subjectOptions = useMemo(() => storeSubjectOptions(listed), [listed]);
  const visible = useMemo(
    () => sortStoreItems(filterStoreItems(listed, { classLevel, subject, query }), sort),
    [listed, classLevel, subject, query, sort],
  );

  // Apne paas kya hai: paid orders + profile ki library (purane/legacy purchases).
  const ownedIds = useMemo(
    () =>
      ownedItemIds(currentUser?.purchasedItems, orders),
    [orders, currentUser?.purchasedItems],
  );
  const isOwned = (item: StoreItem) => ownedIds.includes(item.id) || item.isBundled === true;

  const ratingOf = (item: StoreItem) => {
    const fromReviews = ratingForItem(reviews, item.id);
    if (fromReviews.count > 0) return fromReviews;
    return { rating: Number(item.rating) || 0, count: item.totalRatings || 0 };
  };

  /** "Free me lo" / "Kharido" — order banao aur access do. */
  const handleGet = async (item: StoreItem) => {
    // Was a silent early return: on the storefront a signed-out visitor pressed
    // "Kharido" and nothing at all happened. Say what is missing.
    if (!currentUser?.id) {
      setNotice('Order dene ke liye pehle sign in karein.', 'err');
      return;
    }
    // Two entry points open the same order flow (the grid card and the detail
    // sheet) and only one of them disabled its button, so a double click created
    // two orders and two gateway intents for one book. One guard, here, covers
    // both — and re-checks ownership/pending because the rendered decision can be
    // a render behind after a previous purchase.
    if (busyItemId) return;
    if (isOwned(item)) {
      setNotice('Ye item aapke paas pehle se hai — Meri Study me khol lo.');
      return;
    }
    const earlier = activeOrderFor(item);
    if (earlier) {
      setNotice(
        earlier.status === 'refund_review'
          ? 'Is item ka refund review chal raha hai — naya order tab banega jab wo resolve ho jaye.'
          : 'Is item ka order pehle se pending hai — payment complete karo ya 48 ghante me apne aap expire hoga.',
      );
      return;
    }
    // A listing whose price the parser cannot read would create a ₹0 order, and
    // a ₹0 order is settled on the spot — the PDF would be handed over free.
    // Refuse it and say who has to fix it; the money side is never guessed.
    if (priceIsUnreadable(item.price)) {
      setNotice(
        'Is listing ka price padha nahi ja sakta (jaise "₹299" ya "Contact me"), isliye order nahi ban sakta. Seller se kehiye ki price me sirf number likhe.',
        'err',
      );
      return;
    }
    setBusyItemId(item.id);
    setNotice('');
    try {
      const { order, checkout } = await createOrder(
        {
          itemId: item.id,
          itemTitle: item.title,
          buyerId: currentUser.id,
          buyerName: currentUser.name || 'Student',
          buyerEmail: currentUser.email,
          sellerId: item.authorId || item.sellerId || 'school-connect',
          amountPaise: parsePriceToPaise(item.price),
        },
        new Date().toISOString(),
      );

      // Gateway ka checkout (Razorpay) — gateway configured hone par.
      if (checkout && String(checkout.provider) === 'razorpay') {
        const launchFailed = (err: unknown) => {
          setNotice(
            `Payment ho gaya lagta hai, par verify karte waqt problem aayi (${userFacingMessage(String((err as Error)?.message || err), 'connection problem')}). "Meri Study" check karein — access kuch minute me apne aap aa jayega. Dobara paisa na bhejein.`,
            'err',
          );
        };
        const launched = await launchGatewayCheckout(checkout.payload, async (payload) => {
          const verified = await verifyThroughServer({ ...(payload as object), orderId: order.id });
          if (!verified.ok) {
            if (verified.status === 'failed') {
              const next = updateOrderStatus(
                [...orders, order],
                order.id,
                'failed',
                new Date().toISOString(),
                { paymentFailureReason: verified.failureReason },
              );
              commitOrders(next);
              setNotice(`Razorpay ne payment fail confirm kiya: ${verified.failureReason || verified.error || 'payment was not captured'}. Aap dobara try kar sakte hain.`, 'err');
            } else {
              // A lookup outage, signature issue, or amount mismatch does not
              // prove a payment failure. Leave the order pending for retry and
              // keep it out of the failed-payment admin queue.
              setNotice(`Payment verify nahi ho paya: ${verified.error || 'try again'}. Order pending rahega jab tak gateway ka final status confirm na ho.`, 'err');
            }
            return;
          }

          // Access **server** ke record se aata hai. Cloud on ho to wahan se
          // taaza orders padho (wahi asli sach hai — RLS ab buyer ko khud
          // 'paid' likhne nahi deta); cloud band ho to local mark chalta hai.
          const synced = await syncAfterVerified(order.id, verified.paymentId);
          setNotice(
            synced
              ? `Ho gaya! "${item.title}" ab Meri Study me hai.`
              : `Ho gaya! "${item.title}" ab Meri Study me hai (offline mode).`,
          );
        }, launchFailed);
        if (!launched) {
          commitOrders([...orders, order]);
          setNotice(
            `Payment window khul nahi payi. Order book ho gaya hai (${item.title}) — seller payment confirm karega.`,
          );
        } else {
          commitOrders([...orders, order]);
        }
      } else if (checkout && String(checkout.provider) === 'upi') {
        // Direct UPI (0% fee) — QR/link neeche modal me dikhega (activeOrderFor).
        commitOrders([...orders, order]);
        setNotice(`QR scan karke pay karo "${item.title}" ke liye — neeche checkout box me.`);
      } else {
        const next = [...orders, order];
        commitOrders(next);
        setNotice(
          order.status === 'paid'
            ? `Le liya! "${item.title}" ab Meri Study me hai.`
            : `Order ho gaya: "${item.title}". Payment confirm hone par access mil jayega.`,
        );
      }
    } catch (err) {
      setNotice(
        err instanceof Error && err.message
          ? `Kuch gadbad hui: ${userFacingMessage(err.message, 'order nahi ban paya. Dobara try karo.')}`
          : 'Kuch gadbad hui. Dobara try karo.',
      );
    } finally {
      setBusyItemId(null);
    }
  };

  /**
   * Payment verify hone ke baad: cloud se taaza orders laao (asli source of
   * truth), warna local par 'paid' mark karo. Dono rasto me entitlement
   * (purchasedItems) update hota hai, isliye Meri Study turant badal jati hai.
   */
  const syncAfterVerified = async (orderId: string, paymentId?: string): Promise<boolean> => {
    try {
      const uid = currentUser?.id || 'guest';
      const fresh = await fetchOrders();
      // The feed is RLS-scoped, which for a teacher/seller viewer can include
      // rows for THEIR items; only this buyer's copies may land in this buyer's
      // state (and in `ownedItemIds`, which decides what the shelf shows).
      const mine = fresh.filter((order) => order.buyerId === uid);
      if (mine.length > 0) {
        setOrders(mine);
        saveOrders(uid, mine, { cloud: false });
        updateUserProfile({ purchasedItems: ownedItemIds(currentUser?.purchasedItems, mine) });
        return true;
      }
    } catch {
      /* cloud off — neeche local mark */
    }
    // Local fallback: order state me ho ya device log me (checkout ke waqt
    // commit ho chuka hota hai) — dono me se jahan mile wahan 'paid' mark karo.
    //
    // `loadOrders(uid)`, never `loadAllOrders()`: the device log holds every
    // buyer who ever used this browser, and copying it into `orders` did two
    // things — the buyer's "My orders"/refund panel listed other students'
    // purchases, and `revokedItemIds()` ran over their rows too, so another
    // buyer's refund could take THIS buyer's book away. An order can only be
    // created while signed in (`handleGet` returns without `currentUser.id`), so
    // every row this buyer owns is already scoped by id.
    const uid = currentUser?.id || 'guest';
    const known = orders.some((o) => o.id === orderId) ? orders : loadOrders(uid);
    const next = updateOrderStatus(known, orderId, 'paid', new Date().toISOString(), {
      gatewayPaymentId: paymentId,
    });
    commitOrders(next);
    return false;
  };

  /**
   * File kholo — paid material ka URL private table se aata hai (RLS sirf
   * kharidne wale ko deta hai), isliye link listing me kabhi nahi hota.
   */
  const [openingFile, setOpeningFile] = useState(false);
  const openFile = async (item: StoreItem) => {
    setOpeningFile(true);
    try {
      const url = await contentUrlFor(item);
      if (!url) {
        setNotice('Is book ka file link abhi upload nahi hua — author se poocho.', 'err');
        return;
      }
      window.open(url, '_blank', 'noopener,noreferrer');
    } catch (err) {
      // A throw here (offline, an expired session, a storage hiccup) used to
      // escape: the spinner stopped and NO message appeared, so the buyer
      // pressed Open, nothing happened, and "my book is gone" was the only
      // conclusion available.
      setNotice(
        `File nahi khul payi — ${userFacingMessage(String((err as Error)?.message || err), 'thodi der baad phir try karein.')}`,
        'err',
      );
    } finally {
      setOpeningFile(false);
    }
  };

  /** Order list save karo; paid hone par item Meri Study (library) me chala jata hai. */
  const commitOrders = (next: StoreOrder[]) => {
    setOrders(next);
    saveOrders(currentUser?.id || 'guest', next);
    const owned = entitledItemIds(next);
    // Refund/cancel hue item profile ke append-only array se bhi hatao, warna
    // badge aur "Meri Study" refund ke baad bhi "Owned" dikhate rehte hain.
    const revoked = new Set(revokedItemIds(next));
    const merged = Array.from(
      new Set([...(currentUser?.purchasedItems || []).filter((id) => !revoked.has(id)), ...owned]),
    );
    updateUserProfile({ purchasedItems: merged });
  };

  const submitReview = (item: StoreItem) => {
    const order = orders.find((o) => o.itemId === item.id && o.status === 'paid');
    if (!order || stars < 1) return;
    const review = buildReview(order, stars, reviewText, new Date().toISOString());
    const next = [...reviews, review];
    setReviews(next);
    saveReviews(currentUser?.id || 'guest', next);
    // Item ka average rating client se NAHI likhte: cloud par ye trigger se
    // banta hai (sc_sync_item_rating) — warna koi author apni rating khud
    // badha kar dikha sakta tha. Yahan sirf apni local list update hoti hai.
    setStars(0);
    setReviewText('');
    setNotice('Rating de di — dhanyavaad!');
  };

  const activeOrderFor = (item: StoreItem) => {
    if (ownedIds.includes(item.id)) return null;
    // Do not let a buyer place a second order while the provider outcome for a
    // refund is unresolved; payment/access remain paused until reconciliation.
    return orders.find((order) => order.itemId === item.id && order.status === 'refund_review')
      || pendingOrderFor(orders, item.id);
  };

  /**
   * Pending UPI order ka QR/link dobara bana do (secret kuch bhi nahi —
   * VPA public hi hota hai, isliye reload ke baad bhi state khone ka dar
   * nahi). `order.gatewayOrderId` hamesha wahi note hai jo checkout ke waqt
   * bana tha, to link bilkul same rehta hai.
   */
  const upiVpa = String(import.meta.env.VITE_UPI_VPA || '').trim();
  const upiPayeeName = String(import.meta.env.VITE_UPI_PAYEE_NAME || 'School Connect').trim();
  const upiCheckoutFor = (order: StoreOrder | null | undefined) => {
    if (!order || order.gateway !== 'upi' || !order.gatewayOrderId || !upiVpa) return null;
    return buildUpiCheckoutFromNote({
      vpa: upiVpa,
      payeeName: upiPayeeName,
      amountPaise: order.amountPaise,
      note: order.gatewayOrderId,
    });
  };

  /**
   * Aakhri order cancel hua tha? (seller ne payment na aane par cancel kiya)
   * Tab student ko saaf dikhta hai ki wo dobara kharid sakta hai — warna cancel
   * ka pata hi na chalne se wo sochta rehta ki order abhi pending hai.
   */
  /** Mere orders — student ko apne har order ka haal ek jagah dikhe. */
  const myOrders = useMemo(
    () =>
      orders
        .filter((o) => !currentUser?.id || o.buyerId === currentUser.id)
        .sort(
          (a, b) =>
            Date.parse(String(b.createdAt || '')) - Date.parse(String(a.createdAt || '')),
        ),
    [orders, currentUser?.id],
  );
  const [showOrders, setShowOrders] = useState(false);
  const [issueOpenFor, setIssueOpenFor] = useState<string | null>(null);
  const [issueDraft, setIssueDraft] = useState<Record<string, string>>({});
  const [issueBusyId, setIssueBusyId] = useState<string | null>(null);

  /** "Paisa diya, access nahi mila" jaisi problem — seller ko order ke saath dikhti hai. */
  const raiseIssue = async (order: StoreOrder) => {
    const note = (issueDraft[order.id] || '').trim();
    if (!note) return;
    setIssueBusyId(order.id);
    try {
      const res = await fetch('/api/payments/store/orders/support', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderId: order.id, note }),
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; message?: string; error?: string };
      if (!data.ok) {
        setNotice(`Complaint bhej nahi payi: ${data.message || data.error || 'try again'}`, 'err');
        return;
      }
      const next = raiseOrderIssueLocal(orders, order.id, note);
      setOrders(next);
      saveOrders(currentUser?.id || 'guest', next, { cloud: false });
      setIssueOpenFor(null);
      setIssueDraft((d) => ({ ...d, [order.id]: '' }));
      setNotice('Complaint seller tak pahunch gayi — jawab yahin dikhega.');
    } catch {
      setNotice('Complaint bhejne me dikkat aayi — dobara try karo.', 'err');
    } finally {
      setIssueBusyId(null);
    }
  };

  /** Bahut der se pending order — buyer khud cancel karke dobara try kar sakta hai. */
  const expireStuckOrder = async (order: StoreOrder) => {
    try {
      const res = await fetch('/api/payments/store/orders/expire', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderId: order.id }),
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean };
      if (data.ok) {
        const next = updateOrderStatus(orders, order.id, 'cancelled', new Date().toISOString());
        commitOrders(next);
        setNotice(`"${order.itemTitle}" ka pending order cancel ho gaya — dobara try kar sakte ho.`);
      }
    } catch {
      /* best effort — order server par pending hi reh jayega, seller se bhi cancel ho sakta hai */
    }
  };

  const pendingCount = myOrders.filter(
    (o) => o.status === 'pending' || o.status === 'created',
  ).length;

  const cancelledOrderForItem = (item: StoreItem) =>
    cancelledOrderFor(orders, item.id, currentUser?.id || '');

  const openDetail = (item: StoreItem) => {
    setOpenItem(item);
    setStars(0);
    setReviewText('');
  };

  return (
    <div className="max-w-7xl mx-auto pb-10 space-y-4">
      {/* Header */}
      <section className="page-head">
        <div className="page-head-text">
          {/* The eyebrow used to say "Marketplace", which is the teacher
              desk's SELLING tab — same word, opposite side of the counter.
              That is what made the two screens read as duplicates. */}
          <p className="eyebrow">Library · Store</p>
          <h1 className="page-title">Book Store</h1>
          <p className="lede">
            Har teacher ki book — free ya paid. Kharidne par Meri Study me.
          </p>
        </div>
        {canOpenStudy && (
          <div className="page-head-actions">
            <button
              type="button"
              className="btn btn-outline"
              onClick={() => setCurrentView('study' as never)}
            >
              Meri Study me jao ↗
            </button>
          </div>
        )}
      </section>

      <section className="card-desk space-y-3" aria-label="Store filters">
        {/* Search → sort → filters. Class and subject live behind one filter
            control: two open chip rows pushed the books off the first screen,
            and most visits never touch them. */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search
              className="ic absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--muted)]"
              aria-hidden="true"
            />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Book ya teacher dhoondo"
              aria-label="Book Store me dhoondo"
              // `pl-9` alone lost to Bootstrap's `.form-control-sm` padding,
              // because that rule is emitted after the utilities — the
              // magnifier sat on top of the placeholder. `.search-with-ic`
              // carries the inset with portal-level specificity.
              className="form-control form-control-sm search-with-ic w-56"
            />
          </div>

          <button
            type="button"
            className={`btn btn-sm ${filtersOpen || classLevel !== 'all' || subject !== 'all' ? 'btn-primary' : 'btn-outline'}`}
            aria-expanded={filtersOpen}
            aria-controls="store-filter-panel"
            onClick={() => setFiltersOpen((open) => !open)}
          >
            <Filter className="ic" aria-hidden="true" />
            Filters
            {[classLevel !== 'all' ? `Class ${classLevel}` : '', subject !== 'all' ? subject : '']
              .filter(Boolean)
              .map((label) => (
                <span key={label} className="chip chip-quiet ml-1">
                  {label}
                </span>
              ))}
            <ChevronDown
              className={`ic transition-transform${filtersOpen ? ' rotate-180' : ''}`}
              aria-hidden="true"
            />
          </button>

          <label className="ml-auto flex items-center gap-1.5 text-xs text-[var(--muted)]">
            <span>Sort:</span>
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value as StoreSort)}
              aria-label="Store ka sort"
              className="form-control form-control-sm"
            >
              {STORE_SORTS.map((sopt) => (
                <option key={sopt.id} value={sopt.id}>
                  {sopt.label}
                </option>
              ))}
            </select>
          </label>
        </div>

        {filtersOpen && (
          <div id="store-filter-panel" className="space-y-2 border-t border-[var(--line)] pt-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold text-[var(--muted)]">Class</span>
              <div className="seg seg-sm flex-wrap">
                <Chip active={classLevel === 'all'} onClick={() => setClassLevel('all')}>
                  Sab class
                </Chip>
                {classOptions.map((c) => (
                  <Chip key={c} active={classLevel === c} onClick={() => setClassLevel(c)}>
                    Class {c}
                  </Chip>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold text-[var(--muted)]">Subject</span>
              {subjectOptions.length > 0 ? (
                <div className="seg seg-sm flex-wrap">
                  <Chip active={subject === 'all'} onClick={() => setSubject('all')}>
                    Sab subject
                  </Chip>
                  {subjectOptions.map((s) => (
                    <Chip key={s} active={subject === s} onClick={() => setSubject(s)}>
                      {s}
                    </Chip>
                  ))}
                </div>
              ) : (
                <span className="text-xs text-[var(--muted)]">
                  Abhi kisi book me subject nahi likha.
                </span>
              )}
              {(classLevel !== 'all' || subject !== 'all') && (
                <button
                  type="button"
                  className="btn btn-quiet btn-sm ml-auto"
                  onClick={() => {
                    setClassLevel('all');
                    setSubject('all');
                  }}
                >
                  Filters clear karo
                </button>
              )}
            </div>
          </div>
        )}

        <p className="text-xs text-[var(--muted)]">
          {visible.length} material{visible.length === 1 ? '' : 's'} · {ownedIds.length} aapke paas
        </p>
      </section>

      {/* Purchases whose listing is gone: rendered from entitlements, not from
          the catalogue, so a deleted listing cannot remove a paid book. */}
      <PurchasedShelf catalogueIds={marketplaceItems.map((item) => item.id)} />

      {/* Selling lives in the store it publishes into. */}
      <StoreSellerDesk />

      <AnimatePresence>
        {notice && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            className={`rounded-xl border px-3 py-2 text-xs ${
              noticeTone === 'err'
                ? 'border-[var(--danger)] bg-[var(--danger-soft)] text-[var(--danger-ink)]'
                : 'border-[var(--brand)] bg-[var(--ok-soft)] text-[var(--brand-ink)]'
            }`}
            role={noticeTone === 'err' ? 'alert' : 'status'}
          >
            {notice}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Mere orders — status ek jagah (pending / paid / cancel) */}
      {myOrders.length > 0 && (
        <section className="card-desk overflow-hidden p-0">
          <Btn variant="ghost"
            type="button"
            onClick={() => setShowOrders((v) => !v)}
            aria-expanded={showOrders}
            className="w-full flex items-center gap-2 px-4 py-2.5 text-left"
          >
            <ShoppingCart className="w-4 h-4 text-[var(--muted)]" aria-hidden="true" />
            <span className="text-xs font-bold text-[var(--ink-2)]">
              Mere orders ({myOrders.length})
            </span>
            {pendingCount > 0 && (
              <span className="px-2 py-0.5 rounded-md text-xs font-bold bg-[var(--warn-soft)] text-[var(--warn-ink)] border border-[var(--warn-ink)]">
                {pendingCount} payment pending
              </span>
            )}
            <span className="ml-auto text-xs text-[var(--muted)]">
              {showOrders ? 'Band karo' : 'Dekho'}
            </span>
          </Btn>
          {showOrders && (
            <ul className="px-4 pb-3 space-y-1.5">
              {myOrders.map((o) => {
                const meta = orderStatusMeta(o.status);
                const stuck = isExpiredPending(o);
                return (
                  <li
                    key={o.id}
                    className="inset-panel px-3 py-2"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs text-[var(--ink-2)]">{o.itemTitle}</span>
                      <span className={`px-2 py-0.5 rounded-md text-xs font-bold border ${meta.className}`}>
                        {meta.label}
                      </span>
                      <span className="text-xs text-[var(--muted)]">
                        {formatPaise(o.amountPaise)} · {dateInAppZoneFromIso(o.createdAt)}
                      </span>
                      {o.status === 'cancelled' && (
                        <span className="text-xs text-[var(--muted)]">
                          Item store me hai — dobara kharid sakte ho.
                        </span>
                      )}
                      {stuck && (
                        <Btn
                          variant="danger"
                          size="sm"
                          onClick={() => void expireStuckOrder(o)}
                        >
                          Cancel karo, dobara try karo
                        </Btn>
                      )}
                      {o.status === 'paid' && (!o.supportStatus || o.supportStatus === 'none') && (
                        <Btn
                          variant="secondary"
                          size="sm"
                          onClick={() => setIssueOpenFor(issueOpenFor === o.id ? null : o.id)}
                        >
                          Problem hai?
                        </Btn>
                      )}
                      {listed.some((i) => i.id === o.itemId) && (
                        <Btn
                          variant="secondary"
                          size="sm"
                          onClick={() => {
                            const found = listed.find((i) => i.id === o.itemId);
                            if (found) openDetail(found);
                          }}
                          aria-label={`Kholo ${o.itemTitle}`}
                          className="ml-auto"
                        >
                          Kholo
                        </Btn>
                      )}
                    </div>
                    {o.supportStatus === 'open' && (
                      <p className="mt-1.5 rounded-lg border border-[var(--warn-ink)] bg-[var(--warn-soft)] px-2 py-1 text-xs text-[var(--warn-ink)]">
                        Aapki complaint: “{o.supportNote}” — seller ka jawab abhi baaki hai.
                      </p>
                    )}
                    {o.supportStatus === 'resolved' && (
                      <p className="mt-1.5 rounded-lg border border-[var(--brand)] bg-[var(--ok-soft)] px-2 py-1 text-xs text-[var(--brand-ink)]">
                        Seller ka jawab: “{o.supportResolution}”
                      </p>
                    )}
                    {o.status === 'refund_review' && (
                      <p className="mt-1.5 rounded-lg border border-[var(--warn-ink)] bg-[var(--warn-soft)] px-2 py-1 text-xs leading-5 text-[var(--warn-ink)]">
                        The school is checking the payment provider’s record. We have not confirmed whether money was returned, so this is not a refund confirmation. Contact your school if you need help.
                      </p>
                    )}
                    {issueOpenFor === o.id && (
                      <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                        <input
                          type="text"
                          value={issueDraft[o.id] || ''}
                          onChange={(e) => setIssueDraft((d) => ({ ...d, [o.id]: e.target.value }))}
                          placeholder="Kya problem hai? (jaise: access nahi mila)"
                          className="form-control form-control-sm min-w-[200px] flex-1"
                        />
                        <Btn variant="ghost"
                          type="button"
                          onClick={() => void raiseIssue(o)}
                          disabled={issueBusyId === o.id}
                          className="px-2.5 py-1 rounded-lg bg-[var(--accent-fill)] hover:bg-[var(--accent)] text-[var(--on-brand)] text-xs font-bold disabled:opacity-60"
                        >
                          Bhejo
                        </Btn>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      )}

      {/* Cards */}
      {visible.length === 0 ? (
        <div className="card-desk p-8 text-center">
          <p className="text-sm text-[var(--ink-2)]">Is filter me kuch nahi mila.</p>
          <p className="mt-1 text-xs text-[var(--muted)]">
            Teacher/admin Library me apni book publish kar sakte hain.
          </p>
        </div>
      ) : (
        <StaggerList className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {visible.map((item) => {
            const badge = storeBadge(item);
            const rating = ratingOf(item);
            const owned = isOwned(item);
            const pending = activeOrderFor(item);
            return (
              <StaggerItem key={item.id}>
                <motion.article
                  whileHover={{ y: -3 }}
                  className="card-desk relative flex h-full flex-col p-3.5"
                >
                  <div className="flex items-start gap-2">
                    <span className="chip chip-quiet grid h-8 w-8 shrink-0 place-items-center">
                      <BookOpen className="w-4 h-4" aria-hidden="true" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <h3 className="text-sm font-semibold text-[var(--ink)] leading-snug line-clamp-2">
                        {item.title}
                      </h3>
                      <p className="gb-note mt-0.5 truncate">
                        {item.authorName || 'School Connect'} · {item.subject || 'General'}
                        {item.classLevel ? ` · ${item.classLevel}` : ''}
                      </p>
                    </div>
                    <span
                      className={`chip shrink-0 ${
                        badge.kind === 'free' ? 'chip-emerald' : 'chip-marking'
                      }`}
                    >
                      {badge.label}
                    </span>
                  </div>

                  <div className="mt-2 flex items-center gap-2 text-xs text-[var(--muted)]">
                    <span className="flex items-center gap-1 text-[var(--warn-ink)]">
                      <Star className="w-3 h-3 fill-[var(--warn-ink)]" aria-hidden="true" />
                      {rating.rating > 0 ? rating.rating.toFixed(1) : 'New'}
                    </span>
                    {rating.count > 0 && <span>({rating.count})</span>}
                    <span className="text-[var(--muted)]">·</span>
                    <span>{item.contentType}</span>
                  </div>

                  <div className="mt-auto pt-3 flex items-center gap-2">
                    {owned ? (
                      <>
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--brand-ink)]">
                          <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                          Aapke paas hai
                        </span>
                        <button
                          type="button"
                          className="btn btn-primary btn-sm ml-1"
                          // "Padho" opens the learner's shelf. A staff account
                          // has no shelf, so it opens the book itself instead
                          // of being offered a jump that gets refused.
                          onClick={() =>
                            canOpenStudy ? setCurrentView('study' as never) : void openFile(item)
                          }
                        >
                          <BookOpen className="ic" aria-hidden="true" />
                          Padho
                        </button>
                      </>
                    ) : pending ? (
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--warn-ink)]">
                        <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                        {pending.status === 'refund_review' ? 'Refund under review' : 'Payment pending'}
                      </span>
                    ) : (
                      <Btn variant="ghost"
                        type="button"
                        onClick={() => void handleGet(item)}
                        disabled={busyItemId === item.id}
                        className="btn btn-primary btn-sm disabled:opacity-60">
                        {busyItemId === item.id ? (
                          <Loader2 className="ic animate-spin" aria-hidden="true" />
                        ) : (
                          <ShoppingCart className="ic" aria-hidden="true" />
                        )}
                        {badge.kind === 'free' ? 'Free me lo' : `Kharido ${formatPrice(item.price)}`}
                      </Btn>
                    )}
                    <button
                      type="button"
                      className="link-more ml-auto"
                      onClick={() => openDetail(item)}
                    >
                      Dekho
                    </button>
                  </div>
                </motion.article>
              </StaggerItem>
            );
          })}
        </StaggerList>
      )}

      {/* Detail sheet */}
      <AnimatePresence>
        {openItem && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-[rgba(20,30,26,0.55)] backdrop-blur-sm p-3 sm:p-6 overflow-y-auto"
            onClick={() => setOpenItem(null)}
          >
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 12 }}
              onClick={(e) => e.stopPropagation()}
              className="card-desk mx-auto max-w-xl"
              role="dialog"
              aria-label={openItem.title}
            >
              <div className="flex items-start gap-2">
                <div>
                  <span
                    className={`inline-block px-2 py-0.5 rounded-md text-xs font-bold border ${
                      storeBadge(openItem).kind === 'free'
                        ? 'bg-[var(--ok-soft)] text-[var(--brand-ink)] border-[var(--brand)]'
                        : 'bg-[var(--warn-soft)] text-[var(--warn-ink)] border-[var(--warn-ink)]'
                    }`}
                  >
                    {storeBadge(openItem).label}
                  </span>
                  <h2 className="mt-1.5 text-base font-bold text-[var(--ink)]">{openItem.title}</h2>
                  <p className="mt-0.5 text-xs text-[var(--muted)]">
                    {openItem.authorName || 'School Connect'} · {openItem.subject || 'General'}
                    {openItem.classLevel ? ` · ${openItem.classLevel}` : ''} · {openItem.contentType}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setOpenItem(null)}
                  aria-label="Band karo"
                  className="icon-btn ml-auto"
                >
                  <X className="ic" aria-hidden="true" />
                </button>
              </div>

              {openItem.description && (
                <p className="mt-3 text-xs text-[var(--ink-2)] leading-relaxed">{openItem.description}</p>
              )}

              {/* Rating — sirf kharidne wala de sakta hai */}
              <div className="inset-panel mt-4 p-3">
                <p className="card-eyebrow mb-0">Rating</p>
                {isOwned(openItem) && canReview(orders, reviews, openItem.id, currentUser?.id || '') ? (
                  <div className="mt-2 space-y-2">
                    <div className="flex items-center gap-1">
                      {[1, 2, 3, 4, 5].map((n) => (
                        <button
                          type="button"
                          key={n}
                          onClick={() => setStars(n)}
                          aria-label={`${n} star`}
                          aria-pressed={stars === n}
                          className="icon-btn"
                        >
                          <Star
                            className={`w-5 h-5 ${
                              n <= stars ? 'text-[var(--warn-ink)] fill-[var(--warn-ink)]' : 'text-[var(--muted)]'
                            }`}
                            aria-hidden="true"
                          />
                        </button>
                      ))}
                    </div>
                    <input
                      value={reviewText}
                      onChange={(e) => setReviewText(e.target.value)}
                      placeholder="Kaisi lagi? (optional)"
                      aria-label="Review likho"
                      className="form-control form-control-sm w-full"
                    />
                    <button
                      type="button"
                      className="btn btn-primary btn-sm disabled:opacity-50"
                      onClick={() => submitReview(openItem)}
                      disabled={stars < 1}
                    >
                      Rating bhejo
                    </button>
                  </div>
                ) : (
                  <p className="mt-1.5 text-xs text-[var(--muted)]">
                    {isOwned(openItem)
                      ? 'Aapki rating darj ho chuki hai — dhanyavaad!'
                      : 'Rating wahi de sakta hai jisne ye book li ho.'}
                  </p>
                )}
                <p className="mt-2 text-xs text-[var(--warn-ink)]">
                  {(() => {
                    const r = ratingOf(openItem);
                    return r.count > 0
                      ? `${r.rating.toFixed(1)} / 5 · ${r.count} rating`
                      : 'Abhi koi rating nahi — pehle padhne wale ki raah dekho.';
                  })()}
                </p>

                {/* Sabki likhi rating yahan dikhti hai (device log + apni cache) —
                    sirf khareedne wale hi likh sakte hain, par padhna sabke liye. */}
                {(() => {
                  const written = reviewsForItem(
                    currentUser?.id || 'guest',
                    openItem.id,
                  ).filter((r) => (r.text || '').trim());
                  if (written.length === 0) return null;
                  return (
                    <ul className="mt-3 space-y-2 border-t border-[var(--line-soft)] pt-2">
                      <li className="card-eyebrow mb-0">
                        Students ne kya likha
                      </li>
                      {written.slice(0, 3).map((r) => (
                        <li key={r.id} className="text-xs text-[var(--ink-2)]">
                          <span className="font-semibold text-[var(--ink-2)]">
                            {r.userName || 'Student'}
                          </span>{' '}
                          <span className="text-[var(--warn-ink)]">
                            {'★'.repeat(Math.max(1, Math.min(5, r.rating)))}
                          </span>{' '}
                          <span className="text-[var(--muted)]">
                            {dateInAppZoneFromIso(r.createdAt)}
                          </span>
                          <p className="text-[var(--muted)]">{r.text}</p>
                        </li>
                      ))}
                    </ul>
                  );
                })()}
              </div>

              <div className="mt-4 flex items-center gap-2">
                {isOwned(openItem) ? (
                  <>
                    <Btn variant="ghost"
                      type="button"
                      onClick={() => void openFile(openItem)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--brand)] hover:bg-[var(--brand-strong)] text-[var(--on-brand)] text-xs font-bold disabled:opacity-60"
                      disabled={openingFile}
                    >
                      {openingFile ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : null}
                      File kholo ↗
                    </Btn>
                    {canOpenStudy && (
                      <Btn variant="ghost"
                        type="button"
                        onClick={() => {
                          setOpenItem(null);
                          setCurrentView('study' as never);
                        }}
                        className="btn btn-outline btn-sm"
                      >
                        Meri Study me padho
                      </Btn>
                    )}
                  </>
                ) : activeOrderFor(openItem) ? (
                  // Dobara order na ho — pehle wala pending hi rehne do.
                  (() => {
                    const pending = activeOrderFor(openItem);
                    if (pending?.status === 'refund_review') {
                      return (
                        <p className="w-full rounded-lg border border-[var(--warn-ink)] bg-[var(--warn-soft)] px-3 py-2 text-xs leading-5 text-[var(--warn-ink)]">
                          Refund outcome is under review. This does not confirm a refund, and a new purchase is paused until your school verifies the payment provider’s record.
                        </p>
                      );
                    }
                    const upi = upiCheckoutFor(pending);
                    if (upi) {
                      return (
                        <div className="w-full rounded-lg border border-[var(--warn-ink)] bg-[var(--warn-soft)] p-3">
                          <p className="flex items-center gap-1.5 text-xs font-bold text-[var(--warn-ink)]">
                            <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                            UPI se ₹{upi.amount} pay karo — QR scan karo ya UPI app kholo
                          </p>
                          <div className="mt-2 flex items-center gap-3">
                            <img
                              src={upi.qrImage}
                              alt="UPI QR code"
                              className="h-28 w-28 rounded-lg border border-[var(--line)] bg-white p-1"
                            />
                            <div className="flex flex-col gap-1.5">
                              <a
                                href={upi.link}
                                className="inline-flex items-center justify-center rounded-lg bg-[var(--accent-fill)] hover:bg-[var(--accent)] px-3 py-1.5 text-xs font-bold text-[var(--on-brand)]"
                              >
                                UPI app me kholo
                              </a>
                              <p className="text-xs text-[var(--muted)]">
                                UPI ID: <span className="text-[var(--ink-2)]">{upi.vpa}</span>
                              </p>
                              <p className="text-xs text-[var(--muted)]">
                                Note likho: <span className="text-[var(--ink-2)]">{upi.note}</span>
                              </p>
                              <p className="text-xs text-[var(--muted)]">
                                Pay karne ke baad automatically ya seller ke confirm karne par access mil jayega.
                              </p>
                            </div>
                          </div>
                        </div>
                      );
                    }
                    return (
                      <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--warn-ink)] bg-[var(--warn-soft)] text-[var(--warn-ink)] text-xs font-bold">
                        <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                        Payment pending — seller confirm karega
                      </span>
                    );
                  })()
                ) : (
                  <>
                    {cancelledOrderForItem(openItem) && (
                      <p className="w-full rounded-lg border border-[var(--danger)]/40 bg-[var(--danger-soft)] px-3 py-2 text-xs text-[var(--danger-ink)]">
                        Pichhla order seller ne cancel kar diya tha (payment nahi aaya) — aap
                        dobara kharid sakte ho.
                      </p>
                    )}
                    <Btn variant="ghost"
                      type="button"
                      onClick={() => void handleGet(openItem)}
                      className="px-3 py-1.5 rounded-lg bg-[var(--accent-fill)] hover:bg-[var(--accent)] text-[var(--on-brand)] text-xs font-bold"
                    >
                      {storeBadge(openItem).kind === 'free'
                        ? 'Free me lo'
                        : `Kharido ${formatPrice(openItem.price)}`}
                    </Btn>
                  </>
                )}
                <Btn variant="ghost"
                  type="button"
                  onClick={() => setOpenItem(null)}
                  className="px-3 py-1.5 rounded-lg border border-[var(--line)] text-[var(--ink-2)] hover:text-[var(--ink)] text-xs font-semibold"
                >
                  Band karo
                </Btn>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

/* --------------------------------------------------------------- helpers */

/**
 * Order ka status + uska rang. Label wahi shabd use karte hain jo student ne
 * kabhi dekhe honge (payment pending / paid / cancel) — naya jargon nahi.
 */
const orderStatusMeta = (
  status: StoreOrder['status'],
): { label: string; className: string } => {
  switch (status) {
    case 'paid':
      return {
        label: 'Paid',
        className: 'bg-[var(--ok-soft)] text-[var(--brand-ink)] border-[var(--brand)]',
      };
    case 'pending':
    case 'created':
      return {
        label: 'Payment pending',
        className: 'bg-[var(--warn-soft)] text-[var(--warn-ink)] border-[var(--warn-ink)]',
      };
    case 'cancelled':
      return { label: 'Cancel hua', className: 'bg-[var(--danger-soft)] text-[var(--danger-ink)] border border-[var(--danger)]/40' };
    case 'refund_review':
      return { label: 'Refund under review', className: 'bg-[var(--warn-soft)] text-[var(--warn-ink)] border-[var(--warn-ink)]' };
    case 'refunded':
      return { label: 'Refund', className: 'bg-[var(--surface-3)] text-[var(--ink-2)] border-[var(--line-2)]' };
    default:
      return { label: 'Fail', className: 'bg-[var(--danger-soft)] text-[var(--danger-ink)] border border-[var(--danger)]/40' };
  }
};

const Chip: React.FC<{ active: boolean; onClick: () => void; children: React.ReactNode }> = ({
  active,
  onClick,
  children,
}) => (
  <button
    type="button"
    onClick={onClick}
    aria-pressed={active}
    className="seg-btn"
  >
    {children}
  </button>
);

/**
 * Gateway checkout — abhi Razorpay ke script se. Script load na ho (ya gateway
 * configured na ho) to `false` return hota hai aur manual (offline) flow
 * chalta hai, taaki book bikna kabhi rukega na.
 */
type RazorpayHandlerResponse = {
  razorpay_payment_id?: string;
  razorpay_order_id?: string;
  razorpay_signature?: string;
};

/** After a blocked load, do not make every later "Buy" wait again. */
let razorpayBlockedUntil = 0;

const loadRazorpayScript = (): Promise<boolean> =>
  new Promise((resolve) => {
    const w = window as unknown as { Razorpay?: unknown };
    if (w.Razorpay) return resolve(true);
    // A CDN this device cannot reach does not come back on the next click; the
    // reminder is a 400ms flash rather than another full wait.
    if (Date.now() < razorpayBlockedUntil) return resolve(false);
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    /**
     * A blocked CDN (school wifi, ad-blocker, firewall) fires neither `onload`
     * nor `onerror` — the promise never settled, so "Buy" spun forever with no
     * message and no order. Cap the wait and let the caller say what happened.
     */
    let settled = false;
    const finish = (ok: boolean) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      if (!ok) {
        razorpayBlockedUntil = Date.now() + 60_000;
        // A dead <script> tag that never loaded is removed too, so a later
        // attempt is a fresh request rather than a second copy of the same node.
        try { script.remove(); } catch { /* older DOM: leave it */ }
      }
      resolve(ok);
    };
    const timer = window.setTimeout(() => finish(false), 8000);
    script.onload = () => finish(true);
    script.onerror = () => finish(false);
    document.body.appendChild(script);
  });

/**
 * Opens the Razorpay window, loading the CDN script first if needed.
 *
 * Returns `false` only when the checkout genuinely could not be opened. It used
 * to return `false` for "the script is still downloading" as well, and the
 * caller then told the buyer *"Payment window khul nahi payi — order book ho
 * gaya, seller confirm karega"* — while the window opened a second later. The
 * buyer read that as "the gateway is broken, pay the seller directly" and could
 * pay twice. Awaiting the load makes the message match what happened.
 */
const launchGatewayCheckout = async (
  payload: Record<string, unknown>,
  onDone: (response: RazorpayHandlerResponse) => void | Promise<void>,
  /**
   * `onDone` is async (verify → unlock). Razorpay calls it from its own event
   * handler, so a rejection inside it was an unhandled one: the payment window
   * was already closed and the buyer got no word about what happened next.
   */
  onFailed?: (err: unknown) => void,
): Promise<boolean> => {
  const w = window as unknown as {
    Razorpay?: new (options: Record<string, unknown>) => { open: () => void };
  };
  if (!w.Razorpay) {
    const loaded = await loadRazorpayScript();
    if (!loaded || !w.Razorpay) return false;
  }
  const checkout = new w.Razorpay({
    ...payload,
    handler: (gatewayResponse: RazorpayHandlerResponse) => {
      void Promise.resolve(onDone(gatewayResponse)).catch((postPaymentErr) => {
        logger.error('[store] post-payment verification failed', postPaymentErr);
        onFailed?.(postPaymentErr);
      });
    },
    theme: { color: '#2563eb' },
  });
  checkout.open();
  return true;
};

const verifyThroughServer = async (
  payload: unknown,
): Promise<{ ok: boolean; paymentId?: string; error?: string; status?: string; failureReason?: string }> => {
  try {
    const res = await fetch('/api/payments/razorpay/verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      paymentId?: string;
      error?: string;
      message?: string;
      status?: string;
      failureReason?: string;
    };
    return {
      ok: Boolean(data.ok),
      paymentId: data.paymentId,
      error: data.error || data.message,
      status: data.status,
      failureReason: data.failureReason,
    };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'verify failed' };
  }
};
