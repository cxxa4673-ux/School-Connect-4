import React, { useEffect, useMemo, useRef, useState } from 'react';
import { formatAppDate } from '../../lib/appDate';
import { Check, Clock3, RefreshCw, ShieldCheck, UserRound, X } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { InstitutionLinkRequest } from '../../types';
import { EmptyState, InstitutionPageHead, Panel, RosterAvatar } from './InstitutionUi';

/**
 * Students asking to join the campus — the Registrar skin.
 *
 * This screen replaces the two panels the dashboard used to embed
 * (`AffiliationPanel`'s admin branch and the server `JoinRequestsPanel`). Both
 * are dark Tailwind, and both render the same job; the console now owns the
 * markup, keeps the consent contract exactly as it was, and shows the server
 * inbox only where a server exists.
 *
 * The contract that must not drift:
 *
 *   • a request is only a REQUEST — nothing is enrolled until the office
 *     approves it, and the student's own account is the one that accepts an
 *     invitation;
 *   • the preview shows identity and fit only (name, class, exam, city,
 *     member-since, masked email, the student's own note). Phone, scores,
 *     chats and the syllabus are private until approval;
 *   • approving with no batch chosen leaves the student on the roster
 *     unassigned rather than inventing a batch.
 */
const InstitutionAffiliationPanel: React.FC<{ embedded?: boolean }> = ({ embedded = false }) => {
  const {
    institution,
    currentUser,
    approveStudentJoinRequest,
    rejectStudentJoinRequest,
    withdrawInstitutionInvite,
    refreshInstitutionLinks,
  } = useApp();

  const canDecide = currentUser.role === 'institution_admin';
  const [selected, setSelected] = useState<InstitutionLinkRequest | null>(null);
  const [batch, setBatch] = useState('');
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);

  const requests = useMemo(
    () => (institution.joinRequests || []).filter((request) => (request.status || 'pending') === 'pending'),
    [institution.joinRequests],
  );
  const invites = useMemo(
    () => (institution.pendingInvites || []).filter((invite) => (invite.status || 'pending') === 'pending'),
    [institution.pendingInvites],
  );

  /** Batches that fit the request, offered first in the approval picker. */
  const matching = useMemo(() => {
    if (!selected) return [];
    return (institution.batches || []).filter(
      (row) =>
        (selected.studentTargetExam && row.targetExam === selected.studentTargetExam) ||
        (selected.studentClass && row.standardClass === selected.studentClass),
    );
  }, [institution.batches, selected]);

  // Escape closes the preview, the way a modal should.
  useEffect(() => {
    if (!selected) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setSelected(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selected]);

  /**
   * Keep the inbox fresh without a manual reload: on mount, on focus, and on a
   * slow poll. `refreshInstitutionLinks` changes the profile objects it reads,
   * so it must never appear in the effect's dependencies — that would loop.
   */
  const latestRefresh = useRef(refreshInstitutionLinks);
  latestRefresh.current = refreshInstitutionLinks;

  useEffect(() => {
    const refresh = () => {
      void latestRefresh.current().catch(() => {});
    };
    refresh();
    const timer = window.setInterval(refresh, 30000);
    window.addEventListener('focus', refresh);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', refresh);
    };
  }, [currentUser.id]);

  const run = async (task: () => Promise<{ ok: boolean; message: string }>, doneText: string) => {
    if (busy) return;
    setBusy(true);
    try {
      const result = await task();
      setNote({ ok: result.ok, text: result.ok ? doneText : result.message });
      if (result.ok) setSelected(null);
    } catch {
      setNote({ ok: false, text: 'Could not save. Please retry.' });
    } finally {
      setBusy(false);
    }
  };

  const approve = () =>
    selected
      ? run(
          () => approveStudentJoinRequest(selected.id, batch || undefined),
          `${selected.studentName || 'The student'} is on the campus roster.`,
        )
      : Promise.resolve();

  const reject = () =>
    selected
      ? run(() => rejectStudentJoinRequest(selected.id), `${selected.studentName || 'The request'} was declined.`)
      : Promise.resolve();

  return (
    <div className="inst-stack">
      {embedded ? null : (
      <InstitutionPageHead
        eyebrow="Campus · School office"
        title="Join requests"
        sub={
          requests.length
            ? `${requests.length} waiting for a decision · ${invites.length} invitation${invites.length === 1 ? '' : 's'} out.`
            : 'Nobody is waiting. New requests appear here as students ask.'
        }
        actions={
          <button
            type="button"
            className="btn btn-outline-secondary"
            disabled={busy}
            onClick={() => void refreshInstitutionLinks()}
          >
            <RefreshCw size={15} aria-hidden="true" />
            <span>Refresh status</span>
          </button>
        }
      />
      )}

      {note ? (
        <div className={`notice ${note.ok ? 'notice-ok' : 'notice-bad'}`} role="status">
          {note.text}
        </div>
      ) : null}

      <div className="inst-split" style={{ alignItems: 'start' }}>
        <Panel
          title="Waiting for a decision"
          id="inst-join-requests-title"
          sub="Approving links the student's account to this campus and adds them to the roster."
        >
          {requests.length === 0 ? (
            <EmptyState
              icon={UserRound}
              title="No pending requests"
              text="A student asks from their own profile — they enter your SC-INS code, you see only what they chose to share."
            />
          ) : (
            <ul className="inst-stack" style={{ gap: 10 }}>
              {requests.map((request) => (
                <li key={request.id} className="inst-request-row">
                  <RosterAvatar name={request.studentName || 'Student'} src={request.studentAvatar} />
                  <div className="inst-request-who">
                    <span className="person-name">{request.studentName || 'Student'}</span>
                    <span className="person-meta">
                      {[request.studentSchoolConnectId, request.studentClass, request.studentTargetExam]
                        .filter(Boolean)
                        .join(' · ') || 'No class or exam shared'}
                    </span>
                    {request.studentNote ? (
                      <span className="inst-request-note">&ldquo;{request.studentNote}&rdquo;</span>
                    ) : null}
                  </div>
                  <button
                    type="button"
                    className="btn btn-sm btn-outline-secondary"
                    onClick={() => {
                      setSelected(request);
                      setBatch('');
                      setNote(null);
                    }}
                  >
                    <span>View Profile</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <div className="inst-stack">
          <Panel
            title="Invitations out"
            id="inst-join-invites-title"
            sub="Sent from the roster; the student still has to accept."
          >
            {invites.length === 0 ? (
              <EmptyState
                icon={Clock3}
                title="No invitations pending"
                text="Enrol a student from the roster and the invite appears here until they accept it."
              />
            ) : (
              <ul className="inst-stack" style={{ gap: 10 }}>
                {invites.map((invite) => (
                  <li key={invite.id} className="inst-request-row">
                    <span className="inst-empty-icon" style={{ width: 36, height: 36 }}>
                      <Clock3 size={16} aria-hidden="true" />
                    </span>
                    <div className="inst-request-who">
                      <span className="person-name">
                        {invite.studentName || invite.studentSchoolConnectId || 'Student'}
                      </span>
                      <span className="person-meta">
                        Waiting for them to accept{invite.batchName ? ` · ${invite.batchName}` : ''}
                      </span>
                    </div>
                    {canDecide ? (
                      <button
                        type="button"
                        className="btn btn-sm btn-outline-secondary"
                        disabled={busy}
                        onClick={() =>
                          void run(
                            () => withdrawInstitutionInvite(invite.id),
                            'Invitation withdrawn.',
                          )
                        }
                      >
                        Withdraw
                      </button>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          {embedded ? null : (
          <Panel title="What the student shares" id="inst-join-privacy-title">
            <ul className="inst-stack" style={{ gap: 8 }}>
              <li className="person-meta">Name, School-Connect ID, class and target exam</li>
              <li className="person-meta">City, member-since date and a masked email</li>
              <li className="person-meta">Their own note, if they wrote one</li>
              <li className="person-meta inst-muted-strong">
                Phone, scores, chats and syllabus stay private until approval.
              </li>
            </ul>
          </Panel>
          )}
        </div>
      </div>

      {selected ? (
        <div className="modal-backdrop fade show" aria-hidden="true" />
      ) : null}
      {selected ? (
        <div
          className="modal fade show"
          style={{ display: 'block' }}
          role="dialog"
          aria-modal="true"
          aria-label="Student profile preview"
        >
          <div className="modal-dialog modal-dialog-centered modal-dialog-scrollable">
            <div className="modal-content">
              <div className="modal-header">
                <div>
                  <p className="eyebrow">{selected.studentSchoolConnectId || 'Join request'}</p>
                  <h2 className="modal-title" id="inst-join-preview-title">
                    {selected.studentName || 'Student'}
                  </h2>
                  <p className="panel-sub">
                    {[selected.studentClass, selected.studentTargetExam].filter(Boolean).join(' · ') ||
                      'No class or exam shared'}
                  </p>
                </div>
                <button
                  type="button"
                  className="icon-btn"
                  onClick={() => setSelected(null)}
                  aria-label="Close student profile preview"
                >
                  <X aria-hidden="true" />
                </button>
              </div>

              <div className="modal-body">
                <div className="inst-stack" style={{ gap: 14 }}>
                  <div className="inst-chip-row">
                    {[selected.studentClass, selected.studentTargetExam, selected.studentAttemptStatus, selected.studentAttemptYear]
                      .filter(Boolean)
                      .map((value) => (
                        <span key={String(value)} className="inst-tag-soft">
                          {value}
                        </span>
                      ))}
                  </div>

                  <dl className="inst-fact-list">
                    {selected.studentCity ? (
                      <div>
                        <dt>City</dt>
                        <dd>{selected.studentCity}</dd>
                      </div>
                    ) : null}
                    {selected.studentMemberSince ? (
                      <div>
                        <dt>Member since</dt>
                        <dd>{formatAppDate(selected.studentMemberSince)}</dd>
                      </div>
                    ) : null}
                    {selected.studentMaskedEmail ? (
                      <div>
                        <dt>Email</dt>
                        <dd>{selected.studentMaskedEmail}</dd>
                      </div>
                    ) : null}
                    <div>
                      <dt>Fit</dt>
                      <dd>
                        {matching.length
                          ? `Matching batch${matching.length === 1 ? '' : 'es'}: ${matching
                              .map((row) => row.name)
                              .join(', ')}`
                          : 'No matching batch yet'}
                      </dd>
                    </div>
                  </dl>

                  {selected.studentNote ? (
                    <blockquote className="inst-quote">&ldquo;{selected.studentNote}&rdquo;</blockquote>
                  ) : null}

                  <p className="panel-sub" style={{ margin: 0 }}>
                    Scores, chats and syllabus are private before approval.
                  </p>

                  <div>
                    <label className="form-label" htmlFor="inst-join-batch">
                      Assign batch on approval
                    </label>
                    <select
                      id="inst-join-batch"
                      className="form-select"
                      aria-label="Assign batch on approval"
                      value={batch}
                      onChange={(event) => setBatch(event.target.value)}
                      disabled={busy}
                    >
                      <option value="">No batch yet</option>
                      {(institution.batches || []).map((row) => (
                        <option key={String(row.id)} value={String(row.id)}>
                          {row.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              <div className="modal-footer">
                <button
                  type="button"
                  className="btn btn-outline-secondary"
                  onClick={() => setSelected(null)}
                  disabled={busy}
                >
                  Close
                </button>
                <button type="button" className="btn btn-outline-danger" onClick={() => void reject()} disabled={busy}>
                  <X size={15} aria-hidden="true" />
                  <span>Reject</span>
                </button>
                <button type="button" className="btn btn-primary" onClick={() => void approve()} disabled={busy}>
                  <Check size={15} aria-hidden="true" />
                  <span>{busy ? 'Saving…' : 'Approve'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : null}

      {embedded ? null : (
        <p className="panel-sub inst-verified-line">
          <ShieldCheck size={14} aria-hidden="true" />
          Approving stamps the student&rsquo;s own profile and this campus roster in one step — the two cannot disagree.
        </p>
      )}
    </div>
  );
};

export default InstitutionAffiliationPanel;
