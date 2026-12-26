import { useState } from 'react';
import { unlinkFamilyChild } from '../../services/platformFamilyLinkService';
import { Button } from '../ui/Button';

const ID_PATTERN = /^[A-Za-z0-9_-]{3,100}$/;

/** Platform Admin form to unlink a child from a parent. Needs both IDs and a reason of 3+ characters. */
export default function AdminFamilyUnlinkForm() {
  const [parentId, setParentId] = useState('');
  const [childId, setChildId] = useState('');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<{ tone: 'ok' | 'error'; text: string } | null>(null);

  const valid = ID_PATTERN.test(parentId.trim()) && ID_PATTERN.test(childId.trim()) && parentId.trim() !== childId.trim() && reason.trim().length >= 3;

  const submit = async () => {
    if (!valid || busy) return;
    if (!window.confirm('Unlink this child from this parent? This is recorded in the audit log.')) return;
    setBusy(true);
    setStatus(null);
    const result = await unlinkFamilyChild({ parentId: parentId.trim(), childId: childId.trim(), reason: reason.trim() });
    setBusy(false);
    if (result.ok) {
      setStatus({ tone: 'ok', text: result.message });
      setChildId('');
      setReason('');
    } else {
      setStatus({ tone: 'error', text: result.message });
    }
  };

  const inputCls = 'w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-100 placeholder:text-slate-600';

  return (
    <form
      className="mt-4 space-y-2 rounded-xl border border-slate-800 bg-slate-950/60 p-3"
      data-testid="admin-family-unlink-form"
      onSubmit={(e) => e.preventDefault()}
    >
      <p className="text-xs font-semibold text-slate-200">Unlink a child from a parent</p>
      <input className={inputCls} aria-label="Parent account ID" placeholder="Parent account ID" value={parentId} onChange={(e) => setParentId(e.target.value)} />
      <input className={inputCls} aria-label="Child account ID" placeholder="Child account ID" value={childId} onChange={(e) => setChildId(e.target.value)} />
      <input className={inputCls} aria-label="Reason for unlinking" placeholder="Reason (at least 3 characters)" value={reason} onChange={(e) => setReason(e.target.value)} />
      <Button type="button" variant="secondary" size="sm" disabled={!valid || busy} onClick={() => void submit()}>
        {busy ? 'Unlinking…' : 'Unlink child'}
      </Button>
      {status && (
        <p role="status" className={`text-xs ${status.tone === 'ok' ? 'text-emerald-300' : 'text-rose-300'}`}>{status.text}</p>
      )}
    </form>
  );
}
