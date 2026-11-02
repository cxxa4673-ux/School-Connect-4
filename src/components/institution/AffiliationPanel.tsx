import { useEffect, useState, useRef } from 'react';
import { formatAppDate, formatAppDateTime } from '../../lib/appDate';
import { useApp } from '../../context/AppContext';
import type { InstitutionLinkRequest } from '../../types';
import { Button } from '../ui/Button';
export function AffiliationPanel({ allowRequest = false }: { allowRequest?: boolean }) {
  const app = useApp();
  const { currentUser: user, institution } = app;
  const latestApp = useRef(app);
  latestApp.current = app;
  const admin = user.role === 'institution_admin';
  const [code, setCode] = useState('');
  const [note, setNote] = useState('');
  const [preview, setPreview] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [selected, setSelected] = useState<InstitutionLinkRequest | null>(null);
  const [batch, setBatch] = useState('');
  const run = async (fn: () => Promise<{ ok: boolean; message: string }>) => {
    if (busy) return;
    setBusy(true);
    try { const r = await fn(); setMessage(r.message); if (r.ok) setSelected(null); }
    catch { setMessage('Could not save. Please retry.'); }
    finally { setBusy(false); }
  };
  // Refresh on mount, focus and every 30 seconds. No dependency on changing
  // profile objects: refreshing itself changes those objects.
  useEffect(() => {
    const refresh = () => { void latestApp.current.refreshInstitutionLinks().catch(() => {}); };
    refresh();
    const timer = window.setInterval(refresh, 30000);
    window.addEventListener('focus', refresh);
    return () => { window.clearInterval(timer); window.removeEventListener('focus', refresh); };
  }, [user.id]);
  useEffect(() => {
    if (!selected) return;
    const close = (e: KeyboardEvent) => { if (e.key === 'Escape') setSelected(null); };
    window.addEventListener('keydown', close);
    return () => window.removeEventListener('keydown', close);
  }, [selected]);
  if (!admin && user.role !== 'student') return null;
  const waiting = user.sentInstitutionRequest;
  const requests = (institution.joinRequests || []).filter(r => r.status === 'pending');
  const invites = admin ? (institution.pendingInvites || []) : (user.incomingInstitutionInvites || []);
  const matching = selected ? institution.batches.filter(b =>
    (selected.studentTargetExam && b.targetExam === selected.studentTargetExam) ||
    (selected.studentClass && (b as any).standardClass === selected.studentClass)) : [];
  return <section className="rounded-xl border border-amber-500/30 bg-slate-900 p-4 space-y-3">
    <div className="flex justify-between gap-2 items-center">
      <h3 className="font-bold text-sm text-amber-200">{admin ? `Join Requests (${requests.length})` : 'Institution affiliation'}</h3>
      <Button variant="secondary" disabled={busy} onClick={() => run(app.refreshInstitutionLinks)}>Refresh status</Button>
    </div>
    {message && <p role="status" className="text-xs text-amber-200">{message}</p>}
    {admin && requests.length === 0 && <p className="text-xs text-slate-400">No pending student join requests.</p>}
    {admin && requests.map(r => <div key={r.id} className="flex justify-between items-center gap-3 border-b border-slate-700 pb-2">
      <div><p className="text-sm text-white">{r.studentName}</p><p className="text-xs text-slate-400">{[r.studentClass, r.studentTargetExam].filter(Boolean).join(' · ')}</p></div>
      <Button variant="secondary" onClick={() => { setSelected(r); setBatch(''); }}>👁 View Profile</Button>
    </div>)}
    {!admin && user.institutionId && user.institutionId !== 'indep' && <p className="text-sm text-emerald-300">Linked to {user.institutionName || user.institutionId}</p>}
    {!admin && waiting?.status === 'pending' && <div className="text-sm text-amber-200">⏳ Waiting for {waiting.institutionName} to approve your request. <Button variant="secondary" disabled={busy} onClick={() => run(app.cancelInstitutionRequest)}>Cancel request</Button></div>}
    {!admin && waiting?.status === 'rejected' && <div className="text-sm text-rose-300">Your request to {waiting.institutionName} was declined. You can send another request. <Button variant="secondary" disabled={busy} onClick={() => run(app.dismissRejectedInstitutionRequest)}>Dismiss</Button></div>}
    {!admin && allowRequest && (!user.institutionId || user.institutionId === 'indep') && waiting?.status !== 'pending' && <form className="space-y-2" onSubmit={e => { e.preventDefault(); void run(async () => {
      if (!preview) { const r = await app.lookupInstitutionByCode(code); if (r.ok) setPreview(r.institutionName || ''); return r; }
      const r = await app.requestInstitutionLink(code, note); if (r.ok) { setPreview(''); setCode(''); setNote(''); } return r;
    }); }}>
      <input aria-label="Institution code" placeholder="SC-INS-1234" className="w-full rounded-lg bg-slate-800 p-2 text-white text-sm" value={code} onChange={e => { setCode(e.target.value); setPreview(''); }} required />
      {preview && <><p className="text-sm text-emerald-300">Institution: {preview}</p><input aria-label="Optional student note" placeholder="Optional note (140 characters)" maxLength={140} value={note} onChange={e => setNote(e.target.value)} className="w-full rounded-lg bg-slate-800 p-2 text-white text-sm" /></>}
      {/* type="submit" is explicit: this button lives inside the lookup form and
          must submit it (the Button primitive defaults to type="button"). */}
      <Button type="submit" variant="secondary" disabled={busy}>{busy ? 'Please wait…' : preview ? 'Send join request' : 'Verify institution'}</Button>
      <p className="text-xs text-slate-400">You stay independent until the institution approves. Your saved name, class, exam, optional attempt details, city, member-since date and masked email are shared for review. Save profile edits before sending. Phone, scores and chats are not included.</p>
    </form>}
    {invites.filter(i => i.status === 'pending').map(i => <div key={i.id} className="rounded-lg border border-slate-700 p-3 space-y-2 text-sm text-slate-200">
      <p>{admin ? `⏳ Invite to ${i.studentName || i.studentSchoolConnectId} — waiting for student approval` : `${i.institutionName} wants to enroll you${i.batchName ? ` in ${i.batchName}` : ''}.`}</p>
      {admin ? <Button variant="secondary" disabled={busy} onClick={() => run(() => app.withdrawInstitutionInvite(i.id))}>Withdraw invite</Button> : <Button variant="secondary" onClick={() => setSelected(i)}>👁 View Institution / Respond</Button>}
    </div>)}
    {selected && <div className="fixed inset-0 z-[200] bg-black/70 flex items-center justify-center p-4" onClick={() => setSelected(null)}>
      <div role="dialog" aria-modal="true" aria-label={admin ? 'Student profile preview' : 'Institution preview'} className="max-w-lg w-full max-h-[85vh] overflow-y-auto bg-slate-900 border border-slate-600 rounded-2xl p-5 space-y-4 shadow-xl" onClick={e => e.stopPropagation()}>
        <Button autoFocus variant="secondary" onClick={() => setSelected(null)}>Close ✕</Button>
        <h2 className="text-xl font-bold text-white">{admin ? selected.studentName : selected.institutionName}</h2>
        {admin ? <>
          {selected.studentAvatar && (
            <img
              src={selected.studentAvatar}
              alt={selected.studentName || 'Student avatar'}
              width={56}
              height={56}
              loading="lazy"
              className="w-14 h-14 rounded-full"
            />
          )}
          <Button variant="secondary" onClick={() => { void navigator.clipboard.writeText(selected.studentSchoolConnectId || '').then(() => setMessage('Student ID copied.'), () => setMessage('Could not copy. Select the ID manually.')); }}>{selected.studentSchoolConnectId} · Copy</Button>
          <div className="flex flex-wrap gap-2">{[selected.studentClass, selected.studentTargetExam, selected.studentAttemptStatus, selected.studentAttemptYear].filter(Boolean).map(v => <span key={v} className="text-xs bg-blue-950 text-blue-200 px-2 py-1 rounded-full">{v}</span>)}</div>
          <div className="text-sm text-slate-300 space-y-1">
            {selected.studentCity && <p>City: {selected.studentCity}</p>}
            {selected.studentMemberSince && <p>Member since: {formatAppDate(selected.studentMemberSince)}</p>}
            {selected.studentMaskedEmail && <p>Email: {selected.studentMaskedEmail}</p>}
            {selected.studentNote && <blockquote className="italic">“{selected.studentNote}”</blockquote>}
            <p>{matching.length ? `Matching batches: ${matching.map(b => b.name).join(', ')}` : 'No matching batch yet'}</p>
            <p className="text-xs text-slate-500">Scores, chats and syllabus are private before approval.</p>
          </div>
          <select aria-label="Assign batch on approval" value={batch} onChange={e => setBatch(e.target.value)} className="bg-slate-800 p-2 rounded text-white w-full"><option value="">No batch yet</option>{institution.batches.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}</select>
        </> : <div className="text-sm text-slate-300 space-y-2">
          <p>{selected.institutionCode}</p><p>{[selected.institutionType, selected.institutionCity].filter(Boolean).join(' · ')}</p>
          {selected.adminName && <p>Admin: {selected.adminName}</p>}
          {selected.institutionBatchCount !== undefined && <p>Batches: {selected.institutionBatchCount}</p>}
          {selected.institutionStudentCount !== undefined && <p>Students: {selected.institutionStudentCount}</p>}
        </div>}
        {selected.requestedAt && <p className="text-xs text-slate-400">Requested: {formatAppDateTime(selected.requestedAt)}</p>}
        <div className="flex gap-3">
          <Button variant="success" disabled={busy} onClick={() => run(() => admin ? app.approveStudentJoinRequest(selected.id, batch || undefined) : app.respondToInstitutionInvite(selected.id, true))}>Approve ✓</Button>
          <Button variant="danger" disabled={busy} onClick={() => run(() => admin ? app.rejectStudentJoinRequest(selected.id) : app.respondToInstitutionInvite(selected.id, false))}>{admin ? 'Reject' : 'Decline'} ✕</Button>
        </div>
      </div>
    </div>}
  </section>;
}
