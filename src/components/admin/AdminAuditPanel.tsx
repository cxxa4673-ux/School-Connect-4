import React from 'react';
import { useIsMobileViewport } from '../mobile/useIsMobileViewport';
import { MobileShell, DesktopShell, MobileCard, MobileRowCard, MobileButton, MobileField, MobileInput, MobileSelect, MobileTextArea, MobileBadge, MobileSectionTitle } from '../mobile/MobileLayout';
import {
  AlertCircle,
  ArrowDownToLine,
  BellRing,
  Clock3,
  CreditCard,
  FileClock,
  RefreshCw,
  Search,
  ShieldCheck,
  ShieldMinus,
  ShieldPlus,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  fetchPlatformAdminAudit,
  type PlatformAdminAuditEntry,
  type PlatformAdminAuditSource,
  type PlatformAdminAuditSourceState,
} from '../../services/platformAdminAuditService';
import { Button } from '../ui/Button';

const SOURCE_FILTERS: { id: 'all' | PlatformAdminAuditSource; label: string }[] = [
  { id: 'all', label: 'All actions' },
  { id: 'commerce', label: 'Commerce' },
  { id: 'safety', label: 'Review moderation' },
  { id: 'notifications', label: 'Notices' },
];

const SOURCE_LABEL: Record<PlatformAdminAuditSource, string> = {
  commerce: 'Commerce',
  safety: 'Review moderation',
  notifications: 'Notices',
};

const actionLabel = (action: string) => ({
  resolve_support: 'Complaint resolution',
  settle_payout: 'Seller payout settlement',
  refund: 'Store refund',
  hide_review: 'Review hidden',
  restore_review: 'Review restored',
  publish_notice: 'Notice published',
  retract_notice: 'Notice retracted',
}[action] || action.replace(/_/g, ' '));

const dateLabel = (value?: string) => {
  if (!value) return 'Time not recorded';
  const time = Date.parse(value);
  return Number.isFinite(time) ? new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short' }).format(time) : 'Time not recorded';
};

const outcomeStyle = (outcome: string) => outcome === 'succeeded'
  ? 'border-emerald-400/20 bg-emerald-400/10 text-emerald-100'
  : outcome === 'conflict' || outcome === 'failed'
    ? 'border-rose-400/20 bg-rose-400/10 text-rose-100'
    : outcome === 'started'
      ? 'border-amber-400/20 bg-amber-400/10 text-amber-100'
      : 'border-slate-700 bg-slate-800/70 text-slate-300';

const FeedGlyph: React.FC<{ source: PlatformAdminAuditSource }> = ({ source }) => {
  const className = 'h-3.5 w-3.5';
  if (source === 'commerce') return <CreditCard className={className} />;
  if (source === 'safety') return <ShieldMinus className={className} />;
  return <BellRing className={className} />;
};

const EMPTY_SOURCES: Record<PlatformAdminAuditSource, PlatformAdminAuditSourceState> = {
  commerce: { status: 'ready' },
  safety: { status: 'ready' },
  notifications: { status: 'ready' },
};

export const AdminAuditPanel: React.FC = () => {
  const { currentUser } = useApp();
  const profile = React.useMemo(
    () => currentUser ? { id: currentUser.id, email: currentUser.email, role: currentUser.role } : null,
    [currentUser?.id, currentUser?.email, currentUser?.role],
  );
  const [rows, setRows] = React.useState<PlatformAdminAuditEntry[]>([]);
  const [sources, setSources] = React.useState(EMPTY_SOURCES);
  const [filter, setFilter] = React.useState<'all' | PlatformAdminAuditSource>('all');
  const [search, setSearch] = React.useState('');
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState('');
  const [offset, setOffset] = React.useState(0);
  const [limit, setLimit] = React.useState(20);
  const [hasMore, setHasMore] = React.useState(false);
  const isMobileViewport = useIsMobileViewport();

  const load = React.useCallback(async (nextOffset = 0) => {
    setLoading(true);
    setError('');
    let result: Awaited<ReturnType<typeof fetchPlatformAdminAudit>>;
    try {
      result = await fetchPlatformAdminAudit(profile, nextOffset);
    } catch {
      setError('Audit log load nahi hua — server ne jawab nahi diya. Dobara try karein.');
      setLoading(false);
      return;
    }
    setLoading(false);
    if (!result.ok || !result.data) {
      setError(result.message || 'Platform action history could not be loaded.');
      if (nextOffset === 0) {
        setRows([]);
        setHasMore(false);
      }
      if (result.sources) setSources(result.sources);
      return;
    }
    setRows((current) => {
      const byId = new Map((nextOffset === 0 ? [] : current).map((row) => [row.id, row]));
      for (const row of result.data!.rows) byId.set(row.id, row);
      return [...byId.values()].sort((left, right) => {
        const leftTime = Date.parse(left.createdAt);
        const rightTime = Date.parse(right.createdAt);
        return (Number.isFinite(rightTime) ? rightTime : 0) - (Number.isFinite(leftTime) ? leftTime : 0)
          || right.id.localeCompare(left.id);
      });
    });
    setOffset(result.data.offset);
    setLimit(result.data.limit);
    setHasMore(result.data.hasMore);
    setSources(result.data.sources);
  }, [profile]);

  React.useEffect(() => { void load(0); }, [load]);

  const visibleRows = React.useMemo(() => {
    const query = search.trim().toLowerCase();
    return rows.filter((row) => {
      if (filter !== 'all' && row.source !== filter) return false;
      if (!query) return true;
      return [row.action, row.entityType, row.entityId, row.actorId, row.actorEmail, row.reason,
        row.paymentGateway, row.externalReference, row.targetRole, row.summary, row.previousStatus, row.newStatus]
        .some((value) => value?.toLowerCase().includes(query));
    });
  }, [filter, rows, search]);

  const sourceEntries = Object.entries(sources) as [PlatformAdminAuditSource, PlatformAdminAuditSourceState][];
  const unavailableFeeds = sourceEntries.filter(([, state]) => state.status !== 'ready');
  const hasAnyAuditFeed = sourceEntries.some(([, state]) => state.status === 'ready' || state.status === 'partial');

  return (
    <>
      {isMobileViewport && (
        <MobileShell tone="admin">
          <div className="md:hidden pb-24 space-y-3">
            <MobileSectionTitle tone="admin">Admin audit</MobileSectionTitle>
            <MobileField tone="admin" label="Search">
              <MobileInput tone="admin" value={search} onChange={(e: React.ChangeEvent<HTMLInputElement>)=>setSearch(e.target.value)} placeholder="Action, actor, entity..." />
            </MobileField>
            <div className="flex flex-wrap gap-2">
              {['all', ...Object.keys(sources)].map(value => (
                <MobileButton key={value} tone="admin" variant={filter===value?'solid':'ghost'} onClick={()=>setFilter(value as typeof filter)} className="capitalize">{value}</MobileButton>
              ))}
            </div>
            {loading && <MobileCard tone="admin"><p className="sc-text-11 opacity-70">Loading audit trail...</p></MobileCard>}
            {error && <MobileCard tone="admin"><p className="sc-text-11 text-rose-500">{error}</p></MobileCard>}
            {visibleRows.map(row => (
              <MobileRowCard key={row.id} tone="admin"
                title={actionLabel(row.action)}
                sub={<span className="opacity-70">{row.entityType} · {row.entityId || 'ID not recorded'}<br/>{row.actorEmail || row.actorId || 'Actor not recorded'}</span>}
                right={<MobileBadge tone="admin">{row.outcome}</MobileBadge>}>
                <div className="space-y-1">
                  {row.summary && <p className="sc-text-11">{row.summary}</p>}
                  {row.reason && <p className="sc-text-11 opacity-75">Reason: {row.reason}</p>}
                  <div className="flex flex-wrap gap-x-3 gap-y-1 sc-text-11 opacity-70">
                    {row.targetRole && <span>Audience: {row.targetRole==='all'?'Everyone':row.targetRole.replace(/_/g,' ')}</span>}
                    {row.paymentGateway && <span>Payment method: {row.paymentGateway}</span>}
                    {row.externalReference && <span className="break-all font-mono">External reference: {row.externalReference}</span>}
                    {row.previousStatus && row.newStatus && <span>Status: {row.previousStatus} → {row.newStatus}</span>}
                  </div>
                </div>
              </MobileRowCard>
            ))}
            {visibleRows.length===0 && !loading && <MobileCard tone="admin"><p className="sc-text-11 opacity-70">No audit entries match.</p></MobileCard>}
            {hasMore && <MobileButton tone="admin" variant="ghost" onClick={()=>void load(offset+limit)} disabled={loading}>Load more</MobileButton>}
          </div>
        </MobileShell>
      )}
      <DesktopShell className="h-full">
    <div className="space-y-5" data-testid="admin-audit-panel">
      <section className="relative isolate overflow-hidden rounded-3xl border border-indigo-400/15 bg-gradient-to-br from-indigo-500/15 via-slate-900 to-slate-950 p-5 sm:p-7">
        <div className="relative flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-3xl">
            <p className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.18em] text-indigo-200"><FileClock className="h-3.5 w-3.5" />SECURITY & GOVERNANCE</p>
            <h2 className="mt-2 text-2xl font-bold tracking-tight text-slate-100 sm:text-3xl">Platform action audit</h2>
            <p className="mt-3 text-sm leading-6 text-slate-300">One read-only view of recorded commerce actions, public review moderation, and notice publishing or retraction.</p>
          </div>
          <span className="inline-flex items-center gap-2 rounded-full border border-emerald-300/20 bg-emerald-300/[0.07] px-3 py-2 text-xs font-semibold text-emerald-100"><ShieldCheck className="h-3.5 w-3.5" />Protected · read-only</span>
        </div>
        <p className="mt-5 rounded-xl border border-amber-400/15 bg-amber-400/[0.05] p-3 text-xs leading-5 text-amber-100">Scope note: this combines three dedicated Platform Admin records, not the generic audit_logs table. It is not a complete access log and does not include Institution Admin actions, private profile links, or user-report intake.</p>
      </section>

      <section className="space-y-3 rounded-2xl border border-slate-800 bg-slate-900/70 p-3 sm:p-4" aria-label="Audit filters">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter audit source">
            {SOURCE_FILTERS.map((item) => (
              <Button key={item.id} size="sm" variant={filter === item.id ? 'secondary' : 'ghost'} onClick={() => setFilter(item.id)} aria-pressed={filter === item.id}>
                {item.id === 'all' ? <FileClock className="h-3.5 w-3.5" /> : <FeedGlyph source={item.id} />}{item.label}
              </Button>
            ))}
          </div>
          <Button variant="ghost" onClick={() => void load(0)} disabled={loading} className="ml-auto shrink-0"><RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />Refresh</Button>
        </div>
        <label className="flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2">
          <Search className="h-3.5 w-3.5 shrink-0 text-slate-500" />
          <input type="search" aria-label="Search audit history" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search actor, action, reason, or reference" className="min-w-0 flex-1 bg-transparent text-xs text-slate-200 outline-none placeholder:text-slate-600" />
          <span className="shrink-0 text-xs tabular-nums text-slate-600">{visibleRows.length}/{rows.length}</span>
        </label>
        <p className="px-1 text-xs text-slate-500">Up to 100 events per page · each feed is bounded to its latest 5,000 rows · search covers loaded pages{hasMore ? '; load older events to extend it' : ''}</p>
      </section>

      {unavailableFeeds.length > 0 && (
        <div role="status" className="space-y-1 rounded-xl border border-amber-400/20 bg-amber-400/[0.06] px-4 py-3 text-xs leading-5 text-amber-100">
          <p className="font-semibold">{hasAnyAuditFeed ? 'Partial audit feed — some sources are not available.' : 'All audit sources are unavailable.'}</p>
          {unavailableFeeds.map(([source, state]) => <p key={source}><span className="font-semibold">{SOURCE_LABEL[source]}:</span> {state.status === 'ready' ? '' : state.message}</p>)}
        </div>
      )}
      {error && <div role="alert" className="flex items-start gap-2 rounded-xl border border-rose-400/20 bg-rose-400/[0.07] px-4 py-3 text-xs leading-5 text-rose-100"><AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />{error}</div>}
      {loading && rows.length === 0 && <div role="status" className="rounded-2xl border border-slate-800 bg-slate-900/50 px-5 py-8 text-center text-xs text-slate-400">Loading protected Platform Admin audit…</div>}
      {!loading && !error && rows.length === 0 && (
        <div className="rounded-2xl border border-slate-800 bg-slate-900/50 px-5 py-10 text-center">
          <Clock3 className="mx-auto h-6 w-6 text-slate-600" />
          <h3 className="mt-3 text-sm font-semibold text-slate-200">No recorded Platform Admin events returned</h3>
          <p className="mx-auto mt-1 max-w-xl text-xs leading-5 text-slate-500">Available protected feeds returned no rows. This does not claim that other platform or institution actions did not occur.</p>
        </div>
      )}
      {!loading && !error && rows.length > 0 && visibleRows.length === 0 && (
        <div className="rounded-2xl border border-slate-800 bg-slate-900/50 px-5 py-10 text-center text-xs text-slate-500">No audit events match this source and search.</div>
      )}
      {visibleRows.length > 0 && (
        <div className="space-y-3">
          {visibleRows.map((row) => (
            <article key={row.id} className="rounded-2xl border border-slate-800 bg-slate-900/75 p-4 sm:p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-indigo-200"><FeedGlyph source={row.source} />{SOURCE_LABEL[row.source]}</p>
                  <h3 className="mt-1 text-sm font-bold capitalize text-slate-100">{actionLabel(row.action)}</h3>
                  <p className="mt-1 break-all font-mono text-xs text-slate-500">{row.entityType} · {row.entityId || 'ID not recorded'}</p>
                  <p className="mt-1 break-all text-xs text-slate-500">{row.actorEmail || row.actorId || 'Actor not recorded'} · {dateLabel(row.createdAt)}</p>
                </div>
                <span className={`rounded-full border px-2.5 py-1 text-xs font-bold uppercase tracking-wide ${outcomeStyle(row.outcome)}`}>{row.outcome}</span>
              </div>
              {row.summary && <p className="mt-3 text-xs font-semibold text-slate-200">{row.summary}</p>}
              {row.reason && <p className="mt-3 rounded-xl border border-slate-800 bg-slate-950/70 p-3 text-xs leading-5 text-slate-300"><b className="text-slate-100">Reason:</b> {row.reason}</p>}
              <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-xs text-slate-500">
                {row.targetRole && <span>Audience: {row.targetRole === 'all' ? 'Everyone' : row.targetRole.replace(/_/g, ' ')}</span>}
                {row.paymentGateway && <span>Payment method: {row.paymentGateway}</span>}
                {row.externalReference && <span className="inline-flex break-all font-mono"><ArrowDownToLine className="mr-1 h-3.5 w-3.5 shrink-0" />External reference: {row.externalReference}</span>}
                {row.previousStatus && row.newStatus && <span>Status: {row.previousStatus} → {row.newStatus}</span>}
                {!row.reason && row.action === 'publish_notice' && <span className="inline-flex items-center gap-1"><ShieldPlus className="h-3.5 w-3.5" />Publish recorded · no reason field is collected for sending</span>}
              </div>
            </article>
          ))}
        </div>
      )}
      {hasMore && <div className="flex justify-center"><Button variant="secondary" onClick={() => void load(offset + limit)} loading={loading} disabled={loading}><ArrowDownToLine className="h-3.5 w-3.5" />Load older audit events</Button></div>}
    </div>
      </DesktopShell>
    </>
  );
};
