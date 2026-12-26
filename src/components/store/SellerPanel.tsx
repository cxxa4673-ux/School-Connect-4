import React, { useMemo, useState } from 'react';
import { useIsMobileViewport } from '../mobile/useIsMobileViewport';
import { roleToMobileTone, MobileShell, DesktopShell, MobileCard, MobileRowCard, MobileButton, MobileBadge, MobileInput, MobileKpi, MobileKpiGrid, MobileSectionTitle, MobileSegmented, MOBILE_TONES } from '../mobile/MobileLayout';
import { motion } from 'motion/react';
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
import { Button } from '../ui/Button';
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
  const isMobileViewport = useIsMobileViewport();
  const tone = roleToMobileTone(currentUser?.role ?? 'teacher');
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
  // tabs (shared by the phone and desk shells below).
  const [sellerTab, setSellerTab] = useState<'books' | 'publish' | 'payouts'>('books');
  const publishBook = () => {
    // Intent bhejte hain: Library seedha School Library section + khula hua
    // publish panel (Book type chuna hua) par khulega, taaki publish sach me ho.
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

  return (<>
    {isMobileViewport && (
      <MobileShell tone={tone}>
        <MobileSectionTitle tone={tone}>Meri Books / Bikri</MobileSectionTitle>
        <MobileCard tone={tone}>
          <p className="sc-text-10 font-bold uppercase">Author Studio</p>
          <p className="text-sm font-bold">{currentUser?.name || 'Seller'}</p>
          <p className={`sc-text-11 ${MOBILE_TONES[tone].muted}`}>Aapki publish ki hui books, unki bikri, rating aur earning.</p>
        </MobileCard>
        {notice && <p className="sc-text-11 text-amber-500" role="status">{notice}</p>}
        <MobileKpiGrid cols={2}>
          <MobileKpi tone={tone} label="Gross" value={formatPaise(stats.grossPaise)} sub={`${stats.paidOrders} orders`} />
          <MobileKpi tone={tone} label="Net" value={formatPaise(stats.netPaise)} sub={`fee ${formatPaise(stats.platformFeePaise)}`} />
          <MobileKpi tone={tone} label="Listed" value={String(myListed.length)} sub="resources" />
          <MobileKpi tone={tone} label="Payouts" value={formatPaise(payouts_summary.pendingPaise)} sub={`${formatPaise(payouts_summary.paidPaise)} sent`} />
        </MobileKpiGrid>
        <MobileSegmented tone={tone} items={[{ id: 'books', label: 'My Books', active: sellerTab === 'books' }, { id: 'publish', label: '+ Publish', active: sellerTab === 'publish' }, { id: 'payouts', label: 'Payouts', active: sellerTab === 'payouts' }]} onSelect={(id) => setSellerTab(id as typeof sellerTab)} />
        {sellerTab === 'publish' && (
          <MobileCard tone={tone}>
            <p className="text-sm font-bold">Nayi book publish karo</p>
            <p className={`sc-text-11 ${MOBILE_TONES[tone].muted}`}>Book Library ke publish panel se live hoti hai — Book type pehle se chuna hua khulega. Wahan file upload karke daam rakho ya free chhodo.</p>
            <MobileButton tone={tone} variant="solid" full onClick={publishBook}>Nayi book publish karo</MobileButton>
          </MobileCard>
        )}
        {sellerTab === 'payouts' && (<>
          <MobileButton tone={tone} variant="solid" onClick={requestPayout}>Request payout</MobileButton>
          <p className="sc-text-11">{formatPaise(payouts_summary.pendingPaise)} pending · {formatPaise(payouts_summary.paidPaise)} bheja gaya</p>
          {payoutStanding.debtPaise > 0 && (
            <MobileCard tone={tone}>
              <p className="sc-text-11 text-amber-500">{formatPaise(payoutStanding.debtPaise)} pehle hi diya ja chuka hai, par us order ka payment pending hai.</p>
            </MobileCard>
          )}
          <MobileSectionTitle tone={tone}>Payment gateway</MobileSectionTitle>
          <MobileCard tone={tone}>
            <p className="sc-text-11">Is waqt active: {gatewayStatus ? gatewayStatus.active === 'manual' ? 'Offline / manual settlement' : gatewayStatus.active : 'jaanch ho rahi hai…'}</p>
            {(gatewayStatus?.gateways || []).map((g) => (
              <p key={g.id} className="sc-text-11">{g.label} · {g.configured ? 'Live' : 'Configure nahi hai'}</p>
            ))}
          </MobileCard>
          <MobileSectionTitle tone={tone}>Payout requests ({payouts.length})</MobileSectionTitle>
          {payouts.length === 0 && <p className="sc-text-11">Abhi koi payout request nahi bani.</p>}
          {[...payouts].sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt))).map((po) => (
            <MobileRowCard key={po.id} tone={tone} title={formatPaise(po.amountPaise)} sub={`${po.status} · ${dateInAppZoneFromIso(po.createdAt)}`} />
          ))}
        </>)}
        {sellerTab === 'books' && (<>
        <MobileSectionTitle tone={tone}>Pending orders</MobileSectionTitle>
        {pending.length === 0 && <p className="sc-text-11">Koi pending order nahi.</p>}
        {pending.map((o) => (
          <MobileRowCard key={o.id} tone={tone} title={o.itemTitle} sub={`${o.buyerName || 'Student'} · ${formatPaise(o.amountPaise)}`} right={
            <span className="flex gap-1">
              <MobileButton tone={tone} variant="solid" onClick={() => void markPaid(o)} disabled={markPaidBusyId === o.id}>Mark paid</MobileButton>
              <MobileButton tone={tone} variant="ghost" onClick={() => void cancelPending(o)} disabled={cancelBusyId === o.id}>Cancel</MobileButton>
            </span>
          } />
        ))}
        {openIssues.length > 0 && (
          <>
            <MobileSectionTitle tone={tone}>Open issues</MobileSectionTitle>
            {openIssues.map((o) => (
              <MobileRowCard key={o.id} tone={tone} title={o.itemTitle} sub={`${o.buyerName || 'Student'} · ${o.status}`} right={
                <MobileButton tone={tone} variant="solid" onClick={() => void resolveIssue(o)}>Resolve</MobileButton>
              }>
                <MobileInput tone={tone} placeholder="Resolution for the student" value={resolveDraft[o.id] || ''} onChange={(e) => setResolveDraft((d) => ({ ...d, [o.id]: e.target.value }))} />
              </MobileRowCard>
            ))}
          </>
        )}
        <MobileSectionTitle tone={tone}>Refundable (paid)</MobileSectionTitle>
        {refundable.slice(0, 8).map((o) => (
          <MobileRowCard key={o.id} tone={tone} title={o.itemTitle} sub={`${o.buyerName || 'Student'} · ${formatPaise(o.amountPaise)}`} right={
            <MobileButton tone={tone} variant="ghost" onClick={() => void refundOrder(o)} disabled={refundBusyId === o.id}>Refund</MobileButton>
          } />
        ))}
        <MobileSectionTitle tone={tone}>Latest ratings ({recentRatings.length})</MobileSectionTitle>
        {recentRatings.length === 0 && <p className="sc-text-11">Abhi koi rating nahi.</p>}
        {recentRatings.map((r) => (
          <MobileRowCard key={r.id} tone={tone} title={`${r.userName || 'Student'} · ${r.rating}★`} sub={r.text || ''} />
        ))}
        <MobileSectionTitle tone={tone}>Meri books ({myBooks.length})</MobileSectionTitle>
        {myBooks.length === 0 && <p className="sc-text-11">Abhi kuch publish nahi kiya — + Publish tab se apni pehli book daalo.</p>}
        {myBooks.map((item) => {
          const rating = ratingForItem(reviews, item.id);
          const sold = myOrders.filter((o) => o.itemId === item.id && o.status === 'paid').length;
          return (
            <MobileRowCard key={item.id} tone={tone} title={item.title} sub={`${item.subject || 'General'} · ${item.classLevel || '—'} · ${sold} bik gayi · ${rating.count > 0 ? `${rating.rating.toFixed(1)} (${rating.count})` : 'New'}`} right={<span className="sc-text-10 font-bold">{storeBadge(item).label}</span>} />
          );
        })}
        </>)}
      </MobileShell>
    )}
    <DesktopShell className="h-full">
    <div className="max-w-7xl mx-auto pb-10 space-y-4">
      <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-4 sm:p-5">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <span className="grid place-items-center w-9 h-9 rounded-xl bg-blue-500/15 border border-blue-500/30">
              <BadgeIndianRupee className="w-4.5 h-4.5 text-blue-300" aria-hidden="true" />
            </span>
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-blue-300">Author Studio</p>
              <h1 className="text-lg font-bold text-slate-100">Meri Books / Bikri</h1>
              <p className="text-xs text-slate-400">
                Aapki publish ki hui books, unki bikri, rating aur earning.
              </p>
            </div>
          </div>
          <span className="text-xs text-slate-400">{currentUser?.name ? `${currentUser.name} · Author Studio` : 'Author Studio'}</span>
        </div>

        {/* Stats */}
        <div className="mt-3 grid grid-cols-2 lg:grid-cols-4 gap-2">
          <Stat
            icon={<TrendingUp className="w-4 h-4 text-emerald-300" aria-hidden="true" />}
            label="Kul bikri"
            value={formatPaise(stats.grossPaise)}
            hint={`${stats.paidOrders} orders`}
          />
          <Stat
            icon={<BadgeIndianRupee className="w-4 h-4 text-blue-300" aria-hidden="true" />}
            label="Aapki kamai"
            value={formatPaise(stats.netPaise)}
            hint={`platform fee ${formatPaise(stats.platformFeePaise)}`}
          />
          <Stat
            icon={<BookOpen className="w-4 h-4 text-amber-300" aria-hidden="true" />}
            label="Books"
            value={`${myListed.length}`}
            hint={`${myBooks.length - myListed.length} draft`}
          />
          <Stat
            icon={<Star className="w-4 h-4 text-amber-300" aria-hidden="true" />}
            label="Rating"
            value={stats.ratingCount > 0 ? `${stats.avgRating.toFixed(1)}/5` : 'New'}
            hint={`${stats.ratingCount} rating`}
          />
        </div>
        {/* Payout: kitna bhejna baaki hai, kitna bhej diya gaya */}



        {refreshed && (
          <p className="mt-2 text-xs text-slate-500">
            {myOrders.length === 0
              ? 'Abhi koi order nahi aaya. (Cloud sync on hone par orders yahin dikhenge.)'
              : 'Cloud se taaza kiya gaya.'}
          </p>
        )}
      </div>


      <div className="seller-tabs" role="tablist" aria-label="Seller sections">
        {([['books', 'My Books'], ['publish', '+ Publish'], ['payouts', 'Payouts']] as const).map(([id, label]) => (
          <Button key={id} type="button" variant="ghost" role="tab" aria-selected={sellerTab === id} className={`seller-tab${sellerTab === id ? ' is-active' : ''}`} onClick={() => setSellerTab(id)}>{label}</Button>
        ))}
      </div>
      {notice && (
        <motion.p
          initial={{ opacity: 0, y: -6 }}
          animate={{ opacity: 1, y: 0 }}
          role="status"
          className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-200"
        >
          {notice}
        </motion.p>
      )}


      {sellerTab === 'publish' && (
        <section className="rounded-2xl border border-slate-800 bg-slate-900/40 p-4">
          <h2 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-blue-300"><BookOpen className="w-3.5 h-3.5" aria-hidden="true" /> Publish</h2>
          <p className="mt-2 text-xs text-slate-300">Nayi book publish karo — button Library ka publish panel seedha kholta hai (Book type pehle se chuna hua). Wahan file upload karke daam rakho ya free chhodo.</p>
          <Button variant="primary" type="button" className="mt-3" onClick={publishBook} title="Library ka publish panel khulta hai — Book type pehle se chuna hua">Nayi book publish karo</Button>
        </section>
      )}

      {sellerTab === 'payouts' && (<>
        <section className="rounded-2xl border border-slate-800 bg-slate-900/40 p-4">
          <h2 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-300"><BadgeIndianRupee className="w-3.5 h-3.5" aria-hidden="true" /> Kamai ka hisaab</h2>
        <p className="mt-2 flex flex-wrap items-center gap-2 text-xs text-slate-400">
          <span className="uppercase tracking-wider text-slate-500">Payout</span>
          <span className="px-2 py-0.5 rounded-md border border-amber-500/40 bg-amber-500/15 text-amber-300 font-semibold">
            {formatPaise(payouts_summary.pendingPaise)} pending
          </span>
          <span className="px-2 py-0.5 rounded-md border border-slate-700 bg-slate-800/60 text-slate-300 font-semibold">
            {formatPaise(payouts_summary.paidPaise)} bheja gaya
          </span>
          <Button
            variant="success"
            size="sm"
            className="ml-auto"
            onClick={requestPayout}
            disabled={claimablePaise <= 0}
          >
            {claimablePaise > 0
              ? `Payout maango (${formatPaise(claimablePaise)})`
              : 'Payout ke liye kuch pending nahi'}
          </Button>
        </p>
          {payoutStanding.debtPaise > 0 && (
          /* Payout ho chuka, phir wahi order refund hua — kamai gir gayi par diya
             hua paisa wahi raha. Pehle ye farq `max(0, …)` me chhup jata tha. */
          <p className="mt-2 text-xs text-amber-300" role="status">
            {formatPaise(payoutStanding.debtPaise)} pehle hi diya ja chuka hai, par us order ka
            refund ho gaya — ye rakam agli kamai se kat jayegi.
          </p>
        )}
        </section>
      {/* Payment gateway — kaun live hai. Keys lagane par checkout apne aap
          chalu ho jata hai (kuch aur badalna nahi padta). */}
      <section className="rounded-2xl border border-slate-800 bg-slate-900/40 p-4">
        <h2 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-blue-300">
          <CreditCard className="w-3.5 h-3.5" aria-hidden="true" />
          Payment gateway
        </h2>
        <p className="mt-2 flex flex-wrap items-center gap-2 text-xs text-slate-300">
          <span>Is waqt active:</span>
          <span className="px-2 py-0.5 rounded-md border border-emerald-500/40 bg-emerald-500/15 text-emerald-300 font-bold text-xs">
            {gatewayStatus
              ? gatewayStatus.active === 'manual'
                ? 'Offline / manual settlement'
                : gatewayStatus.active
              : 'jaanch ho rahi hai…'}
          </span>
        </p>
        <ul className="mt-2 space-y-1.5">
          {(gatewayStatus?.gateways || []).map((g) => (
            <li key={g.id} className="flex flex-wrap items-center gap-2 text-xs text-slate-300">
              <ShieldCheck
                className={`w-3.5 h-3.5 ${g.configured ? 'text-emerald-300' : 'text-slate-600'}`}
                aria-hidden="true"
              />
              <span>{g.label}</span>
              <span
                className={`ml-auto px-2 py-0.5 rounded-md border text-xs font-bold ${
                  g.configured
                    ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                    : 'border-slate-700 bg-slate-800/60 text-slate-400'
                }`}
              >
                {g.configured ? 'Live' : 'Configure nahi hai'}
              </span>
            </li>
          ))}
        </ul>
        <p className="mt-2 text-xs text-slate-500">
          Offline mode me bhi bikri chalti hai: student order karta hai, aap yahan se
          payment confirm karte ho. Online gateway ke keys server par lagte hi wahi
          checkout student ko dikhne lagta hai — steps repo ki payment guide me hain.
        </p>
      </section>


        <section className="rounded-2xl border border-slate-800 bg-slate-900/40 p-4">
          <h2 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-300"><BadgeIndianRupee className="w-3.5 h-3.5" aria-hidden="true" /> Payout requests ({payouts.length})</h2>
          {payouts.length === 0 ? (
            <p className="mt-2 text-xs text-slate-500">Abhi koi payout request nahi bani.</p>
          ) : (
            <ul className="mt-2 space-y-1.5">
              {[...payouts].sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt))).map((po) => (
                <li key={po.id} className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-800 bg-slate-950/40 px-3 py-2">
                  <span className="text-xs text-slate-200">{formatPaise(po.amountPaise)}</span>
                  <span className="text-xs text-slate-400">{po.status} · {dateInAppZoneFromIso(po.createdAt)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </>)}

      {sellerTab === 'books' && (<>
      {/* Pending payments — seller confirm karta hai */}
      <section className="rounded-2xl border border-slate-800 bg-slate-900/40 p-4">
        <h2 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-300">
          <Clock className="w-3.5 h-3.5" aria-hidden="true" />
          Payment pending ({pending.length})
        </h2>
        {pending.length === 0 ? (
          <p className="mt-2 text-xs text-slate-500">Sab clear hai — koi payment pending nahi.</p>
        ) : (
          <ul className="mt-2 space-y-2">
            {pending.map((o) => (
              <li
                key={o.id}
                className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-800 bg-slate-950/40 px-3 py-2"
              >
                <span className="text-xs text-slate-200">{o.itemTitle}</span>
                <span className="text-xs text-slate-400">
                  {o.buyerName || 'Student'} · {formatPaise(o.amountPaise)} ·{' '}
                  {dateInAppZoneFromIso(o.createdAt)}
                </span>
                <span className="ml-auto flex items-center gap-1.5">
                  <Button
                    variant="success"
                    size="sm"
                    onClick={() => void markPaid(o)}
                    disabled={markPaidBusyId === o.id || cancelBusyId === o.id}
                  >
                    {markPaidBusyId === o.id ? 'Mark ho raha…' : 'Payment received'}
                  </Button>
                  <Button
                    variant="danger"
                    size="sm"
                    onClick={() => void cancelPending(o)}
                    disabled={markPaidBusyId === o.id || cancelBusyId === o.id}
                    aria-label={`Cancel ${o.itemTitle}`}
                  >
                    {cancelBusyId === o.id ? 'Cancel ho raha…' : 'Cancel'}
                  </Button>
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Customer complaints — "paisa diya, access nahi mila" jaisi problems */}
      <section className="rounded-2xl border border-slate-800 bg-slate-900/40 p-4">
        <h2 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-red-300">
          <Clock className="w-3.5 h-3.5" aria-hidden="true" />
          Customer complaints ({openIssues.length})
        </h2>
        {openIssues.length === 0 ? (
          <p className="mt-2 text-xs text-slate-500">Koi open complaint nahi hai.</p>
        ) : (
          <ul className="mt-2 space-y-2">
            {openIssues.map((o) => (
              <li key={o.id} className="rounded-xl border border-red-500/30 bg-red-500/5 px-3 py-2">
                <p className="text-xs text-slate-200">
                  <span className="font-semibold">{o.buyerName || 'Student'}</span> — {o.itemTitle}
                </p>
                <p className="mt-1 text-xs text-slate-300">“{o.supportNote}”</p>
                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  <input
                    type="text"
                    value={resolveDraft[o.id] || ''}
                    onChange={(e) => setResolveDraft((d) => ({ ...d, [o.id]: e.target.value }))}
                    placeholder="Apna jawab likho…"
                    className="min-w-[180px] flex-1 rounded-lg border border-slate-700 bg-slate-950/60 px-2 py-1 text-xs text-slate-100 placeholder:text-slate-500"
                  />
                  <Button variant="ghost"
                    type="button"
                    onClick={() => void resolveIssue(o)}
                    className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold"
                  >
                    Resolve
                  </Button>
                  {o.status === 'paid' && (
                    <Button variant="ghost"
                      type="button"
                      onClick={() => void refundOrder(o)}
                      disabled={refundBusyId === o.id}
                      className="px-2.5 py-1 rounded-lg border border-red-500/50 text-red-300 hover:bg-red-500/10 text-xs font-semibold disabled:opacity-60"
                    >
                      Refund
                    </Button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Refunds — paid order me kuch galat ho to seller yahan se refund kar sakta hai */}
      <section className="rounded-2xl border border-slate-800 bg-slate-900/40 p-4">
        <h2 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-300">
          <BadgeIndianRupee className="w-3.5 h-3.5" aria-hidden="true" />
          Refund karo ({refundable.length} paid order)
        </h2>
        {refundable.length === 0 ? (
          <p className="mt-2 text-xs text-slate-500">Koi paid order nahi hai refund karne ke liye.</p>
        ) : (
          <ul className="mt-2 space-y-1.5">
            {refundable.slice(0, 8).map((o) => (
              <li
                key={o.id}
                className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-800 bg-slate-950/40 px-3 py-2"
              >
                <span className="text-xs text-slate-200">{o.itemTitle}</span>
                <span className="text-xs text-slate-400">
                  {o.buyerName || 'Student'} · {formatPaise(o.amountPaise)} · {o.gateway}
                </span>
                <Button variant="ghost"
                  type="button"
                  onClick={() => void refundOrder(o)}
                  disabled={refundBusyId === o.id}
                  className="ml-auto px-2.5 py-1 rounded-lg border border-red-500/50 text-red-300 hover:bg-red-500/10 text-xs font-semibold disabled:opacity-60"
                >
                  {refundBusyId === o.id ? 'Refund ho raha…' : 'Refund'}
                </Button>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Recent ratings — sirf kharidne wale ki rating yahan dikhti hai */}
      <section className="rounded-2xl border border-slate-800 bg-slate-900/40 p-4">
        <h2 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-300">
          <Star className="w-3.5 h-3.5" aria-hidden="true" />
          Latest ratings ({recentRatings.length})
        </h2>
        {recentRatings.length === 0 ? (
          <p className="mt-2 text-xs text-slate-500">
            Abhi koi rating nahi — jo khareedenge wahi rate kar payenge.
          </p>
        ) : (
          <ul className="mt-2 space-y-1.5">
            {recentRatings.map((r) => (
              <li
                key={r.id}
                className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-800 bg-slate-950/40 px-3 py-2"
              >
                <span className="text-xs text-slate-200">{r.userName || 'Student'}</span>
                <span className="flex items-center gap-0.5 text-amber-300 text-xs font-bold">
                  {r.rating}
                  <Star className="w-3 h-3 fill-amber-300" aria-hidden="true" />
                </span>
                {r.text && <span className="text-xs text-slate-400 truncate">“{r.text}”</span>}
                <span className="ml-auto text-xs text-slate-500">
                  {dateInAppZoneFromIso(r.createdAt)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Meri books */}
      <section className="rounded-2xl border border-slate-800 bg-slate-900/40 p-4">
        <h2 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-blue-300">
          <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
          Meri books ({myBooks.length})
        </h2>
        {myBooks.length === 0 ? (
          <p className="mt-2 text-xs text-slate-500">
            Abhi kuch publish nahi kiya — upar “Nayi book publish karo” se apni pehli book daalo.
          </p>
        ) : (
          <StaggerList className="mt-2 grid grid-cols-1 sm:grid-cols-2 gap-2">
            {myBooks.map((item) => {
              const badge = storeBadge(item);
              const rating = ratingForItem(reviews, item.id);
              const sold = myOrders.filter((o) => o.itemId === item.id && o.status === 'paid').length;
              return (
                <StaggerItem key={item.id}>
                  <div className="rounded-xl border border-slate-800 bg-slate-950/40 p-3">
                    <div className="flex items-start gap-2">
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-slate-100 line-clamp-2">{item.title}</p>
                        <p className="mt-0.5 text-xs text-slate-400">
                          {item.subject || 'General'} · {item.classLevel || '—'} · {item.contentType}
                        </p>
                      </div>
                      <span
                        className={`ml-auto shrink-0 px-2 py-0.5 rounded-md text-xs font-bold border ${
                          badge.kind === 'free'
                            ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                            : 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                        }`}
                      >
                        {badge.label}
                      </span>
                    </div>
                    <p className="mt-2 flex flex-wrap items-center gap-2 text-xs text-slate-400">
                      <span className="inline-flex items-center gap-1">
                        <CheckCircle2 className="w-3 h-3 text-emerald-300" aria-hidden="true" />
                        {sold} bik gayi
                      </span>
                      <span className="inline-flex items-center gap-1 text-amber-300">
                        <Star className="w-3 h-3 fill-amber-300" aria-hidden="true" />
                        {rating.count > 0 ? `${rating.rating.toFixed(1)} (${rating.count})` : 'New'}
                      </span>
                      {item.storeVisible === false && (
                        <span className="inline-flex items-center gap-1 text-slate-500">
                          <Inbox className="w-3 h-3" aria-hidden="true" />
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
    </DesktopShell>
  </>);
};

const Stat: React.FC<{
  icon: React.ReactNode;
  label: string;
  value: string;
  hint?: string;
}> = ({ icon, label, value, hint }) => (
  <div className="rounded-xl border border-slate-800 bg-slate-950/40 p-3">
    <p className="flex items-center gap-1.5 text-xs text-slate-400">
      {icon}
      {label}
    </p>
    <p className="mt-1 text-base font-bold text-slate-100">{value}</p>
    {hint && <p className="text-xs text-slate-500">{hint}</p>}
  </div>
);
