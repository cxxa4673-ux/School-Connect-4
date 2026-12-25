import React, { useMemo, useState } from 'react';
import { useIsMobileViewport } from '../mobile/useIsMobileViewport';
import { MobileShell, DesktopShell, MobileCard, MobileButton, MobileInput, MobilePillStrip, MobileRowCard, MobileKpiGrid, MobileKpi, MobileBadge, MOBILE_TONES, MobileSearch, MobileSegmented, MobileSelect, MobileTap } from '../mobile/MobileLayout';
import { clickableProps } from '../../lib/a11yClickable';
import { ArrowLeft, Search, WalletCards } from 'lucide-react';
import { AccessibleDialog } from '../ui/AccessibleDialog';
import { MessageActions } from '../mobile/MessageActions';
import { MobileSheet } from '../mobile/MobileSheet';
import { formatAppDate } from '../../lib/appDate';
import { saveCsv, toCsv } from '../../lib/csv';
import { useGuardianPhones } from '../family/GuardianContacts';
import { studentKey } from '../../lib/campusFamily';
import { classLabel } from '../../lib/institutionPortalData';
import { feeReminderMessage } from '../../lib/parentMessages';
import { InstitutionSeatControlPanel, InstitutionSeatTopUp, useCampusSeatUsage } from './InstitutionSeatControlPanel';
import InstitutionStudentFees from './InstitutionStudentFees';
import { useApp } from '../../context/AppContext';
import { hasCampusCap } from '../../lib/designations';
import { buildStudentFeeRows, formatInr, studentFeeRowsToCsv, type StudentFeeRow, type StudentFeeStatus } from '../../lib/studentFeeLedger';
import { PAGE_SIZE } from '../../lib/pageSizes';
import { useClientPage } from '../../lib/useClientPage';
import { Button } from '../ui/Button';
import { downloadCsv, EmptyState, InstitutionPageHead, Panel, StatusPill, ClientPager } from './InstitutionUi';

const STATUS_LABELS: Record<StudentFeeStatus, string> = {
  'no-records': 'Not recorded',
  'fee-not-set': 'Fee not set',
  due: 'Balance due',
  paid: 'Paid',
};

const statusTone = (status: StudentFeeStatus): 'success' | 'warning' | 'danger' | 'neutral' => {
  if (status === 'paid') return 'success';
  if (status === 'due') return 'warning';
  if (status === 'fee-not-set') return 'danger';
  return 'neutral';
};

/** What the office recorded for one payment, in the order the receipt lists it. */
const receiptRows = (row: StudentFeeRow): Array<[string, string]> => {
  const payment = row.entries.find((entry) => entry.kind === 'payment');
  if (!payment) return [];
  return [
    ['Student', row.studentName],
    ['SC-ID', row.studentId],
    ...(row.batchName ? [['Batch', row.batchName] as [string, string]] : []),
    ['Amount', formatInr(payment.amountInr)],
    ['Date', formatAppDate(payment.date)],
    ...(payment.period ? [['Period', payment.period] as [string, string]] : []),
    ...(payment.method ? [['Method', payment.method.toUpperCase()] as [string, string]] : []),
    ...(payment.reference ? [['Reference', payment.reference] as [string, string]] : []),
    ['Balance left', row.balanceInr === null ? 'Fee not set' : formatInr(row.balanceInr)],
  ];
};

const InstitutionPayments: React.FC = () => {
  const { institution, currentUser } = useApp();
  const [query, setQuery] = useState('');
  /** The child whose ledger is open. It opens here, so the office keeps its place in the list. */
  const [openStudentId, setOpenStudentId] = useState<string | null>(null);
  const [status, setStatus] = useState<'all' | StudentFeeStatus>('all');
  const isMobileViewport = useIsMobileViewport();
  const [receiptFor, setReceiptFor] = useState<string | null>(null);
  const [remindAll, setRemindAll] = useState(false);
  const t = MOBILE_TONES.institution;
  const seatUse = useCampusSeatUsage();
  const [pane, setPane] = useState<'ledger' | 'seats'>('ledger');

  const rows = useMemo(
    () => buildStudentFeeRows(institution.enrolledStudents, institution.batches, institution.studentFeeLedger),
    [institution.enrolledStudents, institution.batches, institution.studentFeeLedger],
  );

  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase();
    return rows.filter((row) => {
      const matchesTerm = !term || [row.studentName, row.studentId, row.classLevel, row.batchName]
        .some((value) => value.toLowerCase().includes(term));
      return matchesTerm && (status === 'all' || row.status === status);
    });
  }, [rows, query, status]);
  const phones = useGuardianPhones(hasCampusCap(currentUser, 'C2'));
  const remind = (row: (typeof rows)[number]) => (
    <MessageActions tone="institution" about={row.studentName} phone={phones[studentKey(row.studentId)]} message={feeReminderMessage({ studentName: row.studentName, institutionName: institution.name || 'School office', balanceInr: row.balanceInr || 0 })} />
  );
  const paged = useClientPage(filtered, PAGE_SIZE.roster, `${query}|${status}`);

  const totals = useMemo(() => {
    const chargedRows = rows.filter((row) => row.hasCharges);
    const balanceRows = rows.filter((row) => row.balanceInr !== null);
    return {
      tracked: rows.filter((row) => row.hasRecords).length,
      charged: chargedRows.reduce((sum, row) => sum + row.totalChargedInr, 0),
      paid: rows.reduce((sum, row) => sum + row.totalPaidInr, 0),
      outstanding: balanceRows.reduce((sum, row) => sum + (row.balanceInr || 0), 0),
      dueStudents: balanceRows.filter((row) => (row.balanceInr || 0) > 0).length,
    };
  }, [rows]);

  if (!hasCampusCap(currentUser, 'C6')) {
    return <EmptyState icon={WalletCards} title="Payments access restricted" text="Your campus designation does not include student fee records." />;
  }

  const openRow = openStudentId ? rows.find((row) => row.studentId === openStudentId) : undefined;
  const ledger = openRow ? (
    <InstitutionStudentFees
      studentId={openRow.studentId}
      studentName={openRow.studentName}
      classLevel={openRow.classLevel}
      batchName={openRow.batchName}
    />
  ) : null;

  const receiptRow = receiptFor ? rows.find((row) => row.studentId === receiptFor) : undefined;
  const receipt = receiptRow ? receiptRows(receiptRow) : [];
  const dueRows = rows.filter((row) => row.status === 'due' && (row.balanceInr || 0) > 0);

  if (isMobileViewport && ledger) {
    return (
      <MobileShell tone="institution">
        <MobileButton tone="institution" variant="ghost" onClick={() => setOpenStudentId(null)}>
          <ArrowLeft size={14} aria-hidden="true" /> All student payments
        </MobileButton>
        {ledger}
      </MobileShell>
    );
  }

  return (<>{isMobileViewport && <MobileShell tone="institution">
      <MobileSegmented items={[{id:'ledger',label:'Student Fee Ledger',active:pane==='ledger'},{id:'seats',label:seatUse.total?`Seat Control (${seatUse.active}/${seatUse.total})`:'Seat Control',active:pane==='seats'}]} onSelect={id=>setPane(id as 'ledger'|'seats')} />
      {pane==='seats' ? <><InstitutionSeatControlPanel /><InstitutionSeatTopUp /></> : <>
      <MobileKpiGrid>
        <MobileKpi label="Collected" value={formatInr(totals.paid)} sub={`of ${formatInr(totals.charged)} charged`} valueClass="text-emerald-700 dark:text-emerald-400" />
        <MobileKpi label="Pending dues" value={formatInr(totals.outstanding)} sub={`${totals.dueStudents} with a balance`} valueClass={totals.outstanding>0?'text-amber-700 dark:text-amber-400':''} />
      </MobileKpiGrid>
      <MobileSearch aria-label="Search students" placeholder="Student name or ID" value={query} onChange={e=>setQuery(e.target.value)} action={<MobileButton variant="ghost" className="!py-2" onClick={()=>downloadCsv('student-fee-ledger.csv', studentFeeRowsToCsv(filtered))}>CSV</MobileButton>} />
      <MobilePillStrip items={(['all','due','paid','fee-not-set','no-records'] as const).map(id=>({id,label:id==='all'?'All':STATUS_LABELS[id],active:status===id}))} onSelect={id=>setStatus(id as 'all'|StudentFeeStatus)} />
      <MobileCard className="space-y-2">
        <h2 className="text-xs font-bold">+ Record Fee Payment / Charge</h2>
        <MobileSelect aria-label="Student to record a fee for" value="" onChange={e=>{ if (e.target.value) setOpenStudentId(e.target.value); }}><option value="">Choose a student…</option>{rows.map(row=><option key={row.studentId} value={row.studentId}>{row.studentName} · {row.studentId}</option>)}</MobileSelect>
      </MobileCard>
      <div className="space-y-2.5">
        {paged.visible.map(row=>(
          <MobileCard key={row.studentId} className="space-y-2 !p-3">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0"><h2 className="truncate text-xs font-bold">{row.studentName}</h2><p className={`truncate sc-text-10 ${t.muted}`}>{row.studentId}{row.batchName?` · ${row.batchName}`:''}</p></div>
              <div className="shrink-0 text-right">
                <p className={`text-xs font-bold ${row.status==='due'?'text-amber-700 dark:text-amber-400':row.status==='paid'?'text-emerald-700 dark:text-emerald-400':t.muted}`}>{row.status==='due'?`${formatInr(row.balanceInr||0)} · Due`:row.status==='paid'?`${formatInr(row.totalPaidInr)} · Paid`:STATUS_LABELS[row.status]}</p>
                <span className="flex justify-end gap-2.5">
                  {row.hasPayments && <MobileTap aria-label={`Receipt for ${row.studentName}`} onClick={()=>setReceiptFor(row.studentId)} className={`sc-text-10 font-semibold underline ${t.accent}`}>Receipt</MobileTap>}
                  <MobileTap aria-label={`Open ledger for ${row.studentName}`} onClick={()=>setOpenStudentId(row.studentId)} className={`sc-text-10 font-semibold underline ${t.accent}`}>Open ledger</MobileTap>
                </span>
              </div>
            </div>
            {row.status==='due' && (row.balanceInr||0)>0 && <div className="flex items-center justify-between gap-2"><span className={`sc-text-10 font-semibold ${t.muted}`}>Remind parent</span>{remind(row)}</div>}
          </MobileCard>
        ))}
        {!paged.visible.length && <MobileCard><p className={`text-center text-xs ${t.muted}`}>No students match these filters.</p></MobileCard>}
      </div>
      <ClientPager p={paged} label="students" />
      {dueRows.length > 0 && <MobileButton full variant="soft" onClick={() => setRemindAll(true)}>Send Reminder to All {dueRows.length} Pending Dues</MobileButton>}
      </>}
      {receiptRow && receipt.length > 0 && (
        <MobileSheet tone="institution" title="Fee Receipt" onClose={() => setReceiptFor(null)}>
          <div className="space-y-3 text-xs">
            <div className={`space-y-2 p-3 ${t.cardSoft}`}>
              <div className="flex items-center justify-between gap-2"><strong className="text-sm">{institution.name || 'School office'}</strong><MobileBadge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-400">Payment recorded</MobileBadge></div>
              {receipt.map(([label, value]) => <div key={label} className="flex justify-between gap-3"><span className={t.muted}>{label}</span><strong className="min-w-0 break-words text-right">{value}</strong></div>)}
            </div>
            <p className={`sc-text-10 ${t.muted}`}>The latest payment your office entered in the ledger. Payments are not checked with a bank.</p>
            <MobileButton full onClick={() => saveCsv(`fee-receipt-${receiptRow.studentId}.csv`, toCsv(receipt.map(([label]) => label), [receipt.map(([, value]) => value)]))}>Download Receipt as CSV</MobileButton>
          </div>
        </MobileSheet>
      )}
      {remindAll && (
        <MobileSheet tone="institution" title={`Pending dues (${dueRows.length})`} onClose={() => setRemindAll(false)}>
          <div className="space-y-2 text-xs">
            <p className={`sc-text-11 ${t.muted}`}>WhatsApp opens one chat at a time. Send each parent their own reminder from here.</p>
            {dueRows.map((row) => <div key={row.studentId} className={`space-y-2 p-2.5 ${t.cardSoft}`}><div className="flex justify-between gap-2"><strong className="truncate">{row.studentName}</strong><strong className="shrink-0 text-amber-700 dark:text-amber-400">{formatInr(row.balanceInr || 0)}</strong></div>{remind(row)}</div>)}
          </div>
        </MobileSheet>
      )}
    </MobileShell>}<DesktopShell className="h-full">
    <div className="inst-stack">
      <InstitutionPageHead
        eyebrow="Campus · School office"
        title="Student payments"
        sub="Student tuition ledger only. Campus seat-plan and top-up payments are kept separate."
        actions={
          <Button
            type="button"
            variant="secondary"
            onClick={() => downloadCsv('student-fee-ledger.csv', studentFeeRowsToCsv(filtered))}
            disabled={filtered.length === 0}
          >
            Export CSV
          </Button>
        }
      />

      <div className="fee-summary-grid" aria-label="Recorded student fee totals">
        <div className="fee-summary-tile"><span>Students with records</span><strong>{totals.tracked}</strong></div>
        <div className="fee-summary-tile"><span>Total fees recorded</span><strong>{formatInr(totals.charged)}</strong></div>
        <div className="fee-summary-tile is-good"><span>Total paid (recorded)</span><strong>{formatInr(totals.paid)}</strong></div>
        <div className="fee-summary-tile is-warn"><span>Recorded balance due</span><strong>{formatInr(totals.outstanding)}</strong><small>{totals.dueStudents} students with a balance</small></div>
      </div>

      <Panel title="Fee ledger by student" id="institution-payment-ledger-title" sub="Open a student to add a fee charge or record a payment. Totals only use entries saved by your campus.">
        <div className="filter-bar filter-bar-inv" role="group" aria-label="Student payment filters">
          <div className="filter-field filter-search">
            <label className="visually-hidden" htmlFor="fee-ledger-search">Search fee ledger</label>
            <Search size={16} aria-hidden="true" />
            <input
              id="fee-ledger-search"
              type="search"
              className="form-control"
              placeholder="Student name or ID"
              value={query}
              onChange={(event) => { setQuery(event.target.value); paged.setPage(0); }}
            />
          </div>
          <div className="filter-field">
            <label className="form-label" htmlFor="fee-ledger-status">Payment status</label>
            <select
              id="fee-ledger-status"
              className="form-select"
              value={status}
              onChange={(event) => { setStatus(event.target.value as 'all' | StudentFeeStatus); paged.setPage(0); }}
            >
              <option value="all">All students</option>
              <option value="due">Balance due</option>
              <option value="paid">Paid</option>
              <option value="fee-not-set">Fee not set</option>
              <option value="no-records">Not recorded</option>
            </select>
          </div>
          <p className="inst-count" aria-live="polite">{filtered.length} student{filtered.length === 1 ? '' : 's'}</p>
        </div>

        {rows.length === 0 ? (
          <EmptyState
            icon={WalletCards}
            title="No student fee records yet"
            text="Add a fee charge or payment from a student’s profile. Nothing is pre-filled or estimated."
          />
        ) : filtered.length === 0 ? (
          <EmptyState icon={Search} title="No matching records" text="Try a different search or payment status." />
        ) : (
          <>
            <div className="table-scroll sc-mob-card-table">
              <table className="table-data fee-ledger-table">
                <caption className="visually-hidden">Student fee totals</caption>
                <thead>
                  <tr>
                    <th scope="col">Student</th>
                    <th scope="col">Class</th>
                    <th scope="col">Fees charged</th>
                    <th scope="col">Paid</th>
                    <th scope="col">Balance</th>
                    <th scope="col">Months paid</th>
                    <th scope="col">Last payment</th>
                    <th scope="col">Status</th>
                    <th scope="col"><span className="visually-hidden">Actions</span></th>
                  </tr>
                </thead>
                <tbody>
                  {paged.visible.map((row) => (
                    <tr key={row.studentId}>
                      <th scope="row" data-label="Student" className="sc-mob-td-primary">
                        {/* A span with real button semantics, not `href="#"`:
                            a placeholder link is announced as a link by screen
                            readers, opens a new tab on middle click, and reads
                            as a dead link to the link sweep. The shared
                            `clickableProps` gives it role/tabIndex/Enter+Space
                            without leaving the closed button vocabulary. */}
                        <span
                          className="fee-student-link"
                          {...clickableProps(() => setOpenStudentId(row.studentId), `Open ${row.studentName}`)}
                        >
                          <span>{row.studentName}</span>
                          <small>{row.studentId}</small>
                        </span>
                      </th>
                      <td data-label="Class">
                        <span>{row.classLevel || '—'}</span>{row.batchName ? ` · ${row.batchName}` : ''}
                      </td>
                      <td data-label="Fees charged" className="num">{row.hasCharges ? formatInr(row.totalChargedInr) : '—'}</td>
                      <td data-label="Paid" className="num">{row.hasPayments ? formatInr(row.totalPaidInr) : '—'}</td>
                      <td data-label="Balance" className="num">
                        {row.balanceInr === null ? '—' : row.creditInr > 0 ? `${formatInr(row.creditInr)} credit` : formatInr(row.balanceInr)}
                      </td>
                      <td data-label="Months paid" className="num">{row.monthsCovered || '—'}</td>
                      <td data-label="Last payment">{row.lastPaymentDate || '—'}</td>
                      <td data-label="Status"><StatusPill tone={statusTone(row.status)}>{STATUS_LABELS[row.status]}</StatusPill></td>
                      <td data-label="Actions" className="cell-actions sc-mob-td-actions">
                        <Button type="button" variant="secondary" size="sm" onClick={() => setOpenStudentId(row.studentId)}>
                          Open
                        </Button>
                        {!isMobileViewport && row.status === 'due' && (row.balanceInr || 0) > 0 && <div data-family-desk="" className="mt-1.5">{remind(row)}</div>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <ClientPager p={paged} label="students" />
          </>
        )}
      </Panel>
      {ledger && !isMobileViewport ? (
        <AccessibleDialog className="modal fade show" style={{ display: 'block', background: 'rgba(0,0,0,.45)' }} aria-label={`Fee ledger: ${openRow?.studentName}`} onClose={() => setOpenStudentId(null)}>
          <div className="modal-dialog modal-lg modal-dialog-scrollable">
            <div className="modal-content">
              <div className="modal-header">
                <div>
                  <p className="eyebrow">{openRow?.studentId}</p>
                  <h2 className="modal-title">{openRow?.studentName}</h2>
                </div>
                <Button type="button" variant="secondary" size="sm" onClick={() => setOpenStudentId(null)}>Close</Button>
              </div>
              <div className="modal-body">{ledger}</div>
            </div>
          </div>
        </AccessibleDialog>
      ) : null}
    </div>
  </DesktopShell></>);
};

export default InstitutionPayments;
