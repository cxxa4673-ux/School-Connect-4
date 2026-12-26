import React, { useMemo, useState } from 'react';
import { useApp } from '../../context/AppContext';
import {
  payoutPosition,
  buildPayout,
  computeSellerStats,
  fetchOrders,
  fetchPayouts,
  fetchReviews,
  loadAllOrders,
  loadPayouts,
  loadAllReviews,
  loadReviews,
  payoutSummary,
  ratingForItem,
  cancelOrder,
  refundOrderLocal,
  resolveOrderIssueLocal,
  saveDeviceOrders,
  savePayouts,
  sellerOrders,
  updateOrderStatus,
} from '../../services/storeService';
import { storeBadge, listedStoreItems } from '../../lib/storeScope';
import { dateInAppZoneFromIso } from '../../lib/appDate';
import { setLibraryManageIntent } from '../../lib/libraryFocus';
import { formatPaise, type StoreItem, type StoreOrder } from '../../types.store';
import { StaggerItem, StaggerList } from '../ui/animations';
import {
  BadgeIndianRupee,
  BookOpen,
  CheckCircle2,
  Clock,
  Star,
  TrendingUp,
  Inbox,
  CreditCard,
  ShieldCheck,
} from 'lucide-react';

type GatewayStatus = {
  ok?: boolean;
  active: string;
  gateways: { id: string; label: string; configured: boolean; publicKey?: string }[];
};

/** Template button vocabulary for this screen (same adapter as BookStore). */
type SellerButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  size?: 'sm' | 'md';
};

const Btn: React.FC<SellerButtonProps> = ({
  variant = 'secondary',
  size = 'md',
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
 * ONE ROW IN A STATUS CARD.
 *
 * Every list used to put its own `inset-panel` inside the card — a box in a
 * box — which spent a border, a radius and 24px of padding per row on nothing
 * and still left the cards half empty. A row is a title, a meta line and its
 * action, separated by a hairline, so four cards line up as one table-like
 * block and the space goes to the content.
 */
const SellerRow: React.FC<{
  title: React.ReactNode;
  meta?: React.ReactNode;
  note?: React.ReactNode;
  block?: boolean;
  children?: React.ReactNode;
}> = ({ title, meta, note, block, children }) => (
  <li className={`seller-row${block ? ' is-block' : ''}`}>
    <span className="seller-row-text">
      <span className="seller-row-title">{title}</span>
      {meta ? <span className="seller-row-meta">{meta}</span> : null}
    </span>
    {children ? <span className="seller-row-actions">{children}</span> : null}
    {note ? <span className="seller-row-note">{note}</span> : null}
  </li>
);

/**
 * Seller panel — teacher/admin apni books ki bikri, rating aur earning dekhte
 * hain. Manual (offline) payment par yahin se "Payment received" mark hota hai,
 * aur kaunsa payment gateway live hai wo bhi yahin dikhta hai.
 */
export const SellerPanel: React.FC = () => {
  const { currentUser, marketplaceItems, setCurrentView } = useApp();
  const sellerId = currentUser?.id || '';
  const now = new Date().toISOString();

  // Device par likhe saare orders (local/demo mode) — cloud aa jaye to wahi
  // upar likh deta hai. sellerOrders() apni books ke orders chhaant leta hai.
  const [orders, setOrders] = useState<StoreOrder[]>(() => loadAllOrders());
  // Is device par likhi sabhi ratings (device log) — Students ki rating yahin se
  // dikhti hai, chahe cloud off ho. Purane builds ne apni ratings 'seller' key
  // par likhi thi, wo bhi jod dete hain taaki pehle ki rating gayab na ho.
  const [reviews, setReviews] = useState(() => {
    const byId = new Map<string, ReturnType<typeof loadAllReviews>[number]>();
    for (const r of [...loadAllReviews(), ...loadReviews(sellerId), ...loadReviews('seller')]) {
      if (!byId.has(r.id)) byId.set(r.id, r);
    }
    return [...byId.values()];
  });
  const [refreshed, setRefreshed] = useState(false);
  const [notice, setNotice] = useState('');
  const [gatewayStatus, setGatewayStatus] = useState<GatewayStatus | null>(null);
  // Payout records seller ke apne id par likhte hain (RLS bhi wahi maangta hai).
  const [payouts, setPayouts] = useState(() => loadPayouts(sellerId));

  // Payment gateway ka status — kaunsa live hai (koi secret client tak nahi aata).
  React.useEffect(() => {
    let alive = true;
    void (async () => {
      try {
        const res = await fetch('/api/payments/status');
        if (!res.ok) return;
        const data = (await res.json()) as GatewayStatus;
        if (alive) setGatewayStatus(data);
      } catch {
        /* offline/local — panel bas gateway info ke bina chalega */
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  // Cloud se taaza orders/reviews (Supabase) — mil na mile, local se chalta hai.
  React.useEffect(() => {
    let alive = true;
    void (async () => {
      const [remoteOrders, remoteReviews, remotePayouts] = await Promise.all([
        fetchOrders(),
        fetchReviews(),
        fetchPayouts(),
      ]);
      if (!alive) return;
      if (remoteOrders.length > 0) setOrders(remoteOrders);
      if (remoteReviews.length > 0) setReviews(remoteReviews);
      if (remotePayouts.length > 0) setPayouts(remotePayouts);
      setRefreshed(true);
    })();
    return () => {
      alive = false;
    };
  }, [sellerId]);

  const allItems = useMemo<StoreItem[]>(
    () => (Array.isArray(marketplaceItems) ? marketplaceItems : []).map((i) => i as StoreItem),
    [marketplaceItems],
  );
  const myBooks = useMemo(
    () => allItems.filter((i) => (i.authorId || i.sellerId) === sellerId),
    [allItems, sellerId],
  );
  const myListed = useMemo(() => listedStoreItems(myBooks), [myBooks]);
  const myOrders = useMemo(() => sellerOrders(orders, sellerId), [orders, sellerId]);
  const pending = myOrders.filter((o) => o.status === 'pending' || o.status === 'created');
  /** "Maine paisa diya, access nahi mila" jaisi complaints — resolve hone tak dikhti hain. */
  const openIssues = myOrders.filter((o) => o.supportStatus === 'open');
  /** Paid orders jinka refund process ho sakta hai (refunded ho chuke exclude). */
  const refundable = myOrders.filter((o) => o.status === 'paid');
  const [refundBusyId, setRefundBusyId] = useState<string | null>(null);
  const [markPaidBusyId, setMarkPaidBusyId] = useState<string | null>(null);
  const [cancelBusyId, setCancelBusyId] = useState<string | null>(null);
  const [resolveDraft, setResolveDraft] = useState<Record<string, string>>({});
  const stats = useMemo(
    () => computeSellerStats(orders, reviews, sellerId),
    [orders, reviews, sellerId],
  );
  const payouts_summary = useMemo(() => payoutSummary(payouts), [payouts]);
  /** Apni books par aayi latest ratings (kisne kya diya). */
  const myItemIds = useMemo(() => new Set(myBooks.map((b) => b.id)), [myBooks]);
  const recentRatings = useMemo(
    () =>
      reviews
        .filter((r) => myItemIds.has(r.itemId))
        .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
        .slice(0, 5),
    [reviews, myItemIds],
  );
  const payoutStanding = useMemo(
    () => payoutPosition(orders, payouts, sellerId),
    [orders, payouts, sellerId],
  );
  const claimablePaise = payoutStanding.availablePaise;
  // v4 seller layout: Author Studio header + My Books / + Publish / Payouts
  // tabs. All real sections (orders, issues, refunds, ratings, catalogue,
  // payouts, gateway) live behind these tabs — nothing is hidden from the
  // data layer, just organised like the design.
  const [sellerTab, setSellerTab] = useState<'books' | 'publish' | 'payouts'>('books');
  const publishBook = () => {
    // Intent bhejte hain: Library seedha School Library section + khula hua
    // publish panel (Book type chuna hua) par khulega.
    setLibraryManageIntent({ contentType: 'Book', publishToStore: true });
    setCurrentView('ncert' as never);
  };

  /**
   * Payout maango: itni kamai ab tak claim nahi hui, uske liye ek pending
   * payout record banta hai (platform use settle karke 'paid' karta hai).
   * Isse paisa khinchne ka hisaab hamesha ek jagah rehta hai.
   */
  const requestPayout = () => {
    if (claimablePaise <= 0) return;
    const paid = myOrders.filter((o) => o.status === 'paid');
    const from = paid.length > 0
      ? paid.reduce((min, o) => (o.createdAt < min ? o.createdAt : min), paid[0].createdAt)
      : now;
    const record = buildPayout(sellerId, claimablePaise, from, now, now);
    const next = [...payouts, record];
    setPayouts(next);
    savePayouts(sellerId, next);
    setNotice(
      `Payout request ban gayi: ${formatPaise(claimablePaise)} — platform settle karke 'paid' mark karega.`,
    );
  };

  /**
   * Offline/UPI payment aane par seller khud confirm karta hai.
   *
   * SECURITY/CORRECTNESS — pehle ye local list turant "paid" dikha deta tha
   * aur server call ka jawab kabhi check hi nahi hota tha ("fire and forget",
   * `.catch(() => undefined)` se error bhi chup-chaap nigal liya jaata tha).
   * Matlab agar server ne reject kar diya (jaise order already
   * refund/cancel ho chuka ho, ya koi race/network error) — seller ki screen
   * "student ko access mil gaya" dikhati rehti, jabki asli DB row kabhi
   * badla hi nahi aur student ko access mila hi nahi (RLS/status wahi purana
   * hai). Ab pehle SERVER confirm karta hai, tabhi local list update hoti
   * hai — jaisa refund/resolve pehle se karte hain.
   */
  const markPaid = async (order: StoreOrder) => {
    setMarkPaidBusyId(order.id);
    try {
      const res = await fetch('/api/payments/store/orders/mark-paid', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderId: order.id, gateway: 'manual' }),
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; message?: string; error?: string };
      if (!data.ok) {
        setNotice(`Payment mark nahi ho paya: ${data.message || data.error || 'dobara try karo'}.`);
        return;
      }
      const next = updateOrderStatus(orders, order.id, 'paid', now, { gateway: 'manual' });
      setOrders(next);
      // Device log — isi device par student ki list bhi turant badal jati hai.
      saveDeviceOrders(next);
      setNotice(`"${order.itemTitle}" ka payment mark ho gaya — student ko access mil gaya.`);
    } catch {
      setNotice('Payment mark karne ki request bhejne me dikkat aayi — dobara try karo.');
    } finally {
      setMarkPaidBusyId(null);
    }
  };

  /**
   * Refund: Razorpay ho to server gateway se asli paisa wapas karta hai;
   * manual/UPI ke liye online API hi nahi hoti, isliye ye seller ka "maine
   * paisa (UPI/cash) wapas kar diya" confirmation hai. Dono cases me access
   * turant chala jaata hai (order.status !== 'paid').
   */
  const refundOrder = async (order: StoreOrder) => {
    setRefundBusyId(order.id);
    try {
      const res = await fetch('/api/payments/store/orders/refund', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderId: order.id }),
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; message?: string; error?: string };
      if (!data.ok) {
        setNotice(`Refund nahi ho paya: ${data.message || data.error || 'try again'}`);
        return;
      }
      const next = refundOrderLocal(orders, order.id);
      setOrders(next);
      saveDeviceOrders(next);
      setNotice(`"${order.itemTitle}" refund ho gaya — student ka access hat gaya.`);
    } catch {
      setNotice('Refund request bhejne me dikkat aayi — dobara try karo.');
    } finally {
      setRefundBusyId(null);
    }
  };

  /** Buyer ki complaint resolve — seller apna jawab likhta hai. */
  const resolveIssue = async (order: StoreOrder) => {
    const resolution = (resolveDraft[order.id] || '').trim();
    if (!resolution) {
      setNotice('Pehle jawab likho, phir resolve karo.');
      return;
    }
    try {
      const res = await fetch('/api/payments/store/orders/support/resolve', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderId: order.id, resolution }),
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; message?: string; error?: string };
      if (!data.ok) {
        setNotice(`Resolve nahi ho paya: ${data.message || data.error || 'try again'}`);
        return;
      }
      const next = resolveOrderIssueLocal(orders, order.id, resolution);
      setOrders(next);
      saveDeviceOrders(next);
      setResolveDraft((d) => ({ ...d, [order.id]: '' }));
      setNotice(`"${order.itemTitle}" ka issue resolve kar diya — student ko dikh jayega.`);
    } catch {
      setNotice('Resolve bhejne me dikkat aayi — dobara try karo.');
    }
  };

  /**
   * Paisa aaya hi nahi to order cancel — pending list saaf, aur student item
   * dobara kharid sakta hai (cancel ke baad "payment pending" ka pehra nahi
   * rehta). Paid order par ye button kabhi dikhta hi nahi.
   *
   * Yahan bhi wahi fix jo markPaid me — pehle server ka jawab kabhi check
   * nahi hota tha, ab seedha "cancelled" tabhi dikhta hai jab server ne
   * genuinely cancel kiya ho (e.g. koi race me order isi beech 'paid' ho
   * chuka ho to server 409 dega, aur seller ko galat "cancel ho gaya" nahi
   * dikhega).
   */
  const cancelPending = async (order: StoreOrder) => {
    setCancelBusyId(order.id);
    try {
      const res = await fetch('/api/payments/store/orders/cancel', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderId: order.id }),
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; message?: string; error?: string };
      if (!data.ok) {
        setNotice(`Order cancel nahi ho paya: ${data.message || data.error || 'dobara try karo'}.`);
        return;
      }
      const next = cancelOrder(orders, order.id, now);
      setOrders(next);
      saveDeviceOrders(next);
      setNotice(
        `"${order.itemTitle}" ka order cancel kar diya — student dobara kharid sakta hai.`,
      );
    } catch {
      setNotice('Cancel request bhejne me dikkat aayi — dobara try karo.');
    } finally {
      setCancelBusyId(null);
    }
  };

  return (
    <div className="gb-embedded-page min-h-dvh bg-[var(--bg)] px-4 py-6 sm:px-8">
      <div className="mx-auto w-full max-w-7xl space-y-5">
        {/* Letterhead: kaun bech raha hai aur nayi book ka rasta */}
        <section className="page-head">
          <div className="page-head-text">
            <p className="eyebrow">
              <BadgeIndianRupee className="ic" aria-hidden="true" />
              Author Studio
            </p>
            <h1 className="page-title">Meri Books / Bikri</h1>
            <p className="lede">Aapki publish ki hui books, unki bikri, rating aur earning.</p>
            {currentUser?.name && <p className="page-head-note">{currentUser.name} · Seller dashboard</p>}
            {refreshed && (
              <p className="page-head-note">
                <CheckCircle2 className="ic" aria-hidden="true" />
                {myOrders.length === 0
                  ? 'Abhi koi order nahi aaya — cloud sync on hone par orders yahin dikhenge.'
                  : 'Cloud se taaza kiya gaya.'}
              </p>
            )}
          </div>
        </section>

        {/* Template ka stat strip: ek hi row, dividers ke saath */}
        <div className="stat-row">
          <div className="stat">
            <p className="stat-label">
              <TrendingUp className="ic" aria-hidden="true" />
              Kul bikri
            </p>
            <p className="stat-value">{formatPaise(stats.grossPaise)}</p>
            <p className="stat-note">{stats.paidOrders} orders</p>
          </div>
          <div className="stat">
            <p className="stat-label">
              <BadgeIndianRupee className="ic" aria-hidden="true" />
              Aapki kamai
            </p>
            <p className="stat-value">{formatPaise(stats.netPaise)}</p>
            <p className="stat-note">platform fee {formatPaise(stats.platformFeePaise)}</p>
          </div>
          <div className="stat">
            <p className="stat-label">
              <BookOpen className="ic" aria-hidden="true" />
              Books
            </p>
            <p className="stat-value">{myListed.length}</p>
            <p className="stat-note">{myBooks.length - myListed.length} draft</p>
          </div>
          <div className="stat">
            <p className="stat-label">
              <Star className="ic" aria-hidden="true" />
              Rating
            </p>
            <p className="stat-value">
              {stats.ratingCount > 0 ? `${stats.avgRating.toFixed(1)}/5` : 'New'}
            </p>
            <p className="stat-note">{stats.ratingCount} rating</p>
          </div>
        </div>

        <div className="seller-tabs" role="tablist" aria-label="Seller sections">
          {([['books', 'My Books'], ['publish', '+ Publish'], ['payouts', 'Payouts']] as const).map(([id, label]) => (
            <Btn
              key={id}
              type="button"
              variant={sellerTab === id ? 'primary' : 'ghost'}
              role="tab"
              aria-selected={sellerTab === id}
              className={`seller-tab${sellerTab === id ? ' is-active' : ''}`}
              onClick={() => setSellerTab(id)}
            >
              {label}
            </Btn>
          ))}
        </div>

        {notice && (
          <p className="form-success" role="status">
            <CheckCircle2 className="ic" aria-hidden="true" />
            <span>{notice}</span>
          </p>
        )}

        {sellerTab === 'publish' && (
          <section className="card-desk" aria-labelledby="seller-publish-title">
            <header className="card-desk-head">
              <div>
                <p className="card-eyebrow">Publish</p>
                <h2 className="card-title" id="seller-publish-title">Nayi book publish karo</h2>
              </div>
              <BookOpen className="ic text-[var(--muted)]" aria-hidden="true" />
            </header>
            <p className="text-sm text-[var(--ink-2)]">
              Book Library ke publish panel se live hoti hai — wahan file upload karke
              Book type chuno, daam rakho ya free chhodo, aur publish kar do. Yahan ka
              button wahi panel seedha kholta hai (Book type pehle se chuna hua).
            </p>
            <div className="mt-3">
              <Btn variant="primary" onClick={publishBook} title="Library ka publish panel khulta hai — Book type pehle se chuna hua">
                Nayi book publish karo
              </Btn>
            </div>
            <p className="card-foot-note">
              <ShieldCheck className="ic" aria-hidden="true" />
              <span>Publish hui book isi Book Store me dikhegi; bikri, rating aur payout yahin My Books aur Payouts tabs me dikhenge.</span>
            </p>
          </section>
        )}

        {sellerTab === 'payouts' && (<>
        {/* Payout + gateway ek hi row me, jaise template ke do cards */}
        <div className="row g-4">
          <div className="col-lg-7">
            <section className="card-desk h-100">
              <header className="card-desk-head">
                <div>
                  <p className="card-eyebrow">Payout</p>
                  <h2 className="card-title">Kamai ka hisaab</h2>
                </div>
                <Btn
                  variant="primary"
                  size="sm"
                  onClick={requestPayout}
                  disabled={claimablePaise <= 0}
                >
                  {claimablePaise > 0
                    ? `Payout maango (${formatPaise(claimablePaise)})`
                    : 'Payout ke liye kuch pending nahi'}
                </Btn>
              </header>
              <p className="flex flex-wrap items-center gap-2">
                <span className="chip chip-marking">
                  {formatPaise(payouts_summary.pendingPaise)} pending
                </span>
                <span className="chip chip-quiet">
                  {formatPaise(payouts_summary.paidPaise)} bheja gaya
                </span>
              </p>
              <p className="card-foot-note">
                <ShieldCheck className="ic" aria-hidden="true" />
                <span>
                  Sirf paid orders ki kamai claim hoti hai — payout request banne par platform
                  settle karke &lsquo;paid&rsquo; mark karta hai.
                </span>
              </p>
              {payoutStanding.debtPaise > 0 && (
                /* Payout ho chuka, phir wahi order refund hua: kamai gir gayi par
                   diya hua paisa wahi raha. Pehle ye farq `max(0, …)` me chhup
                   jata tha, isliye seller ko pata bhi nahi chalta tha. */
                <p className="card-foot-note" role="status">
                  <span>
                    {formatPaise(payoutStanding.debtPaise)} pehle hi diya ja chuka hai, par
                    us order ka refund ho gaya — ye rakam agli kamai se kat jayegi.
                  </span>
                </p>
              )}
            </section>
          </div>

          <div className="col-lg-5">
            {/* Payment gateway — kaun live hai. Keys lagane par checkout apne aap
                chalu ho jata hai (kuch aur badalna nahi padta). */}
            <section className="card-desk h-100">
              <header className="card-desk-head">
                <div>
                  <p className="card-eyebrow">Payments</p>
                  <h2 className="card-title">Payment gateway</h2>
                </div>
                <CreditCard className="ic text-[var(--muted)]" aria-hidden="true" />
              </header>
              <p className="flex flex-wrap items-center gap-2 text-sm text-[var(--ink-2)]">
                <span>Is waqt active:</span>
                <span className="chip chip-emerald">
                  {gatewayStatus
                    ? gatewayStatus.active === 'manual'
                      ? 'Offline / manual settlement'
                      : gatewayStatus.active
                    : 'jaanch ho rahi hai…'}
                </span>
              </p>
              <ul className="mt-3 space-y-1.5">
                {(gatewayStatus?.gateways || []).map((g) => (
                  <li
                    key={g.id}
                    className="inset-panel flex flex-wrap items-center gap-2 px-3 py-1.5 text-sm"
                  >
                    <ShieldCheck
                      className={`ic ${
                        g.configured ? 'text-[var(--brand-ink)]' : 'text-[var(--muted)]'
                      }`}
                      aria-hidden="true"
                    />
                    <span className="text-[var(--ink-2)]">{g.label}</span>
                    <span
                      className={`chip ml-auto ${g.configured ? 'chip-emerald' : 'chip-quiet'}`}
                    >
                      {g.configured ? 'Live' : 'Configure nahi hai'}
                    </span>
                  </li>
                ))}
              </ul>
              <p className="card-foot-note">
                <CreditCard className="ic" aria-hidden="true" />
                <span>
                  Offline mode me bhi bikri chalti hai: student order karta hai, aap yahan se
                  payment confirm karte ho. Online gateway ke keys server par lagte hi wahi
                  checkout student ko dikhne lagta hai — steps repo ki payment guide me hain.
                </span>
              </p>
            </section>
          </div>
        </div>

        <section className="card-desk">
          <header className="card-desk-head">
            <div>
              <p className="card-eyebrow">Payouts</p>
              <h2 className="card-title">Payout requests ({payouts.length})</h2>
            </div>
          </header>
          {payouts.length === 0 ? (
            <p className="text-sm text-[var(--muted)]">Abhi koi payout request nahi bani — kamai aane par upar se maang sakte ho.</p>
          ) : (
            <ul className="seller-list">
              {[...payouts].sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt))).map((po) => (
                <SellerRow
                  key={po.id}
                  title={formatPaise(po.amountPaise)}
                  meta={`${po.status} · ${dateInAppZoneFromIso(po.createdAt)}`}
                />
              ))}
            </ul>
          )}
        </section>
        </>)}

        {sellerTab === 'books' && (<>
        {/* The four status cards sit in ONE row — every desk width. They used
            to fall into a 2×2 block below 1200px, which is the two-row layout
            the desk must not have. Narrow desks scroll the row sideways. */}
        <div className="seller-stats">
          <div>
            {/* Pending payments — seller confirm karta hai */}
            <section className="card-desk h-100 seller-status-card">
              <header className="card-desk-head">
                <div>
                  <p className="card-eyebrow">Manual settlement</p>
                  <h2 className="card-title">Payment pending ({pending.length})</h2>
                </div>
                <Clock className="ic text-[var(--muted)]" aria-hidden="true" />
              </header>
              {pending.length === 0 ? (
                <p className="text-sm text-[var(--muted)]">
                  Sab clear hai — koi payment pending nahi.
                </p>
              ) : (
                <ul className="seller-list">
                  {pending.map((o) => (
                    <SellerRow
                      key={o.id}
                      title={o.itemTitle}
                      meta={`${o.buyerName || 'Student'} · ${formatPaise(o.amountPaise)} · ${dateInAppZoneFromIso(o.createdAt)}`}
                      block
                    >
                      <Btn
                        variant="primary"
                        size="sm"
                        onClick={() => void markPaid(o)}
                        disabled={markPaidBusyId === o.id || cancelBusyId === o.id}
                      >
                        {markPaidBusyId === o.id ? 'Mark ho raha…' : 'Payment received'}
                      </Btn>
                      <Btn
                        variant="ghost"
                        size="sm"
                        onClick={() => void cancelPending(o)}
                        disabled={markPaidBusyId === o.id || cancelBusyId === o.id}
                        aria-label={`Cancel ${o.itemTitle}`}
                      >
                        {cancelBusyId === o.id ? 'Cancel ho raha…' : 'Cancel'}
                      </Btn>
                    </SellerRow>
                  ))}
                </ul>
              )}
            </section>
          </div>

          <div>
            {/* Customer complaints — "paisa diya, access nahi mila" jaisi problems */}
            <section className="card-desk h-100 seller-status-card">
              <header className="card-desk-head">
                <div>
                  <p className="card-eyebrow">Support</p>
                  <h2 className="card-title">Customer complaints ({openIssues.length})</h2>
                </div>
                <span className="chip chip-danger">open</span>
              </header>
              {openIssues.length === 0 ? (
                <p className="text-sm text-[var(--muted)]">Koi open complaint nahi hai.</p>
              ) : (
                <ul className="seller-list">
                  {openIssues.map((o) => (
                    <SellerRow
                      key={o.id}
                      title={`${o.buyerName || 'Student'} — ${o.itemTitle}`}
                      note={`“${o.supportNote}”`}
                      block
                    >
                      <input
                        type="text"
                        value={resolveDraft[o.id] || ''}
                        onChange={(e) => setResolveDraft((d) => ({ ...d, [o.id]: e.target.value }))}
                        placeholder="Apna jawab likho…"
                        aria-label={`Reply to ${o.buyerName || 'student'}`}
                        className="form-control form-control-sm min-w-[150px] flex-1"
                      />
                      <Btn variant="primary" size="sm" onClick={() => void resolveIssue(o)}>
                        Resolve
                      </Btn>
                      {o.status === 'paid' && (
                        <Btn
                          variant="danger"
                          size="sm"
                          onClick={() => void refundOrder(o)}
                          disabled={refundBusyId === o.id}
                        >
                          Refund
                        </Btn>
                      )}
                    </SellerRow>
                  ))}
                </ul>
              )}
            </section>
          </div>

          <div>
            {/* Refunds — paid order me kuch galat ho to seller yahan se refund kar sakta hai */}
            <section className="card-desk h-100 seller-status-card">
              <header className="card-desk-head">
                <div>
                  <p className="card-eyebrow">Refunds</p>
                  <h2 className="card-title">
                    Refund karo ({refundable.length} paid order)
                  </h2>
                </div>
                <BadgeIndianRupee className="ic text-[var(--muted)]" aria-hidden="true" />
              </header>
              {refundable.length === 0 ? (
                <p className="text-sm text-[var(--muted)]">
                  Koi paid order nahi hai refund karne ke liye.
                </p>
              ) : (
                <ul className="seller-list">
                  {refundable.slice(0, 8).map((o) => (
                    <SellerRow
                      key={o.id}
                      title={o.itemTitle}
                      meta={`${o.buyerName || 'Student'} · ${formatPaise(o.amountPaise)} · ${o.gateway}`}
                    >
                      <Btn
                        variant="danger"
                        size="sm"
                        onClick={() => void refundOrder(o)}
                        disabled={refundBusyId === o.id}
                      >
                        {refundBusyId === o.id ? 'Refund ho raha…' : 'Refund'}
                      </Btn>
                    </SellerRow>
                  ))}
                </ul>
              )}
            </section>
          </div>

          <div>
            {/* Recent ratings — sirf kharidne wale ki rating yahan dikhti hai */}
            <section className="card-desk h-100 seller-status-card">
              <header className="card-desk-head">
                <div>
                  <p className="card-eyebrow">Feedback</p>
                  <h2 className="card-title">Latest ratings ({recentRatings.length})</h2>
                </div>
                <Star className="ic text-[var(--muted)]" aria-hidden="true" />
              </header>
              {recentRatings.length === 0 ? (
                <p className="text-sm text-[var(--muted)]">
                  Abhi koi rating nahi — jo khareedenge wahi rate kar payenge.
                </p>
              ) : (
                <ul className="seller-list">
                  {recentRatings.map((r) => (
                    <SellerRow
                      key={r.id}
                      title={r.userName || 'Student'}
                      meta={dateInAppZoneFromIso(r.createdAt)}
                      note={r.text ? `“${r.text}”` : undefined}
                    >
                      <span className="chip chip-marking">
                        {r.rating}
                        <Star className="ic" aria-hidden="true" />
                      </span>
                    </SellerRow>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </div>

        {/* Meri books — catalogue, ek hi row me do columns */}
        <section className="card-desk">
          <header className="card-desk-head">
            <div>
              <p className="card-eyebrow">Catalogue</p>
              <h2 className="card-title">Meri books ({myBooks.length})</h2>
            </div>
            <BookOpen className="ic text-[var(--muted)]" aria-hidden="true" />
          </header>
          {myBooks.length === 0 ? (
            <p className="text-sm text-[var(--muted)]">
              Abhi kuch publish nahi kiya — upar “Nayi book publish karo” se apni pehli book daalo.
            </p>
          ) : (
            <StaggerList className="seller-catalogue grid grid-cols-1 md:grid-cols-2 gap-2">
              {myBooks.map((item) => {
                const badge = storeBadge(item);
                const rating = ratingForItem(reviews, item.id);
                const sold = myOrders.filter(
                  (o) => o.itemId === item.id && o.status === 'paid',
                ).length;
                return (
                  <StaggerItem key={item.id}>
                    <div className="inset-panel h-100 p-3 seller-book">
                      <div className="flex items-start gap-2">
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-[var(--ink)] line-clamp-2">
                            {item.title}
                          </p>
                          <p className="mt-0.5 text-xs text-[var(--muted)]">
                            {item.subject || 'General'} · {item.classLevel || '—'} ·{' '}
                            {item.contentType}
                          </p>
                        </div>
                        <span
                          className={`chip ml-auto shrink-0 ${
                            badge.kind === 'free' ? 'chip-emerald' : 'chip-marking'
                          }`}
                        >
                          {badge.label}
                        </span>
                      </div>
                      <p className="mt-2 flex flex-wrap items-center gap-2 text-xs text-[var(--muted)]">
                        <span className="inline-flex items-center gap-1">
                          <CheckCircle2
                            className="ic text-[var(--brand-ink)]"
                            aria-hidden="true"
                          />
                          {sold} bik gayi
                        </span>
                        <span className="inline-flex items-center gap-1 text-[var(--accent)]">
                          <Star className="ic" aria-hidden="true" />
                          {rating.count > 0
                            ? `${rating.rating.toFixed(1)} (${rating.count})`
                            : 'New'}
                        </span>
                        {item.storeVisible === false && (
                          <span className="inline-flex items-center gap-1">
                            <Inbox className="ic" aria-hidden="true" />
                            Sirf school library me
                          </span>
                        )}
                      </p>
                    </div>
                  </StaggerItem>
                );
              })}
            </StaggerList>
          )}
        </section>
        </>)}
      </div>
    </div>
  );
};

