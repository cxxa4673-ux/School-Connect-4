import React from 'react';
import { useIsMobileViewport } from '../mobile/useIsMobileViewport';
import { MobileShell, DesktopShell, MobileCard, MobileButton, MobileKpiGrid, MobileKpi, MobileRowCard, MOBILE_TONES } from '../mobile/MobileLayout';
import {
  Activity,
  AlertTriangle,
  Clock3,
  CreditCard,
  Database,
  HardDrive,
  KeyRound,
  Mail,
  RefreshCw,
  Server,
  ShieldCheck,
  Smartphone,
  Zap,
  type LucideIcon,
} from 'lucide-react';
import { displayError } from '../../lib/userFacingError';
import { useApp } from '../../context/AppContext';
import {
  fetchPlatformAdminDiagnostics,
  type PlatformDiagnosticCheck,
  type PlatformAdminDiagnostics,
} from '../../services/platformAdminDiagnosticsService';
import { Button } from '../ui/Button';
import { MESSAGES } from '../../lib/messages';
import {
  fetchRuntimeHealth,
  type RuntimeHealth,
} from '../../features/admin';

const StatusDot: React.FC<{ status: 'good' | 'warn' | 'unknown' }> = ({ status }) => (
  <span className={`relative flex h-2.5 w-2.5 ${status === 'good' ? 'text-emerald-400' : status === 'warn' ? 'text-amber-400' : 'text-slate-500'}`}>
    {status === 'good' && <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-current opacity-30" />}
    <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-current" />
  </span>
);

const formatTime = (value?: string | null): string => {
  if (!value) return 'Not reported';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Not reported';
  return date.toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' });
};

export const AdminSystemHealthPanel: React.FC = () => {
  const { currentUser } = useApp();
  const profile = React.useMemo(
    () => currentUser ? { id: currentUser.id, email: currentUser.email, role: currentUser.role } : null,
    [currentUser?.id, currentUser?.email, currentUser?.role],
  );
  const [data, setData] = React.useState<RuntimeHealth | null>(null);
  const [diagnostics, setDiagnostics] = React.useState<PlatformAdminDiagnostics | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState('');
  const [diagnosticError, setDiagnosticError] = React.useState('');
  const [checkedAt, setCheckedAt] = React.useState('');
  const isMobileViewport = useIsMobileViewport();

  const load = React.useCallback(async () => {
    setLoading(true);
    setError('');
    setDiagnosticError('');
    const healthRequest = fetchRuntimeHealth()
      .then((result) => {
        if (result.ok) {
          setData(result.data);
          setCheckedAt(new Date().toISOString());
        } else {
          setData(null);
          setError(displayError(result.message, 'System health is unavailable right now.'));
        }
      })
      .catch((error) => {
        setData(null);
        setError(displayError(error, 'System health is unavailable right now.'));
      });
    const diagnosticsRequest = fetchPlatformAdminDiagnostics(profile)
      .then((result) => {
        if (result.ok && result.data) {
          setDiagnostics(result.data);
        } else {
          setDiagnostics(null);
          setDiagnosticError(result.message || 'Protected integration checks are unavailable.');
        }
      })
      .catch(() => {
        setDiagnostics(null);
        setDiagnosticError('Protected integration checks are unavailable.');
      });
    await Promise.all([healthRequest, diagnosticsRequest]);
    setLoading(false);
  }, [profile]);

  React.useEffect(() => {
    void load();
  }, [load]);

  const apiOkay = data?.status === 'healthy';
  const aiConfigured = data?.ai?.configured;
  const queue = data?.queue;
  const queueBusy = Number(queue?.pending || 0) > 0 || Number(queue?.failed || 0) > 0;
  const providers = data?.ai?.chain || [];
  const diagnosticCards: { id: string; label: string; icon: LucideIcon; check: PlatformDiagnosticCheck }[] = diagnostics ? [
    { id: 'database', label: 'Database probe', icon: Database, check: diagnostics.checks.database },
    { id: 'storage', label: 'Storage metadata', icon: HardDrive, check: diagnostics.checks.storage },
    { id: 'auth-supabase', label: 'Supabase Auth config', icon: KeyRound, check: diagnostics.checks.authentication.supabase },
    { id: 'auth-firebase', label: 'Firebase Auth config', icon: Smartphone, check: diagnostics.checks.authentication.firebase },
    { id: 'payment-razorpay', label: 'Razorpay config', icon: CreditCard, check: diagnostics.checks.payments.razorpay },
    { id: 'payment-upi', label: 'UPI config', icon: CreditCard, check: diagnostics.checks.payments.upi },
    { id: 'payment-manual', label: 'Manual settlement', icon: CreditCard, check: diagnostics.checks.payments.manual },
    { id: 'email', label: 'Transactional email', icon: Mail, check: diagnostics.checks.email },
  ] : [];

  return (<>{isMobileViewport && <div className="md:hidden pb-24 space-y-3">
      <header className="flex items-center justify-between gap-2">
        <div>
          <h1 className="text-lg font-bold">System Health</h1>
          <p className={`text-xs ${MOBILE_TONES.admin.muted}`}>{checkedAt ? `Checked ${checkedAt}` : 'Live probes'}</p>
        </div>
        <MobileButton tone="admin" variant="ghost" onClick={load}>Refresh</MobileButton>
      </header>
      {error && <div role="alert" className="sc-text-11 rounded-xl border border-rose-500/40 bg-rose-500/10 p-2 text-rose-600 dark:text-rose-400">{error}</div>}
      <MobileKpiGrid>
        <MobileKpi tone="admin" label="API" value={apiOkay?'Healthy':'Degraded'} sub={data?.status||'unknown'} />
        <MobileKpi tone="admin" label="Environment" value={data?.environment||'—'} sub={data?.timestamp?`at ${data.timestamp}`:''} />
        <MobileKpi tone="admin" label="AI" value={aiConfigured?'Configured':'Not set'} sub={data?.ai?.activeProvider||'no active provider'} />
        <MobileKpi tone="admin" label="Queue" value={queue?`${queue.pending||0} pending`:'—'} sub={queue?`${queue.failed||0} failed`:''} />
      </MobileKpiGrid>
      {diagnosticError && <div role="alert" className="sc-text-11 rounded-xl border border-amber-500/40 bg-amber-500/10 p-2 text-amber-600 dark:text-amber-400">{diagnosticError}</div>}
      <MobileCard tone="admin">
        <div className="text-sm font-bold">Integration probes</div>
        <div className="mt-2 space-y-2">
          {diagnostics ? diagnosticCards.map(card=>(
            <MobileRowCard key={card.id} tone="admin" title={card.label} sub={card.check.detail}
              right={<span className={`sc-text-11 font-bold ${(card.check.status==='healthy'||card.check.status==='configured'||card.check.status==='available')?'text-emerald-500':card.check.status==='error'?'text-rose-500':'text-amber-500'}`}>{card.check.status.replace(/_/g,' ').toUpperCase()}</span>} />
          )) : <p className={`sc-text-11 text-center ${MOBILE_TONES.admin.muted}`}>Run a check to see probes.</p>}
        </div>
      </MobileCard>
      {providers.length>0 && <MobileCard tone="admin">
        <div className="text-sm font-bold">AI provider chain</div>
        <div className="mt-2 space-y-1.5">{providers.map(provider=>(<MobileRowCard key={String(provider)} tone="admin" title={String(provider)} />))}</div>
      </MobileCard>}
    </div>}<DesktopShell className="h-full">
    <div className="space-y-5" data-testid="admin-system-health">
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-800 bg-slate-900/80 p-4 sm:p-5">
        <div className="flex items-start gap-3">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-blue-400/15 bg-blue-500/10 text-blue-300">
            <Activity className="h-5 w-5" />
          </span>
          <div>
            <h2 className="text-base font-bold text-slate-100">System health</h2>
            <p className="mt-1 max-w-2xl text-xs leading-5 text-slate-400">
              {MESSAGES.admin.systemHealth.subtitle}
            </p>
          </div>
        </div>
        <Button variant="secondary" size="sm" onClick={() => void load()} loading={loading} aria-label="Refresh system health">
          <RefreshCw className="h-3.5 w-3.5" /> Check now
        </Button>
      </section>

      {error && (
        <div className="flex items-start gap-3 rounded-xl border border-amber-400/20 bg-amber-400/5 p-4 text-sm text-amber-200" role="alert">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <div><b>{MESSAGES.admin.systemHealth.loadFailed}</b><p className="mt-1 text-xs text-amber-100/80">{error}</p></div>
        </div>
      )}

      {loading && !data && !error ? (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4" aria-label="Loading system status">
          {[0, 1, 2, 3].map((item) => <div key={item} className="h-32 animate-pulse rounded-2xl border border-slate-800 bg-slate-900" />)}
        </div>
      ) : data ? (
        <>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <StatusCard
              icon={<Server className="h-4 w-4" />}
              label="Core API"
              value={apiOkay ? 'Responding' : 'Check status'}
              detail={data.environment ? `Environment: ${data.environment}` : 'Environment not reported'}
              state={apiOkay ? 'good' : 'warn'}
            />
            <StatusCard
              icon={<Zap className="h-4 w-4" />}
              label="AI provider chain"
              value={aiConfigured ? 'Configured' : 'Needs setup'}
              detail={data.ai?.activeProvider ? `Chain starts with: ${data.ai.activeProvider}` : 'Provider chain not reported'}
              state={aiConfigured ? 'good' : 'warn'}
            />
            <StatusCard
              icon={<Clock3 className="h-4 w-4" />}
              label="Queue backlog"
              value={queue ? Number(queue.pending || 0) : '—'}
              detail={queue ? `${Number(queue.failed || 0)} failed since process start` : 'Queue stats not reported'}
              state={queue ? (queueBusy ? 'warn' : 'good') : 'unknown'}
            />
            <StatusCard
              icon={<ShieldCheck className="h-4 w-4" />}
              label="Last health check"
              value="Available"
              detail={formatTime(checkedAt || data.timestamp)}
              state="good"
            />
          </div>

          <section className="rounded-2xl border border-slate-800 bg-slate-900/80 p-4 sm:p-5">
            <div className="flex flex-wrap items-end justify-between gap-2">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">AI operations</p>
                <h3 className="mt-1 text-base font-bold text-slate-100">Configured provider chain</h3>
              </div>
              {data.ai?.order?.length ? <p className="text-xs text-slate-500">Fallback order: {data.ai.order.join(' → ')}</p> : null}
            </div>
            {providers.length ? (
              <div className="mt-4 grid gap-2 md:grid-cols-2">
                {providers.map((provider, index) => (
                  <div key={`${provider.name}-${index}`} className="flex items-center gap-3 rounded-xl border border-slate-800 bg-slate-950/50 p-3">
                    <StatusDot status={provider.configured ? 'good' : 'unknown'} />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-semibold capitalize text-slate-200">{provider.name}</p>
                        <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${provider.configured ? 'bg-emerald-400/10 text-emerald-300' : 'bg-slate-800 text-slate-400'}`}>
                          {provider.configured ? 'Configured' : 'Not configured'}
                        </span>
                      </div>
                      {provider.model && <p className="mt-1 truncate text-xs text-slate-500">Model: {provider.model}</p>}
                    </div>
                    <span className="text-xs text-slate-500">{provider.vision ? 'Vision' : 'Text'}</span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="mt-4 rounded-xl border border-dashed border-slate-700 p-4 text-sm text-slate-400">{MESSAGES.admin.systemHealth.providerDetailMissing}</p>
            )}
            {data.ai?.lastSuccessAt && (
              <p className="mt-3 text-xs text-slate-500">Last successful AI response: {formatTime(data.ai.lastSuccessAt)}</p>
            )}
          </section>

          <section className="grid gap-3 lg:grid-cols-2">
            <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
              <h3 className="text-sm font-semibold text-slate-200">Job queue counters</h3>
              <p className="mt-1 text-xs text-slate-500">{MESSAGES.admin.systemHealth.queueNote}</p>
              <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
                <QueueMetric label="Enqueued" value={queue?.enqueued} />
                <QueueMetric label="Completed" value={queue?.completed} />
                <QueueMetric label="Failed" value={queue?.failed} />
                <QueueMetric label="Pending" value={queue?.pending} />
              </div>
            </div>
            <div className="rounded-2xl border border-amber-400/15 bg-amber-400/5 p-4">
              <h3 className="flex items-center gap-2 text-sm font-semibold text-amber-100"><AlertTriangle className="h-4 w-4" /> Diagnostic scope</h3>
              <p className="mt-2 text-xs leading-5 text-amber-100/75">
                Core health is API liveness plus process-local queue counters. Protected checks below probe database and storage metadata; auth, payment and email rows report configuration only—no sign-in, payment, email or bank transfer is attempted.
              </p>
            </div>
          </section>
        </>
      ) : !loading && !error ? (
        <div className="rounded-2xl border border-slate-800 bg-slate-900 p-6 text-center text-sm text-slate-400">{MESSAGES.admin.systemHealth.unavailable}</div>
      ) : null}

      {diagnosticError && <p role="status" className="rounded-xl border border-amber-400/20 bg-amber-400/[0.05] px-4 py-3 text-xs leading-5 text-amber-100">Protected integration checks unavailable: {diagnosticError}</p>}
      {diagnostics && (
        <section className="space-y-4 rounded-2xl border border-blue-400/15 bg-slate-900/75 p-4 sm:p-5" data-testid="admin-protected-diagnostics">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-blue-200">Protected integrations</p>
              <h3 className="mt-1 text-base font-bold text-slate-100">Backend diagnostics</h3>
            </div>
            <p className="text-xs text-slate-500">Checked {formatTime(diagnostics.checkedAt)}</p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {diagnosticCards.map((card) => <DiagnosticCard key={card.id} id={card.id} label={card.label} icon={card.icon} check={card.check} />)}
          </div>
          <p className="border-t border-slate-800 pt-3 text-xs leading-5 text-slate-500">Database and storage checks are protected metadata probes. Supabase/Firebase, payment gateways and email show configuration presence only—no user sign-in, real charge, message delivery, object listing or bank transfer is tested.</p>
        </section>
      )}
    </div></DesktopShell></>);
};

const DIAGNOSTIC_STATUS: Record<PlatformDiagnosticCheck['status'], { label: string; state: 'good' | 'warn' | 'unknown' }> = {
  healthy: { label: 'Healthy', state: 'good' },
  configured: { label: 'Configured', state: 'good' },
  needs_configuration: { label: 'Needs setup', state: 'warn' },
  not_configured: { label: 'Not configured', state: 'warn' },
  available: { label: 'Manual only', state: 'unknown' },
  error: { label: 'Unavailable', state: 'warn' },
};

const DiagnosticCard: React.FC<{
  id: string;
  label: string;
  icon: LucideIcon;
  check: PlatformDiagnosticCheck;
}> = ({ id, label, icon: Icon, check }) => {
  const status = DIAGNOSTIC_STATUS[check.status];
  const detail = check.latencyMs === undefined ? check.detail : `${check.detail} · ${check.latencyMs} ms`;
  return (
    <div className="rounded-xl border border-slate-800 bg-slate-950/55 p-3" data-testid={`diagnostic-${id}`}>
      <div className="flex items-center justify-between gap-2">
        <p className="flex min-w-0 items-center gap-2 text-xs font-medium text-slate-400"><Icon className="h-3.5 w-3.5 shrink-0" />{label}</p>
        <StatusDot status={status.state} />
      </div>
      <p className="mt-3 text-sm font-semibold text-slate-100">{status.label}</p>
      <p className="mt-1 text-xs leading-4 text-slate-500" title={detail}>{detail}</p>
    </div>
  );
};

const StatusCard: React.FC<{
  icon: React.ReactNode;
  label: string;
  value: string | number;
  detail: string;
  state: 'good' | 'warn' | 'unknown';
}> = ({ icon, label, value, detail, state }) => (
  <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-4">
    <div className="flex items-center justify-between gap-2">
      <p className="flex items-center gap-2 text-xs font-medium text-slate-400">{icon}{label}</p>
      <StatusDot status={state} />
    </div>
    <p className="mt-3 text-lg font-bold capitalize text-slate-100">{value}</p>
    <p className="mt-1 truncate text-xs text-slate-500" title={detail}>{detail}</p>
  </div>
);

const QueueMetric: React.FC<{ label: string; value?: number }> = ({ label, value }) => (
  <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3">
    <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</p>
    <p className="mt-1 text-lg font-bold tabular-nums text-slate-200">{typeof value === 'number' ? value : '—'}</p>
  </div>
);
