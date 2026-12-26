import React from 'react';
import { useIsMobileViewport } from '../mobile/useIsMobileViewport';
import { MobileShell, DesktopShell, MobileCard, MobileButton, MobileInput, MobileSelect, MobileTextArea, MOBILE_TONES } from '../mobile/MobileLayout';
import { AlertCircle, BellRing, Check, ChevronRight, Clock3, EyeOff, GraduationCap, Link2, Megaphone, RefreshCw, Send, Users, UsersRound, UserRound, Building2 } from 'lucide-react';
import { displayError, userFacingMessage } from '../../lib/userFacingError';
import {
  fetchAdminNotifications,
  publishPlatformNotification,
  retractPlatformNotification,
  type PlatformNotification,
  type PlatformNotificationAudience,
} from '../../services/platformNotificationService';
import { useApp } from '../../context/AppContext';
import { Button } from '../ui/Button';
import { MESSAGES } from '../../lib/messages';

const AUDIENCES: Array<{
  id: PlatformNotificationAudience;
  label: string;
  detail: string;
  icon: React.ReactNode;
  color: string;
  active: string;
}> = [
  { id: 'all', label: 'Everyone', detail: 'All app roles', icon: <UsersRound className="h-4 w-4" />, color: 'text-indigo-300', active: 'border-indigo-400/50 bg-indigo-400/10' },
  { id: 'student', label: 'Students', detail: 'Student accounts', icon: <GraduationCap className="h-4 w-4" />, color: 'text-cyan-300', active: 'border-cyan-400/50 bg-cyan-400/10' },
  { id: 'parent', label: 'Parents', detail: 'Parent accounts', icon: <Users className="h-4 w-4" />, color: 'text-emerald-300', active: 'border-emerald-400/50 bg-emerald-400/10' },
  { id: 'teacher', label: 'Teachers', detail: 'Teacher accounts', icon: <UserRound className="h-4 w-4" />, color: 'text-violet-300', active: 'border-violet-400/50 bg-violet-400/10' },
  { id: 'institution_admin', label: 'Institution Admins', detail: 'School / institute admins', icon: <Building2 className="h-4 w-4" />, color: 'text-amber-300', active: 'border-amber-400/50 bg-amber-400/10' },
];

const AUDIENCE_LABEL: Record<PlatformNotificationAudience, string> = {
  all: 'Everyone',
  student: 'Students',
  parent: 'Parents',
  teacher: 'Teachers',
  institution_admin: 'Institution Admins',
};

const formatDate = (value: string): string => {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? 'Date not reported'
    : date.toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' });
};

export const AdminNotificationsPanel: React.FC = () => {
  const { currentUser } = useApp();
  const profile = React.useMemo(
    () => ({ id: currentUser.id, email: currentUser.email, role: currentUser.role }),
    [currentUser.id, currentUser.email, currentUser.role],
  );
  const [audience, setAudience] = React.useState<PlatformNotificationAudience>('all');
  const [title, setTitle] = React.useState('');
  const [body, setBody] = React.useState('');
  const [clickUrl, setClickUrl] = React.useState('');
  const [expiresInDays, setExpiresInDays] = React.useState<1 | 7 | 30>(7);
  const [notifications, setNotifications] = React.useState<PlatformNotification[]>([]);
  const [historyOffset, setHistoryOffset] = React.useState(0);
  const [historyHasMore, setHistoryHasMore] = React.useState(false);
  const [historyTruncated, setHistoryTruncated] = React.useState(false);
  const [loadingMore, setLoadingMore] = React.useState(false);
  const isMobileViewport = useIsMobileViewport();
  const [historyMoreError, setHistoryMoreError] = React.useState('');
  const [loading, setLoading] = React.useState(true);
  const [sending, setSending] = React.useState(false);
  const [confirming, setConfirming] = React.useState(false);
  const [loadError, setLoadError] = React.useState('');
  const [resultMessage, setResultMessage] = React.useState('');
  const [resultTone, setResultTone] = React.useState<'success' | 'error'>('success');
  const [retractFor, setRetractFor] = React.useState('');
  const [retractReason, setRetractReason] = React.useState('');
  const [retractingId, setRetractingId] = React.useState('');

  const load = React.useCallback(async () => {
    setLoading(true);
    setLoadError('');
    setHistoryMoreError('');
    try {
      const result = await fetchAdminNotifications(profile, 0);
      if (result.ok && result.data) {
        setNotifications(result.data.notifications);
        setHistoryOffset((Number.isFinite(result.data.offset) ? result.data.offset : 0) + result.data.notifications.length);
        setHistoryHasMore(result.data.hasMore === true);
        setHistoryTruncated(result.data.truncated === true);
      } else {
        setLoadError(displayError(result.message || '', 'Notification backend abhi ready nahi hai.'));
        setHistoryHasMore(false);
        setHistoryTruncated(false);
      }
    } catch {
      // Verified-or-nothing: a rejected call must say so, not spin.
      setLoadError('Notification history load nahi hui — server ne jawab nahi diya.');
      setHistoryHasMore(false);
      setHistoryTruncated(false);
    } finally {
      setLoading(false);
    }
  }, [profile]);

  const loadMore = async () => {
    if (!historyHasMore || loadingMore || loading) return;
    setLoadingMore(true);
    setHistoryMoreError('');
    let result: Awaited<ReturnType<typeof fetchAdminNotifications>>;
    try {
      result = await fetchAdminNotifications(profile, historyOffset);
    } catch (err) {
      // A throw left `loadingMore` true, so "Load older" stayed disabled.
      setHistoryMoreError(
        userFacingMessage(String((err as Error)?.message || err), 'Older notice history could not be loaded.'),
      );
      return;
    } finally {
      setLoadingMore(false);
    }
    if (!result.ok || !result.data) {
      setHistoryMoreError(result.message || 'Older notice history could not be loaded.');
      return;
    }
    setNotifications((current) => {
      const existingIds = new Set(current.map((notice) => notice.id));
      return [...current, ...result.data!.notifications.filter((notice) => !existingIds.has(notice.id))];
    });
    setHistoryOffset((Number.isFinite(result.data.offset) ? result.data.offset : historyOffset) + result.data.notifications.length);
    setHistoryHasMore(result.data.hasMore === true);
    setHistoryTruncated(result.data.truncated === true);
  };

  React.useEffect(() => { void load(); }, [load]);

  const canPublish = Boolean(title.trim() && body.trim()) && !sending && !loading && !loadError;

  const submit = async () => {
    if (!canPublish) return;
    setSending(true);
    setResultMessage('');
    setConfirming(false);
    let result: Awaited<ReturnType<typeof publishPlatformNotification>>;
    try {
      result = await publishPlatformNotification({
        title: title.trim(),
        body: body.trim(),
        targetRole: audience,
        clickUrl: clickUrl.trim() || '/',
        expiresInDays,
      }, profile);
    } catch (err) {
      /**
       * Publishing is a broadcast: the operator MUST know whether it went out.
       * A throw used to freeze "Send" and say nothing.
       */
      setResultTone('error');
      setResultMessage(
        `Publish ka jawab nahi mila: ${userFacingMessage(String((err as Error)?.message || err), 'connection check karein.')} — History refresh se pehle confirm karein ki notice gayi ya nahi, warna dobara bhejne par duplicate ja sakta hai.`,
      );
      return;
    } finally {
      setSending(false);
    }
    if (result.ok && result.data?.notification) {
      const published = result.data.notification;
      const alreadyLoaded = notifications.some((notice) => notice.id === published.id);
      setNotifications((previous) => [published, ...previous.filter((notice) => notice.id !== published.id)]);
      if (!alreadyLoaded) {
        setHistoryOffset((offset) => offset + 1);
        if (notifications.length >= 12) setHistoryHasMore(true);
      }
      setHistoryMoreError('');
      setResultTone('success');
      setResultMessage(MESSAGES.admin.notifications.publishedSuccess(AUDIENCE_LABEL[audience], expiresInDays));
      setTitle('');
      setBody('');
      setClickUrl('');
      return;
    }
    setResultTone('error');
    setResultMessage(displayError(result.message || '', MESSAGES.admin.notifications.sendFailed));
  };

  const retract = async (event: React.FormEvent, notice: PlatformNotification) => {
    event.preventDefault();
    if (retractingId || retractReason.trim().length < 3) return;
    setRetractingId(notice.id);
    setResultMessage('');
    let result: Awaited<ReturnType<typeof retractPlatformNotification>>;
    try {
      result = await retractPlatformNotification({ notificationId: notice.id, reason: retractReason.trim() }, profile);
    } catch (err) {
      setRetractingId('');
      setResultTone('error');
      setResultMessage(
        `Retract ka jawab nahi mila: ${userFacingMessage(String((err as Error)?.message || err), 'connection check karein.')} — History refresh karke status dekhein.`,
      );
      return;
    } finally {
      setRetractingId('');
    }
    if (result.ok && result.data?.notification) {
      setNotifications((previous) => previous.map((item) => item.id === notice.id ? result.data!.notification : item));
      setRetractFor('');
      setRetractReason('');
      setResultTone('success');
      setResultMessage(result.message || 'Notice retracted. Future inbox syncs will stop; an alert already delivered cannot be recalled.');
      return;
    }
    setResultTone('error');
    setResultMessage(displayError(result.message || '', MESSAGES.admin.notifications.retractFailed));
  };

  // Not a non-null assertion: `audience` can come back from a stale persisted
  // value, and `.label` on undefined blanked the whole panel.
  const selectedAudience = AUDIENCES.find((item) => item.id === audience) || AUDIENCES[0];

  return (
    <>
      {isMobileViewport && (
        <MobileShell tone="admin">
          <MobileCard tone="admin" className="space-y-2.5 !border-amber-500/30 text-xs">
            <h2 className="text-sm font-bold sc-adm-ink">Push a platform update</h2>
            <MobileSelect tone="admin" aria-label="Audience" value={audience} onChange={(e) => setAudience(e.target.value as PlatformNotificationAudience)}>
              {AUDIENCES.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
            </MobileSelect>
            <div className="grid grid-cols-2 gap-1.5">
              <MobileSelect tone="admin" aria-label="Expires in" value={String(expiresInDays)} onChange={(e) => setExpiresInDays(Number(e.target.value) as typeof expiresInDays)}>
                {([1, 7, 30] as const).map((days) => <option key={days} value={days}>Live for {days} day{days > 1 ? 's' : ''}</option>)}
              </MobileSelect>
              <MobileInput tone="admin" aria-label="Link, optional" value={clickUrl} onChange={(e) => setClickUrl(e.target.value)} placeholder="Link (optional)" />
            </div>
            <MobileInput tone="admin" aria-label="Notice title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Notice title" />
            <MobileTextArea tone="admin" rows={2} aria-label="Message" value={body} onChange={(e) => setBody(e.target.value)} placeholder="Compose notification body..." />
            {confirming && (
              <div className="space-y-1 rounded-xl border border-amber-500/30 bg-amber-500/10 p-2.5">
                <p className="sc-text-10 font-bold uppercase sc-adm-ink">School-Connect · {selectedAudience.label}</p>
                <p className="font-bold">{title}</p>
                <p className={`whitespace-pre-line ${MOBILE_TONES.admin.muted}`}>{body}</p>
              </div>
            )}
            {(resultMessage || loadError) && <p role="status" className={`sc-text-11 ${resultTone === 'error' || loadError ? 'text-rose-600 dark:text-rose-300' : 'text-emerald-700 dark:text-emerald-300'}`}>{resultMessage || loadError}</p>}
            <div className="flex gap-2">
              <MobileButton tone="admin" variant="ghost" disabled={!title.trim() || !body.trim()} onClick={() => setConfirming(!confirming)} className="!py-2 !text-inherit">{confirming ? 'Edit' : 'Preview'}</MobileButton>
              <MobileButton tone="admin" full disabled={!canPublish} onClick={() => { setResultMessage(''); if (confirming) void submit(); else setConfirming(true); }}>{sending ? 'Sending…' : confirming ? 'Confirm & Send' : 'Send Platform Notification'}</MobileButton>
            </div>
          </MobileCard>
          <MobileCard tone="admin" className="space-y-2 text-xs">
            <h2 className="text-sm font-bold">Notification history ({notifications.length}{historyHasMore ? '+' : ''})</h2>
            {loading && !notifications.length && <p className={`py-3 text-center ${MOBILE_TONES.admin.muted}`}>Loading history…</p>}
            {!loading && notifications.length === 0 && <p className={`py-3 text-center ${MOBILE_TONES.admin.muted}`}>No notifications published yet.</p>}
            {notifications.map((notice) => {
              const active = !notice.retracted_at && Date.parse(notice.expires_at) > Date.now();
              return (
                <div key={notice.id} className={`space-y-2 p-2.5 ${MOBILE_TONES.admin.cardSoft}`}>
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-semibold">{AUDIENCES.find((item) => item.id === notice.target_role)?.label || notice.target_role} <span className={`sc-text-10 font-normal ${MOBILE_TONES.admin.muted}`}>· {formatDate(notice.created_at)}</span></p>
                      <p className="mt-0.5">{notice.title}</p>
                      <p className={`mt-0.5 ${MOBILE_TONES.admin.muted}`}>{notice.body}</p>
                      {notice.retraction_reason && <p className={`mt-0.5 sc-text-10 ${MOBILE_TONES.admin.muted}`}>Reason: {notice.retraction_reason}</p>}
                    </div>
                    {active ? (
                      <MobileButton tone="admin" variant="plain" disabled={Boolean(retractingId)} onClick={() => { setRetractReason(''); setRetractFor(retractFor === notice.id ? '' : notice.id); }} className="!px-1 !py-0 sc-text-10 !text-rose-600 dark:!text-rose-400">Retract</MobileButton>
                    ) : <span className={`shrink-0 sc-text-10 font-semibold ${MOBILE_TONES.admin.muted}`}>{notice.retracted_at ? 'Retracted' : 'Expired'}</span>}
                  </div>
                  {retractFor === notice.id && (
                    <form className="flex gap-1.5" onSubmit={(event) => void retract(event, notice)}>
                      <MobileInput tone="admin" value={retractReason} maxLength={500} onChange={(e) => setRetractReason(e.target.value)} placeholder="Reason (min 3 letters)" aria-label="Retraction reason" />
                      <MobileButton tone="admin" variant="danger" type="submit" disabled={retractReason.trim().length < 3 || Boolean(retractingId)}>{retractingId ? 'Saving…' : 'Confirm'}</MobileButton>
                    </form>
                  )}
                </div>
              );
            })}
            {historyMoreError && <p role="alert" className="sc-text-11 text-rose-600 dark:text-rose-300">{historyMoreError}</p>}
            {historyHasMore && <MobileButton tone="admin" variant="ghost" full onClick={() => void loadMore()} disabled={loadingMore}>{loadingMore ? 'Loading…' : 'Load older'}</MobileButton>}
          </MobileCard>
        </MobileShell>
      )}
      <DesktopShell className="h-full">
    <div className="space-y-5" data-testid="admin-notifications-panel">
      <section className="relative overflow-hidden rounded-3xl border border-amber-300/15 bg-[radial-gradient(ellipse_at_top_right,_var(--tw-gradient-stops))] from-amber-400/10 via-slate-900 to-slate-950 p-5 sm:p-7">
        <div className="relative flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-amber-300/20 bg-amber-300/10 px-3 py-1 text-xs font-bold uppercase tracking-[0.17em] text-amber-200">
              <BellRing className="h-3.5 w-3.5" /> Audience messaging
            </div>
            <h2 className="mt-3 text-2xl font-bold tracking-tight text-slate-100 sm:text-3xl">Push a platform update</h2>
            <p className="mt-2 max-w-xl text-sm leading-6 text-slate-300">
              Sabhi users ya ek specific role ko short announcement bhejein. Audience server par verify hoti hai; delivery ke liye koi user list yahan expose nahi hoti.
            </p>
          </div>
          <Button variant="secondary" size="sm" onClick={() => void load()} loading={loading} disabled={loadingMore || Boolean(retractingId)} aria-label="Refresh notification history">
            <RefreshCw className="h-3.5 w-3.5" />History refresh
          </Button>
        </div>
      </section>

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.1fr)_minmax(300px,0.9fr)]">
        <section className="rounded-2xl border border-slate-800 bg-slate-900/80 p-4 sm:p-5" aria-labelledby="notification-compose-title">
          <div className="flex items-start gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-orange-300/15 bg-orange-300/10 text-orange-200"><Megaphone className="h-5 w-5" /></span>
            <div>
              <h3 id="notification-compose-title" className="text-sm font-bold text-slate-100">Compose notification</h3>
              <p className="mt-1 text-xs text-slate-500">Choose one role or the whole School-Connect community.</p>
            </div>
          </div>

          {loadError && (
            <div className="mt-4 rounded-xl border border-amber-300/20 bg-amber-300/[0.06] p-3 text-xs leading-5 text-amber-100" role="status">
              <p className="font-semibold">The protected notice service could not confirm readiness.</p>
              <p className="mt-1 text-amber-100/75">{loadError} Check Platform Admin authorization, server database connectivity, and the required notification and audit migrations before retrying. No notice was sent.</p>
            </div>
          )}

          <fieldset className="mt-5">
            <legend className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-400">Send to</legend>
            <div className="grid gap-2 sm:grid-cols-2">
              {AUDIENCES.map((item) => (
                <label
                  key={item.id}
                  className={`flex cursor-pointer items-center gap-3 rounded-xl border p-3 transition ${audience === item.id ? item.active : 'border-slate-800 bg-slate-950/50 hover:border-slate-700'}`}
                >
                  <input
                    type="radio"
                    name="notification-audience"
                    value={item.id}
                    checked={audience === item.id}
                    onChange={() => setAudience(item.id)}
                    className="sr-only"
                  />
                  <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-slate-900 ${item.color}`}>{item.icon}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-xs font-semibold text-slate-100">{item.label}</span>
                    <span className="mt-0.5 block text-xs text-slate-500">{item.detail}</span>
                  </span>
                  {audience === item.id && <Check className={`h-4 w-4 shrink-0 ${item.color}`} />}
                </label>
              ))}
            </div>
          </fieldset>

          <div className="mt-5 space-y-3">
            <div>
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <label htmlFor="platform-notification-title" className="text-xs font-semibold text-slate-300">Title</label>
                <span className="text-xs tabular-nums text-slate-600">{title.length}/90</span>
              </div>
              <input
                id="platform-notification-title"
                value={title}
                onChange={(event) => setTitle(event.target.value.slice(0, 90))}
                maxLength={90}
                placeholder="e.g. New practice paper is live"
                className="h-11 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 text-sm text-slate-100 outline-none placeholder:text-slate-600 focus:border-amber-300/50 focus:ring-2 focus:ring-amber-300/10"
              />
            </div>
            <div>
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <label htmlFor="platform-notification-body" className="text-xs font-semibold text-slate-300">Message</label>
                <span className="text-xs tabular-nums text-slate-600">{body.length}/360</span>
              </div>
              <textarea
                id="platform-notification-body"
                value={body}
                onChange={(event) => setBody(event.target.value.slice(0, 360))}
                maxLength={360}
                rows={4}
                placeholder="Write a short update users can act on…"
                className="w-full resize-y rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm leading-6 text-slate-100 outline-none placeholder:text-slate-600 focus:border-amber-300/50 focus:ring-2 focus:ring-amber-300/10"
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_150px]">
              <div>
                <label htmlFor="platform-notification-link" className="mb-1.5 block text-xs font-semibold text-slate-300">Optional in-app link</label>
                <div className="relative">
                  <Link2 className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                  <input
                    id="platform-notification-link"
                    value={clickUrl}
                    onChange={(event) => setClickUrl(event.target.value)}
                    maxLength={240}
                    placeholder="/?view=dashboard"
                    className="h-10 w-full rounded-xl border border-slate-700 bg-slate-950 pl-9 pr-3 text-xs text-slate-100 outline-none placeholder:text-slate-600 focus:border-amber-300/50 focus:ring-2 focus:ring-amber-300/10"
                  />
                </div>
              </div>
              <div>
                <label htmlFor="platform-notification-expiry" className="mb-1.5 block text-xs font-semibold text-slate-300">Keep for</label>
                <select
                  id="platform-notification-expiry"
                  value={expiresInDays}
                  onChange={(event) => setExpiresInDays(Number(event.target.value) as 1 | 7 | 30)}
                  className="h-10 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 text-xs text-slate-100 outline-none focus:border-amber-300/50"
                >
                  <option value={1}>1 day</option>
                  <option value={7}>7 days</option>
                  <option value={30}>30 days</option>
                </select>
              </div>
            </div>
          </div>

          {resultMessage && (
            <div className={`mt-4 rounded-xl border p-3 text-xs leading-5 ${resultTone === 'success' ? 'border-emerald-300/20 bg-emerald-300/[0.06] text-emerald-100' : 'border-rose-300/20 bg-rose-300/[0.06] text-rose-100'}`} role={resultTone === 'success' ? 'status' : 'alert'}>
              {resultMessage}
            </div>
          )}

          {confirming ? (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-300/25 bg-amber-300/[0.06] p-3">
              <p className="text-xs leading-5 text-amber-100">Send this notification to <b>{selectedAudience.label}</b> now?</p>
              <div className="flex gap-2">
                <Button variant="ghost" size="sm" onClick={() => setConfirming(false)}>Cancel</Button>
                <Button variant="primary" size="sm" onClick={() => void submit()} disabled={!canPublish} loading={sending}>
                  <Send className="h-3.5 w-3.5" />Confirm send
                </Button>
              </div>
            </div>
          ) : (
            <Button
              variant="primary"
              size="md"
              onClick={() => { setResultMessage(''); setConfirming(true); }}
              disabled={!canPublish}
              loading={sending}
              className="mt-4 w-full justify-center bg-gradient-to-r from-amber-500 to-orange-500 text-slate-950 hover:from-amber-400 hover:to-orange-400"
            >
              <Send className="h-4 w-4" />Review notification
            </Button>
          )}
        </section>

        <div className="space-y-4">
          <section className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/80" aria-label="Notification preview">
            <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.14em] text-slate-500">Recipient preview</p>
                <p className="mt-1 text-xs font-semibold text-slate-200">{selectedAudience.label}</p>
              </div>
              <span className="grid h-9 w-9 place-items-center rounded-full border border-amber-300/15 bg-amber-300/10 text-amber-200"><BellRing className="h-4 w-4" /></span>
            </div>
            <div className="p-4 sm:p-5">
              <div className="mx-auto max-w-sm rounded-[1.6rem] border border-slate-700 bg-slate-950 p-3 shadow-2xl shadow-black/30">
                <div className="mb-3 flex items-center justify-between px-1">
                  <span className="text-xs font-semibold text-slate-500">NOW</span>
                  <span className="h-1 w-10 rounded-full bg-slate-700" />
                </div>
                <div className="rounded-2xl border border-amber-300/15 bg-gradient-to-br from-amber-300/[0.10] via-slate-900 to-slate-900 p-3.5">
                  <div className="flex items-start gap-2.5">
                    <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-amber-300/10 text-amber-200"><BellRing className="h-4 w-4" /></span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-xs font-bold text-slate-100">School-Connect</p>
                        <span className="text-xs text-slate-500">now</span>
                      </div>
                      <p className="mt-1 break-words text-xs font-semibold text-amber-100">{title.trim() || 'Your notification title'}</p>
                      <p className="mt-1 break-words text-xs leading-5 text-slate-300">{body.trim() || 'Your message will appear here before you send it.'}</p>
                    </div>
                  </div>
                  {clickUrl.trim() && <div className="mt-3 border-t border-slate-700/70 pt-2 text-xs font-semibold text-cyan-300">Open update <ChevronRight className="inline h-3.5 w-3.5" /></div>}
                </div>
              </div>
              <p className="mt-4 flex items-start gap-2 text-xs leading-5 text-slate-500">
                <Clock3 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-300" />
                Open sessions check for new notices about once a minute. Browser alerts also appear when the user has already allowed notifications; fully closed-app push needs separate VAPID subscription setup.
              </p>
            </div>
          </section>

          <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4" aria-labelledby="notification-history-title">
            <div className="mb-3 flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-bold uppercase tracking-wide text-slate-500">Recent sends</p>
                <h3 id="notification-history-title" className="mt-1 text-sm font-bold text-slate-100">Notification history</h3>
              </div>
              <span className="rounded-lg border border-slate-800 bg-slate-950 px-2 py-1 text-xs tabular-nums text-slate-500">{notifications.length}</span>
            </div>
            {loading ? (
              <div className="space-y-2">{[0, 1].map((item) => <div key={item} className="h-14 animate-pulse rounded-xl bg-slate-800/80" />)}</div>
            ) : loadError ? (
              <p className="rounded-xl border border-slate-800 bg-slate-950/50 p-3 text-xs leading-5 text-slate-500">The protected history request failed; saved notices are not represented as an empty history.</p>
            ) : notifications.length ? (
              <>
              <div className="space-y-2">
                {notifications.map((notice) => {
                  const active = !notice.retracted_at && Date.parse(notice.expires_at) > Date.now();
                  const stateLabel = notice.retracted_at ? 'Retracted' : active ? 'Active' : 'Expired';
                  return (
                    <article key={notice.id} className="rounded-xl border border-slate-800 bg-slate-950/55 p-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="inline-flex min-w-0 items-center gap-1.5 text-xs font-semibold text-amber-200"><Users className="h-3.5 w-3.5 shrink-0" /><span className="truncate">{AUDIENCE_LABEL[notice.target_role]}</span></span>
                        <div className="flex items-center gap-2"><span className={`rounded-full border px-2 py-0.5 text-xs font-bold uppercase tracking-wide ${notice.retracted_at ? 'border-rose-400/20 bg-rose-400/10 text-rose-100' : active ? 'border-emerald-400/20 bg-emerald-400/10 text-emerald-100' : 'border-slate-700 bg-slate-800/60 text-slate-400'}`}>{stateLabel}</span><span className="shrink-0 text-xs text-slate-600">{formatDate(notice.created_at)}</span></div>
                      </div>
                      <p className="mt-2 truncate text-xs font-semibold text-slate-200" title={notice.title}>{notice.title}</p>
                      <p className="mt-1 line-clamp-2 text-xs leading-4 text-slate-500">{notice.body}</p>
                      <p className="mt-2 text-xs text-slate-600">{notice.retracted_at ? `Retracted ${formatDate(notice.retracted_at)}` : `Expires ${formatDate(notice.expires_at)}`}{notice.retracted_by_email ? ` · by ${notice.retracted_by_email}` : ''}</p>
                      {notice.retracted_at && notice.retraction_reason && <p className="mt-2 rounded-lg border border-rose-400/10 bg-rose-400/[0.04] p-2 text-xs leading-4 text-rose-100/80"><b>Retraction reason:</b> {notice.retraction_reason}</p>}
                      {active && (retractFor === notice.id ? (
                        <form onSubmit={(event) => void retract(event, notice)} className="mt-3 space-y-2 rounded-xl border border-slate-800 bg-slate-900/70 p-3">
                          <label className="block text-xs font-semibold text-slate-300" htmlFor={`notice-retraction-reason-${notice.id}`}>Why retract “{notice.title}”?
                            <textarea id={`notice-retraction-reason-${notice.id}`} value={retractReason} onChange={(event) => setRetractReason(event.target.value)} minLength={3} maxLength={500} rows={2} required placeholder="Enter a reason (3–500 characters)." className="mt-2 w-full resize-y rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs leading-5 text-slate-100 outline-none placeholder:text-slate-600 focus:border-rose-300/40" />
                          </label>
                          <p className="flex items-start gap-1.5 text-xs leading-4 text-amber-100/70"><AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />Future inbox syncs stop; notifications already delivered cannot be recalled.</p>
                          <div className="flex justify-end gap-2"><Button type="button" variant="ghost" size="sm" onClick={() => { setRetractFor(''); setRetractReason(''); }} disabled={Boolean(retractingId)}>Cancel</Button><Button type="submit" variant="danger" size="sm" disabled={retractReason.trim().length < 3 || Boolean(retractingId)} loading={retractingId === notice.id}><EyeOff className="h-3.5 w-3.5" />Confirm retract</Button></div>
                        </form>
                      ) : (
                        <Button variant="ghost" size="sm" onClick={() => { setRetractFor(notice.id); setRetractReason(''); }} disabled={Boolean(retractingId)} className="mt-2 text-rose-200"><EyeOff className="h-3.5 w-3.5" />Retract notice</Button>
                      ))}
                    </article>
                  );
                })}
              </div>
              {historyMoreError && <p role="alert" className="mt-3 rounded-lg border border-rose-400/20 bg-rose-400/[0.06] p-2.5 text-xs leading-4 text-rose-100">{historyMoreError}</p>}
              {historyHasMore && <div className="mt-3 flex justify-center"><Button variant="secondary" size="sm" onClick={() => void loadMore()} loading={loadingMore} disabled={loading || loadingMore || Boolean(retractingId)}><ChevronRight className="h-3.5 w-3.5" />Load older notices</Button></div>}
              <p className="mt-3 text-center text-xs text-slate-600">{notifications.length} saved notice{notifications.length === 1 ? '' : 's'} loaded{historyHasMore ? ' · older notices available' : ''}{historyTruncated ? ' · 5,000-row cap reached; older notices may exist' : ''}</p>
              </>
            ) : (
              <div className="rounded-xl border border-dashed border-slate-800 p-5 text-center">
                <Megaphone className="mx-auto h-5 w-5 text-slate-600" />
                <p className="mt-2 text-xs font-semibold text-slate-300">No notifications sent yet</p>
                <p className="mt-1 text-xs leading-4 text-slate-600">Your role-targeted announcements will be listed here.</p>
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
      </DesktopShell>
    </>
  );
};
