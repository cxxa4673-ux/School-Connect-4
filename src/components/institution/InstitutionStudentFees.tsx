import React, { useEffect, useMemo, useState } from 'react';
import { useIsMobileViewport } from '../mobile/useIsMobileViewport';
import { MobileShell, DesktopShell, MobileCard, MobileRowCard, MobileButton, MobileBadge, MobileInput, MobileSelect, MobileKpi, MobileKpiGrid, MobileSectionTitle, MOBILE_TONES } from '../mobile/MobileLayout';
import { CirclePlus, Plus, WalletCards } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { hasCampusCap } from '../../lib/designations';
import { feeEntriesForStudent, formatInr, summarizeStudentFees } from '../../lib/studentFeeLedger';
import { PAGE_SIZE } from '../../lib/pageSizes';
import { useClientPage } from '../../lib/useClientPage';
import type { StudentFeeLedgerEntry } from '../../types';
import { Button } from '../ui/Button';
import { EmptyState, Panel, StatusPill, ClientPager } from './InstitutionUi';

const ENTRY_METHODS: Array<{ value: NonNullable<StudentFeeLedgerEntry['method']>; label: string }> = [
  { value: 'cash', label: 'Cash' },
  { value: 'upi', label: 'UPI' },
  { value: 'bank', label: 'Bank transfer' },
  { value: 'card', label: 'Card' },
  { value: 'other', label: 'Other' },
];

const newEntryId = () => {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return `fee_${crypto.randomUUID()}`;
  return `fee_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
};

const InstitutionStudentFees: React.FC<{
  studentId: string;
  studentName: string;
  classLevel?: string;
  batchName?: string;
}> = ({ studentId, studentName, classLevel = '', batchName = '' }) => {
  const { institution, currentUser, recordStudentFeeLedgerEntry } = useApp();
  const [entryKind, setEntryKind] = useState<'charge' | 'payment'>('payment');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState('');
  const [period, setPeriod] = useState('');
  const [monthsCovered, setMonthsCovered] = useState('');
  const [method, setMethod] = useState<NonNullable<StudentFeeLedgerEntry['method']> | ''>('');
  const [reference, setReference] = useState('');
  const [note, setNote] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const isMobileViewport = useIsMobileViewport();
  const key = studentId.trim().toUpperCase();
  const entries = useMemo(
    () => feeEntriesForStudent(institution.studentFeeLedger, key),
    [institution.studentFeeLedger, key],
  );
  const summary = useMemo(() => summarizeStudentFees(entries), [entries]);
  const paged = useClientPage(entries, PAGE_SIZE.results, key);
  const feeStatus = !summary.hasRecords
    ? 'Not recorded'
    : !summary.hasCharges
      ? 'Fee not set'
      : summary.creditInr > 0
        ? 'Credit'
        : summary.balanceInr === 0
          ? 'Paid'
          : 'Balance due';
  const feeStatusTone = summary.balanceInr === null
    ? 'neutral'
    : summary.balanceInr > 0
      ? 'warning'
      : 'success';
  const canManagePayments = hasCampusCap(currentUser, 'C6');

  // This editor is reused as the profile modal moves between students. Never
  // carry an unsaved amount/date from the previously selected student into the
  // next student's payment form.
  useEffect(() => {
    setEntryKind('payment');
    setAmount('');
    setDate('');
    setPeriod('');
    setMonthsCovered('');
    setMethod('');
    setReference('');
    setNote('');
    setFormOpen(false);
    setSaving(false);
    setMessage(null);
  }, [key, institution.id]);

  if (!canManagePayments) return null;

  const saveEntry = async (event: React.FormEvent) => {
    event.preventDefault();
    if (saving) return;
    const amountInPaise = Math.round(Number(amount) * 100);
    if (!Number.isSafeInteger(amountInPaise) || amountInPaise <= 0) {
      setMessage({ ok: false, text: 'Enter a positive amount that can be recorded accurately to the nearest paise.' });
      return;
    }
    const amountInr = amountInPaise / 100;
    const parsedDate = new Date(`${date}T00:00:00.000Z`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(parsedDate.getTime()) || parsedDate.toISOString().slice(0, 10) !== date) {
      setMessage({ ok: false, text: 'Choose a valid transaction date.' });
      return;
    }
    const months = monthsCovered.trim() ? Number(monthsCovered) : undefined;
    if (entryKind === 'payment' && monthsCovered.trim() && (!Number.isInteger(months) || Number(months) < 1 || Number(months) > 120)) {
      setMessage({ ok: false, text: 'Months paid must be a whole number from 1 to 120.' });
      return;
    }

    const entry: StudentFeeLedgerEntry = {
      id: newEntryId(),
      studentId: key,
      studentName,
      ...(classLevel ? { classLevel } : {}),
      ...(batchName ? { batchName } : {}),
      kind: entryKind,
      amountInr,
      date,
      ...(period.trim() ? { period: period.trim() } : {}),
      ...(entryKind === 'payment' && months ? { monthsCovered: months } : {}),
      ...(entryKind === 'payment' && method ? { method } : {}),
      ...(reference.trim() ? { reference: reference.trim() } : {}),
      ...(note.trim() ? { note: note.trim() } : {}),
      recordedAt: new Date().toISOString(),
      recordedBy: currentUser.name || currentUser.email || currentUser.id,
    };

    setSaving(true);
    try {
      const recorded = await recordStudentFeeLedgerEntry(entry);
      if (!recorded) {
        setMessage({ ok: false, text: 'This fee entry could not be saved. Check your access or connection and retry.' });
        return;
      }
      setMessage({ ok: true, text: entryKind === 'charge' ? 'Fee charge recorded.' : 'Payment recorded.' });
      setAmount('');
      setPeriod('');
      setMonthsCovered('');
      setMethod('');
      setReference('');
      setNote('');
      setDate('');
    } finally {
      setSaving(false);
    }
  };

  return (<>
    {isMobileViewport && (
      <MobileShell tone="institution">
        <MobileSectionTitle tone="institution">Payments &amp; balance · {studentName}</MobileSectionTitle>
        {message && <p className={`sc-text-11 ${message.ok ? 'text-emerald-500' : 'text-rose-500'}`} role="status">{message.text}</p>}
        <MobileKpiGrid cols={2}>
          <MobileKpi tone="institution" label="Charged" value={summary.hasCharges ? formatInr(summary.totalChargedInr) : '—'} sub={summary.hasCharges ? '' : 'Not recorded'} />
          <MobileKpi tone="institution" label="Paid" value={summary.hasPayments ? formatInr(summary.totalPaidInr) : '—'} sub={!summary.hasPayments ? 'Not recorded' : summary.monthsCovered ? `${summary.monthsCovered} month${summary.monthsCovered === 1 ? '' : 's'} covered` : ''} />
          <MobileKpi tone="institution" label="Balance" value={summary.balanceInr != null ? formatInr(summary.balanceInr) : '—'} />
          <MobileKpi tone="institution" label="Status" value={feeStatus} valueClass="!text-sm" />
        </MobileKpiGrid>
        <MobileButton tone="institution" variant="solid" onClick={() => setFormOpen((v) => !v)}>{formOpen ? 'Close form' : 'Record entry'}</MobileButton>
        {formOpen && (
          <MobileCard tone="institution" className="space-y-2">
            <MobileSelect tone="institution" value={entryKind} onChange={(e) => setEntryKind(e.target.value as 'charge' | 'payment')}>
              <option value="payment">Payment received</option>
              <option value="charge">Fee charge</option>
            </MobileSelect>
            <div className="flex gap-2">
              <MobileInput tone="institution" placeholder="Amount (₹)" value={amount} onChange={(e) => setAmount(e.target.value)} />
              <MobileInput tone="institution" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
            </div>
            <MobileInput tone="institution" placeholder="Period (e.g. Apr 2026)" value={period} onChange={(e) => setPeriod(e.target.value)} />
            {entryKind === 'payment' && (
              <>
                <MobileInput tone="institution" placeholder="Months covered" value={monthsCovered} onChange={(e) => setMonthsCovered(e.target.value)} />
                <MobileSelect tone="institution" value={method} onChange={(e) => setMethod(e.target.value as typeof method)}>
                  <option value="">Method</option>
                  {ENTRY_METHODS.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}
                </MobileSelect>
                <MobileInput tone="institution" placeholder="Reference" value={reference} onChange={(e) => setReference(e.target.value)} />
              </>
            )}
            <MobileInput tone="institution" placeholder="Note (optional)" value={note} onChange={(e) => setNote(e.target.value)} />
            <MobileButton tone="institution" variant="solid" onClick={() => void saveEntry({ preventDefault: () => {} } as React.FormEvent)} disabled={saving}>{saving ? 'Saving…' : 'Save entry'}</MobileButton>
          </MobileCard>
        )}
        <MobileSectionTitle tone="institution">Ledger</MobileSectionTitle>
        {paged.visible.map((entry) => (
          <MobileRowCard key={entry.id} tone="institution" title={`${entry.kind === 'payment' ? '− ' : '+ '}${formatInr(entry.amountInr)}`} sub={`${entry.date}${entry.period ? ` · ${entry.period}` : ''}${entry.note ? ` · ${entry.note}` : ''}`} right={<MobileBadge tone="institution">{entry.kind === 'payment' ? 'Payment' : 'Charge'}</MobileBadge>} />
        ))}
        {paged.visible.length === 0 && <p className="sc-text-11">No fee entries recorded yet.</p>}
      </MobileShell>
    )}
    <DesktopShell className="h-full">
    <Panel
      title="Payments & balance"
      id={`inst-fees-${key}`}
      sub="Student tuition records only — institution seat-plan charges are separate."
      tools={canManagePayments ? (
        <Button
          type="button"
          variant="primary"
          size="sm"
          onClick={() => { setFormOpen((open) => !open); setMessage(null); }}
          aria-expanded={formOpen}
        >
          <Plus size={14} aria-hidden="true" />
          {formOpen ? 'Close entry' : 'Add fee or payment'}
        </Button>
      ) : null}
    >
      <div className="fee-summary-grid fee-summary-grid-compact" aria-label={`Fee totals for ${studentName}`}>
        <div className="fee-summary-tile">
          <span>Fees charged</span><strong>{summary.hasCharges ? formatInr(summary.totalChargedInr) : 'Not recorded'}</strong>
        </div>
        <div className="fee-summary-tile is-good">
          <span>Paid</span><strong>{summary.hasPayments ? formatInr(summary.totalPaidInr) : 'Not recorded'}</strong>
          {summary.monthsCovered ? <small>{summary.monthsCovered} month{summary.monthsCovered === 1 ? '' : 's'} explicitly covered</small> : null}
        </div>
        <div className={`fee-summary-tile ${summary.balanceInr && summary.balanceInr > 0 ? 'is-warn' : ''}`}>
          <span>Remaining</span>
          <strong>
            {summary.balanceInr === null
              ? 'Not calculated'
              : summary.creditInr > 0
                ? `${formatInr(summary.creditInr)} credit`
                : formatInr(summary.balanceInr)}
          </strong>
        </div>
        <div className={`fee-summary-tile ${feeStatusTone === 'warning' ? 'is-warn' : feeStatusTone === 'success' ? 'is-good' : ''}`}>
          <span>Fee status</span>
          <strong><StatusPill tone={feeStatusTone}>{feeStatus}</StatusPill></strong>
        </div>
      </div>

      {message ? <p className={`notice ${message.ok ? 'notice-ok' : 'notice-bad'}`} role={message.ok ? 'status' : 'alert'}>{message.text}</p> : null}

      {formOpen && canManagePayments ? (
        <form className="fee-entry-form" onSubmit={saveEntry}>
          <div className="fee-entry-form-head">
            <div>
              <h3>Add to {studentName}&rsquo;s fee ledger</h3>
              <p>Entries are saved to this campus account. Amounts and covered months are never inferred.</p>
            </div>
            <div className="fee-entry-kind" role="group" aria-label="Fee entry type">
              <Button type="button" variant={entryKind === 'charge' ? 'primary' : 'secondary'} size="sm" aria-pressed={entryKind === 'charge'} onClick={() => { setEntryKind('charge'); setMonthsCovered(''); setMethod(''); setReference(''); setMessage(null); }}>
                <CirclePlus size={14} aria-hidden="true" /> Fee charge
              </Button>
              <Button type="button" variant={entryKind === 'payment' ? 'primary' : 'secondary'} size="sm" aria-pressed={entryKind === 'payment'} onClick={() => { setEntryKind('payment'); setMonthsCovered(''); setMethod(''); setReference(''); setMessage(null); }}>
                <WalletCards size={14} aria-hidden="true" /> Payment
              </Button>
            </div>
          </div>

          <div className="fee-entry-grid">
            <div>
              <label className="form-label" htmlFor={`fee-amount-${key}`}>Amount (₹)</label>
              <input id={`fee-amount-${key}`} className="form-control" type="number" min="0.01" step="0.01" inputMode="decimal" required value={amount} onChange={(event) => setAmount(event.target.value)} placeholder="Enter amount" />
            </div>
            <div>
              <label className="form-label" htmlFor={`fee-date-${key}`}>{entryKind === 'payment' ? 'Payment date' : 'Charge date'}</label>
              <input id={`fee-date-${key}`} className="form-control" type="date" required value={date} onChange={(event) => setDate(event.target.value)} />
            </div>
            <div>
              <label className="form-label" htmlFor={`fee-period-${key}`}>Period / months</label>
              <input id={`fee-period-${key}`} className="form-control" type="text" maxLength={80} value={period} onChange={(event) => setPeriod(event.target.value)} placeholder="e.g. Apr–Jun 2026" />
            </div>
            {entryKind === 'payment' ? (
              <>
                <div>
                  <label className="form-label" htmlFor={`fee-months-${key}`}>Months paid</label>
                  <input id={`fee-months-${key}`} className="form-control" type="number" min="1" max="120" step="1" value={monthsCovered} onChange={(event) => setMonthsCovered(event.target.value)} placeholder="Not recorded" />
                </div>
                <div>
                  <label className="form-label" htmlFor={`fee-method-${key}`}>Payment method</label>
                  <select id={`fee-method-${key}`} className="form-select" value={method} onChange={(event) => setMethod(event.target.value as NonNullable<StudentFeeLedgerEntry['method']> | '')}>
                    <option value="">Not recorded</option>
                    {ENTRY_METHODS.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
                  </select>
                </div>
                <div>
                  <label className="form-label" htmlFor={`fee-reference-${key}`}>Receipt / reference (optional)</label>
                  <input id={`fee-reference-${key}`} className="form-control" maxLength={100} value={reference} onChange={(event) => setReference(event.target.value)} placeholder="Receipt or transaction ID" />
                </div>
              </>
            ) : null}
            <div className="fee-entry-note">
              <label className="form-label" htmlFor={`fee-note-${key}`}>Note (optional)</label>
              <input id={`fee-note-${key}`} className="form-control" maxLength={240} value={note} onChange={(event) => setNote(event.target.value)} placeholder="Short note for the office" />
            </div>
          </div>
          <div className="fee-entry-actions">
            <p className="panel-sub">{entryKind === 'payment' ? 'Payment will reduce the recorded balance; it will not change the campus seat plan.' : 'A charge adds to this student’s recorded fees due.'}</p>
            <Button type="submit" variant="primary" disabled={saving}>
              {saving ? 'Saving…' : `Save ${entryKind === 'charge' ? 'charge' : 'payment'}`}
            </Button>
          </div>
        </form>
      ) : null}

      {entries.length === 0 ? (
        <EmptyState icon={WalletCards} title="No fee history recorded" text={canManagePayments ? 'Add a fee charge or payment to start this student’s ledger.' : 'The campus has not recorded any fee entries for this student.'} />
      ) : (
        <>
          <div className="table-scroll fee-history-scroll">
            <table className="table-data fee-history-table">
              <caption className="visually-hidden">Fee charges and payment history for {studentName}</caption>
              <thead>
                <tr>
                  <th scope="col">Date</th>
                  <th scope="col">Entry</th>
                  <th scope="col">Period</th>
                  <th scope="col">Months paid</th>
                  <th scope="col">Method / reference</th>
                  <th scope="col" className="text-end">Amount</th>
                </tr>
              </thead>
              <tbody>
                {paged.visible.map((entry) => (
                  <tr key={entry.id}>
                    <td>{entry.date}</td>
                    <td><StatusPill tone={entry.kind === 'payment' ? 'success' : 'warning'}>{entry.kind === 'payment' ? 'Payment' : 'Fee charge'}</StatusPill></td>
                    <td>{entry.period || '—'}{entry.note ? <small className="cell-sub">{entry.note}</small> : null}</td>
                    <td className="num">{entry.kind === 'payment' && entry.monthsCovered ? entry.monthsCovered : '—'}</td>
                    <td>{entry.kind === 'payment' ? [entry.method?.toUpperCase(), entry.reference].filter(Boolean).join(' · ') || '—' : '—'}</td>
                    <td className="num fee-entry-amount">{entry.kind === 'payment' ? '− ' : '+ '}{formatInr(entry.amountInr)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <ClientPager p={paged} label="fee entries" />
        </>
      )}
    </Panel>
    </DesktopShell>
  </>);
};

export default InstitutionStudentFees;
