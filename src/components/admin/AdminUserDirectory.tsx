import React from 'react';
import { useIsMobileViewport } from '../mobile/useIsMobileViewport';
import { MobileShell, DesktopShell, MobileCard, MobileButton, MobileSearch, MobilePillStrip, MOBILE_TONES } from '../mobile/MobileLayout';
import { AlertCircle, CalendarDays, Mail, Search, ShieldCheck, UserRound, Users } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { searchPlatformAdminUsers, type PlatformAdminDirectoryUser } from '../../services/platformAdminDirectoryService';
import { suspendPlatformUser, restorePlatformUser } from '../../services/platformAccountStatusService';
import { adminPreviewDemoEnabled } from '../../services/adminPreviewDemo';
import { Button } from '../ui/Button';

const dateLabel = (value: string) => {
  if (!value) return 'Date not recorded';
  const date = Date.parse(value);
  return Number.isFinite(date) ? new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium' }).format(date) : 'Date not recorded';
};

const ROLE_STYLE: Record<string, string> = {
  student: 'border-cyan-400/20 bg-cyan-400/10 text-cyan-100',
  parent: 'border-emerald-400/20 bg-emerald-400/10 text-emerald-100',
  teacher: 'border-violet-400/20 bg-violet-400/10 text-violet-100',
  institution_admin: 'border-amber-400/20 bg-amber-400/10 text-amber-100',
};

/**
 * Suspend / restore for one directory row. Collapsed until "Account access"
 * is opened, so a plain lookup stays read-only; opening it reveals a
 * reason-required, confirmed action. Suspend sets a real Supabase Auth ban
 * (service role, server-side) — the user cannot sign in again until restored.
 */
const AccountStatusControls: React.FC<{
  user: PlatformAdminDirectoryUser;
  ownId?: string;
  onChanged: (suspended: boolean) => void;
}> = ({ user, ownId, onChanged }) => {
  const [open, setOpen] = React.useState(false);
  const [reason, setReason] = React.useState('');
  const [duration, setDuration] = React.useState<'indefinite' | '24' | '168' | '720'>('indefinite');
  const [busy, setBusy] = React.useState(false);
  const [status, setStatus] = React.useState<{ tone: 'ok' | 'error'; text: string } | null>(null);
  if (ownId && user.id === ownId) return null;
  const suspended = user.suspended === true;
  const valid = reason.trim().length >= 3;
  const label = `${user.name || user.email || user.id}`;
  const submit = async () => {
    if (!valid || busy) return;
    const msg = suspended
      ? `Restore ${label}? They will be able to sign in again. This is recorded in the audit log.`
      : `Suspend ${label}? They will NOT be able to sign in${duration === 'indefinite' ? ' until you restore them' : ` for ${duration} hour(s)`}. This is recorded in the audit log.`;
    if (!window.confirm(msg)) return;
    setBusy(true); setStatus(null);
    const result = suspended
      ? await restorePlatformUser({ userId: user.id, reason: reason.trim() })
      : await suspendPlatformUser({ userId: user.id, reason: reason.trim(), ...(duration === 'indefinite' ? {} : { durationHours: Number(duration) }) });
    setBusy(false);
    if (result.ok) {
      setStatus({ tone: 'ok', text: result.message });
      setReason(''); setOpen(false);
      onChanged(result.suspended);
    } else {
      setStatus({ tone: 'error', text: result.message });
    }
  };
  const inputCls = 'w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-100 placeholder:text-slate-600';
  return (
    <div className="mt-3 border-t border-slate-800 pt-3">
      <div className="flex flex-wrap items-center gap-2">
        <span className={`rounded-full border px-2 py-0.5 text-xs font-semibold ${suspended ? 'border-rose-400/30 bg-rose-400/10 text-rose-200' : user.suspended === false ? 'border-emerald-400/25 bg-emerald-400/10 text-emerald-200' : 'border-slate-700 bg-slate-800 text-slate-300'}`}>
          {suspended ? 'Suspended · sign-in blocked' : user.suspended === false ? 'Active' : 'Sign-in status unknown'}
        </span>
        {suspended && user.bannedUntil && <span className="text-xs text-slate-500">{Number(user.bannedUntil.slice(0, 4)) >= 2100 ? 'indefinitely' : `until ${dateLabel(user.bannedUntil)}`}</span>}
        <span className="ml-auto">
          <Button type="button" variant="ghost" size="sm" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
            {open ? 'Hide account access' : 'Account access'}
          </Button>
        </span>
      </div>
      {open && (
        <form className="mt-2 space-y-2" onSubmit={(e) => e.preventDefault()}>
          <input className={inputCls} aria-label={`Reason for ${suspended ? 'restoring' : 'suspending'} ${label}`} placeholder="Reason (at least 3 characters)" value={reason} onChange={(e) => setReason(e.target.value)} />
          {!suspended && (
            <select className={inputCls} aria-label={`Suspension length for ${label}`} value={duration} onChange={(e) => setDuration(e.target.value as typeof duration)}>
              <option value="indefinite">Indefinite (until restored)</option>
              <option value="24">24 hours</option>
              <option value="168">7 days</option>
              <option value="720">30 days</option>
            </select>
          )}
          <Button type="button" variant={suspended ? 'primary' : 'secondary'} size="sm" disabled={!valid || busy} onClick={() => void submit()}>
            {busy ? (suspended ? 'Restoring…' : 'Suspending…') : suspended ? 'Restore account' : 'Suspend account'}
          </Button>
          {status && <p role="status" className={`text-xs ${status.tone === 'ok' ? 'text-emerald-300' : 'text-rose-300'}`}>{status.text}</p>}
        </form>
      )}
      {!open && status && <p role="status" className={`mt-1 text-xs ${status.tone === 'ok' ? 'text-emerald-300' : 'text-rose-300'}`}>{status.text}</p>}
    </div>
  );
};

export const AdminUserDirectory: React.FC = () => {
  const { currentUser } = useApp();
  const profile = React.useMemo(
    () => currentUser ? { id: currentUser.id, email: currentUser.email, role: currentUser.role } : null,
    [currentUser?.id, currentUser?.email, currentUser?.role],
  );
  const [query, setQuery] = React.useState('');
  const [searchedQuery, setSearchedQuery] = React.useState('');
  const [rows, setRows] = React.useState<PlatformAdminDirectoryUser[]>([]);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState('');
  const [hasSearched, setHasSearched] = React.useState(false);
  const isMobileViewport = useIsMobileViewport();
  const [roleFilter, setRoleFilter] = React.useState('all');
  const [inspectFor, setInspectFor] = React.useState('');
  const phoneRows = rows.filter((row) => roleFilter === 'all' || row.role === roleFilter);
  const setRowSuspended = (id: string, suspended: boolean) =>
    setRows((prev) => prev.map((r) => (r.id === id ? { ...r, suspended, bannedUntil: suspended ? r.bannedUntil || null : null } : r)));

  /**
   * ADMIN PREVIEW: open on the demo directory, not on an empty search box.
   * The preview shell has no live directory API; the design this console
   * follows shows the seeded accounts immediately. A real platform admin (or
   * any build without the preview flag) keeps the search-first flow.
   */
  React.useEffect(() => {
    if (!adminPreviewDemoEnabled()) return;
    let active = true;
    void searchPlatformAdminUsers('', profile).then((result) => {
      if (!active || !result.ok || !result.rows?.length) return;
      setRows(result.rows);
      setHasSearched(true);
      setSearchedQuery('');
    });
    return () => { active = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const search = async (event: React.FormEvent) => {
    event.preventDefault();
    const clean = query.trim();
    if (loading || clean.length < 3) return;
    setLoading(true);
    setError('');
    setRows([]);
    setSearchedQuery(clean);
    setHasSearched(true);
    let result: Awaited<ReturnType<typeof searchPlatformAdminUsers>>;
    try {
      result = await searchPlatformAdminUsers(clean, profile);
    } catch {
      // A throw skipped `setLoading(false)`, so Search stayed disabled on a
      // query that never answered — with an empty result table and no message.
      setError('User lookup failed. Retry the search.');
      return;
    } finally {
      setLoading(false);
    }
    if (!result.ok) {
      setError(result.message || 'User lookup failed. Retry the search.');
      return;
    }
    setRows(result.rows || []);
  };

  return (
    <>
      {isMobileViewport && (
        <MobileShell tone="admin">
          <MobileCard tone="admin" className="space-y-2.5 text-xs">
            <h2 className="text-sm font-bold">Users &amp; roles{hasSearched && !loading ? ` (${phoneRows.length}/${rows.length})` : ''}</h2>
            <form onSubmit={search}>
              <MobileSearch tone="admin" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Lookup by name, email or SC-ID..." aria-label="Lookup accounts" action={<MobileButton tone="admin" type="submit" disabled={loading || query.trim().length < 3} className="!py-2">{loading ? 'Finding…' : 'Find'}</MobileButton>} />
            </form>
            <MobilePillStrip tone="admin" items={([['all', 'All'], ['student', 'Student'], ['teacher', 'Teacher'], ['parent', 'Parent'], ['institution_admin', 'Institution']] as const).map(([id, label]) => ({ id, label, active: roleFilter === id }))} onSelect={setRoleFilter} />
            {error && <p role="alert" className="sc-text-11 text-rose-600 dark:text-rose-300">{error}</p>}
            {!hasSearched && <p className={`py-3 text-center ${MOBILE_TONES.admin.muted}`}>Type at least 3 characters to look up an account.</p>}
            {hasSearched && !loading && !error && phoneRows.length === 0 && <p className={`py-3 text-center ${MOBILE_TONES.admin.muted}`}>No matching account for “{searchedQuery}”.</p>}
            {phoneRows.map((user) => (
              <div key={user.id} className={`space-y-2 p-2.5 ${MOBILE_TONES.admin.cardSoft}`}>
                <div className="min-w-0">
                  <p className="font-semibold">{user.name || 'Name not recorded'}</p>
                  <p className={`break-all sc-text-10 ${MOBILE_TONES.admin.muted}`}>{[user.schoolConnectId || user.id, user.email].filter(Boolean).join(' · ')}</p>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className={`rounded-lg border px-2 py-0.5 sc-text-10 font-semibold capitalize ${MOBILE_TONES.admin.hairline} ${MOBILE_TONES.admin.muted}`}>{user.role.replace(/_/g, ' ')}{user.suspended === true ? ' · Suspended' : user.suspended === false ? ' · Active' : ''}</span>
                  <MobileButton tone="admin" variant="soft" ariaLabel={`Inspect ${user.name || user.email}`} onClick={() => setInspectFor(inspectFor === user.id ? '' : user.id)} className="sc-adm-chip !px-2.5 !py-1 sc-text-10">{inspectFor === user.id ? 'Hide' : 'Inspect'}</MobileButton>
                </div>
                {inspectFor === user.id && (
                  <div className={`space-y-0.5 border-t pt-2 sc-text-11 ${MOBILE_TONES.admin.hairline} ${MOBILE_TONES.admin.muted}`}>
                    <p>Account type: {user.accountType || 'not recorded'}</p>
                    <p>Institute: {user.institutionName || 'not linked'}</p>
                    <p>Joined: {dateLabel(user.createdAt)}</p>
                    <p className="break-all">User ID: {user.id}</p>
                    <AccountStatusControls user={user} ownId={currentUser?.id} onChanged={(s) => setRowSuspended(user.id, s)} />
                  </div>
                )}
              </div>
            ))}
          </MobileCard>
        </MobileShell>
      )}
      <DesktopShell className="h-full">
    <div className="space-y-5" data-testid="admin-user-directory">
      <section className="relative isolate overflow-hidden rounded-3xl border border-cyan-400/15 bg-gradient-to-br from-cyan-500/15 via-slate-900 to-slate-950 p-5 sm:p-7">
        <div className="relative flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-3xl">
            <p className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.18em] text-cyan-200"><Users className="h-3.5 w-3.5" />IDENTITY & ACCESS</p>
            <h2 className="mt-2 text-2xl font-bold tracking-tight text-slate-100 sm:text-3xl">Users & roles</h2>
            <p className="mt-3 text-sm leading-6 text-slate-300">Search by School-Connect ID or email to review a minimal account record. No broad directory dump, private contact fields, or unverified account changes.</p>
          </div>
          <span className="inline-flex items-center gap-2 rounded-full border border-emerald-300/20 bg-emerald-300/[0.07] px-3 py-2 text-xs font-semibold text-emerald-100"><ShieldCheck className="h-3.5 w-3.5" />Platform Admin protected</span>
        </div>
      </section>

      <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4 sm:p-5">
        <form onSubmit={(event) => void search(event)} className="flex flex-wrap items-end gap-3">
          <div className="min-w-[230px] flex-1">
            <label htmlFor="platform-user-query" className="mb-2 block text-xs font-semibold uppercase tracking-wide text-slate-500">School-Connect ID or email</label>
            <div className="flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 focus-within:border-cyan-400/50">
              <Search className="h-4 w-4 shrink-0 text-slate-500" />
              <input id="platform-user-query" value={query} onChange={(event) => setQuery(event.target.value.slice(0, 80))} minLength={3} maxLength={80} placeholder="e.g. SC-000123 or name@example.com" className="min-w-0 flex-1 bg-transparent text-xs text-slate-200 outline-none placeholder:text-slate-600" />
            </div>
            <p className="mt-1.5 text-xs text-slate-600">Enter a full ID or email (at least 3 characters). Search is limited to 25 exact matches.</p>
          </div>
          <Button type="submit" variant="secondary" disabled={loading || query.trim().length < 3} loading={loading}><Search className="h-3.5 w-3.5" />Search accounts</Button>
        </form>
      </section>

      {error && <div role="alert" className="flex items-start gap-2 rounded-xl border border-rose-400/20 bg-rose-400/[0.07] px-4 py-3 text-xs leading-5 text-rose-100"><AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />{error}</div>}
      {loading && <div role="status" className="rounded-2xl border border-slate-800 bg-slate-900/50 px-5 py-8 text-center text-xs text-slate-400">Searching the protected user directory…</div>}
      {hasSearched && !loading && !error && rows.length === 0 && (
        <div className="rounded-2xl border border-slate-800 bg-slate-900/50 px-5 py-10 text-center">
          <UserRound className="mx-auto h-6 w-6 text-slate-600" />
          <h3 className="mt-3 text-sm font-semibold text-slate-200">No matching account returned</h3>
          <p className="mt-1 text-xs leading-5 text-slate-500">No result was found for “{searchedQuery}”. This is a search result, not a total account count.</p>
        </div>
      )}
      {rows.length > 0 && (
        <div className="space-y-3">
          <p className="px-1 text-xs font-semibold uppercase tracking-[0.14em] text-slate-500">{rows.length} matching account{rows.length === 1 ? '' : 's'} returned · maximum 25</p>
          {rows.map((row) => (
            <article key={row.id} className="rounded-2xl border border-slate-800 bg-slate-900/75 p-4 sm:p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex min-w-0 items-start gap-3">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-cyan-400/20 bg-cyan-400/10 text-cyan-200"><UserRound className="h-4 w-4" /></span>
                  <div className="min-w-0">
                    <h3 className="break-words text-sm font-bold text-slate-100">{row.name || 'Name not recorded'}</h3>
                    <p className="mt-1 break-all font-mono text-xs text-slate-500">{row.id}</p>
                  </div>
                </div>
                <span className={`rounded-full border px-2.5 py-1 text-xs font-bold uppercase tracking-wide ${ROLE_STYLE[row.role] || 'border-slate-700 bg-slate-800 text-slate-300'}`}>{row.role || 'Role not recorded'}</span>
              </div>
              <div className="mt-4 grid gap-3 border-t border-slate-800 pt-3 text-xs sm:grid-cols-2 xl:grid-cols-4">
                <div><p className="text-xs font-semibold uppercase tracking-wide text-slate-600">Email</p><p className="mt-1 flex items-center gap-1.5 break-all text-slate-300"><Mail className="h-3.5 w-3.5 shrink-0 text-slate-500" />{row.email || 'Email not recorded'}</p></div>
                <div><p className="text-xs font-semibold uppercase tracking-wide text-slate-600">School-Connect ID</p><p className="mt-1 break-all font-mono text-slate-300">{row.schoolConnectId || 'Not recorded'}</p></div>
                <div><p className="text-xs font-semibold uppercase tracking-wide text-slate-600">Account type / institute</p><p className="mt-1 text-slate-300">{row.accountType || 'Not recorded'}{row.institutionName ? ` · ${row.institutionName}` : ''}</p></div>
                <div><p className="text-xs font-semibold uppercase tracking-wide text-slate-600">Created</p><p className="mt-1 flex items-center gap-1.5 text-slate-400"><CalendarDays className="h-3.5 w-3.5" />{dateLabel(row.createdAt)}</p></div>
              </div>
              <AccountStatusControls user={row} ownId={currentUser?.id} onChanged={(s) => setRowSuspended(row.id, s)} />
            </article>
          ))}
        </div>
      )}

      <div className="flex items-start gap-2 rounded-xl border border-amber-400/15 bg-amber-400/[0.05] p-3 text-xs leading-5 text-amber-100">
        <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0" />
        <p>Lookup is search-only (maximum 25 exact matches). Suspend / restore sit behind &ldquo;Account access&rdquo; and are protected server actions: a reason and confirmation are required, an audit row is written first, and suspension is a real Supabase Auth ban enforced at sign-in. Role changes and deletion are not exposed here; Platform Admin access is controlled by the server email allowlist.</p>
      </div>
    </div>
      </DesktopShell>
    </>
  );
};
