import React, { useState, useMemo, useEffect } from 'react';
import { useIsMobileViewport } from '../mobile/useIsMobileViewport';
import { MobileShell, DesktopShell, MobileCard, MobileButton, MobileInput, MobileSelect, MobileSearch, MobilePillStrip, MOBILE_TONES, MobileTap } from '../mobile/MobileLayout';
import {
  CreditCard,
  BarChart3,
  WalletCards,
  LayoutGrid,
  Power,
  TrendingUp,
  Users,
  ArrowUpRight,
  ArrowDownRight,
  Clock,
  Search,
  Download,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Button } from '../ui/Button';
import { Chip } from '../ui/Chip';
import {
  loadMonetizationConfig,
  saveMonetizationConfig,
  getPlanAnalytics,
  getPlatformEarningsSummary,
  getAllPlanAnalytics,
  trackPlanRefund,
} from '../../services/monetizationService';
import { fetchPlatformCommerceSummary } from '../../services/platformCommerceService';
import { adminPreviewFetch } from '../../services/adminPreviewDemo';
import { applyStoreLedger, type StoreLedgerTotals } from '../../lib/storeLedger';
import { dateInAppZoneFromIso } from '../../lib/appDate';
import { AdminMonetizationPanel } from './AdminMonetizationPanel';
import { AI_BOOSTER_PLAN_ID, type PlanAnalyticsSummary, type PlatformEarningsSummary } from '../../lib/monetization';

type SubTab = 'all_plans' | 'payments' | 'analytics' | 'earnings';

const SUB_TABS: { id: SubTab; label: string; icon: React.FC<{ className?: string }> }[] = [
  { id: 'all_plans', label: 'All Plans', icon: LayoutGrid },
  { id: 'payments', label: 'Payments', icon: CreditCard },
  { id: 'analytics', label: 'Analytics', icon: BarChart3 },
  { id: 'earnings', label: 'Earnings', icon: WalletCards },
];

const inputCls = 'w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-100 focus:border-indigo-500 focus:outline-none';

export const AdminPlanPaymentPanel: React.FC = () => {
  const [subTab, setSubTab] = useState<SubTab>('all_plans');
  const isMobileViewport = useIsMobileViewport();
  const [showFullEditor, setShowFullEditor] = useState(false);

  if (showFullEditor) {
    return (
      <div className="space-y-3">
        {isMobileViewport
          ? <MobileButton tone="admin" variant="ghost" onClick={() => setShowFullEditor(false)}>← Back to plans</MobileButton>
          : <Button variant="ghost" size="sm" onClick={() => setShowFullEditor(false)}>← Back to plans</Button>}
        <AdminMonetizationPanel />
      </div>
    );
  }

  return (
    <>
      {isMobileViewport && (
        <MobileShell tone="admin">
            <MobilePillStrip tone="admin" items={SUB_TABS.map((t) => ({ id: t.id, label: t.id === 'analytics' ? 'Per-Plan' : t.label, active: subTab === t.id }))} onSelect={(id) => setSubTab(id as SubTab)} />
            {subTab === 'all_plans' && (
              <AllPlansSubTab
                onNavigateAnalytics={() => setSubTab('analytics')}
                onOpenFullEditor={() => setShowFullEditor(true)}
              />
            )}
            {subTab === 'payments' && <PaymentsSubTab />}
            {subTab === 'analytics' && <AnalyticsSubTab />}
            {subTab === 'earnings' && <EarningsSubTab />}
        </MobileShell>
      )}
      <DesktopShell className="h-full">
    <div className="space-y-5" data-testid="plan-payment-panel">
      {/* Sub-tab navigation */}
      <div className="flex flex-wrap gap-1.5 rounded-xl border border-slate-800 bg-slate-900 p-1.5">
        {SUB_TABS.map((tab) => (
          <Button
            key={tab.id}
            type="button"
            variant={subTab === tab.id ? 'secondary' : 'ghost'}
            size="sm"
            aria-pressed={subTab === tab.id}
            onClick={() => setSubTab(tab.id)}
            className="flex-1"
          >
            <tab.icon className="w-3.5 h-3.5" />
            {tab.label}
          </Button>
        ))}
      </div>

      {!isMobileViewport && subTab === 'all_plans' && (
        <AllPlansSubTab
          onNavigateAnalytics={() => setSubTab('analytics')}
          onOpenFullEditor={() => setShowFullEditor(true)}
        />
      )}
      {!isMobileViewport && subTab === 'payments' && <PaymentsSubTab />}
      {!isMobileViewport && subTab === 'analytics' && <AnalyticsSubTab />}
      {!isMobileViewport && subTab === 'earnings' && <EarningsSubTab />}
    </div>
      </DesktopShell>
    </>
  );
};

/* ─── Sub-Tab A: All Plans ────────────────────────────────────────────── */

const AllPlansSubTab: React.FC<{
  onNavigateAnalytics: () => void;
  onOpenFullEditor: () => void;
}> = ({ onNavigateAnalytics, onOpenFullEditor }) => {
  const { currentUser } = useApp();
  const [config, setConfig] = useState(() => loadMonetizationConfig());
  const [search, setSearch] = useState('');

  // Combine independent plans + school plans into a unified list
  type UnifiedPlan =
    | { kind: 'independent'; plan: typeof config.independentPlans[0]; analytics: ReturnType<typeof getPlanAnalytics> }
    | { kind: 'school'; plan: typeof config.schoolPlans[0]; analytics: ReturnType<typeof getPlanAnalytics> };

  const allPlans = useMemo<UnifiedPlan[]>(() => {
    const independent: UnifiedPlan[] = config.independentPlans.map((p) => ({
      kind: 'independent' as const,
      plan: p,
      analytics: getPlanAnalytics(p.id),
    }));
    const school: UnifiedPlan[] = config.schoolPlans.map((p) => ({
      kind: 'school' as const,
      plan: p,
      analytics: getPlanAnalytics(p.id),
    }));
    return [...independent, ...school];
  }, [config]);

  const filtered = allPlans.filter((entry) => {
    const label =
      entry.kind === 'independent'
        ? entry.plan.durationLabel
        : `${entry.plan.tier} · ${entry.plan.name}`;
    return label.toLowerCase().includes(search.toLowerCase());
  });

  const activeCount = allPlans.filter((e) => e.plan.enabled).length;
  const pausedCount = allPlans.filter((e) => !e.plan.enabled).length;

  // Saves what was just computed: passing the old `config` here used to write the plan back unchanged.
  const saveConfig = (next: typeof config) => setConfig(saveMonetizationConfig(next));

  const togglePlan = (planId: string) => {
    const flip = <T extends { id: string; enabled: boolean }>(plan: T): T => (plan.id === planId ? { ...plan, enabled: !plan.enabled } : plan);
    saveConfig({ ...config, independentPlans: config.independentPlans.map(flip), schoolPlans: config.schoolPlans.map(flip) });
  };

  const isMobileViewport = useIsMobileViewport();
  const setPrice = (planId: string, value: string) => {
    const price = Math.round(Number(value));
    const plan = config.independentPlans.find((row) => row.id === planId);
    if (!plan || !Number.isFinite(price) || price < 1 || price === plan.priceInr) return;
    saveConfig({ ...config, independentPlans: config.independentPlans.map((row) => (row.id === planId ? { ...row, priceInr: price } : row)) });
  };

  if (isMobileViewport) {
    const pill = (enabled: boolean) => `shrink-0 rounded-full px-2.5 py-1 sc-text-10 font-bold ${enabled ? 'sc-adm-ok' : `border ${MOBILE_TONES.admin.hairline} ${MOBILE_TONES.admin.muted}`}`;
    return (
      <div className="space-y-3 text-xs">
        <MobileSearch tone="admin" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search plans…" aria-label="Search plans" />
        <MobileCard tone="admin" className="space-y-2.5">
          <h2 className="text-sm font-bold">Independent Student Plans (Live Price Editor)</h2>
          {filtered.map((entry) => entry.kind === 'independent' && (
            <div key={entry.plan.id} className={`space-y-1.5 p-2.5 ${MOBILE_TONES.admin.cardSoft}`}>
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0"><p className="font-semibold">{entry.plan.durationLabel}</p><p className={`sc-text-10 ${MOBILE_TONES.admin.muted}`}>{entry.plan.band === 'junior' ? 'Junior classes' : 'Senior classes'} · MRP ₹{entry.plan.mrpInr} · {entry.analytics.activeSubscribers} active</p></div>
                <MobileTap aria-pressed={entry.plan.enabled} aria-label={`${entry.plan.durationLabel}: ${entry.plan.enabled ? 'live, tap to pause' : 'paused, tap to make live'}`} onClick={() => togglePlan(entry.plan.id)} className={pill(entry.plan.enabled)}>{entry.plan.enabled ? 'Live' : 'Paused'}</MobileTap>
              </div>
              <div className="flex items-center gap-2">
                <span className={`sc-text-10 ${MOBILE_TONES.admin.muted}`}>Price (₹):</span>
                <MobileInput key={entry.plan.priceInr} tone="admin" type="number" min={1} inputMode="numeric" aria-label={`Price of ${entry.plan.durationLabel}`} defaultValue={entry.plan.priceInr} onBlur={(e) => setPrice(entry.plan.id, e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }} className="!w-20 !rounded-lg !px-2 !py-1 font-bold" />
                <span className="ml-auto sc-text-11 font-semibold text-emerald-700 dark:text-emerald-400">₹{entry.analytics.totalRevenueInr.toLocaleString('en-IN')} earned</span>
              </div>
            </div>
          ))}
        </MobileCard>
        <MobileCard tone="admin" className="space-y-2.5">
          <h2 className="text-sm font-bold">Institute Plans (per seat)</h2>
          {filtered.map((entry) => entry.kind === 'school' && (
            <div key={entry.plan.id} className={`flex items-center justify-between gap-2 p-2.5 ${MOBILE_TONES.admin.cardSoft}`}>
              <div className="min-w-0"><p className="font-semibold">Plan {entry.plan.tier} · {entry.plan.name}</p><p className={`sc-text-10 ${MOBILE_TONES.admin.muted}`}>₹{entry.plan.monthlyPricePerSeatInr}/seat/mo · ₹{entry.plan.yearlyPricePerSeatInr}/seat/yr · {entry.plan.teacherCount} teachers</p></div>
              <MobileTap aria-pressed={entry.plan.enabled} aria-label={`Plan ${entry.plan.tier}: ${entry.plan.enabled ? 'live, tap to pause' : 'paused, tap to make live'}`} onClick={() => togglePlan(entry.plan.id)} className={pill(entry.plan.enabled)}>{entry.plan.enabled ? 'Live' : 'Paused'}</MobileTap>
            </div>
          ))}
          <MobileButton tone="admin" variant="soft" full onClick={onOpenFullEditor}>Quotas, licences &amp; full editor</MobileButton>
        </MobileCard>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Status strip */}
      <div className="grid grid-cols-3 gap-3">
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3">
          <p className="text-xs font-bold uppercase tracking-wider text-emerald-300">Active</p>
          <p className="text-2xl font-extrabold text-white">{activeCount}</p>
        </div>
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3">
          <p className="text-xs font-bold uppercase tracking-wider text-amber-300">Paused</p>
          <p className="text-2xl font-extrabold text-white">{pausedCount}</p>
        </div>
        <div className="rounded-xl border border-slate-700 bg-slate-800 p-3">
          <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Total Plans</p>
          <p className="text-2xl font-extrabold text-white">{allPlans.length}</p>
        </div>
      </div>

      {/* Search */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
        <input
          type="text"
          placeholder="Search plans…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className={inputCls + ' pl-9'}
        />
      </div>

      {/* Independent Plans section */}
      {filtered.filter((e) => e.kind === 'independent').length > 0 && (
        <div className="space-y-2">
          <h3 className="text-sm font-bold uppercase tracking-wider text-slate-400">
            👤 Independent Student Plans
          </h3>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {filtered
              .filter((e) => e.kind === 'independent')
              .map((entry) => {
                const plan = entry.plan as typeof config.independentPlans[0];
                return (
                  <div
                    key={plan.id}
                    className={`rounded-2xl border bg-slate-950 p-4 space-y-3 transition-colors ${
                      plan.enabled
                        ? 'border-slate-800'
                        : 'border-amber-500/30 bg-amber-500/[0.02]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-bold text-slate-100">{plan.durationLabel}</span>
                      <div className="flex gap-1">
                        <Chip selected={plan.enabled} onClick={() => togglePlan(plan.id)}>
                          {plan.enabled ? 'Active' : 'Paused'}
                        </Chip>
                      </div>
                    </div>
                    {!plan.enabled && (
                      <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-1.5 text-xs text-amber-200 flex items-center gap-1.5">
                        <Power className="w-3.5 h-3.5" />
                        Paused — new purchases blocked
                      </div>
                    )}
                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <div>
                        <span className="text-slate-500">Price:</span>
                        <p className="font-bold text-slate-100">₹{plan.priceInr}</p>
                      </div>
                      <div>
                        <span className="text-slate-500">MRP:</span>
                        <p className="text-slate-400 line-through">₹{plan.mrpInr}</p>
                      </div>
                    </div>
                    <div className="grid grid-cols-3 gap-2 text-center">
                      <div className="rounded-lg bg-slate-900 p-2">
                        <p className="text-xs font-bold text-cyan-300">{entry.analytics.totalPurchases}</p>
                        <p className="text-xs text-slate-500">Purchases</p>
                      </div>
                      <div className="rounded-lg bg-slate-900 p-2">
                        <p className="text-xs font-bold text-emerald-300">₹{entry.analytics.totalRevenueInr}</p>
                        <p className="text-xs text-slate-500">Revenue</p>
                      </div>
                      <div className="rounded-lg bg-slate-900 p-2">
                        <p className="text-xs font-bold text-indigo-300">{entry.analytics.activeSubscribers}</p>
                        <p className="text-xs text-slate-500">Active</p>
                      </div>
                    </div>
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-500">
                        Conversion: <span className="font-bold text-cyan-300">{entry.analytics.freeConversionRate}%</span>
                      </span>
                      <Button variant="ghost" size="sm" onClick={onNavigateAnalytics}>
                        Details
                      </Button>
                    </div>
                  </div>
                );
              })}
          </div>
        </div>
      )}

      {/* School Plans section */}
      {filtered.filter((e) => e.kind === 'school').length > 0 && (
        <div className="space-y-2">
          <h3 className="text-sm font-bold uppercase tracking-wider text-slate-400">
            🏫 Institute Plans (A / B / C) — School Subscription
          </h3>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {filtered
              .filter((e) => e.kind === 'school')
              .map((entry) => {
                const plan = entry.plan as typeof config.schoolPlans[0];
                return (
                  <div
                    key={plan.id}
                    className={`rounded-2xl border bg-slate-950 p-4 space-y-3 transition-colors ${
                      plan.enabled
                        ? plan.tier === 'B'
                          ? 'border-2 border-emerald-600/50 bg-emerald-950/20'
                          : 'border-slate-800'
                        : 'border-amber-500/30 bg-amber-500/[0.02]'
                    }`}
                  >
                    {plan.tier === 'B' && plan.enabled && (
                      <span className="inline-block rounded-full bg-emerald-600 px-2 py-0.5 text-xs font-bold text-white">
                        ⭐ MOST POPULAR
                      </span>
                    )}
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-bold text-slate-100">
                        {plan.tier === 'A' ? '📦 Starter' : plan.tier === 'B' ? '🚀 Complete' : '🏆 Pro'}
                      </span>
                      <span className="text-xs text-slate-500">Plan {plan.tier}</span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex gap-1">
                        <Chip selected={plan.enabled} onClick={() => togglePlan(plan.id)}>
                          {plan.enabled ? 'Active' : 'Paused'}
                        </Chip>
                      </div>
                    </div>
                    {!plan.enabled && (
                      <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-1.5 text-xs text-amber-200 flex items-center gap-1.5">
                        <Power className="w-3.5 h-3.5" />
                        Paused — new enrollments blocked
                      </div>
                    )}
                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <div>
                        <span className="text-slate-500">Monthly:</span>
                        <p className="font-bold text-slate-100">₹{plan.monthlyPricePerSeatInr}/seat/mo</p>
                      </div>
                      <div>
                        <span className="text-slate-500">Yearly:</span>
                        <p className="font-bold text-slate-100">₹{plan.yearlyPricePerSeatInr}/seat/yr</p>
                      </div>
                    </div>
                    <div className="space-y-1 text-xs text-slate-400">
                      <p>👥 {plan.teacherCount} teachers</p>
                      <p>📚 {plan.booksChaptersPerSubject >= 999 ? 'All books' : plan.booksChaptersPerSubject + ' chapters'}</p>
                      <p>📝 {plan.pyqDailyLimit >= 9999 ? 'Unlimited PYQ' : plan.pyqDailyLimit + ' PYQ/day'}</p>
                      <p>🤖 {plan.aiChatDaily} AI msgs/day</p>
                      {plan.customTestsPerMonth > 0 && <p>📊 {plan.customTestsPerMonth} tests/month</p>}
                      <p>📊 {plan.analyticsHistoryDays}-day analytics</p>
                    </div>
                    <div className="grid grid-cols-3 gap-2 text-center">
                      <div className="rounded-lg bg-slate-900 p-2">
                        <p className="text-xs font-bold text-cyan-300">{entry.analytics.totalPurchases}</p>
                        <p className="text-xs text-slate-500">Purchases</p>
                      </div>
                      <div className="rounded-lg bg-slate-900 p-2">
                        <p className="text-xs font-bold text-emerald-300">₹{entry.analytics.totalRevenueInr}</p>
                        <p className="text-xs text-slate-500">Revenue</p>
                      </div>
                      <div className="rounded-lg bg-slate-900 p-2">
                        <p className="text-xs font-bold text-indigo-300">{entry.analytics.activeSubscribers}</p>
                        <p className="text-xs text-slate-500">Active</p>
                      </div>
                    </div>
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-500">
                        Conversion: <span className="font-bold text-cyan-300">{entry.analytics.freeConversionRate}%</span>
                      </span>
                      <Button variant="ghost" size="sm" onClick={onNavigateAnalytics}>
                        Details
                      </Button>
                    </div>
                  </div>
                );
              })}
          </div>
        </div>
      )}

      {/* Full editor link */}
      <div className="rounded-xl border border-indigo-500/30 bg-indigo-500/5 p-4 text-center">
        <p className="text-xs text-slate-400">
          Need to edit prices, quotas, or school licenses? Open the full plan editor.
        </p>
        <Button variant="secondary" size="sm" onClick={onOpenFullEditor} className="mt-2">
          Open Full Plan Editor →
        </Button>
      </div>
    </div>
  );
};

/* ─── Sub-Tab B: Payments ─────────────────────────────────────────────── */

const PaymentsSubTab: React.FC = () => {
  const isMobileViewport = useIsMobileViewport();
  const [config, setConfig] = useState(() => loadMonetizationConfig());
  const [filter, setFilter] = useState<'all' | 'plan' | 'seat' | 'booster'>('all');
  const [search, setSearch] = useState('');
  /**
   * The server's payment ledger (`plan_payments`, written by the checkout routes).
   *
   * Every row below used to be reconstructed here — one synthetic line per
   * plan per day from the analytics counters — so this tab could only ever show
   * what THIS browser had counted. The ledger is the durable copy: each
   * checkout attempt with its true status, readable from any machine. When it
   * is reachable it replaces the synthetic lines (not both, or every sale would
   * be listed twice); when it is not, the tab says which copy it is showing.
   */
  const [ledgerRows, setLedgerRows] = useState<Array<{
    id: string;
    user_id?: string;
    plan_id?: string;
    kind?: string;
    amount_paise?: number;
    gateway?: string;
    provider_order_id?: string;
    provider_payment_id?: string;
    status?: string;
    created_at?: string;
  }> | null>(null);
  const [ledgerUnavailable, setLedgerUnavailable] = useState(false);

  useEffect(() => {
    let active = true;
    adminPreviewFetch('/api/platform-admin/monetization/plan-payments?limit=200')
      .then(async (res) => ({ ok: res.ok, body: (await res.json().catch(() => null)) as Record<string, unknown> | null }))
      .then(({ ok, body }) => {
        if (!active) return;
        if (ok && body?.ok === true && Array.isArray(body.payments)) {
          setLedgerRows(body.payments as never[]);
        } else {
          setLedgerUnavailable(true);
        }
      })
      .catch(() => { if (active) setLedgerUnavailable(true); });
    return () => { active = false; };
  }, []);
  // Manual refund bookkeeping: plan passes are paid offline (the store dialog
  // says so), so refunds also happen outside the app and someone has to record
  // them. Without this the revenue figures only ever went up.
  const [refundOpen, setRefundOpen] = useState(false);
  const [refundPlanId, setRefundPlanId] = useState('');
  const [refundAmount, setRefundAmount] = useState('');
  const [refundNote, setRefundNote] = useState('');
  const [refundNotice, setRefundNotice] = useState('');
  const [refundError, setRefundError] = useState('');

  // Collect payments from all sources
  const payments = useMemo(() => {
    const all: Array<{
      id: string;
      user: string;
      item: string;
      amount: number;
      status: string;
      date: string;
      source: string;
    }> = [];

    // Durable rows first: one line per checkout attempt, with the gateway and
    // its reference, straight from the server.
    for (const row of ledgerRows || []) {
      const planId = String(row.plan_id || '');
      const isBooster = planId === AI_BOOSTER_PLAN_ID || row.kind === 'booster';
      const status = String(row.status || 'created');
      all.push({
        id: String(row.id || `${planId}_${row.created_at || ''}`),
        user: String(row.user_id || '—').slice(0, 12),
        item:
          `${isBooster ? 'AI Booster pack' : planId}` +
          (row.gateway ? ` · ${String(row.gateway)}` : '') +
          (row.provider_payment_id ? ` · ${String(row.provider_payment_id).slice(0, 18)}` : ''),
        // An unpaid attempt is not revenue: only `paid` counts, and a refunded
        // row is money that came back.
        amount: Number(row.amount_paise || 0) / 100,
        status,
        // A payment recorded at 02:00 IST must not be dated as yesterday's.
        date: dateInAppZoneFromIso(row.created_at),
        source: isBooster ? 'booster' : 'plan',
      });
    }

    // Plan purchases from analytics ONLY when the ledger is not readable. A
    // booster pack is a one-off top-up, so it gets its own source — the
    // "Booster" filter chip existed but nothing ever produced a row for it, and
    // packs were being listed as plan sales.
    for (const entry of ledgerRows && ledgerRows.length ? [] : config.planAnalytics || []) {
      if (entry.purchases > 0) {
        const isBooster = entry.planId === AI_BOOSTER_PLAN_ID;
        all.push({
          id: `${isBooster ? 'booster' : 'plan'}_${entry.planId}_${entry.date}`,
          user: '—',
          item: isBooster ? 'AI Booster pack' : entry.planId,
          amount: entry.revenueInr,
          status: 'paid',
          date: entry.date,
          source: isBooster ? 'booster' : 'plan',
        });
      }
      // Refunds are listed as their own (negative) rows, so the running total
      // in this tab matches the net figure in Earnings instead of ignoring
      // money that was handed back.
      if ((entry.refundsInr || 0) > 0) {
        const isBooster = entry.planId === AI_BOOSTER_PLAN_ID;
        all.push({
          id: `refund_${entry.planId}_${entry.date}`,
          user: '—',
          item: isBooster ? 'AI Booster pack refund' : `${entry.planId} refund`,
          amount: -(entry.refundsInr || 0),
          status: 'refunded',
          date: entry.date,
          source: isBooster ? 'booster' : 'plan',
        });
      }
    }

    // Seat payments from institution licenses
    for (const code in config.institutionLicenses) {
      const lic = config.institutionLicenses[code];
      for (const pay of lic.offlinePayments || []) {
        all.push({
          id: pay.id,
          user: code,
          item: `${lic.institutionName} — ${pay.seatsAdded} seats`,
          amount: pay.amountInr || 0,
          status: 'paid',
          date: pay.date,
          source: 'seat',
        });
      }
    }

    // Sort by date descending
    return all.sort((a, b) => b.date.localeCompare(a.date));
  }, [config, ledgerRows]);

  const filtered = payments.filter((p) => {
    if (filter !== 'all' && p.source !== filter) return false;
    if (search && !p.item.toLowerCase().includes(search.toLowerCase()) && !p.user.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  });

  /**
   * Net, not gross: a `created` attempt never charged anyone and a `refunded`
   * row is money that went back. Counting the attempt as revenue is how a
   * dashboard ends up richer than the bank account.
   */
  const totalAmount = filtered.reduce(
    (sum, p) =>
      p.status === 'paid' ? sum + p.amount : p.status === 'refunded' ? sum - Math.abs(p.amount) : sum,
    0,
  );

  const exportCsv = () => {
    // RFC 4180 quoting: an institution or plan name with a comma, quote or
    // newline used to shift every later column by one in the exported sheet.
    const cell = (value: string | number) => {
      const text = String(value ?? '');
      return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
    };
    const csv = 'Date,Source,Item,User,Amount (INR),Status\n' +
      filtered.map((p) => [p.date, p.source, p.item, p.user, p.amount, p.status].map(cell).join(',')).join('\n');
    // A BOM keeps ₹/Hindi text readable when the sheet is opened in Excel.
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'plan-payments-export.csv';
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 0);
  };

  const submitRefund = (event: React.FormEvent) => {
    event.preventDefault();
    setRefundNotice('');
    setRefundError('');
    const amount = Number(refundAmount);
    if (!refundPlanId) {
      setRefundError('Pick the plan the refund belongs to.');
      return;
    }
    if (!Number.isFinite(amount) || amount <= 0) {
      setRefundError('Enter the amount actually refunded, in rupees.');
      return;
    }
    if (refundNote.trim().length < 3) {
      setRefundError('Add a short reason so the refund can be traced later.');
      return;
    }
    trackPlanRefund(refundPlanId, Math.round(amount));
    // Re-read the config so the table and tiles show the refund immediately.
    setConfig(loadMonetizationConfig());
    setRefundNotice(`Refund of ₹${Math.round(amount)} recorded for ${refundPlanId}. Revenue is now reported net of it.`);
    setRefundAmount('');
    setRefundNote('');
    setRefundPlanId('');
    setRefundOpen(false);
  };

  if (isMobileViewport) {
    return (
      <div className="space-y-3 text-xs">
        <MobileCard tone="admin" className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-bold">Plan payments ({filtered.length})</h2>
            <span className="font-bold text-emerald-700 dark:text-emerald-400">₹{totalAmount.toLocaleString('en-IN')} net</span>
          </div>
          <MobileSearch tone="admin" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search plan or user…" aria-label="Search payments" action={<MobileButton tone="admin" variant="ghost" onClick={exportCsv} disabled={!filtered.length} className="!py-2">CSV</MobileButton>} />
          <MobilePillStrip tone="admin" items={([['all', 'All'], ['plan', 'Plans'], ['seat', 'School Seats'], ['booster', 'Booster']] as const).map(([id, label]) => ({ id, label, active: filter === id }))} onSelect={(id) => setFilter(id as typeof filter)} />
          {ledgerUnavailable && <p className={`sc-text-10 ${MOBILE_TONES.admin.amber}`}>Server ledger is not reachable, so these are this device’s own records.</p>}
          {filtered.length === 0 && <p className={`py-3 text-center ${MOBILE_TONES.admin.muted}`}>No payments recorded yet.</p>}
          {filtered.slice(0, 100).map((p) => (
            <div key={p.id} className={`flex items-center justify-between gap-2 p-2.5 ${MOBILE_TONES.admin.cardSoft}`}>
              <div className="min-w-0"><p className="break-words font-semibold">{p.item}</p><p className={`sc-text-10 ${MOBILE_TONES.admin.muted}`}>{p.user} · {p.date} · {p.status}</p></div>
              <span className={`shrink-0 font-bold ${p.status === 'refunded' ? 'text-rose-700 dark:text-rose-400' : p.status === 'paid' ? 'text-emerald-700 dark:text-emerald-400' : MOBILE_TONES.admin.muted}`}>{p.amount < 0 ? '−' : ''}₹{Math.abs(p.amount).toLocaleString('en-IN')}</span>
            </div>
          ))}
          {filtered.length > 100 && <p className={`sc-text-10 ${MOBILE_TONES.admin.muted}`}>First 100 of {filtered.length}. The CSV has all of them.</p>}
        </MobileCard>
        <MobileCard tone="admin" className="space-y-2">
          <div className="flex items-center justify-between gap-2"><h2 className="text-sm font-bold">Record a refund</h2><MobileButton tone="admin" variant="plain" className="sc-adm-ink !px-1 !py-0" onClick={() => setRefundOpen((v) => !v)}>{refundOpen ? 'Cancel' : 'Add'}</MobileButton></div>
          {refundOpen && (
            <form onSubmit={submitRefund} className="space-y-2">
              <MobileSelect tone="admin" value={refundPlanId} onChange={(e) => setRefundPlanId(e.target.value)} aria-label="Plan">
                <option value="">Select plan…</option>
                {config.independentPlans.map((plan) => <option key={plan.id} value={plan.id}>{plan.durationLabel || plan.id} · ₹{plan.priceInr}</option>)}
                <option value={AI_BOOSTER_PLAN_ID}>AI Booster pack</option>
              </MobileSelect>
              <MobileInput tone="admin" type="number" min={1} inputMode="numeric" placeholder="Amount ₹" value={refundAmount} onChange={(e) => setRefundAmount(e.target.value)} aria-label="Refund amount in rupees" />
              <MobileInput tone="admin" placeholder="Reason" value={refundNote} onChange={(e) => setRefundNote(e.target.value)} aria-label="Refund reason" />
              <MobileButton tone="admin" full type="submit">Save refund</MobileButton>
            </form>
          )}
          {refundError && <p role="alert" className="sc-text-11 text-rose-600 dark:text-rose-300">{refundError}</p>}
          {refundNotice && <p role="status" className="sc-text-11 text-emerald-700 dark:text-emerald-300">{refundNotice}</p>}
        </MobileCard>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Summary bar */}
      <div className="grid grid-cols-3 gap-3">
        <div className="rounded-xl border border-slate-800 bg-slate-900 p-4">
          <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Total Payments</p>
          <p className="text-2xl font-extrabold text-white">{filtered.length}</p>
        </div>
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4">
          <p className="text-xs font-bold uppercase tracking-wider text-emerald-300">Total Amount</p>
          <p className="text-2xl font-extrabold text-white">₹{totalAmount}</p>
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-900 p-4 flex items-center justify-center">
          <Button variant="secondary" size="sm" onClick={exportCsv}>
            <Download className="w-3.5 h-3.5 mr-1.5" />
            Export CSV
          </Button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2">
        {(['all', 'plan', 'seat', 'booster'] as const).map((f) => (
          <Chip key={f} selected={filter === f} onClick={() => setFilter(f)}>
            {f === 'all' ? 'All' : f === 'plan' ? 'Plans' : f === 'seat' ? 'Seats' : 'Booster'}
          </Chip>
        ))}
        <input
          type="text"
          placeholder="Search…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className={inputCls + ' max-w-xs ml-auto'}
        />
      </div>

      {/* Manual refund bookkeeping */}
      <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4 space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-slate-300">Recorded a refund?</p>
            <p className="text-xs text-slate-500 mt-0.5">
              Plan passes are paid outside the app, so refunds are too. Record them here so Earnings shows net money.
            </p>
          </div>
          <Button variant="secondary" size="sm" onClick={() => setRefundOpen((v) => !v)}>
            {refundOpen ? 'Cancel' : 'Record refund'}
          </Button>
        </div>
        {refundOpen && (
          <form onSubmit={submitRefund} className="grid gap-2 md:grid-cols-[1fr_140px_1.4fr_auto]">
            <select
              value={refundPlanId}
              onChange={(e) => setRefundPlanId(e.target.value)}
              className={inputCls}
              aria-label="Plan"
            >
              <option value="">Select plan…</option>
              {config.independentPlans.map((plan) => (
                <option key={plan.id} value={plan.id}>{plan.durationLabel || plan.id} — ₹{plan.priceInr}</option>
              ))}
              <option value={AI_BOOSTER_PLAN_ID}>AI Booster pack</option>
            </select>
            <input
              type="number"
              min={1}
              inputMode="numeric"
              placeholder="Amount ₹"
              value={refundAmount}
              onChange={(e) => setRefundAmount(e.target.value)}
              className={inputCls}
              aria-label="Refund amount in rupees"
            />
            <input
              type="text"
              placeholder="Reason (what was refunded and why)"
              value={refundNote}
              onChange={(e) => setRefundNote(e.target.value)}
              className={inputCls}
              aria-label="Refund reason"
            />
            <Button type="submit" size="sm">Save</Button>
          </form>
        )}
        {refundError && <p className="text-xs font-medium text-rose-300">{refundError}</p>}
        {refundNotice && <p className="text-xs font-medium text-emerald-300">{refundNotice}</p>}
      </div>

      <p className="text-xs text-slate-500">
        {ledgerRows && ledgerRows.length
          ? 'Every row is a checkout recorded on the server (payment ledger) — plan, gateway and reference included.'
          : ledgerUnavailable
            ? 'The server payment ledger is not reachable right now, so these rows are this browser\u2019s own records.'
            : 'These rows are built from this browser\u2019s records; the server ledger has no entries yet.'}
      </p>

      {/* Payment table */}
      <div className="rounded-xl border border-slate-800 bg-slate-950 overflow-hidden">
        <div className="overflow-x-auto">
        <div className="w-full overflow-x-auto rounded-lg border border-slate-800"><table className="w-full text-xs">
          <thead className="bg-slate-900 text-slate-400">
            <tr>
              <th className="text-left px-4 py-3 font-semibold">Date</th>
              <th className="text-left px-4 py-3 font-semibold">Source</th>
              <th className="text-left px-4 py-3 font-semibold">Item</th>
              <th className="text-left px-4 py-3 font-semibold">User</th>
              <th className="text-right px-4 py-3 font-semibold">Amount</th>
              <th className="text-center px-4 py-3 font-semibold">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                  No payments recorded yet.
                </td>
              </tr>
            ) : (
              filtered.slice(0, 100).map((p) => (
                <tr key={p.id} className="hover:bg-slate-900/50">
                  <td className="px-4 py-2.5 text-slate-400">{p.date}</td>
                  <td className="px-4 py-2.5">
                    <span className={`font-mono text-xs uppercase ${p.source === 'plan' ? 'text-cyan-300' : p.source === 'seat' ? 'text-indigo-300' : 'text-slate-400'}`}>
                      {p.source}
                    </span>
                  </td>
                  <td className="px-4 py-2.5 text-slate-200">{p.item}</td>
                  <td className="px-4 py-2.5 text-slate-400">{p.user}</td>
                  <td className={`px-4 py-2.5 text-right font-bold ${p.amount < 0 ? 'text-rose-300' : 'text-emerald-300'}`}>
                    {p.amount < 0 ? `−₹${Math.abs(p.amount)}` : `₹${p.amount}`}
                  </td>
                  <td className="px-4 py-2.5 text-center">
                    <span
                      className={`inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-bold ${
                        p.status === 'refunded'
                          ? 'border-violet-400/20 bg-violet-400/10 text-violet-200'
                          : 'border-emerald-400/20 bg-emerald-400/10 text-emerald-200'
                      }`}
                    >
                      {p.status}
                    </span>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table></div>
        </div>
      </div>
      {filtered.length > 100 && (
        <p className="text-xs text-slate-500 text-center">
          Showing first 100 of {filtered.length} payments. Use Export CSV for full data.
        </p>
      )}
    </div>
  );
};

/* ─── Sub-Tab C: Analytics ────────────────────────────────────────────── */

const AnalyticsSubTab: React.FC = () => {
  const isMobileViewport = useIsMobileViewport();
  const allAnalytics = useMemo(() => getAllPlanAnalytics(), []);
  const [selectedPlan, setSelectedPlan] = useState<string>('');
  const [serverAnalytics, setServerAnalytics] = useState<Array<{ planId: string; date: string; purchases: number; revenueInr: number; refundsInr: number; upgradesFromFree: number; freeUsersStarted: number; freeUsersSeen: number }>>([]);

  useEffect(() => {
    let active = true;
    adminPreviewFetch('/api/platform-admin/monetization/analytics')
      .then((r) => r.ok ? r.json() : null)
      .then((data) => {
        if (active && data?.analytics) setServerAnalytics(data.analytics);
      })
      .catch(() => { /* server analytics optional */ });
    return () => { active = false; };
  }, []);

  /**
   * Server analytics are the SOURCE OF TRUTH; the local copy is only a fallback.
   *
   * This used to `Math.max(local, server)` per metric, which quietly invented
   * numbers: a browser with an extra local row (or a stale one from testing)
   * could show more revenue than the platform had ever recorded. Now the server
   * rows win whenever they exist — they are the idempotent, de-duplicated copy —
   * and localStorage is used only when the server has nothing at all (offline /
   * single-device demo), with a visible note saying which one is being shown.
   */
  const mergedAnalytics = useMemo(() => {
    const local = getPlanAnalytics();
    if (!serverAnalytics.length) return { summary: local, source: 'local' as const };
    let purchases = 0;
    let revenueInr = 0;
    let refundsInr = 0;
    let upgradesFromFree = 0;
    let freeUsersStarted = 0;
    let freeUsersSeen = 0;
    for (const e of serverAnalytics) {
      purchases += e.purchases || 0;
      revenueInr += e.revenueInr || 0;
      refundsInr += e.refundsInr || 0;
      upgradesFromFree += e.upgradesFromFree || 0;
      freeUsersStarted += e.freeUsersStarted || 0;
      freeUsersSeen += e.freeUsersSeen || 0;
    }
    const started = Math.max(freeUsersStarted, local.freeUsersStarted);
    return {
      summary: {
        ...local,
        totalPurchases: purchases,
        totalRevenueInr: revenueInr,
        totalRefundsInr: refundsInr,
        freeToPaidUpgrades: upgradesFromFree,
        freeUsersStarted: started,
        // The denominator mixes the server count with whatever this browser
        // itself measured; the conversion rate is only meaningful if it cannot
        // read 300%.
        freeUsersSeen: Math.max(freeUsersSeen, local.freeUsersSeen),
        freeConversionRate: started > 0 ? Math.min(100, Math.round((upgradesFromFree / started) * 100)) : 0,
      },
      source: 'server' as const,
    };
  }, [serverAnalytics]);

  const planAnalytics = selectedPlan
    ? allAnalytics.find((a) => a.planId === selectedPlan) || getPlanAnalytics(selectedPlan)
    : mergedAnalytics.summary;

  if (isMobileViewport) {
    return (
      <MobileCard tone="admin" className="space-y-2.5 text-xs">
        <h2 className="text-sm font-bold">Per-Plan Breakdown</h2>
        <p className="text-lg font-bold text-emerald-700 dark:text-emerald-400">₹{mergedAnalytics.summary.totalRevenueInr.toLocaleString('en-IN')} collected</p>
        <p className={`sc-text-10 ${MOBILE_TONES.admin.muted}`}>{mergedAnalytics.summary.totalPurchases} purchases · {mergedAnalytics.summary.freeToPaidUpgrades} upgrades from free · {mergedAnalytics.source === 'server' ? 'from the server' : 'this device only'}</p>
        <div>
          {allAnalytics.map((a) => (
            <div key={a.planId} className={`flex justify-between gap-2 border-b py-1.5 last:border-0 ${MOBILE_TONES.admin.hairline}`}><span className="min-w-0">{a.planLabel} ({a.activeSubscribers} active)</span><strong className="shrink-0">₹{a.totalRevenueInr.toLocaleString('en-IN')}</strong></div>
          ))}
        </div>
      </MobileCard>
    );
  }

  return (
    <div className="space-y-5">
      {/* Plan selector */}
      <div className="flex flex-wrap gap-1.5">
        <Chip selected={!selectedPlan} onClick={() => setSelectedPlan('')}>All Plans</Chip>
        {allAnalytics.map((a) => (
          <Chip key={a.planId} selected={selectedPlan === a.planId} onClick={() => setSelectedPlan(a.planId || '')}>
            {a.planLabel}
          </Chip>
        ))}
      </div>

      <p className="text-xs text-slate-500">
        {selectedPlan
          ? 'Figures for the selected plan come from this browser’s records.'
          : mergedAnalytics.source === 'server'
            ? 'Figures come from the platform server (the authoritative, de-duplicated copy).'
            : 'Server analytics are unavailable, so these figures come from this browser only.'}
      </p>

      {/* Summary cards */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <StatCard label="Total Purchases" value={planAnalytics.totalPurchases} icon={TrendingUp} tone="cyan" />
        <StatCard label="Total Revenue" value={`₹${planAnalytics.totalRevenueInr}`} icon={WalletCards} tone="emerald" />
        <StatCard label="Free→Paid Upgrades" value={planAnalytics.freeToPaidUpgrades} icon={ArrowUpRight} tone="indigo" />
        <StatCard label="Free Conversion Rate" value={`${planAnalytics.freeConversionRate}%`} icon={Users} tone="amber" />
      </div>

      {/* Per-plan breakdown */}
      <div className="rounded-2xl border border-slate-800 bg-slate-950 overflow-hidden">
        <div className="border-b border-slate-800 px-4 py-3">
          <h3 className="text-sm font-bold text-slate-200">Per-Plan Breakdown</h3>
        </div>
        <div className="overflow-x-auto">
        <div className="w-full overflow-x-auto rounded-lg border border-slate-800"><table className="w-full text-xs">
          <thead className="bg-slate-900 text-slate-400">
            <tr>
              <th className="text-left px-4 py-3 font-semibold">Plan</th>
              <th className="text-right px-4 py-3 font-semibold">Purchases</th>
              <th className="text-right px-4 py-3 font-semibold">Revenue</th>
              <th className="text-right px-4 py-3 font-semibold">Upgrades</th>
              <th className="text-right px-4 py-3 font-semibold">Active</th>
              <th className="text-right px-4 py-3 font-semibold">Conv. Rate</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800">
            {allAnalytics.map((a) => (
              <tr key={a.planId} className="hover:bg-slate-900/50">
                <td className="px-4 py-2.5 text-slate-200 font-medium">
                  {a.planLabel}
                  <span className="text-slate-500 ml-2">₹{a.priceInr}/mo</span>
                </td>
                <td className="px-4 py-2.5 text-right text-slate-300">{a.totalPurchases}</td>
                <td className="px-4 py-2.5 text-right font-bold text-emerald-300">₹{a.totalRevenueInr}</td>
                <td className="px-4 py-2.5 text-right text-indigo-300">{a.freeToPaidUpgrades}</td>
                <td className="px-4 py-2.5 text-right text-slate-300">{a.activeSubscribers}</td>
                <td className="px-4 py-2.5 text-right">
                  <span className={`font-bold ${a.freeConversionRate > 10 ? 'text-emerald-300' : 'text-amber-300'}`}>
                    {a.freeConversionRate}%
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table></div>
        </div>
      </div>

      {/* Monthly trend */}
      <div className="rounded-2xl border border-slate-800 bg-slate-950 p-4">
        <h3 className="text-sm font-bold text-slate-200 mb-3">Monthly Revenue Trend</h3>
        <div className="flex flex-wrap gap-2">
          {getPlatformEarningsSummary().monthlyTrend.map((m) => (
            <div key={m.month} className="rounded-lg border border-slate-700 bg-slate-900 px-4 py-3 min-w-[120px]">
              <p className="text-xs font-bold text-slate-400">{m.month}</p>
              <p className="text-lg font-extrabold text-emerald-300">₹{m.revenueInr}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

/* ─── Sub-Tab D: Earnings ────────────────────────────────────────────── */

const EarningsSubTab: React.FC = () => {
  const isMobileViewport = useIsMobileViewport();
  /**
   * Store money comes from the server ledger, not from this device.
   *
   * `getPlatformEarningsSummary()` reads plan analytics from the local config and
   * book-store sales from `localStorage`, which is a view: a book sold on a
   * student's phone never appeared here, and a refund settled in `store_orders`
   * only came off the total on the browser that still had the local copy. The
   * tab keeps the local numbers as a fallback (a local install has no backend)
   * and says which source it used, so the total is never silently invented.
   */
  const { currentUser } = useApp();
  const [localSummary, setLocalSummary] = useState<PlatformEarningsSummary>(() => getPlatformEarningsSummary());
  const [storeLedger, setStoreLedger] = useState<StoreLedgerTotals | null>(null);
  const [storeSource, setStoreSource] = useState<'server' | 'local' | 'loading'>('loading');
  /** Why the ledger could not be read, when it could not (shown verbatim). */
  const [storeError, setStoreError] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    setLocalSummary(getPlatformEarningsSummary());
    let active = true;
    setStoreSource((prev) => (prev === 'local' ? 'local' : 'loading'));
    void fetchPlatformCommerceSummary(
      currentUser ? { id: currentUser.id, role: currentUser.role, email: currentUser.email } : null,
    ).then((result) => {
      if (!active) return;
      if (!result.ok || !result.data) {
        // No protected backend (local install / demo) — the local view stays,
        // labelled as such instead of pretending to be the record.
        setStoreLedger(null);
        setStoreSource('local');
        setStoreError(result.message || null);
        return;
      }
      setStoreLedger({
        grossInr: result.data.grossPaise / 100,
        refundedInr: result.data.refundedPaise / 100,
        paidOrders: result.data.paidOrders,
        refundedOrders: result.data.refundedOrders,
        refundReviewOrders: result.data.refundReviewOrders,
        truncated: result.data.truncated,
      });
      setStoreSource('server');
      setStoreError(null);
    });
    return () => {
      active = false;
    };
  }, [refreshKey]);

  const summary = applyStoreLedger(localSummary, storeLedger);

  if (isMobileViewport) {
    return (
      <MobileCard tone="admin" className="space-y-2.5 text-xs">
        <div className="flex items-center justify-between gap-2"><h2 className="text-sm font-bold">Net Platform Earnings</h2><MobileButton tone="admin" variant="plain" className="sc-adm-ink !px-1 !py-0" onClick={() => setRefreshKey((k) => k + 1)}>Refresh</MobileButton></div>
        <p className="text-lg font-bold text-emerald-700 dark:text-emerald-400">₹{summary.totalRevenueInr.toLocaleString('en-IN')}</p>
        <p className={`sc-text-10 ${MOBILE_TONES.admin.muted}`}>Collected ₹{summary.grossRevenueInr.toLocaleString('en-IN')} · refunded ₹{summary.refundsInr.toLocaleString('en-IN')}. {storeSource === 'server' ? 'Store sales come from the server.' : storeSource === 'local' ? 'Store sales cover this device only.' : 'Loading store sales…'}</p>
        <div>
          {([['Plan purchases', summary.planRevenueInr], ['Store sales', summary.storeRevenueInr], ['School seats', summary.seatRevenueInr], ['AI Booster', Math.round(summary.boosterRevenueInr)]] as const).map(([label, value]) => (
            <div key={label} className={`flex justify-between border-b py-1.5 last:border-0 ${MOBILE_TONES.admin.hairline}`}><span>{label}</span><strong>₹{value.toLocaleString('en-IN')}</strong></div>
          ))}
        </div>
        {summary.monthlyTrend.length > 0 && <h2 className="pt-1 text-sm font-bold">Monthly trend</h2>}
        {summary.monthlyTrend.map((m) => <div key={m.month} className={`flex justify-between p-2.5 ${MOBILE_TONES.admin.cardSoft}`}><span>{m.month}</span><strong>₹{m.revenueInr.toLocaleString('en-IN')}</strong></div>)}
      </MobileCard>
    );
  }

  return (
    <div className="space-y-5">
      {/* Total earnings */}
      <div className="rounded-2xl border border-emerald-500/30 bg-gradient-to-br from-emerald-500/15 to-emerald-900/10 p-6">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-emerald-300">Net Platform Earnings</p>
            <p className="text-4xl font-extrabold text-white mt-1">₹{summary.totalRevenueInr}</p>
            {/* Gross and refunds are shown next to the net figure so an admin can
                reconcile the total instead of trusting one number: the tile used
                to show gross collected and call it earnings. */}
            <p className="mt-1 text-xs text-slate-300">
              Collected ₹{summary.grossRevenueInr}
              {summary.refundsInr > 0 ? ` − ₹${summary.refundsInr} refunded` : ' · no refunds'}
            </p>
            <p className="mt-1 text-xs leading-4 text-slate-400">
              {storeSource === 'server'
                ? 'Book-store sales and refunds are read from the server order ledger.'
                : storeSource === 'local'
                  ? `Book-store figures come from this device only${
                      storeError ? ` (${storeError})` : ' — the protected backend is unavailable'
                    }, so sales made elsewhere are not included.`
                  : 'Loading the server order ledger…'}
              {storeLedger?.truncated ? ' Totals cover the most recent 20,000 orders.' : ''}
              {storeLedger && storeLedger.refundReviewOrders > 0
                ? ` ${storeLedger.refundReviewOrders} order(s) held in Refund review are not counted either way.`
                : ''}
            </p>
          </div>
          <Button variant="ghost" size="sm" onClick={() => setRefreshKey(k => k + 1)}>
            <Clock className="w-3.5 h-3.5" /> Refresh
          </Button>
        </div>
      </div>

      {/* Revenue by source */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <StatCard label="Plan Purchases" value={`₹${summary.planRevenueInr}`} icon={CreditCard} tone="cyan" />
        <StatCard label="Store Sales" value={`₹${summary.storeRevenueInr}`} icon={WalletCards} tone="indigo" />
        <StatCard label="Seat Payments" value={`₹${summary.seatRevenueInr}`} icon={Users} tone="amber" />
        <StatCard label="AI Booster" value={`₹${Math.round(summary.boosterRevenueInr)}`} icon={TrendingUp} tone="emerald" />
      </div>

      {/* Top plans */}
      <div className="rounded-2xl border border-slate-800 bg-slate-950 p-4">
        <h3 className="text-sm font-bold text-slate-200 mb-3">Top Earning Plans</h3>
        {summary.topPlans.length === 0 ? (
          <p className="text-xs text-slate-500 text-center py-4">No data yet — purchases will appear here.</p>
        ) : (
          <div className="space-y-2">
            {summary.topPlans.map((p, i) => (
              <div key={p.planId} className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-900 px-4 py-2.5">
                <div className="flex items-center gap-3">
                  <span className="grid h-7 w-7 place-items-center rounded-lg bg-indigo-500/15 text-xs font-bold text-indigo-300">
                    #{i + 1}
                  </span>
                  <span className="text-xs font-medium text-slate-200">{p.planId}</span>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-xs text-slate-400">{p.purchases} purchases</span>
                  <span className="text-xs font-bold text-emerald-300">₹{p.revenueInr}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Monthly trend */}
      <div className="rounded-2xl border border-slate-800 bg-slate-950 p-4">
        <h3 className="text-sm font-bold text-slate-200 mb-3">Monthly Earnings Trend</h3>
        <div className="flex flex-wrap gap-2">
          {summary.monthlyTrend.map((m) => (
            <div key={m.month} className="rounded-lg border border-slate-700 bg-slate-900 px-4 py-3 min-w-[120px]">
              <p className="text-xs font-bold text-slate-400">{m.month}</p>
              <p className="text-lg font-extrabold text-emerald-300">₹{m.revenueInr}</p>
            </div>
          ))}
          {summary.monthlyTrend.length === 0 && (
            <p className="text-xs text-slate-500">No monthly data yet.</p>
          )}
        </div>
      </div>
    </div>
  );
};

/* ─── Shared components ──────────────────────────────────────────────── */

const StatCard: React.FC<{
  label: string;
  value: string | number;
  icon: React.FC<{ className?: string }>;
  tone: 'cyan' | 'emerald' | 'indigo' | 'amber';
}> = ({ label, value, icon: Icon, tone }) => {
  const toneCls = {
    cyan: 'border-cyan-500/30 bg-cyan-500/10 text-cyan-300',
    emerald: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300',
    indigo: 'border-indigo-500/30 bg-indigo-500/10 text-indigo-300',
    amber: 'border-amber-500/30 bg-amber-500/10 text-amber-300',
  }[tone];

  return (
    <div className={`rounded-xl border p-4 ${toneCls}`}>
      <div className="flex items-center justify-between mb-1">
        <p className="text-xs font-bold uppercase tracking-wider opacity-80">{label}</p>
        <Icon className="w-4 h-4 opacity-60" />
      </div>
      <p className="text-2xl font-extrabold text-white">{value}</p>
    </div>
  );
};

export default AdminPlanPaymentPanel;
