import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useIsMobileViewport } from '../mobile/useIsMobileViewport';
import { MobileShell, DesktopShell, MobileCard, MobileRowCard, MobileButton, MobileBadge, MobileSelect, MobileSectionTitle, MOBILE_TONES } from '../mobile/MobileLayout';
import { CalendarDays, Check, Clock3, Mail, MapPin, RefreshCw, ShieldCheck, UserRound, X } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { InstitutionLinkRequest } from '../../types';
import { isDemoUser } from '../../lib/userScope';
import { formatAppDate } from '../../lib/appDate';
import { Button } from '../ui/Button';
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
/**
 * A request stamp in the app's own timezone. `new Date(...).toLocaleDateString`
 * rendered "Invalid Date" for an unparseable value and used the *browser's* zone
 * for a real one, so the same request read differently on two devices.
 */
const formatRequestDate = (value?: string): string =>
  value ? formatAppDate(value, '') : '';

const InstitutionAffiliationPanel: React.FC<{ embedded?: boolean }> = ({ embedded = false }) => {
  const {
    institution,
    currentUser,
    approveStudentJoinRequest,
    rejectStudentJoinRequest,
    withdrawInstitutionInvite,
    refreshInstitutionLinks,
    setCurrentView,
  } = useApp();

  const canDecide = currentUser.role === 'institution_admin';
  const demo = isDemoUser(currentUser);
  const [selected, setSelected] = useState<InstitutionLinkRequest | null>(null);
  const [batch, setBatch] = useState('');
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);
  const isMobileViewport = useIsMobileViewport();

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
    const wantedClass = String(selected.studentClass || '').trim().toLowerCase();
    const normalizeExam = (value: string) => value
      .trim()
      .toLowerCase()
      .replace(/\bjee\s+(?:main|advanced)\b/g, 'jee')
      .replace(/\bneet\s+ug\b/g, 'neet')
      .replace(/\s+/g, ' ');
    const wantedExam = normalizeExam(String(selected.studentTargetExam || ''));
    if (!wantedClass && !wantedExam) return [];
    return (institution.batches || []).filter((row) => {
      const classMatches = !wantedClass || String(row.standardClass || '').trim().toLowerCase() === wantedClass;
      // Batch labels may combine boards and entrance exams, e.g. "CBSE · JEE",
      // while a student profile says "JEE Main". Compare normalized targets
      // independently so the exam suggestion still finds the right section.
      const batchExams = String(row.targetExam || '').split(/[·,/|&+]/).map(normalizeExam).filter(Boolean);
      const examMatches = !wantedExam || batchExams.includes(wantedExam);
      return classMatches && examMatches;
    });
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

  return (<>
    {isMobileViewport && (
      <MobileShell tone="institution">
        {embedded && <MobileSectionTitle>Join requests</MobileSectionTitle>}
        {note && <p className={`sc-text-11 ${note.ok ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`} role="status">{note.text}</p>}
        {requests.length === 0 && <MobileCard><p className={`text-center text-xs ${MOBILE_TONES.institution.muted}`}>No join request is waiting.</p></MobileCard>}
        {requests.map((request) => { const open = selected?.id === request.id; return (
          <MobileCard key={request.id} className="space-y-2.5">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0"><h2 className="truncate text-sm font-bold">{request.studentName || 'Student'}</h2><p className={`sc-text-10 ${MOBILE_TONES.institution.muted}`}><span className="font-mono">{request.studentSchoolConnectId}</span> · Requesting as <strong className={MOBILE_TONES.institution.accent}>{['Student', request.studentClass, request.studentTargetExam].filter(Boolean).join(' · ')}</strong></p></div>
              <span className="shrink-0 rounded-lg bg-amber-500/15 px-2 py-0.5 sc-text-10 font-bold text-amber-700 dark:text-amber-400">Pending</span>
            </div>
            {request.studentNote && <p className={`sc-text-11 ${MOBILE_TONES.institution.muted}`}>&ldquo;{request.studentNote}&rdquo;</p>}
            {open && <MobileSelect value={batch} onChange={(e) => setBatch(e.target.value)} aria-label="Batch"><option value="">No batch</option>{(institution.batches || []).map((b) => <option key={b.id || b.name} value={b.id || b.name}>{b.name}{matching.some((m) => m.id === b.id) ? ' (matches)' : ''}</option>)}</MobileSelect>}
            <div className="flex gap-1.5">
              <MobileButton variant="ghost" className="!py-2" aria-expanded={open} onClick={() => setSelected(open ? null : request)}>{open ? 'Close' : 'Review'}</MobileButton>
              <MobileButton className="flex-1 !py-2" disabled={busy} onClick={() => { if (open) void approve(); else setSelected(request); }}>{open ? '✓ Approve & Enrol' : 'Choose Batch & Enrol'}</MobileButton>
              <MobileButton variant="danger" className="!bg-transparent !py-2" ariaLabel={`Reject ${request.studentName || 'request'}`} disabled={busy} onClick={() => void run(() => rejectStudentJoinRequest(request.id), `${request.studentName || 'The request'} was declined.`)}>Reject</MobileButton>
            </div>
          </MobileCard>
        ); })}
      </MobileShell>
    )}
    <DesktopShell className="h-full">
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
                <li key={request.id} className="inst-request-row inst-join-request-row">
                  <RosterAvatar name={request.studentName || 'Student'} src={request.studentAvatar} />
                  <div className="inst-request-who">
                    <span className="person-name">{request.studentName || 'Student'}</span>
                    <span className="person-meta">
                      {[request.studentSchoolConnectId, request.studentClass, request.studentTargetExam]
                        .filter(Boolean)
                        .join(' · ') || 'No class or exam shared'}
                    </span>
                    {request.studentCity || request.requestedAt ? (
                      <span className="person-meta">
                        {[request.studentCity, formatRequestDate(request.requestedAt) ? `Requested ${formatRequestDate(request.requestedAt)}` : '']
                          .filter(Boolean)
                          .join(' · ')}
                      </span>
                    ) : null}
                    {request.studentNote ? (
                      <span className="inst-request-note">&ldquo;{request.studentNote}&rdquo;</span>
                    ) : null}
                  </div>
                  <button
                    type="button"
                    className="btn btn-sm btn-outline-secondary inst-join-view-button"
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
                text={
                  demo
                    ? "This demo has no outgoing invitations. Its sample roster entries aren't login accounts that can accept one; on a live school account, invites to registered students appear here until accepted."
                    : "A blank list is normal until the office sends an invite. Choose a registered student's School-Connect ID from Students; the invite stays here until they accept it."
                }
                action={
                  canDecide ? (
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => setCurrentView('institution-students')}
                    >
                      Open Students
                    </Button>
                  ) : null
                }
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
            <Panel title="How approval works" id="inst-join-privacy-title">
              <ol className="inst-join-steps">
                <li>
                  <span className="inst-join-step-number">1</span>
                  <span><strong>Review fit</strong><small>Check the student's class, target exam, city and note.</small></span>
                </li>
                <li>
                  <span className="inst-join-step-number">2</span>
                  <span><strong>Choose a batch</strong><small>Optional now; no batch keeps the student unassigned.</small></span>
                </li>
                <li>
                  <span className="inst-join-step-number">3</span>
                  <span><strong>Approve or reject</strong><small>Approval links the account and adds them to the roster.</small></span>
                </li>
              </ol>
              <p className="inst-join-privacy-note">
                Phone, marks, chats and syllabus remain private until approval.
              </p>
            </Panel>
          )}
        </div>
      </div>

      {selected ? (
        <div className="modal-backdrop fade show" aria-hidden="true" />
      ) : null}
      {selected ? (
        <div
          className="modal fade show inst-join-preview-modal"
          style={{ display: 'block' }}
          role="dialog"
          aria-modal="true"
          aria-label="Student profile preview"
        >
          <div className="modal-dialog modal-xl modal-dialog-centered modal-dialog-scrollable inst-join-preview-dialog">
            <div className="modal-content">
              <div className="modal-header inst-join-preview-header">
                <RosterAvatar name={selected.studentName || 'Student'} src={selected.studentAvatar} size={82} />
                <div className="inst-join-preview-heading">
                  <p className="eyebrow">Student join request · {selected.studentSchoolConnectId || 'ID not shared'}</p>
                  <h2 className="modal-title" id="inst-join-preview-title">
                    {selected.studentName || 'Student'}
                  </h2>
                  <div className="inst-chip-row">
                    {[selected.studentClass, selected.studentTargetExam]
                      .filter(Boolean)
                      .map((value) => (
                        <span key={String(value)} className="inst-tag-soft">
                          {value}
                        </span>
                      ))}
                  </div>
                </div>
                <div className="inst-join-preview-status">
                  <span className="status status-warning">Waiting for decision</span>
                  {formatRequestDate(selected.requestedAt) ? (
                    <span className="person-meta">
                      <CalendarDays size={14} aria-hidden="true" />
                      Requested {formatRequestDate(selected.requestedAt)}
                    </span>
                  ) : null}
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

              <div className="modal-body inst-join-preview-body">
                <div className="inst-join-preview-layout">
                  <div className="inst-stack">
                    <Panel title="Student details" id="inst-join-student-details-title">
                      <dl className="inst-join-facts">
                        <div>
                          <dt>Class</dt>
                          <dd>{selected.studentClass || 'Not shared'}</dd>
                        </div>
                        <div>
                          <dt>Target exam</dt>
                          <dd>{selected.studentTargetExam || 'Not shared'}</dd>
                        </div>
                        <div>
                          <dt><MapPin size={14} aria-hidden="true" />City</dt>
                          <dd>{selected.studentCity || 'Not shared'}</dd>
                        </div>
                        <div>
                          <dt><CalendarDays size={14} aria-hidden="true" />Member since</dt>
                          <dd>{formatRequestDate(selected.studentMemberSince) || 'Not shared'}</dd>
                        </div>
                        <div>
                          <dt><Mail size={14} aria-hidden="true" />Email</dt>
                          <dd>{selected.studentMaskedEmail || 'Not shared'}</dd>
                        </div>
                        {selected.studentAttemptStatus ? (
                          <div>
                            <dt>Preparation</dt>
                            <dd>{selected.studentAttemptStatus}</dd>
                          </div>
                        ) : null}
                        {selected.studentAttemptYear ? (
                          <div>
                            <dt>Target year</dt>
                            <dd>{selected.studentAttemptYear}</dd>
                          </div>
                        ) : null}
                      </dl>
                    </Panel>

                    {selected.studentNote ? (
                      <Panel title="Message to the school" id="inst-join-student-note-title">
                        <blockquote className="inst-quote">&ldquo;{selected.studentNote}&rdquo;</blockquote>
                      </Panel>
                    ) : null}
                  </div>

                  <div className="inst-stack">
                    <Panel
                      title={matching.length ? `Suggested batches · ${matching.length}` : 'Batch assignment'}
                      id="inst-join-batch-match-title"
                    >
                      {matching.length ? (
                        <div className="inst-join-match-list">
                          {matching.map((row) => (
                            <div key={String(row.id)} className="inst-join-match-row">
                              <span>
                                <strong>{row.name}</strong>
                                <small>{[row.standardClass, row.targetExam].filter(Boolean).join(' · ')}</small>
                              </span>
                              <span className="badge badge-good">{row.studentCount || 0}{row.totalSeats ? ` / ${row.totalSeats}` : ''} students</span>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <p className="inst-join-no-match">
                          No exact batch match from the details shared. You can still choose another batch, or approve
                          without assigning one.
                        </p>
                      )}

                      <div className="inst-join-batch-picker">
                        <label className="form-label" htmlFor="inst-join-batch">
                          Assign a batch on approval <span className="person-meta">(optional)</span>
                        </label>
                        <select
                          id="inst-join-batch"
                          className="form-select"
                          aria-label="Assign batch on approval"
                          value={batch}
                          onChange={(event) => setBatch(event.target.value)}
                          disabled={busy}
                        >
                          <option value="">No batch — keep unassigned</option>
                          {[
                            ...matching,
                            ...(institution.batches || []).filter(
                              (row) => !matching.some((match) => String(match.id) === String(row.id)),
                            ),
                          ].map((row) => (
                            <option key={String(row.id)} value={String(row.id)}>
                              {[row.name, row.standardClass, row.targetExam].filter(Boolean).join(' · ')}
                            </option>
                          ))}
                        </select>
                        <small className="person-meta">
                          The student joins the campus roster only after approval.
                        </small>
                      </div>
                    </Panel>

                    <Panel title="Privacy before approval" id="inst-join-student-privacy-title">
                      <p className="inst-join-privacy-copy">
                        This preview contains only details the student chose to share. Their phone, marks, chats and
                        syllabus stay private until the request is approved.
                      </p>
                      <div className="inst-join-privacy-lock">
                        <ShieldCheck size={17} aria-hidden="true" />
                        <span>Approval links the student account and adds one roster entry.</span>
                      </div>
                    </Panel>
                  </div>
                </div>
              </div>

              <div className="modal-footer inst-join-preview-footer">
                <button
                  type="button"
                  className="btn btn-outline-secondary"
                  onClick={() => setSelected(null)}
                  disabled={busy}
                >
                  Close
                </button>
                <button
                  type="button"
                  className="btn btn-outline-danger"
                  onClick={() => void reject()}
                  disabled={busy}
                >
                  <X size={15} aria-hidden="true" />
                  <span>Reject request</span>
                </button>
                <button type="button" className="btn btn-primary" onClick={() => void approve()} disabled={busy}>
                  <Check size={15} aria-hidden="true" />
                  <span>{busy ? 'Approving…' : 'Approve request'}</span>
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
    </DesktopShell>
  </>);
};

export default InstitutionAffiliationPanel;
