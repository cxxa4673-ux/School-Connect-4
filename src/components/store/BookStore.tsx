import { TemplateButton } from '../ui/TemplateButton';
import React, { useEffect, useMemo, useState } from 'react';
import { AccessibleDialog } from '../ui/AccessibleDialog';
import './BookDetailsDialog.css';
import { avatarSrc } from '../../lib/avatar';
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
  storeClassOptions,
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
import { Button } from '../ui/Button';
import { PurchasedShelf } from './PurchasedShelf';
import {
  BookOpen,
  Search,
  Star,
  ShoppingCart,
  CheckCircle2,
  Clock,
  X,
  Store,
  Loader2,
  Sparkles, Wallet, ChevronRight, ChevronLeft, ChevronDown, Gift, FileText, Tag, ShieldCheck,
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
type StoreCategory = 'All' | 'Entrance Exams' | 'School Books' | 'Reference' | 'Sample Papers';
const STORE_CATEGORIES: StoreCategory[] = ['All', 'Entrance Exams', 'School Books', 'Reference', 'Sample Papers'];

// The catalogue has no category field. These tabs match existing item metadata;
// they never invent a classification for listings without matching details.
function matchesCategory(item: StoreItem, category: StoreCategory): boolean {
  if (category === 'All') return true;
  const text = [item.title, item.tag, item.description, item.classLevel, item.contentType].filter(Boolean).join(' ').toLowerCase();
  if (category === 'Entrance Exams') return /\b(jee|neet|wbjee|cuet|entrance|competitive)\b/.test(text);
  if (category === 'School Books') return /\b(school|class|cbse|icse|ncert)\b/.test(text);
  if (category === 'Reference') return /\b(reference|guide|handbook)\b/.test(text);
  return /\b(sample paper|revision paper|practice set|test series|mock paper)\b/.test(text);
}

import { useIsMobileViewport } from '../mobile/useIsMobileViewport';
import { DesktopShell, MOBILE_TONES, MobileButton, MobileCard, MobilePillStrip, MobileSearch, MobileSelect, MobileShell, MobileTextArea, roleToMobileTone, MobileTap } from '../mobile/MobileLayout';
import { MobileSheet } from '../mobile/MobileSheet';
const PHONE_COVERS: Record<string, string> = { Physics: 'from-sky-600 to-indigo-900', Chemistry: 'from-violet-600 to-fuchsia-900', Mathematics: 'from-emerald-600 to-teal-900', Biology: 'from-amber-600 to-orange-900' };

export const BookStore: React.FC<{ studentDesign?: boolean; embedded?: boolean }> = ({ studentDesign = false, embedded = false }) => {
  const { currentUser, marketplaceItems, setCurrentView, updateUserProfile, updateMarketplaceItem, setIsProfileModalOpen } =
    useApp();
  const canOpenStudy = canUserAccessView(currentUser, 'study');
  const canSell = canUserAccessView(currentUser, 'seller-panel');

  const [category, setCategory] = useState<StoreCategory>('All');
  const [featuredOffset, setFeaturedOffset] = useState(0);
  const [showAllFeatured, setShowAllFeatured] = useState(false);
  const [showAllFree, setShowAllFree] = useState(false);
  const [classLevel, setClassLevel] = useState<number | 'all'>('all');
  const [subject, setSubject] = useState<string>('all');
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<StoreSort>('new');
  const [orders, setOrders] = useState<StoreOrder[]>(() => loadOrders(currentUser?.id || 'guest'));
  const [reviews, setReviews] = useState<StoreReview[]>(() => loadReviews(currentUser?.id || 'guest'));
  const [openItem, setOpenItem] = useState<StoreItem | null>(null);
  const [busyItemId, setBusyItemId] = useState<string | null>(null);
  const [notice, setNoticeText] = useState<string>('');
  /**
   * Green banner for success, amber for "this did not work".
   *
   * Every message used to render in the success palette, so "Razorpay ne payment
   * fail confirm kiya" and "Claim bhej nahi payi" arrived in the same reassuring
   * green as "Ho gaya!" — the colour said the opposite of the words.
   */
  const [noticeTone, setNoticeTone] = useState<'ok' | 'err'>('ok');
  const isMobileViewport = useIsMobileViewport();
  const tone = roleToMobileTone(currentUser?.role);
  const setNotice = (text: string, tone: 'ok' | 'err' = 'ok') => {
    setNoticeText(text);
    setNoticeTone(tone);
  };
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
  const classOptions = useMemo(() => storeClassOptions(listed), [listed]);
  const subjectOptions = useMemo(() => storeSubjectOptions(listed), [listed]);
  const visible = useMemo(
    () => sortStoreItems(filterStoreItems(listed, { classLevel, subject, query }).filter(item => !studentDesign || matchesCategory(item, category)), sort),
    [listed, classLevel, subject, query, sort, studentDesign, category],
  );

  // Both sections use exactly the filtered, published catalogue; malformed
  // price text must never be advertised as free merely because it parses as 0.
  const featuredItems = useMemo(() => visible.filter((item) => item.featured), [visible]);
  const freeItems = useMemo(() => visible.filter((item) => !priceIsUnreadable(item.price) && storeBadge(item).kind === 'free'), [visible]);
  useEffect(() => { setFeaturedOffset(0); setShowAllFeatured(false); setShowAllFree(false); }, [category, classLevel, subject, query, sort]);
  useEffect(() => { setFeaturedOffset((offset) => Math.min(offset, Math.max(0, featuredItems.length - 4))); }, [featuredItems.length]);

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
      setNotice(canOpenStudy ? 'Ye item aapke paas pehle se hai — Meri Study me khol lo.' : 'This item is already available on your account.');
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
            `Payment ho gaya lagta hai, par verify karte waqt problem aayi (${userFacingMessage(String((err as Error)?.message || err), 'connection problem')}). ${canOpenStudy ? "Meri Study" : "your orders"} check karein — access kuch minute me apne aap aa jayega. Dobara paisa na bhejein.`,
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
              ? `Ho gaya! "${item.title}" ab ${canOpenStudy ? 'Meri Study me hai' : 'aapke account me hai'}.`
              : `Ho gaya! "${item.title}" ab ${canOpenStudy ? 'Meri Study me hai' : 'aapke account me hai'} (offline mode).`,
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
            ? `Le liya! "${item.title}" ab ${canOpenStudy ? 'Meri Study me hai' : 'aapke account me hai'}.`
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
  const [phoneShelf, setPhoneShelf] = useState<'browse' | 'mybooks'>('browse');
  const [phoneCount, setPhoneCount] = useState(12);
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
    setNotice('');
    setStars(0);
    setReviewText('');
  };

  // Phone shelf: cover grid, twelve at a time. "My Books" is what this account paid for or claimed.
  const phoneOwned = allItems.filter((item) => ownedIds.includes(item.id) && !item.isBundled);
  const phoneQuery = query.trim().toLowerCase();
  const phoneBooks = phoneShelf === 'mybooks'
    ? phoneOwned.filter((item) => !phoneQuery || `${item.title} ${item.subject || ''}`.toLowerCase().includes(phoneQuery))
    : visible.slice(0, phoneCount);

  return (<>
    {isMobileViewport && (
      <MobileShell tone={tone}>
        <MobilePillStrip tone={tone} items={[{ id: 'browse', label: 'All Store Books', active: phoneShelf === 'browse' }, { id: 'mybooks', label: `My Books (${phoneOwned.length})`, active: phoneShelf === 'mybooks' }]} onSelect={(id) => setPhoneShelf(id as typeof phoneShelf)} />
        <MobileSearch tone={tone} value={query} onChange={e => setQuery(e.target.value)} placeholder="Search books, PYQ packs, handbooks..." aria-label="Search books" action={
          <MobileSelect tone={tone} aria-label="Class" value={String(classLevel)} onChange={e => setClassLevel(e.target.value === 'all' ? 'all' : Number(e.target.value))} className="w-auto">
            <option value="all">All classes</option>
            {[6, 7, 8, 9, 10, 11, 12].map(c => <option key={c} value={c}>Class {c}</option>)}
          </MobileSelect>
        } />
        {phoneShelf === 'browse' && <MobilePillStrip tone={tone} items={STORE_CATEGORIES.map(c => ({ id: c, label: c, active: category === c }))} onSelect={(id) => setCategory(id as StoreCategory)} />}
        {notice && <p className={`sc-text-11 ${noticeTone === 'ok' ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`} role="status">{notice}</p>}
        {phoneBooks.length ? (
          <div className="grid grid-cols-2 gap-3">
            {phoneBooks.map(item => {
              const badge = storeBadge(item);
              const owned = isOwned(item);
              const rating = ratingOf(item);
              const act = () => (owned ? void openFile(item) : openDetail(item));
              return (
                <section key={item.id} className={`flex flex-col overflow-hidden ${MOBILE_TONES[tone].card}`}>
                  <MobileTap onClick={() => openDetail(item)} aria-label={`Details: ${item.title}`} className={`relative flex h-32 flex-col justify-between overflow-hidden bg-gradient-to-br p-3 pl-4 text-left text-white ${PHONE_COVERS[item.subject || ''] || 'from-slate-600 to-slate-900'}`}>
                    <span className="absolute inset-y-0 left-0 w-1.5 bg-black/30" aria-hidden="true" />
                    <span className="flex w-full items-center justify-between gap-1">
                      <span className="rounded-md bg-black/35 px-1.5 py-0.5 sc-text-10 font-bold uppercase">PDF</span>
                      <span className={`truncate rounded-full px-2 py-0.5 sc-text-10 font-bold text-slate-950 ${owned || badge.kind === 'free' ? 'bg-emerald-400' : 'bg-amber-400'}`}>{owned && badge.kind !== 'free' ? 'Owned' : badge.label}</span>
                    </span>
                    <span className="block min-w-0 max-w-full">
                      <span className="line-clamp-2 text-xs font-extrabold leading-snug text-white">{item.title}</span>
                      <span className="mt-0.5 block truncate sc-text-10 text-white/80">{[item.subject, item.classLevel ? `Class ${item.classLevel}` : ''].filter(Boolean).join(' · ')}</span>
                    </span>
                  </MobileTap>
                  <div className="flex flex-1 flex-col justify-between gap-2 p-2.5">
                    <div className={`flex items-center justify-between gap-2 sc-text-10 ${MOBILE_TONES[tone].muted}`}><span>{rating.count ? `${rating.rating.toFixed(1)} ★` : 'No ratings'}</span><span className="truncate">{item.authorName || ''}</span></div>
                    <MobileButton tone={tone} full disabled={busyItemId === item.id} onClick={act}>{owned ? 'Read' : badge.kind === 'free' ? 'Get free' : priceIsUnreadable(item.price) ? 'Details' : `Buy ${formatPrice(item.price)}`}</MobileButton>
                  </div>
                </section>
              );
            })}
          </div>
        ) : <MobileCard tone={tone}><p className={`text-center text-xs ${MOBILE_TONES[tone].muted}`}>{phoneShelf === 'mybooks' ? 'Books you buy or claim appear here.' : listed.length ? 'No books match these filters.' : 'No books have been published in the store yet.'}</p></MobileCard>}
        {phoneShelf === 'browse' && visible.length > phoneBooks.length && <MobileButton tone={tone} variant="ghost" full onClick={() => setPhoneCount(phoneCount + 12)}>Show more ({visible.length - phoneBooks.length})</MobileButton>}
        {canSell && !embedded && <MobileCard tone={tone} className="flex items-center justify-between gap-2.5">
          <div className="min-w-0"><h2 className="text-xs font-bold">Meri Books / Bikri</h2><p className={`sc-text-11 ${MOBILE_TONES[tone].muted}`}>Manage your published books, orders &amp; payouts.</p></div>
          <MobileButton tone={tone} className="shrink-0" onClick={() => setCurrentView('seller-panel')}>Seller Panel →</MobileButton>
        </MobileCard>}
        {openItem && (
          <MobileSheet tone={tone} title={openItem.title} onClose={() => setOpenItem(null)}><div className="space-y-3">
            <p className={`sc-text-11 ${MOBILE_TONES[tone].muted}`}>{[openItem.subject, openItem.classLevel ? `Class ${openItem.classLevel}` : '', openItem.authorName].filter(Boolean).join(' · ')}</p>
            {openItem.description && <p className="text-xs leading-relaxed">{openItem.description}</p>}
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-bold">{priceIsUnreadable(openItem.price) ? 'Price unavailable' : formatPrice(openItem.price)}</span>
              {isOwned(openItem) ? (
                <MobileButton tone={tone} variant="solid" onClick={() => void openFile(openItem)} disabled={busyItemId === openItem.id}>Open file</MobileButton>
              ) : (
                <MobileButton tone={tone} variant="solid" onClick={() => void handleGet(openItem)} disabled={busyItemId === openItem.id}>{busyItemId === openItem.id ? 'Working…' : storeBadge(openItem).kind === 'free' ? 'Get free' : 'Buy now'}</MobileButton>
              )}
            </div>
            {notice && <p className={`sc-text-11 ${noticeTone === 'ok' ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`} role="status">{notice}</p>}
            {isOwned(openItem) && canReview(orders, reviews, openItem.id, currentUser?.id || '') && (
              <div className="space-y-2">
                <p className="text-sm font-bold">Rate this resource</p>
                <div className="flex gap-1">
                  {[1, 2, 3, 4, 5].map(n => (
                    <MobileButton key={n} tone={tone} variant={stars >= n ? 'solid' : 'ghost'} onClick={() => setStars(n)}>{n}★</MobileButton>
                  ))}
                </div>
                <MobileTextArea tone={tone} value={reviewText} onChange={(e) => setReviewText(e.target.value)} rows={2} placeholder="Share how this resource helped" className="w-full sc-text-11" />
                <MobileButton tone={tone} variant="solid" onClick={() => submitReview(openItem)}>Submit review</MobileButton>
              </div>
            )}
          </div></MobileSheet>
        )}
      </MobileShell>
    )}
    <DesktopShell className="h-full">
    <div className="max-w-7xl mx-auto pb-10 space-y-4">
      {/* Header */}
      {studentDesign ? <>
        <div className="bs-header"><div><h1>Book Store</h1><p>Buy and browse study books and materials</p></div>
          <label className="bs-search"><Search size={20}/><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search books, authors, topics..." aria-label="Book Store me dhoondo" /></label>
          <div className="bs-wallet"><Wallet size={27}/><span>Wallet Balance<strong>Unavailable</strong></span></div>
          <TemplateButton className="bs-cart" disabled title="Cart is not available; books can be purchased directly"><ShoppingCart size={22}/> My Cart</TemplateButton>
          {!embedded && <TemplateButton className="bs-profile" aria-label="Open profile" onClick={() => setIsProfileModalOpen(true)}>{avatarSrc(currentUser?.avatar) ? <img src={avatarSrc(currentUser.avatar)} alt="" /> : <span>{(currentUser?.name || 'Student').slice(0, 1).toUpperCase()}</span>}<ChevronDown size={18}/></TemplateButton>}
        </div>
        <div className="bs-categories">{STORE_CATEGORIES.map(c => <TemplateButton key={c} className={category === c ? 'active' : ''} aria-pressed={category === c} onClick={() => setCategory(c)}>{c}</TemplateButton>)}</div>
        <div className="bs-featured-head"><h2><Sparkles size={22}/> Featured Books</h2>{featuredItems.length > 4 && <TemplateButton onClick={() => setShowAllFeatured(!showAllFeatured)}>{showAllFeatured ? 'Show Less' : 'View All'} <ChevronRight size={19}/></TemplateButton>}</div>
        {featuredItems.length ? <div className="bs-featured-wrap">{!showAllFeatured && featuredItems.length > 4 && <TemplateButton className="bs-featured-arrow previous" aria-label="Previous featured books" disabled={featuredOffset === 0} onClick={() => setFeaturedOffset(Math.max(0, featuredOffset - 4))}><ChevronLeft size={20}/></TemplateButton>}<div className="bs-featured">{(showAllFeatured ? featuredItems : featuredItems.slice(featuredOffset, featuredOffset + 4)).map(item => <TemplateButton key={item.id} onClick={() => openDetail(item)} className="bs-featured-card"><span className="bs-cover"><BookOpen size={34}/></span><span><strong>{item.title}</strong><small>{item.authorName || 'School Connect'}</small><b>{priceIsUnreadable(item.price) ? 'Price unavailable' : formatPrice(item.price)}</b><span className="bs-featured-cta"><ShoppingCart size={15}/> View details</span></span></TemplateButton>)}</div>{!showAllFeatured && featuredItems.length > 4 && <TemplateButton className="bs-featured-arrow next" aria-label="Next featured books" disabled={featuredOffset + 4 >= featuredItems.length} onClick={() => setFeaturedOffset(Math.min(featuredOffset + 4, featuredItems.length - 4))}><ChevronRight size={20}/></TemplateButton>}</div> : <div className="bs-featured-empty">No featured books available right now.</div>}
        {currentUser.role === 'student' ? (<section className="bs-resale" aria-labelledby="bs-resale-title"><div className="bs-resale-left"><span className="bs-resale-icon"><Tag size={32}/></span><div><h2 id="bs-resale-title">Meri Books / Bikri</h2><p>Give your books a second life.</p><small>Student resale is not available yet.</small></div></div><div className="bs-resale-action"><strong>Sell your old books</strong><p>Student listings are not currently supported.</p><TemplateButton disabled title="Student resale is not available"><Tag size={18}/> Sell My Books <ChevronRight size={17}/></TemplateButton></div><BookOpen className="bs-resale-art" size={90}/></section>) : canSell ? <section className="bs-resale"><div className="bs-resale-left"><span className="bs-resale-icon"><Tag size={32}/></span><div><h2>Meri Books / Bikri</h2><p>Manage your published books and orders.</p></div></div><Button variant="secondary" onClick={()=>setCurrentView('seller-panel')}>Open seller panel <ChevronRight size={17}/></Button></section> : null}
        <div className="bs-free-head"><h2><Gift size={22}/> Free Resources</h2>{freeItems.length > 5 && <TemplateButton onClick={() => setShowAllFree(!showAllFree)}>{showAllFree ? 'Show Less' : 'View All'} <ChevronRight size={19}/></TemplateButton>}</div>
        {freeItems.length ? <div className="bs-free-grid">{(showAllFree ? freeItems : freeItems.slice(0, 5)).map(item => <article className="bs-free-card" key={item.id}><div><span className="bs-free-icon"><FileText size={29}/></span><span><strong>{item.title}</strong><small>Free · {item.contentType}</small></span></div><TemplateButton onClick={() => openDetail(item)} aria-label={`View free resource: ${item.title}`}>View resource <ChevronRight size={16}/></TemplateButton></article>)}</div> : <div className="bs-featured-empty">No free resources match these filters.</div>}
        <section className="bs-payments"><ShieldCheck size={25}/><div><strong>Payment information</strong><p>Available payment options are shown during checkout. Paid orders may require confirmation.</p></div></section>
        <div className="bs-catalog-head" id="bs-all-books"><h2>Browse Books</h2>{canOpenStudy && <TemplateButton onClick={() => setCurrentView('study' as never)}>My Study ↗</TemplateButton>}</div>
      </> : null}
      <div className={studentDesign ? "bs-filter-panel" : "rounded-2xl border border-slate-800 bg-slate-900/60 p-4 sm:p-5"}>
        {!studentDesign && <>
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <span className="grid place-items-center w-9 h-9 rounded-xl bg-amber-500/15 border border-amber-500/30">
              <Store className="w-4.5 h-4.5 text-amber-300" aria-hidden="true" />
            </span>
            <div>
              <h1 className="text-lg font-bold text-slate-100">Book Store</h1>
              <p className="text-xs text-slate-400">
                Har teacher ki book — free ya paid. Kharidne par Meri Study me.
              </p>
            </div>
          </div>
          <Button variant="ghost"
            type="button"
            onClick={() => setCurrentView('study' as never)}
            className="ml-auto text-xs font-semibold text-emerald-300 hover:text-emerald-200 transition"
          >
            Meri Study me jao ↗
          </Button>
        </div>

        </>}
        {/* Filters: class → subject → search */}
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <Chip active={classLevel === 'all'} onClick={() => setClassLevel('all')}>
              Sab class
            </Chip>
            {classOptions.map((c) => (
              <Chip key={c} active={classLevel === c} onClick={() => setClassLevel(c)}>
                Class {c}
              </Chip>
            ))}
          </div>
          {!studentDesign && <div className="relative ml-auto">
            <Search
              className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-500"
              aria-hidden="true"
            />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Book ya teacher dhoondo"
              aria-label="Book Store me dhoondo"
              className="w-52 pl-8 pr-3 py-1.5 rounded-lg bg-slate-800/80 border border-slate-700 text-xs text-slate-200 placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
            />
          </div>}
        </div>

        {subjectOptions.length > 0 && (
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            <Chip active={subject === 'all'} onClick={() => setSubject('all')}>
              Sab subject
            </Chip>
            {subjectOptions.map((s) => (
              <Chip key={s} active={subject === s} onClick={() => setSubject(s)}>
                {s}
              </Chip>
            ))}
          </div>
        )}

        <div className="mt-2 flex flex-wrap items-center gap-2">
          <p className="text-xs text-slate-400">
            {visible.length} material{visible.length === 1 ? '' : 's'} · {ownedIds.length} aapke paas
          </p>
          <label className="ml-auto flex items-center gap-1.5 text-xs text-slate-400">
            <span>Sort:</span>
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value as StoreSort)}
              aria-label="Store ka sort"
              className="px-2 py-1 rounded-lg bg-slate-800/80 border border-slate-700 text-xs text-slate-200 focus:outline-none focus:border-blue-500"
            >
              {STORE_SORTS.map((sopt) => (
                <option key={sopt.id} value={sopt.id}>
                  {sopt.label}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>

      <AnimatePresence>
        {notice && !openItem && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            className={`rounded-xl border px-3 py-2 text-xs ${
              noticeTone === 'err'
                ? 'border-amber-500/40 bg-amber-500/10 text-amber-200'
                : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-200'
            }`}
            role={noticeTone === 'err' ? 'alert' : 'status'}
          >
            {notice}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Mere orders — status ek jagah (pending / paid / cancel) */}
      {myOrders.length > 0 && (
        <section className="rounded-2xl border border-slate-800 bg-slate-900/40">
          <Button variant="ghost"
            type="button"
            onClick={() => setShowOrders((v) => !v)}
            aria-expanded={showOrders}
            className="w-full flex items-center gap-2 px-4 py-2.5 text-left"
          >
            <ShoppingCart className="w-4 h-4 text-slate-400" aria-hidden="true" />
            <span className="text-xs font-bold text-slate-200">
              Mere orders ({myOrders.length})
            </span>
            {pendingCount > 0 && (
              <span className="px-2 py-0.5 rounded-md text-xs font-bold bg-amber-500/20 text-amber-300 border border-amber-500/40">
                {pendingCount} payment pending
              </span>
            )}
            <span className="ml-auto text-xs text-slate-500">
              {showOrders ? 'Band karo' : 'Dekho'}
            </span>
          </Button>
          {showOrders && (
            <ul className="px-4 pb-3 space-y-1.5">
              {myOrders.map((o) => {
                const meta = orderStatusMeta(o.status);
                const stuck = isExpiredPending(o);
                return (
                  <li
                    key={o.id}
                    className="rounded-xl border border-slate-800 bg-slate-950/40 px-3 py-2"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs text-slate-200">{o.itemTitle}</span>
                      <span className={`px-2 py-0.5 rounded-md text-xs font-bold border ${meta.className}`}>
                        {meta.label}
                      </span>
                      <span className="text-xs text-slate-500">
                        {formatPaise(o.amountPaise)} · {dateInAppZoneFromIso(o.createdAt)}
                      </span>
                      {o.status === 'cancelled' && (
                        <span className="text-xs text-slate-400">
                          Item store me hai — dobara kharid sakte ho.
                        </span>
                      )}
                      {stuck && (
                        <Button
                          variant="danger"
                          size="sm"
                          onClick={() => void expireStuckOrder(o)}
                        >
                          Cancel karo, dobara try karo
                        </Button>
                      )}
                      {o.status === 'paid' && (!o.supportStatus || o.supportStatus === 'none') && (
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => setIssueOpenFor(issueOpenFor === o.id ? null : o.id)}
                        >
                          Problem hai?
                        </Button>
                      )}
                      {listed.some((i) => i.id === o.itemId) && (
                        <Button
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
                        </Button>
                      )}
                    </div>
                    {o.supportStatus === 'open' && (
                      <p className="mt-1.5 rounded-lg border border-amber-500/30 bg-amber-500/10 px-2 py-1 text-xs text-amber-200">
                        Aapki complaint: “{o.supportNote}” — seller ka jawab abhi baaki hai.
                      </p>
                    )}
                    {o.supportStatus === 'resolved' && (
                      <p className="mt-1.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2 py-1 text-xs text-emerald-200">
                        Seller ka jawab: “{o.supportResolution}”
                      </p>
                    )}
                    {o.status === 'refund_review' && (
                      <p className="mt-1.5 rounded-lg border border-amber-500/30 bg-amber-500/10 px-2 py-1 text-xs leading-5 text-amber-100">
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
                          className="min-w-[200px] flex-1 rounded-lg border border-slate-700 bg-slate-950/60 px-2 py-1 text-xs text-slate-100 placeholder:text-slate-500"
                        />
                        <Button variant="ghost"
                          type="button"
                          onClick={() => void raiseIssue(o)}
                          disabled={issueBusyId === o.id}
                          className="px-2.5 py-1 rounded-lg bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold disabled:opacity-60"
                        >
                          Bhejo
                        </Button>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      )}

      {/* Purchases whose listing is gone: rendered from entitlements, not from
          the catalogue, so a deleted listing cannot remove a paid book. */}
      <PurchasedShelf catalogueIds={marketplaceItems.map((item) => item.id)} />

      {/* Cards */}
      {visible.length === 0 ? (
        <div className="rounded-2xl border border-slate-800 bg-slate-900/40 p-8 text-center">
          <p className="text-sm text-slate-300">Is filter me kuch nahi mila.</p>
          <p className="mt-1 text-xs text-slate-500">
            Teacher/admin Library me apni book publish kar sakte hain.
          </p>
        </div>
      ) : (
        <StaggerList className={studentDesign ? "bs-books-grid" : "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3"}>
          {visible.map((item) => {
            const badge = storeBadge(item);
            const rating = ratingOf(item);
            const owned = isOwned(item);
            const pending = activeOrderFor(item);
            return (
              <StaggerItem key={item.id}>
                <motion.article
                  whileHover={{ y: -3 }}
                  className={studentDesign ? "bs-book-card" : "relative h-full rounded-2xl border border-slate-800 bg-slate-900/70 p-3.5 flex flex-col"}
                >
                  {/* Ribbon / badge */}
                  <span
                    className={`absolute -top-2 left-3 px-2 py-0.5 rounded-md text-xs font-bold border ${
                      badge.kind === 'free'
                        ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                        : 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                    }`}
                  >
                    {badge.label}
                  </span>

                  <div className="flex items-start gap-2 mt-2">
                    <span className="grid place-items-center w-8 h-8 rounded-lg bg-slate-800 border border-slate-700 shrink-0">
                      <BookOpen className="w-4 h-4 text-slate-300" aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                      <h3 className="text-sm font-semibold text-slate-100 leading-snug line-clamp-2">
                        {item.title}
                      </h3>
                      <p className="mt-0.5 text-xs text-slate-400 truncate">
                        {item.authorName || 'School Connect'} · {item.subject || 'General'}
                        {item.classLevel ? ` · ${item.classLevel}` : ''}
                      </p>
                    </div>
                  </div>

                  <div className="mt-2 flex items-center gap-2 text-xs text-slate-400">
                    <span className="flex items-center gap-1 text-amber-300">
                      <Star className="w-3 h-3 fill-amber-300" aria-hidden="true" />
                      {rating.rating > 0 ? rating.rating.toFixed(1) : 'New'}
                    </span>
                    {rating.count > 0 && <span>({rating.count})</span>}
                    <span className="text-slate-600">·</span>
                    <span>{item.contentType}</span>
                  </div>

                  <div className="mt-auto pt-3 flex items-center gap-2">
                    {owned ? (
                      <>
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-300">
                          <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                          Aapke paas hai
                        </span>
                        <Button variant="ghost"
                          type="button"
                          onClick={() => canOpenStudy ? setCurrentView('study' as never) : void openFile(item)}
                          className="ml-1 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold"
                        >
                          <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
                          Padho
                        </Button>
                      </>
                    ) : pending ? (
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-300">
                        <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                        {pending.status === 'refund_review' ? 'Refund under review' : 'Payment pending'}
                      </span>
                    ) : (
                      <Button variant="ghost"
                        type="button"
                        onClick={() => void handleGet(item)}
                        disabled={busyItemId === item.id}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-bold transition disabled:opacity-60 ${
                          badge.kind === 'free'
                            ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                            : 'bg-amber-600 hover:bg-amber-500 text-white'
                        }`} stateful>
                        {busyItemId === item.id ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                        ) : (
                          <ShoppingCart className="w-3.5 h-3.5" aria-hidden="true" />
                        )}
                        {badge.kind === 'free' ? 'Free me lo' : `Kharido ${formatPrice(item.price)}`}
                      </Button>
                    )}
                    <Button variant="ghost"
                      type="button"
                      onClick={() => openDetail(item)}
                      className="ml-auto text-xs font-semibold text-slate-300 hover:text-white transition"
                    >
                      Dekho
                    </Button>
                  </div>
                </motion.article>
              </StaggerItem>
            );
          })}
        </StaggerList>
      )}

      {/* Book details use the selected listing and the existing order and review flows. */}
      {openItem && (
        <div className="book-detail-overlay" onMouseDown={(e) => { if (e.target === e.currentTarget) setOpenItem(null); }}>
          <AccessibleDialog className="book-detail-dialog" aria-label={openItem.title} onClose={() => setOpenItem(null)}>
            <TemplateButton type="button" className="book-detail-close" aria-label="Band karo" onClick={() => setOpenItem(null)}><X size={20}/></TemplateButton>
            <div className="book-detail-top">
              <div className="book-detail-cover" aria-hidden="true">
                <span className="book-detail-cover-kind">{openItem.contentType}</span>
                <BookOpen size={36}/>
                <strong>{openItem.title}</strong>
                <small>{openItem.authorName || 'School Connect'}</small>
              </div>
              <div className="book-detail-info">
                <div><span className="book-detail-tag">{[openItem.tag, openItem.subject].filter(Boolean).join(' · ') || openItem.contentType}</span>
                  <h2>{openItem.title}</h2>
                  <p className="book-detail-author">By {openItem.authorName || 'School Connect'}{openItem.classLevel ? ` · ${openItem.classLevel}` : ''} · {openItem.contentType}</p>
                  <div className="book-detail-rating"><Star size={16} fill="currentColor" aria-hidden="true"/>{(() => { const rating = ratingOf(openItem); return rating.count > 0 ? <span><strong>{rating.rating.toFixed(1)}</strong> <span>({rating.count} {rating.count === 1 ? 'rating' : 'ratings'})</span></span> : <span>No ratings yet</span>; })()}</div>
                  <p className="book-detail-price">{priceIsUnreadable(openItem.price) ? 'Price unavailable' : formatPrice(openItem.price)}</p>
                  <p className="book-detail-hint">{isOwned(openItem) ? (canOpenStudy ? 'Available in your Study library' : 'Available to open from this account') : 'Access is available after your order is confirmed.'}</p>
                </div>
                <div className="book-detail-actions">
                {isOwned(openItem) ? (
                  <>
                    <TemplateButton
                      type="button"
                      onClick={() => void openFile(openItem)}
                      className="book-detail-primary"
                      disabled={openingFile}
                    >
                      {openingFile ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : null}
                      File kholo ↗
                    </TemplateButton>
                    {canOpenStudy && <TemplateButton
                      type="button"
                      onClick={() => {
                        setOpenItem(null);
                        setCurrentView('study' as never);
                      }}
                      className="book-detail-secondary"
                    >
                      Meri Study me padho
                    </TemplateButton>}
                  </>
                ) : activeOrderFor(openItem) ? (
                  // Dobara order na ho — pehle wala pending hi rehne do.
                  (() => {
                    const pending = activeOrderFor(openItem);
                    if (pending?.status === 'refund_review') {
                      return (
                        <p className="w-full rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs leading-5 text-amber-100">
                          Refund outcome is under review. This does not confirm a refund, and a new purchase is paused until your school verifies the payment provider’s record.
                        </p>
                      );
                    }
                    const upi = upiCheckoutFor(pending);
                    if (upi) {
                      return (
                        <div className="w-full rounded-lg border border-amber-500/30 bg-amber-500/5 p-3">
                          <p className="flex items-center gap-1.5 text-xs font-bold text-amber-200">
                            <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                            UPI se ₹{upi.amount} pay karo — QR scan karo ya UPI app kholo
                          </p>
                          <div className="mt-2 flex items-center gap-3">
                            <img
                              src={upi.qrImage}
                              alt="UPI QR code"
                              className="h-28 w-28 rounded-lg border border-slate-700 bg-white p-1"
                            />
                            <div className="flex flex-col gap-1.5">
                              <a
                                href={upi.link}
                                className="inline-flex items-center justify-center rounded-lg bg-amber-600 hover:bg-amber-500 px-3 py-1.5 text-xs font-bold text-white"
                              >
                                UPI app me kholo
                              </a>
                              <p className="text-xs text-slate-400">
                                UPI ID: <span className="text-slate-200">{upi.vpa}</span>
                              </p>
                              <p className="text-xs text-slate-400">
                                Note likho: <span className="text-slate-200">{upi.note}</span>
                              </p>
                              <p className="text-xs text-slate-500">
                                Pay karne ke baad automatically ya seller ke confirm karne par access mil jayega.
                              </p>
                            </div>
                          </div>
                        </div>
                      );
                    }
                    return (
                      <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-amber-500/40 bg-amber-500/10 text-amber-200 text-xs font-bold">
                        <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                        Payment pending — seller confirm karega
                      </span>
                    );
                  })()
                ) : (
                  <>
                    {cancelledOrderForItem(openItem) && (
                      <p className="w-full rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-200">
                        Pichhla order seller ne cancel kar diya tha (payment nahi aaya) — aap
                        dobara kharid sakte ho.
                      </p>
                    )}
                    <TemplateButton
                      type="button"
                      onClick={() => void handleGet(openItem)}
                      className="book-detail-primary"
                      disabled={busyItemId === openItem.id || priceIsUnreadable(openItem.price)}
                    >
                      {priceIsUnreadable(openItem.price) ? 'Price unavailable' : storeBadge(openItem).kind === 'free'
                        ? 'Free me lo'
                        : `Kharido ${formatPrice(openItem.price)}`}
                    </TemplateButton>
                  </>
                )}
                </div>
                {!isOwned(openItem) && <p className="book-detail-hint">Sample preview is not available for this listing.</p>}
              </div>
            </div>
            {notice && <p className={`book-detail-notice ${noticeTone === 'err' ? 'error' : ''}`} role={noticeTone === 'err' ? 'alert' : 'status'}>{notice}</p>}
            {openItem.description && <section className="book-detail-about"><h3>About this resource</h3><p>{openItem.description}</p></section>}
            <section className="book-detail-reviews"><h3>Student Reviews</h3><p className="book-detail-review-note">Written reviews available on this device.</p>
              {(() => {
                const written = reviewsForItem(currentUser?.id || 'guest', openItem.id).filter((r) => (r.text || '').trim());
                if (!written.length) return <p className="book-detail-empty">No written reviews available yet.</p>;
                return <><p className="book-detail-written-label">Students ne kya likha</p><ul className="book-detail-review-list">{written.slice(0,3).map(r => <li key={r.id}><span className="book-detail-avatar" aria-hidden="true">{(r.userName || 'S').slice(0,1).toUpperCase()}</span><div><strong>{r.userName || 'Student'}</strong> <span className="book-detail-stars" aria-label={`${r.rating} out of 5 stars`}>{'★'.repeat(Math.max(1, Math.min(5, r.rating)))}</span> <time>{dateInAppZoneFromIso(r.createdAt)}</time><p>{r.text}</p></div></li>)}</ul></>;
              })()}
              {isOwned(openItem) && canReview(orders, reviews, openItem.id, currentUser?.id || '') ? (
                <div className="book-detail-review-form"><p>Rate this resource</p><div className="book-detail-star-buttons">{[1,2,3,4,5].map(n => <TemplateButton key={n} type="button" onClick={() => setStars(n)} aria-label={`${n} star`} aria-pressed={stars === n}><Star size={20} fill={n <= stars ? 'currentColor' : 'none'}/></TemplateButton>)}</div><input value={reviewText} onChange={e => setReviewText(e.target.value)} placeholder="Kaisi lagi? (optional)" aria-label="Review likho"/><TemplateButton type="button" className="book-detail-primary" onClick={() => submitReview(openItem)} disabled={stars < 1}>Rating bhejo</TemplateButton></div>
              ) : <p className="book-detail-review-note">{isOwned(openItem) ? 'Aapki rating darj ho chuki hai — dhanyavaad!' : 'Rating wahi de sakta hai jisne ye book li ho.'}</p>}
            </section>
          </AccessibleDialog>
        </div>
      )}
    </div>
    </DesktopShell>
  </>);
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
        className: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
      };
    case 'pending':
    case 'created':
      return {
        label: 'Payment pending',
        className: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
      };
    case 'cancelled':
      return { label: 'Cancel hua', className: 'bg-red-500/15 text-red-300 border-red-500/40' };
    case 'refund_review':
      return { label: 'Refund under review', className: 'bg-amber-500/20 text-amber-200 border-amber-500/40' };
    case 'refunded':
      return { label: 'Refund', className: 'bg-slate-700/40 text-slate-300 border-slate-600' };
    default:
      return { label: 'Fail', className: 'bg-red-500/15 text-red-300 border-red-500/40' };
  }
};

const Chip: React.FC<{ active: boolean; onClick: () => void; children: React.ReactNode }> = ({
  active,
  onClick,
  children,
}) => (
  <Button variant="ghost"
    type="button"
    onClick={onClick}
    aria-pressed={active}
    className={`px-2.5 py-1 rounded-lg text-xs font-semibold border transition ${
      active
        ? 'bg-blue-600 border-blue-500 text-white'
        : 'bg-slate-800/70 border-slate-700 text-slate-300 hover:text-white'
    }`} stateful>
    {children}
  </Button>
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
