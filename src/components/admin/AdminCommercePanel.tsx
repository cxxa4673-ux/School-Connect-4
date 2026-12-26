import React from 'react';
import { useIsMobileViewport } from '../mobile/useIsMobileViewport';
import { MobileShell, DesktopShell, MobileCard, MobileButton, MobileInput, MobileSelect, MobileSearch, MobilePillStrip, MOBILE_TONES } from '../mobile/MobileLayout';
import {
  AlertCircle,
  ArrowDownToLine,
  BadgeIndianRupee,
  Clock3,
  CreditCard,
  FileClock,
  Headphones,
  LoaderCircle,
  RefreshCw,
  Search,
  ShieldCheck,
  WalletCards,
  XCircle,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { formatPaise } from '../../types.store';
import {
  fetchPlatformCommerceAudit,
  fetchPlatformCommerceOrders,
  fetchPlatformCommercePayouts,
  requestPlatformRefund,
  reconcilePlatformRefund,
  resolvePlatformSupport,
  settlePlatformPayout,
  type CommerceView,
  type PlatformCommerceAuditEntry,
  type PlatformCommerceOrder,
  type PlatformCommercePayout,
} from '../../services/platformCommerceService';
import { Button } from '../ui/Button';

type CommerceTab = CommerceView | 'payouts' | 'audit';

const TABS: { id: CommerceTab; label: string; icon: React.FC<{ className?: string }> }[] = [
  { id: 'all', label: 'Orders', icon: CreditCard },
  { id: 'pending', label: 'Pending', icon: Clock3 },
  { id: 'failed', label: 'Failed payments', icon: XCircle },
  { id: 'refund_review', label: 'Refund review', icon: AlertCircle },
  { id: 'refunded', label: 'Refunds', icon: ArrowDownToLine },
  { id: 'support', label: 'Open complaints', icon: Headphones },
  { id: 'payouts', label: 'Seller payouts', icon: WalletCards },
  { id: 'audit', label: 'Admin audit', icon: FileClock },
];

/** The phone design's shorter tab names. */
const PHONE_TABS: Partial<Record<CommerceTab, string>> = { failed: 'Failed', refund_review: 'Refund Review', support: 'Complaints', payouts: 'Payouts', audit: 'Audit' };

const dateLabel = (value?: string) => {
  if (!value) return 'Time not recorded';
  const time = Date.parse(value);
  return Number.isFinite(time)
    ? new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short' }).format(time)
    : 'Time not recorded';
};

const statusTone = (status: string) => {
  if (status === 'paid' || status === 'succeeded') return 'border-emerald-400/20 bg-emerald-400/10 text-emerald-200';
  if (status === 'failed' || status === 'conflict') return 'border-rose-400/20 bg-rose-400/10 text-rose-200';
  if (status === 'refund_review') return 'border-amber-400/20 bg-amber-400/10 text-amber-100';
  if (status === 'refunded') return 'border-violet-400/20 bg-violet-400/10 text-violet-200';
  if (status === 'pending' || status === 'created' || status === 'started') return 'border-amber-400/20 bg-amber-400/10 text-amber-100';
  return 'border-slate-700 bg-slate-800 text-slate-300';
};

const StatusBadge: React.FC<{ status: string }> = ({ status }) => (
  <span className={`inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-bold uppercase tracking-wide ${statusTone(status)}`}>
    {status || 'unknown'}
  </span>
);

export const AdminCommercePanel: React.FC = () => {
  const { currentUser } = useApp();
  const profile = React.useMemo(
    () => currentUser ? { id: currentUser.id, email: currentUser.email, role: currentUser.role } : null,
    [currentUser?.id, currentUser?.email, currentUser?.role],
  );
  const [tab, setTab] = React.useState<CommerceTab>('all');
  const [orders, setOrders] = React.useState<PlatformCommerceOrder[]>([]);
  const [payouts, setPayouts] = React.useState<PlatformCommercePayout[]>([]);
  const [payoutHasMore, setPayoutHasMore] = React.useState(false);
  const [payoutTruncated, setPayoutTruncated] = React.useState(false);
  const [payoutOffset, setPayoutOffset] = React.useState(0);
  const [auditRows, setAuditRows] = React.useState<PlatformCommerceAuditEntry[]>([]);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState('');
  const [notice, setNotice] = React.useState('');
  const isMobileViewport = useIsMobileViewport();
  const [hasMore, setHasMore] = React.useState(false);
  const [ordersTruncated, setOrdersTruncated] = React.useState(false);
  const [offset, setOffset] = React.useState(0);
  const [searchDraft, setSearchDraft] = React.useState('');
  const [search, setSearch] = React.useState('');
  const [refundOrderId, setRefundOrderId] = React.useState('');
  const [refundReason, setRefundReason] = React.useState('');
  const [offlineRefundConfirmed, setOfflineRefundConfirmed] = React.useState(false);
  const [refundBusy, setRefundBusy] = React.useState(false);
  const [reconcileOrderId, setReconcileOrderId] = React.useState('');
  const [reconcileOutcome, setReconcileOutcome] = React.useState<'refunded' | 'not_refunded'>('not_refunded');
  const [reconcileReference, setReconcileReference] = React.useState('');
  const [reconcileReason, setReconcileReason] = React.useState('');
  const [reconcileProviderChecked, setReconcileProviderChecked] = React.useState(false);
  const [reconcileBusy, setReconcileBusy] = React.useState(false);
  const [supportOrderId, setSupportOrderId] = React.useState('');
  const [supportResolution, setSupportResolution] = React.useState('');
  const [supportBusy, setSupportBusy] = React.useState(false);
  const [settlePayoutId, setSettlePayoutId] = React.useState('');
  const [settlementReference, setSettlementReference] = React.useState('');
  const [settlementConfirmed, setSettlementConfirmed] = React.useState(false);
  const [settlementBusy, setSettlementBusy] = React.useState(false);

  const load = React.useCallback(async (nextTab: CommerceTab, nextOffset = 0, nextSearch = '') => {
    setLoading(true);
    setError('');
    try {
      if (nextTab === 'payouts') {
        const result = await fetchPlatformCommercePayouts(nextOffset, profile);
        if (!result.ok || !result.data) {
          setError(result.message || 'Seller payouts could not be loaded.');
          if (nextOffset === 0) setPayouts([]);
          setPayoutHasMore(false);
          if (nextOffset === 0) setPayoutTruncated(false);
        } else {
          setPayouts((current) => nextOffset === 0 ? result.data!.rows : [...current, ...result.data!.rows]);
          setPayoutHasMore(result.data.hasMore);
          setPayoutTruncated(result.data.truncated);
          setPayoutOffset(result.data.offset);
        }
      } else if (nextTab === 'audit') {
        const result = await fetchPlatformCommerceAudit(profile);
        if (!result.ok || !result.data) {
          setError(result.message || 'Admin refund audit could not be loaded.');
          setAuditRows([]);
        } else {
          setAuditRows(result.data.rows);
        }
      } else {
        const result = await fetchPlatformCommerceOrders(nextTab, nextSearch, nextOffset, profile);
        if (!result.ok || !result.data) {
          setError(result.message || 'Store orders could not be loaded.');
          if (nextOffset === 0) {
            setOrders([]);
            setOrdersTruncated(false);
          }
          setHasMore(false);
        } else {
          setOrders((current) => nextOffset === 0 ? result.data!.rows : [...current, ...result.data!.rows]);
          setHasMore(result.data.hasMore);
          setOrdersTruncated(result.data.truncated);
          setOffset(result.data.offset);
        }
      }
    } catch {
      setError('Finance service could not be reached. No action was completed.');
    } finally {
      setLoading(false);
    }
  }, [profile]);

  React.useEffect(() => {
    setOffset(0);
    setRefundOrderId('');
    setReconcileOrderId('');
    setSupportOrderId('');
    setSettlePayoutId('');
    void load(tab, 0, search);
  }, [tab, search, load]);

  const selectTab = (next: CommerceTab) => {
    setNotice('');
    setError('');
    if (next === tab) {
      void load(tab, 0, search);
      return;
    }
    setOrders([]);
    setPayouts([]);
    setPayoutHasMore(false);
    setPayoutTruncated(false);
    setPayoutOffset(0);
    setOrdersTruncated(false);
    setAuditRows([]);
    setTab(next);
  };

  const submitSearch = (event: React.FormEvent) => {
    event.preventDefault();
    const nextSearch = searchDraft.trim();
    setOrders([]);
    setOffset(0);
    setSearch(nextSearch);
    if (nextSearch === search) void load(tab, 0, nextSearch);
  };

  const openRefund = (order: PlatformCommerceOrder) => {
    setNotice('');
    setRefundReason('');
    setOfflineRefundConfirmed(false);
    setRefundOrderId((current) => current === order.id ? '' : order.id);
  };

  const submitRefund = async (event: React.FormEvent, order: PlatformCommerceOrder) => {
    event.preventDefault();
    if (refundBusy || refundReason.trim().length < 3) return;
    const offlineNeedsConfirmation = order.amountPaise > 0 && order.gateway.toLowerCase() !== 'razorpay';
    if (offlineNeedsConfirmation && !offlineRefundConfirmed) return;
    setRefundBusy(true);
    setError('');
    setNotice('');
    let result: Awaited<ReturnType<typeof requestPlatformRefund>>;
    try {
      result = await requestPlatformRefund({
        orderId: order.id,
        reason: refundReason.trim(),
        offlineRefundConfirmed,
      }, profile);
    } catch (err) {
      /**
       * A thrown refund call is the worst case to swallow twice over: the
       * button re-enables as if nothing happened, and the money may or may not
       * have moved. Say it needs verification, not "try again".
       */
      setError(
        err instanceof Error && err.message
          ? err.message
          : 'Refund request could not be sent — the outcome is unknown. Check the provider record before retrying.',
      );
      return;
    } finally {
      setRefundBusy(false);
    }
    if (!result.ok || !result.data) {
      if (result.code === 'REFUND_OUTCOME_UNKNOWN' || result.code === 'REFUND_STATUS_PENDING') {
        setRefundOrderId('');
        setOrders([]);
        setNotice(result.message || 'The refund outcome is unresolved. The order is held in Refund review; verify the provider record before retrying.');
        setTab('refund_review');
        return;
      }
      setError(result.message || 'Refund request was not completed.');
      return;
    }
    setRefundOrderId('');
    const isGatewayRefund = order.gateway.toLowerCase() === 'razorpay' && order.amountPaise > 0;
    const successNotice = result.data.auditRecorded === false
      ? 'Refund status was updated, but the audit outcome could not be finalized. Check Admin audit before retrying.'
      : result.data.alreadyProcessed
        ? 'This order was already marked refunded. No additional refund or transfer was sent by this request.'
        : isGatewayRefund
          ? 'Razorpay reported the refund as processed for this payment; the order was updated and the admin action was logged.'
          : order.amountPaise > 0
            ? 'Offline refund recorded. School-Connect did not send money; the customer refund was confirmed as already completed outside the app.'
            : 'No payment amount was collected. The order was marked refunded to revoke access and the admin action was logged.';
    setNotice(successNotice);
    await load(tab, 0, search);
  };

  const submitRefundReconciliation = async (event: React.FormEvent, order: PlatformCommerceOrder) => {
    event.preventDefault();
    if (reconcileBusy || reconcileReason.trim().length < 3 || reconcileReference.trim().length < 3 || !reconcileProviderChecked) return;
    setReconcileBusy(true);
    setError('');
    setNotice('');
    let result: Awaited<ReturnType<typeof reconcilePlatformRefund>>;
    try {
      result = await reconcilePlatformRefund({
        orderId: order.id,
        providerOutcome: reconcileOutcome,
        externalReference: reconcileReference.trim(),
        reason: reconcileReason.trim(),
        confirmProviderChecked: reconcileProviderChecked,
      }, profile);
    } catch (err) {
      setError(
        err instanceof Error && err.message
          ? err.message
          : 'Refund reconciliation could not be saved — refresh the order before retrying.',
      );
      return;
    } finally {
      setReconcileBusy(false);
    }
    if (!result.ok || !result.data) {
      setError(result.message || 'Refund reconciliation was not saved. Refresh the order before retrying.');
      return;
    }
    setReconcileOrderId('');
    setReconcileReference('');
    setReconcileReason('');
    setReconcileProviderChecked(false);
    setNotice(result.data.auditRecorded === false
      ? 'The order status was reconciled, but the audit outcome could not be finalized. Check Admin audit before another action.'
      : reconcileOutcome === 'refunded'
        ? 'Marked refunded based on the provider record you checked. No additional refund was sent.'
        : 'Provider record shows no refund; the order is back to paid. Any new refund is a separate action.');
    await load('refund_review', 0, search);
  };

  const submitSupportResolution = async (event: React.FormEvent, order: PlatformCommerceOrder) => {
    event.preventDefault();
    if (supportBusy || supportResolution.trim().length < 3) return;
    setSupportBusy(true);
    setError('');
    setNotice('');
    let result: Awaited<ReturnType<typeof resolvePlatformSupport>>;
    try {
      result = await resolvePlatformSupport({ orderId: order.id, resolution: supportResolution.trim() }, profile);
    } catch (err) {
      // A thrown request used to leave `supportBusy` true for good: every
      // "Reply & resolve" button in the panel stayed disabled for the session,
      // with no message.
      setError(
        err instanceof Error && err.message
          ? err.message
          : 'Complaint resolution could not be saved — check the connection and try again.',
      );
      return;
    } finally {
      setSupportBusy(false);
    }
    if (!result.ok || !result.data) {
      setError(result.message || 'Complaint resolution was not saved.');
      return;
    }
    setSupportOrderId('');
    setSupportResolution('');
    setNotice(result.data.auditRecorded === false
      ? 'The complaint was resolved, but its audit outcome could not be finalized. Check Admin audit.'
      : 'Complaint resolution was saved for the buyer and the Platform Admin action was logged.');
    await load(tab, 0, search);
  };

  const submitPayoutSettlement = async (event: React.FormEvent, payout: PlatformCommercePayout) => {
    event.preventDefault();
    if (settlementBusy || settlementReference.trim().length < 3 || !settlementConfirmed) return;
    setSettlementBusy(true);
    setError('');
    setNotice('');
    let result: Awaited<ReturnType<typeof settlePlatformPayout>>;
    try {
      result = await settlePlatformPayout({
        payoutId: payout.id,
        settlementReference: settlementReference.trim(),
        confirmExternalTransfer: settlementConfirmed,
      }, profile);
    } catch (err) {
      // Same trap as the support form: a throw froze the form open-but-dead.
      setError(
        err instanceof Error && err.message
          ? err.message
          : 'Payout settlement could not be recorded — check the connection and try again.',
      );
      return;
    } finally {
      setSettlementBusy(false);
    }
    if (!result.ok || !result.data) {
      setError(result.message || 'Payout settlement was not recorded.');
      return;
    }
    setSettlePayoutId('');
    setSettlementReference('');
    setSettlementConfirmed(false);
    setNotice(result.data.auditRecorded === false
      ? 'Payout is marked paid, but its audit outcome could not be finalized. Check Admin audit before retrying.'
      : 'Payout marked paid after confirming an external bank/UPI transfer. School-Connect did not send money.');
    await load('payouts', 0, search);
  };

  const refresh = () => {
    setOffset(0);
    void load(tab, 0, search);
  };

  return (
    <>
      {isMobileViewport && (
        <MobileShell tone="admin">
          <MobileCard tone="admin" className="space-y-2.5 text-xs">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-bold">Store &amp; payments</h2>
              <MobileButton tone="admin" variant="plain" disabled={loading} onClick={refresh} className="sc-adm-ink !px-1 !py-0">{loading ? 'Loading…' : 'Refresh'}</MobileButton>
            </div>
            <MobilePillStrip tone="admin" items={TABS.map((item) => ({ id: item.id, label: PHONE_TABS[item.id] || item.label, active: tab === item.id }))} onSelect={(id) => selectTab(id as CommerceTab)} />
            {tab !== 'payouts' && tab !== 'audit' && (
              <form onSubmit={submitSearch}>
                <MobileSearch tone="admin" value={searchDraft} onChange={(e) => setSearchDraft(e.target.value)} placeholder="Order, buyer, book or gateway ref" aria-label="Search orders" action={<MobileButton tone="admin" type="submit" disabled={loading} className="!py-2">Find</MobileButton>} />
              </form>
            )}
            {notice && <p role="status" className="sc-text-11 text-emerald-700 dark:text-emerald-300">{notice}</p>}
            {error && <p role="alert" className="sc-text-11 text-rose-600 dark:text-rose-300">{error}</p>}
            {ordersTruncated && <p className={`sc-text-10 ${MOBILE_TONES.admin.muted}`}>Only the latest 5,000 orders are covered.</p>}
            {tab !== 'payouts' && tab !== 'audit' && orders.map((order) => {
              const paidOnline = order.gateway.toLowerCase() === 'razorpay' && order.amountPaise > 0;
              const paidOffline = !paidOnline && order.amountPaise > 0;
              return (
                <div key={order.id} className={`space-y-2 p-2.5 ${MOBILE_TONES.admin.cardSoft}`}>
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="break-words font-semibold">{order.id} · {order.buyerName || order.buyerId}</p>
                      <p className={`sc-text-10 ${MOBILE_TONES.admin.muted}`}>{order.itemTitle || 'Store item'} · {dateLabel(order.createdAt)} · <strong className="capitalize">{order.status.replace(/_/g, ' ')}</strong></p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="font-bold">{formatPaise(order.amountPaise)}</p>
                      {order.status === 'paid' && <MobileButton tone="admin" variant="plain" onClick={() => openRefund(order)} className="!p-0 sc-text-10 !text-rose-600 dark:!text-rose-400">{refundOrderId === order.id ? 'Cancel' : 'Refund'}</MobileButton>}
                      {order.status === 'refund_review' && <MobileButton tone="admin" variant="plain" onClick={() => { setReconcileReference(''); setReconcileReason(''); setReconcileProviderChecked(false); setReconcileOutcome('not_refunded'); setReconcileOrderId(reconcileOrderId === order.id ? '' : order.id); }} className="!p-0 sc-text-10 !text-amber-700 dark:!text-amber-300">{reconcileOrderId === order.id ? 'Cancel' : 'Resolve'}</MobileButton>}
                    </div>
                  </div>
                  {order.status === 'failed' && order.paymentFailureReason && <p className="sc-text-10 text-rose-700 dark:text-rose-300">{order.paymentFailureReason}</p>}
                  {order.supportStatus === 'open' && (
                    <div className="flex items-center justify-between gap-2">
                      <p className={`min-w-0 break-words sc-text-11 ${MOBILE_TONES.admin.amber}`}>Complaint: {order.supportNote || 'no note'}</p>
                      <MobileButton tone="admin" onClick={() => { setSupportResolution(''); setSupportOrderId(supportOrderId === order.id ? '' : order.id); }} className="sc-adm-ok shrink-0 !rounded-lg !px-2.5 !py-1 sc-text-10">{supportOrderId === order.id ? 'Cancel' : 'Resolve'}</MobileButton>
                    </div>
                  )}
                  {order.supportStatus === 'resolved' && order.supportResolution && <p className={`sc-text-10 ${MOBILE_TONES.admin.muted}`}>Resolved: {order.supportResolution}</p>}
                  {refundOrderId === order.id && (
                    <form onSubmit={(event) => void submitRefund(event, order)} className="space-y-2">
                      <MobileInput tone="admin" value={refundReason} maxLength={500} onChange={(e) => setRefundReason(e.target.value)} placeholder="Refund reason (min 3 letters)" aria-label="Refund reason" />
                      {paidOffline && <label className={`flex items-start gap-2 sc-text-11 ${MOBILE_TONES.admin.muted}`}><input type="checkbox" checked={offlineRefundConfirmed} onChange={(e) => setOfflineRefundConfirmed(e.target.checked)} className="mt-0.5" />The buyer’s money was already returned outside the app.</label>}
                      <MobileButton tone="admin" variant="danger" full type="submit" disabled={refundBusy || refundReason.trim().length < 3 || (paidOffline && !offlineRefundConfirmed)}>{refundBusy ? 'Working…' : paidOnline ? 'Refund through Razorpay' : 'Record refund'}</MobileButton>
                    </form>
                  )}
                  {reconcileOrderId === order.id && order.status === 'refund_review' && (
                    <form onSubmit={(event) => void submitRefundReconciliation(event, order)} className="space-y-2">
                      <MobileSelect tone="admin" aria-label="What the provider record shows" value={reconcileOutcome} onChange={(e) => setReconcileOutcome(e.target.value as typeof reconcileOutcome)}>
                        <option value="not_refunded">Provider shows no refund</option>
                        <option value="refunded">Provider shows it was refunded</option>
                      </MobileSelect>
                      <MobileInput tone="admin" value={reconcileReference} maxLength={120} onChange={(e) => setReconcileReference(e.target.value)} placeholder="Provider reference" aria-label="Provider reference" />
                      <MobileInput tone="admin" value={reconcileReason} maxLength={500} onChange={(e) => setReconcileReason(e.target.value)} placeholder="Reason (min 3 letters)" aria-label="Reconciliation reason" />
                      <label className={`flex items-start gap-2 sc-text-11 ${MOBILE_TONES.admin.muted}`}><input type="checkbox" checked={reconcileProviderChecked} onChange={(e) => setReconcileProviderChecked(e.target.checked)} className="mt-0.5" />I checked this payment in the provider dashboard.</label>
                      <MobileButton tone="admin" full type="submit" disabled={reconcileBusy || reconcileReason.trim().length < 3 || reconcileReference.trim().length < 3 || !reconcileProviderChecked}>{reconcileBusy ? 'Saving…' : 'Save outcome'}</MobileButton>
                    </form>
                  )}
                  {supportOrderId === order.id && (
                    <form onSubmit={(event) => void submitSupportResolution(event, order)} className="flex gap-1.5">
                      <MobileInput tone="admin" value={supportResolution} maxLength={500} onChange={(e) => setSupportResolution(e.target.value)} placeholder="Reply shown to the buyer" aria-label="Complaint resolution" />
                      <MobileButton tone="admin" type="submit" disabled={supportBusy || supportResolution.trim().length < 3}>{supportBusy ? 'Saving…' : 'Send'}</MobileButton>
                    </form>
                  )}
                </div>
              );
            })}
            {tab === 'payouts' && payouts.map((payout) => (
              <div key={payout.id} className={`space-y-2 p-2.5 ${MOBILE_TONES.admin.cardSoft}`}>
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="break-all font-semibold">{payout.sellerId || payout.id}</p>
                    <p className={`sc-text-10 ${MOBILE_TONES.admin.muted}`}>{formatPaise(payout.amountPaise)} · {payout.status}{payout.settledAt ? ` · ${dateLabel(payout.settledAt)}` : ''}</p>
                  </div>
                  {payout.status === 'pending'
                    ? <MobileButton tone="admin" onClick={() => { setSettlementReference(''); setSettlementConfirmed(false); setSettlePayoutId(settlePayoutId === payout.id ? '' : payout.id); }} className="sc-adm-ok shrink-0 !rounded-lg !px-2.5 !py-1 sc-text-10">{settlePayoutId === payout.id ? 'Cancel' : 'Record payout'}</MobileButton>
                    : <span className="shrink-0 sc-text-10 font-semibold text-emerald-700 dark:text-emerald-400">✓ Settled</span>}
                </div>
                {settlePayoutId === payout.id && (
                  <form onSubmit={(event) => void submitPayoutSettlement(event, payout)} className="space-y-2">
                    <MobileInput tone="admin" value={settlementReference} maxLength={120} onChange={(e) => setSettlementReference(e.target.value)} placeholder="Bank / UPI transfer reference" aria-label="Transfer reference" />
                    <label className={`flex items-start gap-2 sc-text-11 ${MOBILE_TONES.admin.muted}`}><input type="checkbox" checked={settlementConfirmed} onChange={(e) => setSettlementConfirmed(e.target.checked)} className="mt-0.5" />The seller already received this money. The app only records it.</label>
                    <MobileButton tone="admin" full type="submit" disabled={settlementBusy || settlementReference.trim().length < 3 || !settlementConfirmed}>{settlementBusy ? 'Saving…' : 'Mark as paid'}</MobileButton>
                  </form>
                )}
              </div>
            ))}
            {tab === 'audit' && auditRows.map((row) => (
              <div key={row.id} className={`p-2.5 ${MOBILE_TONES.admin.cardSoft}`}>
                <div className="flex justify-between gap-2"><span className="font-mono font-semibold uppercase sc-adm-ink">{row.action}</span><span className={`shrink-0 sc-text-10 ${MOBILE_TONES.admin.muted}`}>{row.outcome}</span></div>
                <p className={`mt-0.5 break-words ${MOBILE_TONES.admin.muted}`}>{row.entityId} · by {row.actorEmail || row.actorId}</p>
                <p className={`mt-0.5 break-words sc-text-10 ${MOBILE_TONES.admin.muted}`}>{[dateLabel(row.createdAt), row.reason, row.externalReference && `Ref ${row.externalReference}`].filter(Boolean).join(' · ')}</p>
              </div>
            ))}
            {!loading && !error && (tab === 'payouts' ? payouts : tab === 'audit' ? auditRows : orders).length === 0 && <p className={`py-3 text-center ${MOBILE_TONES.admin.muted}`}>No matching store records.</p>}
            {tab !== 'payouts' && tab !== 'audit' && hasMore && <MobileButton tone="admin" variant="ghost" full disabled={loading} onClick={() => void load(tab, offset + 50, search)}>Load older</MobileButton>}
            {tab === 'payouts' && payoutHasMore && <MobileButton tone="admin" variant="ghost" full disabled={loading} onClick={() => void load('payouts', payoutOffset + 50, search)}>Load older</MobileButton>}
          </MobileCard>
        </MobileShell>
      )}
      <DesktopShell className="h-full">
    <div className="space-y-5" data-testid="admin-commerce-panel">
      <section className="relative isolate overflow-hidden rounded-3xl border border-teal-400/15 bg-gradient-to-br from-teal-500/15 via-slate-900 to-slate-950 p-5 sm:p-7">
        <div className="relative flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-3xl">
            <p className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.18em] text-teal-200"><BadgeIndianRupee className="h-3.5 w-3.5" />FINANCE OPERATIONS</p>
            <h2 className="mt-2 text-2xl font-bold tracking-tight text-slate-100 sm:text-3xl">Store & payments</h2>
            <p className="mt-3 text-sm leading-6 text-slate-300">Review real store orders and payment failures; process audited refunds, resolve buyer complaints, and record already-sent payouts. This feed is server-protected and never fills gaps with demo records.</p>
          </div>
          <div className="inline-flex items-center gap-2 rounded-full border border-emerald-300/20 bg-emerald-300/[0.07] px-3 py-2 text-xs font-semibold text-emerald-100"><ShieldCheck className="h-3.5 w-3.5" />Platform Admin protected</div>
        </div>
        <div className="mt-5 flex items-start gap-2 rounded-xl border border-slate-700/80 bg-slate-950/60 p-3 text-xs leading-5 text-slate-400">
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-300" />
          <p>Failed payments are listed only after Razorpay itself confirms a failed payment; a timeout or verification outage stays pending. A refund timeout or server error is held in Refund review until an admin checks the provider record and reconciles it. Manual refunds and seller payouts are recorded only after an admin confirms money was already returned/sent outside this app—this console never moves offline money.</p>
        </div>
      </section>

      <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-3 sm:p-4">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 xl:grid-cols-8">
          {TABS.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <Button
                key={item.id}
                variant={active ? 'secondary' : 'ghost'}
                onClick={() => selectTab(item.id)}
                aria-pressed={active}
                className={`min-w-0 justify-start border ${active ? 'border-teal-300/30 bg-teal-300/10 text-teal-100' : 'border-transparent text-slate-400'}`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">{item.label}</span>
              </Button>
            );
          })}
        </div>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 pt-3">
          {['all', 'pending', 'failed', 'refund_review', 'refunded', 'support'].includes(tab) ? (
            <form onSubmit={submitSearch} className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
              <label className="sr-only" htmlFor="commerce-order-search">Search orders</label>
              <div className="flex min-w-[220px] flex-1 items-center gap-2 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2">
                <Search className="h-3.5 w-3.5 text-slate-500" />
                <input id="commerce-order-search" value={searchDraft} onChange={(event) => setSearchDraft(event.target.value)} placeholder="Order, buyer, book, or gateway ref" className="min-w-0 flex-1 bg-transparent text-xs text-slate-200 outline-none placeholder:text-slate-600" />
              </div>
              <Button type="submit" variant="secondary" disabled={loading}><Search className="h-3.5 w-3.5" />Search</Button>
            </form>
          ) : <p className="text-xs text-slate-500">{tab === 'payouts' ? 'Externally confirmed seller settlements' : 'Latest audited Platform Admin actions'}</p>}
          <Button variant="ghost" onClick={refresh} disabled={loading} className="ml-auto shrink-0"><RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />Refresh</Button>
        </div>
      </section>

      {notice && <p role="status" className="rounded-xl border border-emerald-400/20 bg-emerald-400/[0.07] px-4 py-3 text-xs leading-5 text-emerald-100">{notice}</p>}
      {error && <div role="alert" className="flex items-start gap-2 rounded-xl border border-rose-400/20 bg-rose-400/[0.07] px-4 py-3 text-xs leading-5 text-rose-100"><AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />{error}</div>}

      {loading && (orders.length === 0 && payouts.length === 0 && auditRows.length === 0) ? (
        <div className="grid min-h-44 place-items-center rounded-2xl border border-slate-800 bg-slate-900/50 text-xs text-slate-400"><span className="inline-flex items-center gap-2"><LoaderCircle className="h-4 w-4 animate-spin" />Loading protected finance records…</span></div>
      ) : null}

      {['all', 'pending', 'failed', 'refund_review', 'refunded', 'support'].includes(tab) && !error && !loading && orders.length === 0 && (
        <div className="rounded-2xl border border-slate-800 bg-slate-900/50 px-5 py-10 text-center">
          <CreditCard className="mx-auto h-6 w-6 text-slate-600" />
          <h3 className="mt-3 text-sm font-semibold text-slate-200">No matching store records</h3>
          <p className="mx-auto mt-1 max-w-xl text-xs leading-5 text-slate-500">
            {tab === 'failed'
              ? 'No provider-confirmed failed payments were returned for this filter. Temporary payment verification failures remain in Pending.'
              : tab === 'refund_review'
                ? 'No Razorpay refunds are awaiting provider verification and reconciliation.'
                : tab === 'refunded'
                  ? 'No refunded orders were returned for this filter.'
                : tab === 'support'
                  ? 'No open store complaints were returned for this filter.'
                  : 'The protected store feed returned no matching orders. This is not a count for any records outside the current filter.'}
          </p>
        </div>
      )}

      {['all', 'pending', 'failed', 'refund_review', 'refunded', 'support'].includes(tab) && orders.length > 0 && (
        <div className="space-y-3">
          <p className="px-1 text-xs font-semibold uppercase tracking-[0.14em] text-slate-500">{orders.length} records loaded{hasMore ? ' · more available' : ''}{ordersTruncated ? ' · 5,000-row cap reached; older matching records may exist' : ''}</p>
          {orders.map((order) => (
            <article key={order.id} className="rounded-2xl border border-slate-800 bg-slate-900/75 p-4 sm:p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex min-w-0 items-start gap-3">
                  <span className={`mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-xl border ${order.status === 'failed' ? 'border-rose-400/20 bg-rose-400/10 text-rose-200' : order.status === 'refunded' ? 'border-violet-400/20 bg-violet-400/10 text-violet-200' : order.status === 'refund_review' ? 'border-amber-400/20 bg-amber-400/10 text-amber-100' : 'border-teal-400/20 bg-teal-400/10 text-teal-200'}`}>
                    {order.status === 'failed' ? <XCircle className="h-4 w-4" /> : order.status === 'refunded' ? <ArrowDownToLine className="h-4 w-4" /> : order.status === 'refund_review' ? <AlertCircle className="h-4 w-4" /> : <CreditCard className="h-4 w-4" />}
                  </span>
                  <div className="min-w-0">
                    <h3 className="break-words text-sm font-bold text-slate-100">{order.itemTitle || 'Store item'}</h3>
                    <p className="mt-1 break-all font-mono text-xs text-slate-500">Order {order.id}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge status={order.status} />
                  <span className="text-sm font-bold tabular-nums text-slate-100">{formatPaise(order.amountPaise)}</span>
                </div>
              </div>

              <div className="mt-4 grid gap-3 border-t border-slate-800 pt-3 text-xs sm:grid-cols-2 xl:grid-cols-4">
                <div><p className="text-xs font-semibold uppercase tracking-wide text-slate-600">Buyer</p><p className="mt-1 break-words text-slate-300">{order.buyerName || 'Name not recorded'}</p><p className="break-all font-mono text-xs text-slate-500">{order.buyerId || 'Buyer ID not recorded'}</p></div>
                <div><p className="text-xs font-semibold uppercase tracking-wide text-slate-600">Seller / gateway</p><p className="mt-1 break-all font-mono text-slate-300">{order.sellerId || 'Seller ID not recorded'}</p><p className="mt-0.5 text-slate-500">{order.gateway || 'Gateway not recorded'}</p></div>
                <div><p className="text-xs font-semibold uppercase tracking-wide text-slate-600">Provider references</p><p className="mt-1 break-all font-mono text-xs text-slate-400">Order: {order.gatewayOrderId || 'not recorded'}</p><p className="mt-0.5 break-all font-mono text-xs text-slate-400">Payment: {order.gatewayPaymentId || 'not recorded'}</p>{order.refundReference && <p className="mt-0.5 break-all font-mono text-xs text-amber-200">Refund attempt: {order.refundReference}</p>}</div>
                <div><p className="text-xs font-semibold uppercase tracking-wide text-slate-600">Created</p><p className="mt-1 text-slate-400">{dateLabel(order.createdAt)}</p>{order.refundedAt && <p className="mt-0.5 text-violet-200">Refunded {dateLabel(order.refundedAt)}</p>}</div>
              </div>

              {order.status === 'failed' && <div className="mt-3 rounded-xl border border-rose-400/15 bg-rose-400/[0.05] p-3 text-xs leading-5 text-rose-100"><span className="font-semibold">Provider failure:</span> {order.paymentFailureReason || 'Razorpay confirmed failed; no extra reason was supplied.'}</div>}
              {order.status === 'refund_review' && <div className="mt-3 rounded-xl border border-amber-400/20 bg-amber-400/[0.05] p-3 text-xs leading-5 text-amber-100"><span className="font-semibold">Refund outcome unresolved:</span> a gateway response did not prove whether money moved. This order remains held; check the provider record before reconciling. No retry is available from this state.</div>}
              {order.supportStatus === 'open' && order.supportNote && <div className="mt-3 rounded-xl border border-amber-400/15 bg-amber-400/[0.05] p-3 text-xs leading-5 text-amber-100"><span className="font-semibold">Buyer complaint:</span> {order.supportNote}</div>}
              {order.supportStatus === 'resolved' && order.supportResolution && tab === 'all' && <div className="mt-3 rounded-xl border border-emerald-400/15 bg-emerald-400/[0.05] p-3 text-xs leading-5 text-emerald-100"><span className="font-semibold">Resolution sent:</span> {order.supportResolution}</div>}

              {tab === 'support' && order.supportStatus === 'open' && (
                <div className="mt-4 border-t border-slate-800 pt-3">
                  {supportOrderId !== order.id ? (
                    <Button variant="secondary" onClick={() => { setSupportResolution(''); setSupportOrderId(order.id); }}><Headphones className="h-3.5 w-3.5" />Reply & resolve</Button>
                  ) : (
                    <form onSubmit={(event) => void submitSupportResolution(event, order)} className="space-y-3 rounded-xl border border-amber-400/20 bg-amber-400/[0.04] p-3 sm:p-4">
                      <div>
                        <p className="text-xs font-bold text-amber-100">Send resolution to buyer</p>
                        <p className="mt-1 text-xs leading-5 text-slate-400">This reply is saved on the order and included in the Platform Admin audit. Resolving only works while the complaint is open.</p>
                      </div>
                      <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500" htmlFor={`support-resolution-${order.id}`}>Buyer-facing resolution</label>
                      <textarea id={`support-resolution-${order.id}`} value={supportResolution} onChange={(event) => setSupportResolution(event.target.value.slice(0, 500))} rows={3} required minLength={3} maxLength={500} placeholder="Explain the resolution or next step for the buyer…" className="w-full resize-y rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs leading-5 text-slate-200 outline-none placeholder:text-slate-600 focus:border-amber-400/50" />
                      <div className="flex flex-wrap gap-2">
                        <Button type="submit" variant="secondary" disabled={supportBusy || supportResolution.trim().length < 3} loading={supportBusy}>Save & resolve complaint</Button>
                        <Button type="button" variant="ghost" disabled={supportBusy} onClick={() => setSupportOrderId('')}>Cancel</Button>
                      </div>
                    </form>
                  )}
                </div>
              )}

              {tab === 'refund_review' && order.status === 'refund_review' && (
                <div className="mt-4 border-t border-slate-800 pt-3">
                  {reconcileOrderId !== order.id ? (
                    <Button variant="secondary" onClick={() => {
                      setReconcileOutcome('not_refunded');
                      setReconcileReference('');
                      setReconcileReason('');
                      setReconcileProviderChecked(false);
                      setReconcileOrderId(order.id);
                    }}><ShieldCheck className="h-3.5 w-3.5" />Reconcile checked provider result</Button>
                  ) : (
                    <form onSubmit={(event) => void submitRefundReconciliation(event, order)} className="space-y-3 rounded-xl border border-amber-400/20 bg-amber-400/[0.04] p-3 sm:p-4">
                      <div>
                        <p className="text-xs font-bold text-amber-100">Record provider verification</p>
                        <p className="mt-1 text-xs leading-5 text-slate-400">This does not send a refund or query the provider. Check the payment/refund record outside School-Connect, then record only its verified outcome. The reason and outcome are written to Platform Admin audit.</p>
                      </div>
                      <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500" htmlFor={`refund-provider-outcome-${order.id}`}>Verified provider result</label>
                      <select id={`refund-provider-outcome-${order.id}`} value={reconcileOutcome} onChange={(event) => setReconcileOutcome(event.target.value as 'refunded' | 'not_refunded')} className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-200 outline-none focus:border-amber-400/50">
                        <option value="not_refunded">Provider record confirms no refund</option>
                        <option value="refunded">Provider record confirms refund</option>
                      </select>
                      <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500" htmlFor={`refund-provider-reference-${order.id}`}>Provider reference checked</label>
                      <input id={`refund-provider-reference-${order.id}`} value={reconcileReference} onChange={(event) => setReconcileReference(event.target.value.slice(0, 120))} required minLength={3} maxLength={120} placeholder="Payment ID or refund reference shown by provider" className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-200 outline-none placeholder:text-slate-600 focus:border-amber-400/50" />
                      <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500" htmlFor={`refund-reconcile-reason-${order.id}`}>Required reconciliation reason</label>
                      <textarea id={`refund-reconcile-reason-${order.id}`} value={reconcileReason} onChange={(event) => setReconcileReason(event.target.value.slice(0, 500))} rows={2} required minLength={3} maxLength={500} placeholder="What provider record was checked and why is this correction needed?" className="w-full resize-y rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs leading-5 text-slate-200 outline-none placeholder:text-slate-600 focus:border-amber-400/50" />
                      <label className="flex cursor-pointer items-start gap-2 rounded-lg border border-amber-400/15 bg-amber-400/[0.05] p-3 text-xs leading-5 text-amber-100">
                        <input type="checkbox" checked={reconcileProviderChecked} onChange={(event) => setReconcileProviderChecked(event.target.checked)} className="mt-1 accent-amber-400" />
                        <span>I checked the provider dashboard for this payment and confirm this outcome is accurate. This action records status only; it does not issue or retry a refund.</span>
                      </label>
                      <div className="flex flex-wrap gap-2">
                        <Button type="submit" variant="secondary" disabled={reconcileBusy || reconcileReason.trim().length < 3 || reconcileReference.trim().length < 3 || !reconcileProviderChecked} loading={reconcileBusy}>Save reconciliation</Button>
                        <Button type="button" variant="ghost" disabled={reconcileBusy} onClick={() => setReconcileOrderId('')}>Cancel</Button>
                      </div>
                    </form>
                  )}
                </div>
              )}

              {order.status === 'paid' && tab === 'all' && (
                <div className="mt-4 border-t border-slate-800 pt-3">
                  {refundOrderId !== order.id ? (
                    <Button variant="danger" onClick={() => openRefund(order)}><ArrowDownToLine className="h-3.5 w-3.5" />Start refund</Button>
                  ) : (
                    <form onSubmit={(event) => void submitRefund(event, order)} className="space-y-3 rounded-xl border border-rose-400/20 bg-rose-400/[0.04] p-3 sm:p-4">
                      <div>
                        <p className="text-xs font-bold text-rose-100">Confirm refund for {formatPaise(order.amountPaise)}</p>
                        <p className="mt-1 text-xs leading-5 text-slate-400">{order.gateway.toLowerCase() === 'razorpay' && order.amountPaise > 0
                          ? 'A refund request is sent to Razorpay. The order is marked refunded only when the provider reports a processed refund for this payment and amount; pending or unclear results stay in Refund review.'
                          : order.amountPaise > 0
                            ? 'No gateway refund API is connected for this payment type. This records an already-completed external refund and removes access; it will not send money.'
                            : 'This order has no collected payment amount. The action removes access and records the reason.'}</p>
                      </div>
                      <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500" htmlFor={`refund-reason-${order.id}`}>Admin reason</label>
                      <textarea id={`refund-reason-${order.id}`} value={refundReason} onChange={(event) => setRefundReason(event.target.value.slice(0, 500))} rows={2} required minLength={3} maxLength={500} placeholder="Why is this order being refunded?" className="w-full resize-y rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs leading-5 text-slate-200 outline-none placeholder:text-slate-600 focus:border-rose-400/50" />
                      {order.amountPaise > 0 && order.gateway.toLowerCase() !== 'razorpay' && (
                        <label className="flex cursor-pointer items-start gap-2 rounded-lg border border-amber-400/15 bg-amber-400/[0.05] p-3 text-xs leading-5 text-amber-100">
                          <input type="checkbox" checked={offlineRefundConfirmed} onChange={(event) => setOfflineRefundConfirmed(event.target.checked)} className="mt-1 accent-amber-400" />
                          <span>I confirm the customer’s money has already been returned outside School-Connect. This action only records it and revokes access.</span>
                        </label>
                      )}
                      <div className="flex flex-wrap gap-2">
                        <Button type="submit" variant="danger" disabled={refundBusy || refundReason.trim().length < 3 || (order.amountPaise > 0 && order.gateway.toLowerCase() !== 'razorpay' && !offlineRefundConfirmed)} loading={refundBusy}>
                          {order.gateway.toLowerCase() === 'razorpay' && order.amountPaise > 0 ? 'Process Razorpay refund' : 'Record refund'}
                        </Button>
                        <Button type="button" variant="ghost" disabled={refundBusy} onClick={() => setRefundOrderId('')}>Cancel</Button>
                      </div>
                    </form>
                  )}
                </div>
              )}
            </article>
          ))}
          {hasMore && <div className="flex justify-center"><Button variant="secondary" onClick={() => void load(tab, offset + 50, search)} loading={loading} disabled={loading}><ArrowDownToLine className="h-3.5 w-3.5" />Load older records</Button></div>}
        </div>
      )}

      {tab === 'payouts' && (!error || payouts.length > 0) && (!loading || payouts.length > 0) && (
        <div className="space-y-3">
          <div className="rounded-xl border border-amber-400/15 bg-amber-400/[0.05] px-4 py-3 text-xs leading-5 text-amber-100">This console does not initiate bank/UPI transfers. Use “Record external payout” only after the seller has already been paid; a reference and explicit confirmation are required, and the action is audited.</div>
          {payouts.length > 0 && <p className="px-1 text-xs font-semibold uppercase tracking-[0.14em] text-slate-500">{payouts.length} payout records loaded{payoutHasMore ? ' · more available' : ''}{payoutTruncated ? ' · 5,000-row cap reached; older records may exist' : ''}</p>}
          {payouts.length === 0
            ? <EmptyState icon={WalletCards} title="No seller payout records returned" detail="This is an empty result from the protected payout table, not an estimate of amounts owed." />
            : payouts.map((payout) => (
              <div key={payout.id} className="space-y-2">
                <PayoutCard payout={payout} />
                {payout.status === 'pending' && (settlePayoutId !== payout.id ? (
                  <div className="flex justify-end"><Button variant="secondary" onClick={() => { setSettlementReference(''); setSettlementConfirmed(false); setSettlePayoutId(payout.id); }}><WalletCards className="h-3.5 w-3.5" />Record external payout</Button></div>
                ) : (
                  <form onSubmit={(event) => void submitPayoutSettlement(event, payout)} className="space-y-3 rounded-xl border border-amber-400/20 bg-amber-400/[0.04] p-3 sm:p-4">
                    <div>
                      <p className="text-xs font-bold text-amber-100">Confirm payout for {formatPaise(payout.amountPaise)}</p>
                      <p className="mt-1 text-xs leading-5 text-slate-400">This records an already-completed transfer only. No bank or payment API is called.</p>
                    </div>
                    <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500" htmlFor={`payout-reference-${payout.id}`}>Bank / UPI / external transfer reference</label>
                    <input id={`payout-reference-${payout.id}`} value={settlementReference} onChange={(event) => setSettlementReference(event.target.value.slice(0, 120))} required minLength={3} maxLength={120} placeholder="For example, UTR or transfer receipt reference" className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-200 outline-none placeholder:text-slate-600 focus:border-amber-400/50" />
                    <label className="flex cursor-pointer items-start gap-2 rounded-lg border border-amber-400/15 bg-amber-400/[0.05] p-3 text-xs leading-5 text-amber-100">
                      <input type="checkbox" checked={settlementConfirmed} onChange={(event) => setSettlementConfirmed(event.target.checked)} className="mt-1 accent-amber-400" />
                      <span>I confirm the seller has already received this payout outside School-Connect. This action only records the status and reference.</span>
                    </label>
                    <div className="flex flex-wrap gap-2">
                      <Button type="submit" variant="secondary" disabled={settlementBusy || settlementReference.trim().length < 3 || !settlementConfirmed} loading={settlementBusy}>Confirm & record paid</Button>
                      <Button type="button" variant="ghost" disabled={settlementBusy} onClick={() => setSettlePayoutId('')}>Cancel</Button>
                    </div>
                  </form>
                ))}
              </div>
            ))}
          {payoutHasMore && <div className="flex justify-center"><Button variant="secondary" onClick={() => void load('payouts', payoutOffset + 50, search)} loading={loading} disabled={loading}><ArrowDownToLine className="h-3.5 w-3.5" />Load older payout records</Button></div>}
        </div>
      )}

      {tab === 'audit' && !error && !loading && (
        auditRows.length === 0
          ? <EmptyState icon={FileClock} title="No Platform Admin actions recorded" detail="Audited refunds and refund reconciliations, complaint resolutions, and externally confirmed payout settlements will appear here." />
          : <div className="space-y-3">{auditRows.map((row) => <AuditCard key={row.id} row={row} />)}</div>
      )}
    </div>
      </DesktopShell>
    </>
  );
};

const EmptyState: React.FC<{ icon: React.FC<{ className?: string }>; title: string; detail: string }> = ({ icon: Icon, title, detail }) => (
  <div className="rounded-2xl border border-slate-800 bg-slate-900/50 px-5 py-10 text-center"><Icon className="mx-auto h-6 w-6 text-slate-600" /><h3 className="mt-3 text-sm font-semibold text-slate-200">{title}</h3><p className="mx-auto mt-1 max-w-xl text-xs leading-5 text-slate-500">{detail}</p></div>
);

const PayoutCard: React.FC<{ payout: PlatformCommercePayout }> = ({ payout }) => (
  <article className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-800 bg-slate-900/75 p-4">
    <div className="min-w-0"><p className="font-mono text-xs font-semibold text-slate-100">{payout.id}</p><p className="mt-1 break-all font-mono text-xs text-slate-500">Seller {payout.sellerId || 'ID not recorded'}</p><p className="mt-1 text-xs text-slate-600">{dateLabel(payout.createdAt)}{payout.periodFrom && payout.periodTo ? ` · ${dateLabel(payout.periodFrom)} — ${dateLabel(payout.periodTo)}` : ''}</p>{payout.settledAt && <p className="mt-1 text-xs text-emerald-200">Recorded paid {dateLabel(payout.settledAt)}</p>}{payout.settlementReference && <p className="mt-1 break-all font-mono text-xs text-slate-400">Transfer reference: {payout.settlementReference}</p>}</div>
    <div className="flex items-center gap-3"><StatusBadge status={payout.status} /><span className="text-sm font-bold tabular-nums text-slate-100">{formatPaise(payout.amountPaise)}</span></div>
  </article>
);

const AuditCard: React.FC<{ row: PlatformCommerceAuditEntry }> = ({ row }) => {
  const actionLabel = row.action === 'resolve_support'
    ? 'Complaint resolution'
    : row.action === 'settle_payout'
      ? 'Seller payout settlement'
      : row.action === 'reconcile_refund'
        ? 'Refund reconciliation'
        : 'Refund';
  const entityLabel = row.action === 'settle_payout' ? 'payout' : 'order';
  return (
    <article className="rounded-2xl border border-slate-800 bg-slate-900/75 p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-xs font-bold text-slate-100">{actionLabel} · {entityLabel} <span className="font-mono">{row.entityId}</span></p><p className="mt-1 text-xs text-slate-500">{row.actorEmail || row.actorId} · {dateLabel(row.createdAt)}</p></div><StatusBadge status={row.outcome} /></div>
      <p className="mt-3 rounded-xl border border-slate-800 bg-slate-950/70 p-3 text-xs leading-5 text-slate-300">{row.reason}</p>
      <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-xs text-slate-500"><span>Method: {row.paymentGateway}</span>{row.externalReference && <span className="break-all font-mono">External reference: {row.externalReference}</span>}</div>
    </article>
  );
};
