import React, { useMemo, useState } from 'react';
import { useIsMobileViewport } from '../mobile/useIsMobileViewport';
import { MobileShell, DesktopShell, MobileCard, MobileButton, MobileInput, MobilePillStrip, MobileRowCard, MobileKpiGrid, MobileKpi, MobileBadge, MOBILE_TONES } from '../mobile/MobileLayout';
import { clickableProps } from '../../lib/a11yClickable';
import { Search, WalletCards } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { hasCampusCap } from '../../lib/designations';
import { buildStudentFeeRows, formatInr, studentFeeRowsToCsv, type StudentFeeStatus } from '../../lib/studentFeeLedger';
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

const InstitutionPayments: React.FC<{ onOpenStudent: (studentId: string) => void }> = ({ onOpenStudent }) => {
  const { institution, currentUser } = useApp();
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState<'all' | StudentFeeStatus>('all');
  const isMobileViewport = useIsMobileViewport();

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

  return (<>{isMobileViewport && <MobileShell tone="institution">
      <header className="space-y-1">
        <h1 className="text-lg font-bold">Student payments</h1>
        <p className={`text-xs ${MOBILE_TONES.institution.muted}`}>Student tuition ledger only. Campus seat-plan payments are kept separate.</p>
      </header>
      <MobileKpiGrid>
        <MobileKpi tone="institution" label="Charged" value={formatInr(rows.reduce((n,r)=>n+r.totalChargedInr,0))} sub={`${rows.length} students`} />
        <MobileKpi tone="institution" label="Collected" value={formatInr(rows.reduce((n,r)=>n+r.totalPaidInr,0))} sub="recorded payments" />
      </MobileKpiGrid>
      <MobileInput aria-label="Search students" placeholder="Search students" value={query} onChange={e=>setQuery(e.target.value)} />
      <MobilePillStrip items={['all','paid','due','partial','none'].map(id=>({id,label:id==='all'?'All':id.charAt(0).toUpperCase()+id.slice(1),active:status===id}))} onSelect={id=>setStatus(id as 'all'|StudentFeeStatus)} />
      <MobileButton tone="institution" variant="ghost" full onClick={()=>downloadCsv('student-fee-ledger.csv', studentFeeRowsToCsv(filtered))}>Export CSV</MobileButton>
      <div className="space-y-2.5">
        {paged.visible.map(row=>(
          <MobileCard key={row.studentId} tone="institution" className="space-y-1.5">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <h2 className="truncate text-sm font-bold">{row.studentName}</h2>
                <div className={`sc-text-10 ${MOBILE_TONES.institution.muted}`}>{row.studentId}{row.classLevel?` · Class ${row.classLevel}`:''}{row.batchName?` · ${row.batchName}`:''}</div>
              </div>
              <MobileBadge tone="institution">{row.status}</MobileBadge>
            </div>
            <div className="flex items-center justify-between gap-2 border-t border-slate-200 pt-1.5 dark:border-slate-800">
              <div className="sc-text-10">Paid {formatInr(row.totalPaidInr)} / {formatInr(row.totalChargedInr)}{row.balanceInr!==null?` · due ${formatInr(row.balanceInr)}`:''}</div>
              <MobileButton tone="institution" variant="soft" onClick={()=>onOpenStudent(row.studentId)}>Record payment</MobileButton>
            </div>
          </MobileCard>
        ))}
        {!paged.visible.length && <MobileCard tone="institution"><p className={`text-center text-xs ${MOBILE_TONES.institution.muted}`}>No students match these filters.</p></MobileCard>}
      </div>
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
                          {...clickableProps(() => onOpenStudent(row.studentId), `Open ${row.studentName}`)}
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
                        <Button type="button" variant="secondary" size="sm" onClick={() => onOpenStudent(row.studentId)}>
                          Open
                        </Button>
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
    </div>
  </DesktopShell></>);
};

export default InstitutionPayments;
