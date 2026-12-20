import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useIsMobileViewport } from '../mobile/useIsMobileViewport';
import { MobileShell, DesktopShell, MobileCard, MobileRowCard, MobileButton, MobileBadge, MobileSectionTitle, MOBILE_TONES } from '../mobile/MobileLayout';
import { formatAppDate } from '../../lib/appDate';
import { Check, Clock3, Inbox, RefreshCw, UserRound, X } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { fetchIncomingJoinRequests, respondJoinRequest } from '../../services/discoveryService';
import type { InstitutionJoinRequest } from '../../types';
import { EmptyState, Panel } from './InstitutionUi';

/**
 * The hosted inbox — requests that arrived from a campus's PUBLIC profile.
 *
 * This is a different door from the SC-INS join request flow, not a
 * replacement: the request row lives on the student's profile and RLS keeps it
 * owner-only, so it can only be read through the service-role endpoint. That
 * means it has its own data source (`discoveryService`), its own approval
 * (`respondJoinRequest`) and its own history — approving here enrols the
 * student on the server exactly as the ID-based flow does.
 *
 * It is rendered only for a Supabase deployment (`getStorageMode()`), because
 * in local mode the endpoint does not exist and an empty "loading" card next to
 * real local requests is worse than not showing it.
 */
const InstitutionServerInbox: React.FC = () => {
  const { currentUser } = useApp();
  const [requests, setRequests] = useState<InstitutionJoinRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState('');
  const [flash, setFlash] = useState<{ ok: boolean; text: string } | null>(null);
  const isMobileViewport = useIsMobileViewport();
  const flashTimer = useRef<number | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetchIncomingJoinRequests({
        id: currentUser.id,
        email: currentUser.email,
        role: currentUser.role,
      });
      if (res.ok && res.data) setRequests(res.data.requests);
      else setError(res.message || 'Requests load nahi hui.');
    } catch {
      setError('Requests load nahi hui — server se connection nahi bana.');
    } finally {
      setLoading(false);
    }
  }, [currentUser.id, currentUser.email, currentUser.role]);

  useEffect(() => {
    void load();
  }, [load]);

  const respond = async (request: InstitutionJoinRequest, accept: boolean) => {
    setBusyId(request.id);
    setFlash(null);
    const res = await respondJoinRequest(request.id, accept, {
      id: currentUser.id,
      email: currentUser.email,
      role: currentUser.role,
    });
    setBusyId('');
    if (res.ok) {
      setFlash(
        accept
          ? { ok: true, text: `${request.studentName} enrol ho gaya — Enrolled Students me batch de sakte hain.` }
          : { ok: true, text: `${request.studentName} ki request reject kar di gayi.` },
      );
      void load();
    } else {
      setFlash({ ok: false, text: res.message || 'Action fail hua.' });
    }
    // Re-armed, not stacked: accepting two requests quickly used to have the
    // first banner's timer clear the second banner almost immediately.
    if (flashTimer.current !== null) window.clearTimeout(flashTimer.current);
    flashTimer.current = window.setTimeout(() => setFlash(null), 6000) as unknown as number;
  };

  const pending = requests.filter((r) => r.status === 'pending');
  const answered = requests.filter((r) => r.status !== 'pending');

  const row = (request: InstitutionJoinRequest, pendingRow: boolean) => (
    <li key={request.id} className="inst-request-row">
      <span className="inst-empty-icon" style={{ width: 36, height: 36 }}>
        <UserRound size={16} aria-hidden="true" />
      </span>
      <div className="inst-request-who">
        <span className="person-name">
          {request.studentName}
          <span className="person-meta" style={{ display: 'inline', marginLeft: 8 }}>
            {request.studentScId}
          </span>
        </span>
        <span className="person-meta">
          {[request.standardClass, request.targetExam].filter(Boolean).join(' · ') || 'class/exam nahi bataya'}
          {request.createdAt ? ` · ${formatAppDate(request.createdAt)}` : ''}
          {request.studentRole ? ` · ${request.studentRole}` : ''}
        </span>
        {request.message ? <span className="inst-request-note">&ldquo;{request.message}&rdquo;</span> : null}
      </div>
      {pendingRow ? (
        <div className="row-actions">
          <button
            type="button"
            className="btn btn-sm btn-primary"
            onClick={() => void respond(request, true)}
            disabled={busyId === request.id}
            aria-label={`Approve the join request from ${request.studentName || request.studentId}`}
          >
            <Check size={14} aria-hidden="true" />
            <span>Approve</span>
          </button>
          <button
            type="button"
            className="btn btn-sm btn-outline-danger"
            onClick={() => void respond(request, false)}
            disabled={busyId === request.id}
            aria-label={`Reject the join request from ${request.studentName || request.studentId}`}
          >
            <X size={14} aria-hidden="true" />
            <span>Reject</span>
          </button>
        </div>
      ) : (
        <span className={request.status === 'approved' ? 'badge badge-good' : 'badge badge-bad'}>
          {request.status === 'approved' ? 'APPROVED' : 'REJECTED'}
        </span>
      )}
    </li>
  );

  return (<>
    {isMobileViewport && (
      <MobileShell tone="institution">
        <div className="flex items-center justify-between gap-2">
          <MobileSectionTitle tone="institution">Server inbox</MobileSectionTitle>
          <MobileButton tone="institution" variant="ghost" onClick={() => void load()}>Refresh</MobileButton>
        </div>
        {flash && <p className={`sc-text-11 ${flash.ok ? 'text-emerald-500' : 'text-rose-500'}`} role="status">{flash.text}</p>}
        {loading && <p className="sc-text-11">Loading join requests…</p>}
        {error && <p className="sc-text-11 text-rose-500" role="alert">{error}</p>}
        {!loading && !error && requests.length === 0 && <p className="sc-text-11">Public profile par abhi koi join request nahi aayi.</p>}
        {requests.map((request) => (
          <MobileRowCard key={request.id} tone="institution" title={request.studentName || request.studentId} sub={[request.standardClass, request.targetExam].filter(Boolean).join(' · ') || 'class/exam nahi bataya'} right={
            <span className="flex gap-1">
              <MobileButton tone="institution" variant="solid" onClick={() => void respond(request, true)} disabled={busyId === request.id}>Approve</MobileButton>
              <MobileButton tone="institution" variant="ghost" onClick={() => void respond(request, false)} disabled={busyId === request.id}>Decline</MobileButton>
            </span>
          }>
            <p className={`sc-text-10 ${MOBILE_TONES.institution.muted}`}>{request.studentScId || ''}{request.createdAt ? ` · ${formatAppDate(request.createdAt)}` : ''}{request.studentRole ? ` · ${request.studentRole}` : ''}</p>
            {request.message ? <p className="sc-text-10">{request.message}</p> : null}
          </MobileRowCard>
        ))}
      </MobileShell>
    )}
    <DesktopShell className="h-full">
    <Panel
      title="Server inbox"
      id="inst-join-server-title"
      sub="Public profile par 'Join Request' dabane wale students/parents yahan dikhte hain. ID wala enrol flow isi ke saath chalta hai."
      tools={
        <button
          type="button"
          className="btn btn-sm btn-outline-secondary"
          onClick={() => void load()}
          aria-label="Refresh the join requests"
        >
          <RefreshCw size={14} aria-hidden="true" className={loading ? 'spin' : undefined} />
          <span>Refresh</span>
        </button>
      }
    >
      {flash ? (
        <div className={`notice ${flash.ok ? 'notice-ok' : 'notice-bad'}`} role="status" style={{ marginBottom: 12 }}>
          {flash.text}
        </div>
      ) : null}
      {error ? (
        <div className="notice notice-warn" role="alert" style={{ marginBottom: 12 }}>
          {error}
        </div>
      ) : null}

      {loading ? (
        <div className="inst-stack" style={{ gap: 8 }} aria-busy="true" aria-live="polite">
          <span className="inst-skeleton" style={{ height: 56 }} />
          <span className="inst-skeleton" style={{ height: 56 }} />
          <span className="visually-hidden">Loading join requests</span>
        </div>
      ) : error ? null : requests.length === 0 ? (
        <EmptyState
          icon={Inbox}
          title="Abhi koi join request nahi"
          text="Public profile live hone ke baad students yahan request bhej payenge."
        />
      ) : (
        <div className="inst-stack" style={{ gap: 14 }}>
          <div>
            <h3 className="panel-sub" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, marginBottom: 8 }}>
              <Clock3 size={14} aria-hidden="true" />
              Pending ({pending.length})
            </h3>
            {pending.length === 0 ? (
              <p className="panel-sub" style={{ margin: 0 }}>
                — koi pending nahi
              </p>
            ) : (
              <ul className="inst-stack" style={{ gap: 8, listStyle: 'none', margin: 0, padding: 0 }}>
                {pending.map((request) => row(request, true))}
              </ul>
            )}
          </div>

          {answered.length > 0 ? (
            <div>
              <h3 className="panel-sub" style={{ marginBottom: 8 }}>
                Answered ({answered.length})
              </h3>
              <ul className="inst-stack" style={{ gap: 8, listStyle: 'none', margin: 0, padding: 0 }}>
                {answered.map((request) => row(request, false))}
              </ul>
            </div>
          ) : null}
        </div>
      )}
    </Panel>
    </DesktopShell>
  </>);
};

export default InstitutionServerInbox;
