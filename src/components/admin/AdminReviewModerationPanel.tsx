import React from 'react';
import { useIsMobileViewport } from '../mobile/useIsMobileViewport';
import { MobileShell, DesktopShell, MobileCard, MobileRowCard, MobileButton, MobileField, MobileInput, MobileSelect, MobileTextArea, MobileBadge, MobileSectionTitle } from '../mobile/MobileLayout';
import {
  AlertCircle,
  Building2,
  Check,
  Clock3,
  Eye,
  EyeOff,
  FileClock,
  LoaderCircle,
  MessageSquareText,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Star,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  fetchPlatformSafetyReviews,
  moderatePlatformReview,
  type PlatformSafetyAuditEntry,
  type PlatformSafetyReview,
  type ReviewModerationFilter,
} from '../../services/platformSafetyService';
import { Button } from '../ui/Button';

const dateLabel = (value?: string) => {
  if (!value) return 'Time not recorded';
  const time = Date.parse(value);
  return Number.isFinite(time) ? new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short' }).format(time) : 'Time not recorded';
};

const actionLabel = (action: string) => action === 'hide_review' ? 'Review hidden' : action === 'restore_review' ? 'Review restored' : action;

export const AdminReviewModerationPanel: React.FC = () => {
  const { currentUser } = useApp();
  const profile = React.useMemo(
    () => currentUser ? { id: currentUser.id, email: currentUser.email, role: currentUser.role } : null,
    [currentUser?.id, currentUser?.email, currentUser?.role],
  );
  const [filter, setFilter] = React.useState<ReviewModerationFilter>('visible');
  const [rows, setRows] = React.useState<PlatformSafetyReview[]>([]);
  const [audit, setAudit] = React.useState<PlatformSafetyAuditEntry[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState('');
  const [notice, setNotice] = React.useState('');
  const [offset, setOffset] = React.useState(0);
  const [hasMore, setHasMore] = React.useState(false);
  const [truncated, setTruncated] = React.useState(false);
  const [actionFor, setActionFor] = React.useState('');
  const [reason, setReason] = React.useState('');
  const [busy, setBusy] = React.useState(false);
  const isMobileViewport = useIsMobileViewport();

  const load = React.useCallback(async (nextFilter = filter, nextOffset = 0) => {
    setLoading(true);
    setError('');
    let result: Awaited<ReturnType<typeof fetchPlatformSafetyReviews>>;
    try {
      result = await fetchPlatformSafetyReviews(nextFilter, nextOffset, profile);
    } catch {
      setError('Reviews load nahi hue — server ne jawab nahi diya. Dobara try karein.');
      setLoading(false);
      return;
    }
    setLoading(false);
    if (!result.ok || !result.data) {
      setError(result.message || 'The public review moderation queue could not be loaded.');
      if (nextOffset === 0) {
        setRows([]);
        setTruncated(false);
      }
      setHasMore(false);
      return;
    }
    setRows((current) => nextOffset === 0 ? result.data!.rows : [...current, ...result.data!.rows]);
    setAudit(result.data.audit);
    setOffset(result.data.offset);
    setHasMore(result.data.hasMore);
    setTruncated(result.data.truncated);
  }, [filter, profile]);

  React.useEffect(() => { void load(filter, 0); }, [load, filter]);

  const selectFilter = (next: ReviewModerationFilter) => {
    if (next === filter) return;
    setRows([]);
    setOffset(0);
    setHasMore(false);
    setTruncated(false);
    setFilter(next);
    setActionFor('');
    setReason('');
  };

  const moderate = async (event: React.FormEvent, review: PlatformSafetyReview) => {
    event.preventDefault();
    if (busy || reason.trim().length < 3) return;
    const action = review.moderationStatus === 'visible' ? 'hide' : 'restore';
    setBusy(true);
    setError('');
    setNotice('');
    let result: Awaited<ReturnType<typeof moderatePlatformReview>>;
    try {
      result = await moderatePlatformReview({ reviewId: review.id, action, reason: reason.trim() }, profile);
    } catch {
      setError('Moderation request did not reach the server. Retry before trusting the current state.');
      return;
    } finally {
      // Without this the Hide/Restore buttons stayed disabled after a throw.
      setBusy(false);
    }
    if (!result.ok || !result.data) {
      setError(result.message || 'Moderation was not saved. Refresh before retrying.');
      return;
    }
    setActionFor('');
    setReason('');
    setNotice(result.data.auditRecorded === false
      ? `${result.data.message} The action audit could not be finalized; check Safety audit before retrying.`
      : `${result.data.message} Decision recorded in Safety audit.`);
    await load(filter, 0);
  };

  return (
    <>
      {isMobileViewport && (
        <MobileShell tone="admin">
          <div className="md:hidden pb-24 space-y-3">
            <MobileSectionTitle tone="admin">Review moderation</MobileSectionTitle>
            <div className="flex flex-wrap items-center gap-2">
              {(['visible','hidden','all'] as const).map(value => (
                <MobileButton key={value} tone="admin" variant={filter===value?'solid':'ghost'} onClick={()=>{setFilter(value);setOffset(0);}} className="capitalize">{value}</MobileButton>
              ))}
            </div>
            {notice && <MobileCard tone="admin"><p className="sc-text-11 text-emerald-500">{notice}</p></MobileCard>}
            {error && <MobileCard tone="admin"><p className="sc-text-11 text-rose-500">{error}</p></MobileCard>}
            {rows.length===0 && !loading && <MobileCard tone="admin"><p className="sc-text-11 opacity-70">No reviews in this filter.</p></MobileCard>}
            {rows.map(review => (
              <MobileRowCard key={review.id} tone="admin"
                title={review.institutionName}
                sub={<span>{review.text}<br/><span className="opacity-60">Rating {review.rating}/5 · {review.authorClass} · {review.moderationStatus}</span></span>}
                right={<MobileBadge tone="admin">{review.moderationStatus}</MobileBadge>}>
                <div className="space-y-2">
                  <MobileButton tone="admin" variant={review.moderationStatus==='visible'?'ghost':'solid'} onClick={()=>{setActionFor(review.id);setReason('');}}>{review.moderationStatus==='visible'?'Hide review':'Restore review'}</MobileButton>
                  {review.moderationReason && <p className="sc-text-11 opacity-70">Reason: {review.moderationReason}</p>}
                </div>
              </MobileRowCard>
            ))}
            {hasMore && <MobileButton tone="admin" variant="ghost" onClick={()=>setOffset(offset+20)}>Load more</MobileButton>}
            {audit.length>0 && (
              <MobileCard tone="admin">
                <MobileSectionTitle tone="admin">Recent moderation</MobileSectionTitle>
                <div className="space-y-2">
                  {audit.slice(0,5).map(item => (
                    <p key={item.id} className="sc-text-11 opacity-75">{actionLabel(item.action)}{item.reason ? ` · ${item.reason}` : ''}</p>
                  ))}
                </div>
              </MobileCard>
            )}
            {actionFor && (
              <div className="fixed inset-0 z-[70] flex items-end justify-center bg-black/60 p-3">
                <MobileCard tone="admin" className="w-full max-w-md">
                  <MobileSectionTitle tone="admin">{rows.find(r=>r.id===actionFor)?.moderationStatus==='visible'?'Hide this review':'Restore this review'}</MobileSectionTitle>
                  <MobileField tone="admin" label="Reason">
                    <MobileTextArea tone="admin" rows={3} value={reason} onChange={(e: React.ChangeEvent<HTMLTextAreaElement>)=>setReason(e.target.value)} placeholder="Why is this action being taken?" />
                  </MobileField>
                  <div className="flex gap-2">
                    <MobileButton tone="admin" variant="solid" onClick={()=>{const review=rows.find(r=>r.id===actionFor); if(review) void moderate({ preventDefault: () => undefined } as unknown as React.FormEvent, review);}} disabled={busy||!reason.trim()}>{busy?'Saving':'Confirm'}</MobileButton>
                    <MobileButton tone="admin" variant="ghost" onClick={()=>setActionFor('')}>Cancel</MobileButton>
                  </div>
                </MobileCard>
              </div>
            )}
          </div>
        </MobileShell>
      )}
      <DesktopShell className="h-full">
    <div className="space-y-5" data-testid="admin-review-moderation">
      <section className="relative isolate overflow-hidden rounded-3xl border border-rose-400/15 bg-gradient-to-br from-rose-500/15 via-slate-900 to-slate-950 p-5 sm:p-7">
        <div className="relative flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-3xl">
            <p className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.18em] text-rose-200"><ShieldAlert className="h-3.5 w-3.5" />PUBLIC DIRECTORY SAFETY</p>
            <h2 className="mt-2 text-2xl font-bold tracking-tight text-slate-100 sm:text-3xl">Institution review moderation</h2>
            <p className="mt-3 text-sm leading-6 text-slate-300">Review real ratings and comments on public institute profiles. Hiding removes a review from the public profile; restoring makes it visible again. Each decision needs a reason and is recorded with the Platform Admin actor.</p>
          </div>
          <span className="inline-flex items-center gap-2 rounded-full border border-emerald-300/20 bg-emerald-300/[0.07] px-3 py-2 text-xs font-semibold text-emerald-100"><ShieldCheck className="h-3.5 w-3.5" />Protected · audited</span>
        </div>
        <div className="mt-5 flex items-start gap-2 rounded-xl border border-amber-400/15 bg-amber-400/[0.05] p-3 text-xs leading-5 text-amber-100">
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <p>Scope note: this is a moderation queue for public institute reviews—not a user-submitted report inbox. General account, chat, and safety-report intake is not connected, so no reports are invented here.</p>
        </div>
      </section>

      <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-3 sm:p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2" role="group" aria-label="Review moderation filter">
            {([
              ['visible', 'Visible reviews', Eye],
              ['hidden', 'Hidden reviews', EyeOff],
              ['all', 'All reviews', MessageSquareText],
            ] as const).map(([value, label, Icon]) => (
              <Button
                key={value}
                variant={filter === value ? 'secondary' : 'ghost'}
                aria-pressed={filter === value}
                onClick={() => selectFilter(value)}
                className={`border ${filter === value ? 'border-rose-300/25 bg-rose-300/10 text-rose-100' : 'border-transparent text-slate-400'}`}
              ><Icon className="h-3.5 w-3.5" />{label}</Button>
            ))}
          </div>
          <Button variant="ghost" onClick={() => void load(filter, 0)} disabled={loading} className="ml-auto shrink-0"><RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />Refresh</Button>
        </div>
        <p className="mt-3 border-t border-slate-800 pt-3 text-xs text-slate-500">{rows.length} review{rows.length === 1 ? '' : 's'} loaded{hasMore ? ' · more available' : ''}{truncated ? ' · 5,000-row cap reached; older matching reviews may exist' : ''} · sorted newest first</p>
      </section>

      {notice && <p role="status" className="rounded-xl border border-emerald-400/20 bg-emerald-400/[0.07] px-4 py-3 text-xs leading-5 text-emerald-100">{notice}</p>}
      {error && <div role="alert" className="flex items-start gap-2 rounded-xl border border-rose-400/20 bg-rose-400/[0.07] px-4 py-3 text-xs leading-5 text-rose-100"><AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />{error}</div>}
      {loading && rows.length === 0 && <div role="status" className="grid min-h-36 place-items-center rounded-2xl border border-slate-800 bg-slate-900/50 text-xs text-slate-400"><span className="inline-flex items-center gap-2"><LoaderCircle className="h-4 w-4 animate-spin" />Loading protected public reviews…</span></div>}
      {!loading && !error && rows.length === 0 && (
        <div className="rounded-2xl border border-slate-800 bg-slate-900/50 px-5 py-10 text-center">
          <MessageSquareText className="mx-auto h-6 w-6 text-slate-600" />
          <h3 className="mt-3 text-sm font-semibold text-slate-200">No matching public reviews</h3>
          <p className="mx-auto mt-1 max-w-xl text-xs leading-5 text-slate-500">The protected institute-review table returned no rows for this filter. This is not a report or general support inbox.</p>
        </div>
      )}

      {rows.length > 0 && (
        <div className="space-y-3">
          {rows.map((review) => {
            const institutionLabel = review.institutionName || review.institutionSchoolConnectId || review.institutionId;
            const openingAction = review.moderationStatus === 'visible' ? 'Hide review' : 'Restore review';
            const ActionIcon = review.moderationStatus === 'visible' ? EyeOff : Eye;
            return (
              <article key={review.id} className="rounded-2xl border border-slate-800 bg-slate-900/75 p-4 sm:p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <h3 className="flex items-start gap-2 text-sm font-bold text-slate-100"><Building2 className="mt-0.5 h-4 w-4 shrink-0 text-sky-300" /><span className="break-words">{institutionLabel}</span></h3>
                    <p className="mt-1 break-all font-mono text-xs text-slate-500">{review.institutionSchoolConnectId || review.institutionId}</p>
                  </div>
                  <span className={`shrink-0 rounded-full border px-2.5 py-1 text-xs font-bold uppercase tracking-wide ${review.moderationStatus === 'hidden' ? 'border-rose-400/20 bg-rose-400/10 text-rose-100' : 'border-emerald-400/20 bg-emerald-400/10 text-emerald-100'}`}>{review.moderationStatus}</span>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-800 pt-3 text-xs">
                  <p className="font-semibold text-slate-300">{review.authorName || 'Reviewer name not recorded'} <span className="font-normal text-slate-500">· {review.authorRole}{review.authorClass ? ` · Class ${review.authorClass}` : ''}</span></p>
                  <p className="inline-flex items-center gap-1 text-amber-200"><Star className="h-3.5 w-3.5 fill-current" />{review.rating}/5 <span className="ml-2 text-slate-500">{dateLabel(review.createdAt)}</span></p>
                </div>
                <p className="mt-3 whitespace-pre-wrap break-words rounded-xl border border-slate-800 bg-slate-950/70 p-3 text-xs leading-5 text-slate-300">{review.text || <span className="italic text-slate-500">Rating-only review; no comment text recorded.</span>}</p>
                {review.moderationStatus === 'hidden' && review.moderationReason && <p className="mt-2 rounded-xl border border-rose-400/10 bg-rose-400/[0.04] p-3 text-xs leading-5 text-rose-100/80"><span className="font-semibold">Last decision reason:</span> {review.moderationReason}</p>}

                <div className="mt-4 border-t border-slate-800 pt-3">
                  {actionFor !== review.id ? (
                    <Button variant={review.moderationStatus === 'visible' ? 'secondary' : 'primary'} onClick={() => { setActionFor(review.id); setReason(''); }}>
                      <ActionIcon className="h-3.5 w-3.5" />{openingAction}
                    </Button>
                  ) : (
                    <form onSubmit={(event) => void moderate(event, review)} className="space-y-3 rounded-xl border border-slate-700 bg-slate-950/70 p-3">
                      <label className="block text-xs font-semibold text-slate-300" htmlFor={`moderation-reason-${review.id}`}>{review.moderationStatus === 'visible' ? 'Why should this review be hidden?' : 'Why should this review be restored?'}
                        <textarea
                          id={`moderation-reason-${review.id}`}
                          value={reason}
                          onChange={(event) => setReason(event.target.value)}
                          rows={3}
                          maxLength={500}
                          minLength={3}
                          required
                          placeholder="Record a clear decision reason (3–500 characters)."
                          className="mt-2 w-full resize-y rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs leading-5 text-slate-100 outline-none placeholder:text-slate-600 focus:border-rose-300/40"
                        />
                      </label>
                      <div className="flex flex-wrap items-center justify-between gap-2"><span className="text-xs text-slate-600">{reason.length}/500 · decision is auditable</span><div className="flex gap-2"><Button type="button" variant="ghost" onClick={() => { setActionFor(''); setReason(''); }} disabled={busy}>Cancel</Button><Button type="submit" variant={review.moderationStatus === 'visible' ? 'danger' : 'primary'} disabled={busy || reason.trim().length < 3}>{busy ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}{busy ? 'Saving…' : `Confirm ${review.moderationStatus === 'visible' ? 'hide' : 'restore'}`}</Button></div></div>
                    </form>
                  )}
                </div>
              </article>
            );
          })}
          {hasMore && <div className="flex justify-center"><Button variant="secondary" onClick={() => void load(filter, rows.length)} disabled={loading}><RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />Load more</Button></div>}
        </div>
      )}

      <section className="rounded-2xl border border-slate-800 bg-slate-900/60 p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3"><div><p className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.14em] text-slate-400"><FileClock className="h-3.5 w-3.5" />SAFETY AUDIT</p><h3 className="mt-1 text-sm font-bold text-slate-100">Recent moderation decisions</h3></div><span className="text-xs text-slate-500">Latest {audit.length} real action{audit.length === 1 ? '' : 's'}</span></div>
        {audit.length === 0 ? (
          <p className="mt-3 rounded-xl border border-slate-800 bg-slate-950/60 p-3 text-xs text-slate-500">No review-moderation decisions have been recorded in this audit feed.</p>
        ) : (
          <div className="mt-3 space-y-2">
            {audit.map((entry) => <AuditRow key={entry.id} entry={entry} />)}
          </div>
        )}
        <p className="mt-3 flex items-start gap-2 border-t border-slate-800 pt-3 text-xs leading-5 text-slate-600"><Clock3 className="mt-0.5 h-3.5 w-3.5 shrink-0" />This audit covers institution-review hide/restore decisions only; it is not a complete platform access log.</p>
      </section>
    </div>
      </DesktopShell>
    </>
  );
};

const AuditRow: React.FC<{ entry: PlatformSafetyAuditEntry }> = ({ entry }) => (
  <article className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-slate-800 bg-slate-950/60 p-3">
    <div className="min-w-0 flex-1"><p className="text-xs font-semibold text-slate-200">{actionLabel(entry.action)} <span className="font-mono font-normal text-slate-500">· {entry.entityId}</span></p><p className="mt-1 break-all text-xs text-slate-500">{entry.actorEmail || entry.actorId} · {dateLabel(entry.createdAt)}</p><p className="mt-2 text-xs leading-5 text-slate-400">{entry.reason || 'Reason not recorded'}</p></div>
    <span className={`shrink-0 rounded-full border px-2 py-1 text-xs font-bold uppercase tracking-wide ${entry.outcome === 'succeeded' ? 'border-emerald-400/20 bg-emerald-400/10 text-emerald-100' : entry.outcome === 'conflict' || entry.outcome === 'failed' ? 'border-rose-400/20 bg-rose-400/10 text-rose-100' : 'border-amber-400/20 bg-amber-400/10 text-amber-100'}`}>{entry.outcome || 'unknown'}</span>
  </article>
);
