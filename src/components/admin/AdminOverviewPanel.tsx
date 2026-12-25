import React from 'react';
import { useIsMobileViewport } from '../mobile/useIsMobileViewport';
import { MobileShell, DesktopShell, MobileCard, MOBILE_TONES, MobileTap } from '../mobile/MobileLayout';
import {
  Activity,
  ArrowUpRight,
  BadgeIndianRupee,
  BookOpen,
  Building2,
  ClipboardList,
  Clock3,
  CreditCard,
  FileQuestion,
  FlaskConical,
  Megaphone,
  GraduationCap,
  RefreshCw,
  ShieldAlert,
  Users,
  Zap,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { fetchAdminListings } from '../../services/discoveryService';
import {
  fetchPlatformAnalytics,
  type PlatformAnalytics,
} from '../../services/platformContentService';
import { fetchPlatformCommerceOrders } from '../../services/platformCommerceService';
import { AdminExamVerticalChart } from '../mobile/AdminExamVerticalChart';
import { Button } from '../ui/Button';

interface RuntimeHealth {
  status?: string;
  environment?: string;
  timestamp?: string;
  ai?: {
    configured?: boolean;
    activeProvider?: string | null;
    lastSuccessProvider?: string | null;
    lastSuccessAt?: string | null;
  };
  queue?: {
    enqueued?: number;
    completed?: number;
    failed?: number;
    pending?: number;
  };
}

interface HealthResult {
  ok: boolean;
  data?: RuntimeHealth;
  message?: string;
}

async function fetchRuntimeHealth(): Promise<HealthResult> {
  try {
    const response = await fetch('/api/health', {
      headers: { accept: 'application/json' },
      cache: 'no-store',
    });
    if (!response.ok) return { ok: false, message: `Health check returned ${response.status}.` };
    const data = (await response.json()) as RuntimeHealth;
    return { ok: true, data };
  } catch {
    return { ok: false, message: 'Server health check abhi available nahi hai.' };
  }
}

const MetricCard: React.FC<{
  icon: React.ReactNode;
  label: string;
  value: string | number;
  detail: string;
  accent: 'blue' | 'violet' | 'teal' | 'amber';
}> = ({ icon, label, value, detail, accent }) => {
  const accents = {
    blue: 'text-blue-300 bg-blue-500/10 border-blue-400/15',
    violet: 'text-violet-300 bg-violet-500/10 border-violet-400/15',
    teal: 'text-teal-300 bg-teal-500/10 border-teal-400/15',
    amber: 'text-amber-300 bg-amber-500/10 border-amber-400/15',
  };
  return (
    <article className="rounded-2xl border border-slate-800/90 bg-slate-900/80 p-4 shadow-sm sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-slate-400">{label}</p>
          <p className="mt-2 text-2xl font-bold tracking-tight text-slate-100 sm:text-3xl">{value}</p>
        </div>
        <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl border ${accents[accent]}`}>
          {icon}
        </span>
      </div>
      <p className="mt-3 truncate text-xs text-slate-500" title={detail}>{detail}</p>
    </article>
  );
};

export const AdminOverviewPanel: React.FC<{ onNavigate: (section: string) => void }> = ({ onNavigate }) => {
  const { currentUser } = useApp();
  const profile = React.useMemo(
    () => ({ id: currentUser.id, email: currentUser.email, role: currentUser.role }),
    [currentUser.id, currentUser.email, currentUser.role],
  );
  const [analytics, setAnalytics] = React.useState<PlatformAnalytics | null>(null);
  const [analyticsError, setAnalyticsError] = React.useState('');
  const [pendingListings, setPendingListings] = React.useState<number | null>(null);
  const [listingsError, setListingsError] = React.useState('');
  const [refundReview, setRefundReview] = React.useState<{ count: number; hasMore: boolean; truncated: boolean } | null>(null);
  const [refundReviewError, setRefundReviewError] = React.useState('');
  const [health, setHealth] = React.useState<RuntimeHealth | null>(null);
  const [healthError, setHealthError] = React.useState('');
  const [loading, setLoading] = React.useState(true);
  const isMobileViewport = useIsMobileViewport();

  const load = React.useCallback(async () => {
    setLoading(true);
    setAnalyticsError('');
    setListingsError('');
    setRefundReviewError('');
    setHealthError('');

    // `Promise.all` rejects on the FIRST throw: one unreachable endpoint used to
    // skip every branch below and leave the welcome card on its skeleton for the
    // rest of the session — no data and, worse, no error saying why. All four
    // settle independently now, and each failure names itself.
    const settled = await Promise.allSettled([
      fetchPlatformAnalytics(profile),
      fetchAdminListings(profile),
      fetchPlatformCommerceOrders('refund_review', '', 0, profile),
      fetchRuntimeHealth(),
    ] as const);
    const unwrap = <T,>(index: number, fallback: string): { ok: boolean; message?: string; data?: T } => {
      const row = settled[index];
      if (row.status === 'rejected') {
        const reason = row.reason instanceof Error ? row.reason.message : '';
        return { ok: false, message: reason || fallback };
      }
      return row.value as { ok: boolean; message?: string; data?: T };
    };
    const analyticsResult = unwrap<{ analytics: PlatformAnalytics }>(0, 'Analytics load nahi hui.');
    const listingsResult = unwrap<{ listings: { listingStatus: string }[] }>(1, 'Institute approvals load nahi hui.');
    const refundReviewResult = unwrap<{ rows: unknown[]; hasMore: boolean; truncated: boolean }>(2, 'Refund review queue could not be loaded.');
    const healthResult = unwrap<RuntimeHealth>(3, 'System health abhi available nahi hai.');

    if (analyticsResult.ok && analyticsResult.data) {
      setAnalytics(analyticsResult.data.analytics);
    } else {
      setAnalytics(null);
      setAnalyticsError(analyticsResult.message || 'Analytics load nahi hui.');
    }

    if (listingsResult.ok && listingsResult.data) {
      setPendingListings(listingsResult.data.listings.filter((row) => row.listingStatus === 'pending').length);
    } else {
      setPendingListings(null);
      setListingsError(listingsResult.message || 'Institute approvals load nahi hui.');
    }

    if (refundReviewResult.ok && refundReviewResult.data) {
      setRefundReview({
        count: refundReviewResult.data.rows.length,
        hasMore: refundReviewResult.data.hasMore,
        truncated: refundReviewResult.data.truncated,
      });
    } else {
      setRefundReview(null);
      setRefundReviewError(refundReviewResult.message || 'Refund review queue could not be loaded.');
    }

    if (healthResult.ok && healthResult.data) {
      setHealth(healthResult.data);
    } else {
      setHealth(null);
      setHealthError(healthResult.message || 'System health abhi available nahi hai.');
    }
  }, [profile]);

  React.useEffect(() => {
    // The skeleton must clear even if something unexpected escapes `load`:
    // an unhandled rejection here is an invisible admin dashboard.
    void load().finally(() => setLoading(false));
  }, [load]);

  const firstName = currentUser.name?.trim().split(/\s+/)[0] || 'Admin';
  const examEntries = Object.entries(analytics?.attemptsByExam || {}).sort((a, b) => b[1] - a[1]);
  const largestExamCount = Math.max(1, ...examEntries.map(([, count]) => count));
  const queuePending = health?.queue?.pending;
  const queueFailed = health?.queue?.failed;
  const refundReviewUnbounded = refundReview?.hasMore === true || refundReview?.truncated === true;
  const attentionCount = (pendingListings ?? 0) + (queueFailed ?? 0)
    + (health?.ai?.configured === false ? 1 : 0) + (refundReview?.count ?? 0);
  const attentionCountKnown = pendingListings !== null && health !== null
    && typeof queueFailed === 'number' && typeof health.ai?.configured === 'boolean'
    && refundReview !== null;

  return (<>{isMobileViewport && (
        <MobileShell tone="admin" className="text-xs">
          <div className="grid grid-cols-2 gap-2">
            {([
              ['Directory Accounts', analytics ? (analytics.students + analytics.teachers).toLocaleString() : '—', analytics ? `${analytics.students} students · ${analytics.teachers} teachers` : loading ? 'Loading…' : 'Live data unavailable', 'text-indigo-700 dark:text-indigo-400'],
              ['Registered Institutes', analytics ? `${analytics.institutes}` : '—', pendingListings === null ? 'Approval queue unavailable' : `${pendingListings} pending approval`, 'text-cyan-700 dark:text-cyan-400'],
              ['Question Bank', analytics ? `${analytics.questions.toLocaleString()} Qs` : '—', analytics ? `${analytics.officialItems} official items` : loading ? 'Loading…' : 'Live data unavailable', 'text-violet-700 dark:text-violet-400'],
              ['Test Attempts', analytics ? analytics.attempts.toLocaleString() : '—', analytics ? `${analytics.attempts30.toLocaleString()} in 30 days` : loading ? 'Loading…' : 'Live data unavailable', 'text-emerald-700 dark:text-emerald-400'],
            ] as const).map(([label, value, sub, color]) => (
              <MobileCard key={label} tone="admin" className="!p-3">
                <p className={`sc-text-10 ${MOBILE_TONES.admin.muted}`}>{label}</p>
                <p className={`mt-0.5 text-sm font-bold ${color}`}>{value}</p>
                <p className={`sc-text-10 ${MOBILE_TONES.admin.muted}`}>{sub}</p>
              </MobileCard>
            ))}
          </div>
          <MobileCard tone="admin" className="space-y-2">
            <h2 className="text-sm font-bold">Needs your attention</h2>
            {([
              ['approvals', 'Institute Listing Approvals', pendingListings === null ? listingsError || 'Queue not loaded' : `${pendingListings} pending go-live review`, 'Review', 'border-amber-500/30 bg-amber-500/10', 'text-amber-800 dark:text-amber-300', 'text-amber-800 dark:text-amber-300'],
              ['commerce', 'Refund Review', refundReview ? `${refundReview.count}${refundReviewUnbounded ? '+' : ''} waiting for a decision` : refundReviewError || 'Queue not loaded', 'Open', 'border-rose-500/30 bg-rose-500/10', 'text-rose-800 dark:text-rose-300', 'text-rose-800 dark:text-rose-300'],
              ['system', 'Background Job Queue', health?.queue ? `${queueFailed ?? 0} failed · ${queuePending ?? 0} queued` : healthError || 'Not reported', 'Inspect', MOBILE_TONES.admin.cardSoft, '', 'text-emerald-700 dark:text-emerald-400'],
            ] as const).map(([id, label, sub, action, box, ink, link]) => (
              <MobileTap key={id} type="button" onClick={() => onNavigate(id)} className={`flex w-full items-center justify-between gap-2 rounded-xl border p-2.5 text-left ${box}`}>
                <span className="min-w-0"><span className={`block font-semibold ${ink}`}>{label}</span><span className={`block sc-text-10 ${MOBILE_TONES.admin.muted}`}>{sub}</span></span>
                <span className={`shrink-0 font-bold ${link}`}>{action} →</span>
              </MobileTap>
            ))}
          </MobileCard>
          <AdminExamVerticalChart phoneTitle="Attempts by target exam" entries={examEntries} />
          <MobileCard tone="admin" className="space-y-2">
            <h2 className="text-sm font-bold">Kaam shuru karein</h2>
            <div className="grid grid-cols-2 gap-2">
              {([['tests', 'Test Studio', FlaskConical], ['notifications', 'Push Notice', Megaphone], ['plans', 'Plans & Quotas', BadgeIndianRupee], ['curriculum', 'Curriculum', BookOpen]] as const).map(([id, label, Icon]) => (
                <MobileTap key={id} type="button" onClick={() => onNavigate(id)} className={`flex items-center gap-2 p-2.5 text-left font-semibold ${MOBILE_TONES.admin.cardSoft}`}><Icon className={`h-4 w-4 shrink-0 ${MOBILE_TONES.admin.accent}`} aria-hidden="true" />{label}</MobileTap>
              ))}
            </div>
          </MobileCard>
        </MobileShell>
      )}
      <DesktopShell className="h-full">
    <div className="space-y-5" data-testid="admin-overview">
      <section className="relative isolate overflow-hidden rounded-3xl border border-indigo-400/15 bg-gradient-to-br from-indigo-500/15 via-slate-900 to-slate-900 p-5 shadow-lg shadow-slate-950/30 sm:p-7">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-2xl">
            <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-indigo-300/15 bg-indigo-300/10 px-3 py-1 text-xs font-bold uppercase tracking-[0.16em] text-indigo-200">
              <ShieldCheckIcon /> Platform control room
            </div>
            <h2 className="text-2xl font-bold tracking-tight text-slate-100 sm:text-3xl">Namaste, {firstName} 👋</h2>
            <p className="mt-2 max-w-xl text-sm leading-6 text-slate-300">
              School-Connect ka content, institutes aur platform health yahan se dekhein. Numbers live backend se aate hain—unavailable data ko zero nahi dikhaya jayega.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span className="hidden rounded-full border border-slate-700 bg-slate-950/50 px-3 py-2 text-xs text-slate-300 sm:inline-flex sm:items-center sm:gap-2">
              <span className={`h-2 w-2 rounded-full ${health?.status === 'healthy' ? 'bg-emerald-400' : health ? 'bg-amber-400' : 'bg-slate-500'}`} />
              {health?.status === 'healthy' ? 'API responding' : health ? 'Check API status' : 'Checking services'}
            </span>
            <Button variant="secondary" size="sm" onClick={() => void load()} loading={loading} aria-label="Refresh platform overview">
              <RefreshCw className="h-3.5 w-3.5" /> Refresh
            </Button>
          </div>
        </div>

        <div className="mt-6 grid grid-cols-2 gap-3 xl:grid-cols-4">
          {loading && !analytics ? (
            [0, 1, 2, 3].map((item) => <div key={item} className="h-32 animate-pulse rounded-2xl border border-slate-800 bg-slate-900/80" />)
          ) : (
            <>
              <MetricCard
                icon={<GraduationCap className="h-5 w-5" />}
                label="Students"
                value={analytics?.students ?? '—'}
                detail={analytics ? `${analytics.independentStudents} independent · ${analytics.connectedStudents} institute-linked` : analyticsError || 'Live data unavailable'}
                accent="blue"
              />
              <MetricCard
                icon={<Users className="h-5 w-5" />}
                label="Teachers"
                value={analytics?.teachers ?? '—'}
                detail="Platform-wide registered faculty"
                accent="violet"
              />
              <MetricCard
                icon={<Building2 className="h-5 w-5" />}
                label="Institutes"
                value={analytics?.institutes ?? '—'}
                detail={pendingListings === null ? listingsError || 'Approval queue unavailable' : `${pendingListings} listing${pendingListings === 1 ? '' : 's'} pending review`}
                accent="teal"
              />
              <MetricCard
                icon={<ClipboardList className="h-5 w-5" />}
                label="Test attempts · 30 days"
                value={analytics?.attempts30 ?? '—'}
                detail={analytics ? `${analytics.attempts} total attempts · ${analytics.totalDownloads} material downloads` : analyticsError || 'Live data unavailable'}
                accent="amber"
              />
            </>
          )}
        </div>
        {analyticsError && !loading && (
          <p className="mt-3 rounded-xl border border-amber-400/20 bg-amber-400/5 px-3 py-2 text-xs text-amber-200" role="status">
            Analytics unavailable: {analyticsError}
          </p>
        )}
      </section>

      <div className="grid gap-4 xl:grid-cols-[1.35fr_0.9fr]">
        <section className="rounded-2xl border border-slate-800 bg-slate-900/80 p-4 sm:p-5" aria-labelledby="admin-exam-activity-title">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-400">
                <Activity className="h-4 w-4 text-blue-300" /> Platform activity
              </div>
              <h3 id="admin-exam-activity-title" className="mt-1 text-base font-bold text-slate-100">Attempts by target exam</h3>
            </div>
            <Button variant="ghost" size="sm" onClick={() => onNavigate('analytics')}>
              Full analytics <ArrowUpRight className="h-3.5 w-3.5" />
            </Button>
          </div>
          {loading && !analytics ? (
            <div className="mt-5 space-y-3" aria-label="Loading exam activity">
              {[0, 1, 2].map((i) => <div key={i} className="h-5 animate-pulse rounded bg-slate-800" />)}
            </div>
          ) : analyticsError ? (
            <p className="mt-5 rounded-xl border border-slate-800 bg-slate-950/50 p-4 text-sm text-slate-400">{analyticsError}</p>
          ) : examEntries.length === 0 ? (
            <div className="mt-5 rounded-xl border border-dashed border-slate-700 bg-slate-950/30 p-5 text-center">
              <BookOpen className="mx-auto h-6 w-6 text-slate-600" />
              <p className="mt-2 text-sm font-medium text-slate-300">Abhi exam-wise attempts nahi hain</p>
              <p className="mt-1 text-xs text-slate-500">Jab students tests denge, unka real activity breakdown yahan dikhega.</p>
            </div>
          ) : (
            <div className="contents" data-testid="admin-overview-exam-columns">
              <AdminExamVerticalChart entries={examEntries} />
            </div>
          )}
          {analytics && (
            <div className="mt-5 flex flex-wrap gap-2 border-t border-slate-800 pt-4 text-xs text-slate-400">
              <span className="inline-flex items-center gap-1.5 rounded-lg bg-slate-950/70 px-2.5 py-2"><FileQuestion className="h-3.5 w-3.5 text-indigo-300" /> {analytics.questions.toLocaleString()} questions</span>
              <span className="inline-flex items-center gap-1.5 rounded-lg bg-slate-950/70 px-2.5 py-2"><BookOpen className="h-3.5 w-3.5 text-teal-300" /> {analytics.officialItems} official resources</span>
            </div>
          )}
        </section>

        <section className="rounded-2xl border border-slate-800 bg-slate-900/80 p-4 sm:p-5" aria-labelledby="admin-attention-title">
          <div className="flex items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-400">
                <ShieldAlert className="h-4 w-4 text-amber-300" /> Action center
              </div>
              <h3 id="admin-attention-title" className="mt-1 text-base font-bold text-slate-100">Needs your attention</h3>
            </div>
            <span className="grid h-8 min-w-8 place-items-center rounded-full border border-amber-400/20 bg-amber-400/10 px-2 text-xs font-bold text-amber-200">
              {loading ? '…' : attentionCountKnown ? `${attentionCount}${refundReviewUnbounded ? '+' : ''}` : '—'}
            </span>
          </div>
          <div className="mt-4 space-y-2.5">
            <AttentionRow
              icon={<Building2 className="h-4 w-4" />}
              title="Institute listings"
              detail={pendingListings === null ? listingsError || 'Review queue unavailable' : pendingListings ? `${pendingListings} waiting for review` : 'No pending listing reviews'}
              tone={pendingListings ? 'amber' : pendingListings === null ? 'slate' : 'green'}
              actionLabel="Review"
              onAction={() => onNavigate('approvals')}
            />
            <AttentionRow
              icon={<CreditCard className="h-4 w-4" />}
              title="Refunds awaiting reconciliation"
              detail={refundReview === null
                ? loading ? 'Loading protected refund-review queue…' : refundReviewError || 'Refund review queue unavailable'
                : refundReview.count === 0
                  ? 'No orders in the first live page'
                  : `${refundReview.count} order${refundReview.count === 1 ? '' : 's'} in first page${refundReview.hasMore ? ' · more available' : refundReview.truncated ? ' · 5,000-row cap reached' : ''}`}
              tone={refundReview === null ? 'slate' : refundReview.count > 0 ? 'amber' : 'green'}
              actionLabel="Review queue"
              onAction={() => onNavigate('commerce')}
            />
            <AttentionRow
              icon={<Zap className="h-4 w-4" />}
              title="AI provider chain"
              detail={healthError || (health?.ai?.configured === false ? 'No AI provider configured' : health?.ai?.lastSuccessProvider ? `Last successful: ${health.ai.lastSuccessProvider}` : health?.ai?.activeProvider ? `Configured chain starts with ${health.ai.activeProvider}` : 'Status not reported by server')}
              tone={healthError || health?.ai?.configured === false ? 'amber' : health?.ai?.configured ? 'green' : 'slate'}
              actionLabel="Details"
              onAction={() => onNavigate('system')}
            />
            <AttentionRow
              icon={<Clock3 className="h-4 w-4" />}
              title="Background job queue"
              detail={health?.queue ? `${queuePending ?? '—'} pending · ${queueFailed ?? '—'} failed since process start` : healthError || 'Queue status unavailable'}
              tone={typeof queueFailed === 'number' && queueFailed > 0 || typeof queuePending === 'number' && queuePending > 0 ? 'amber' : health?.queue ? 'green' : 'slate'}
              actionLabel="Details"
              onAction={() => onNavigate('system')}
            />
          </div>
          <p className="mt-4 text-xs leading-5 text-slate-500">
            Store & Payments provides protected order, refund, support, and payout workflows; Operations contains public-review moderation and scoped action history. This overview counts the first refund-review page alongside institute listings, AI configuration, and process-local queue status; a “+” means more refund records remain. General safety-report intake is not connected.
          </p>
        </section>
      </div>

      <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4 sm:p-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Quick actions</p>
            <h3 className="mt-1 text-base font-bold text-slate-100">Kaam shuru karein</h3>
          </div>
          <span className="text-xs text-slate-500">Connected tools only—no demo records</span>
        </div>
        <div className="mt-4 grid gap-2 sm:grid-cols-2 xl:grid-cols-5">
          <QuickAction icon={<BadgeIndianRupee className="h-4 w-4" />} title="Plans & monetization" detail="Independent & school pricing" onClick={() => onNavigate('plans')} />
          <QuickAction icon={<Building2 className="h-4 w-4" />} title="Review institutes" detail="Public directory requests" onClick={() => onNavigate('approvals')} />
          <QuickAction icon={<GraduationCap className="h-4 w-4" />} title="Edit curriculum" detail="Exams, classes, syllabus" onClick={() => onNavigate('curriculum')} />
          <QuickAction icon={<FileQuestion className="h-4 w-4" />} title="Manage questions" detail="PYQ and question bank" onClick={() => onNavigate('questions')} />
          <QuickAction icon={<ClipboardList className="h-4 w-4" />} title="Compose a test" detail="Build a platform paper" onClick={() => onNavigate('tests')} />
        </div>
      </section>

      {!health && healthError && (
        <div className="flex items-start gap-3 rounded-2xl border border-amber-400/20 bg-amber-400/5 p-4 text-sm text-amber-200" role="status">
          <Activity className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
          <p><b>Overview loaded with limited diagnostics.</b> {healthError} Analytics and approval data are shown independently when available.</p>
        </div>
      )}
    </div></DesktopShell></>);
};

const AttentionRow: React.FC<{
  icon: React.ReactNode;
  title: string;
  detail: string;
  tone: 'amber' | 'green' | 'slate';
  actionLabel: string;
  onAction: () => void;
}> = ({ icon, title, detail, tone, actionLabel, onAction }) => {
  const tones = {
    amber: 'border-amber-400/15 bg-amber-400/5 text-amber-300',
    green: 'border-emerald-400/15 bg-emerald-400/5 text-emerald-300',
    slate: 'border-slate-800 bg-slate-950/50 text-slate-400',
  };
  return (
    <div className={`flex items-center gap-3 rounded-xl border p-3 ${tones[tone]}`}>
      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-slate-950/60">{icon}</span>
      <div className="min-w-0 flex-1">
        <p className="text-xs font-semibold text-slate-200">{title}</p>
        <p className="mt-0.5 truncate text-xs text-slate-400" title={detail}>{detail}</p>
      </div>
      <Button variant="ghost" size="sm" onClick={onAction} className="shrink-0">{actionLabel}<ArrowUpRight className="h-3.5 w-3.5" /></Button>
    </div>
  );
};

const QuickAction: React.FC<{
  icon: React.ReactNode;
  title: string;
  detail: string;
  onClick: () => void;
}> = ({ icon, title, detail, onClick }) => (
  <Button variant="secondary" fullWidth align="left" onClick={onClick} className="group justify-start">
    <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-slate-700 bg-slate-900 text-blue-300">{icon}</span>
    <span className="min-w-0 flex-1 text-left">
      <span className="block text-xs font-semibold text-slate-100">{title}</span>
      <span className="mt-0.5 block truncate text-xs font-normal text-slate-400">{detail}</span>
    </span>
    <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-slate-500 group-hover:text-slate-200" />
  </Button>
);

const ShieldCheckIcon: React.FC = () => <span aria-hidden="true" className="grid h-4 w-4 place-items-center rounded-full bg-indigo-300/15 text-xs">✓</span>;
