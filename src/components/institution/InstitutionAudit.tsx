import React, { useMemo, useState } from 'react';
import { csvCell } from '../../lib/csv';
import { Pager as MobilePager } from '../ui/Pager';
import { auditWords } from './InstitutionOverview';
import { useIsMobileViewport } from '../mobile/useIsMobileViewport';
import { MobileShell, DesktopShell, MobileCard, MobileButton, MobileInput, MobileRowCard, MOBILE_TONES, MobileSearch, MobilePillStrip } from '../mobile/MobileLayout';
import { History, RefreshCw, Search } from 'lucide-react';
import { PAGE_SIZE } from '../../lib/pageSizes';
import { CsvButton, downloadCsv, EmptyState, InstitutionPageHead, LoadingRows, Panel, Pager } from './InstitutionUi';
import { useInstitutionAudit, type InstitutionAuditEntry } from './useInstitutionAudit';
import { copyText } from '../../lib/clipboard';
import { dateInAppZone, formatAppDateTime } from '../../lib/appDate';

// Shared formula-safe cell (quotes + neutralises = + - @ leads).
const csvField = (value: unknown): string => csvCell(value);

/**
 * ISO timestamp for the export, or the raw value when it is unreadable.
 *
 * `new Date('not-a-date').toISOString()` throws RangeError. One bad `created_at`
 * (a truncated row, a hand-edited fixture) therefore aborted the whole export:
 * the click produced no file and no message. The export now always completes.
 */
const csvTimestamp = (value: string | undefined): string => {
  if (!value) return '';
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? value : parsed.toISOString();
};

const auditCsv = (rows: InstitutionAuditEntry[]): string => {
  const header = ['When', 'Action', 'Actor role', 'Target table', 'Target id', 'Detail'];
  const lines = [header.join(',')];
  for (const row of rows) {
    const detail =
      row.afterData && typeof (row.afterData as { detail?: unknown }).detail === 'string'
        ? (row.afterData as { detail: string }).detail
        : '';
    lines.push(
      [
        csvTimestamp(row.createdAt),
        row.action || '',
        row.actorRole || '',
        row.targetTable || '',
        row.targetId || '',
        detail,
      ]
        .map(csvField)
        .join(','),
    );
  }
  return lines.join('\r\n');
};

/**
 * The activity log.
 *
 * Append-only, and the screen says so: there is no delete button here, and the
 * only control is a filter. Every row is what the app itself wrote when an admin
 * deleted a paper, removed a student or changed a batch — the record exists so
 * the change can be explained later, not so it can be edited.
 */
const InstitutionAudit: React.FC = () => {
  const { entries, loading, error, reload } = useInstitutionAudit();
  const [query, setQuery] = useState('');
  const [actor, setActor] = useState('');
  const [page, setPage] = useState(1);
  const isMobileViewport = useIsMobileViewport();
  const [copied, setCopied] = useState<'idle' | 'done' | 'failed'>('idle');
  const copyJson = async () => setCopied((await copyText(JSON.stringify(filtered, null, 2))) ? 'done' : 'failed');
  const t = MOBILE_TONES.institution;


  const actors = useMemo(
    () => [...new Set(entries.map((entry) => entry.actorRole || '').filter(Boolean))].sort(),
    [entries],
  );

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return entries.filter((entry) => {
      if (actor && (entry.actorRole || '') !== actor) return false;
      if (!needle) return true;
      return `${entry.action || ''} ${entry.targetTable || ''} ${entry.targetId || ''}`
        .toLowerCase()
        .includes(needle);
    });
  }, [entries, query, actor]);

  const pageRows = useMemo(() => {
    const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE.audit));
    const current = Math.min(page, pages);
    const start = (current - 1) * PAGE_SIZE.audit;
    const rows = filtered.slice(start, start + PAGE_SIZE.audit);
    return {
      rows,
      page: current,
      pages,
      total: filtered.length,
      from: filtered.length === 0 ? 0 : start + 1,
      to: start + rows.length,
    };
  }, [filtered, page]);

  return (<>{isMobileViewport && <MobileShell tone="institution">
      <MobileSearch aria-label="Search activity" placeholder="Filter action or target..." value={query} onChange={e=>{setQuery(e.target.value);setPage(1)}} action={<><MobileButton variant="ghost" className="!px-2.5 !py-2" onClick={reload}>Refresh</MobileButton><MobileButton variant="ghost" className="!px-2.5 !py-2" onClick={()=>downloadCsv(`activity-${dateInAppZone()}.csv`, auditCsv(filtered))}>CSV</MobileButton></>} />
      {actors.length > 1 && <MobilePillStrip items={['',...actors].map(id=>({id,label:id?id.replace(/_/g,' '):'All',active:actor===id}))} onSelect={id=>{setActor(id);setPage(1)}} />}
      <div className="flex items-center justify-between gap-2">
        <p className={`sc-text-11 ${t.muted}`} role="status">{copied === 'done' ? `${filtered.length} entries copied.` : copied === 'failed' ? 'The browser did not allow copying.' : `${filtered.length} entries`}</p>
        <MobileButton variant="ghost" className="!px-2.5 !py-1.5 sc-text-11" disabled={!filtered.length} onClick={() => void copyJson()}>Copy JSON</MobileButton>
      </div>
      {error && <p role="alert" className="sc-text-11 text-rose-600 dark:text-rose-400">{error}</p>}
      <div className="space-y-2">
        {pageRows.rows.map(entry=>(
          <MobileCard key={entry.id} className="!p-3">
            <p className={`sc-text-10 ${t.muted}`}>{[entry.createdAt?new Date(entry.createdAt).toLocaleString('en-IN',{day:'2-digit',month:'short',hour:'numeric',minute:'2-digit'}):'', (entry.actorRole||entry.actorId||'').replace(/_/g,' ')].filter(Boolean).join(' · ')}</p>
            <h2 className="mt-0.5 text-xs font-bold">{auditWords(entry.action)}</h2>
            {(entry.targetId||entry.targetTable) && <p className={`truncate sc-text-10 ${t.accent}`}>{entry.targetId||entry.targetTable}</p>}
          </MobileCard>
        ))}
        {!pageRows.rows.length && <MobileCard><p className={`text-center text-xs ${t.muted}`}>{loading?'Loading activity…':'No activity recorded.'}</p></MobileCard>}
      </div>
      <MobilePager page={pageRows.page - 1} pageSize={PAGE_SIZE.audit} total={pageRows.total} noun="entries" onPageChange={(next) => setPage(next + 1)} />
    </MobileShell>}<DesktopShell className="h-full"><div className="inst-stack">
      <InstitutionPageHead
        eyebrow="Campus · School office"
        title="Activity log"
        sub="Destructive and sensitive actions, appended as they happen. Read-only."
        actions={
          <>
            <CsvButton
              onClick={() => downloadCsv(`activity-${dateInAppZone()}.csv`, auditCsv(filtered))}
              disabled={filtered.length === 0}
            />
            <button type="button" className="btn btn-outline-secondary" onClick={reload}>
              <RefreshCw size={16} aria-hidden="true" />
              <span>Refresh</span>
            </button>
          </>
        }
      />

      {error ? (
        <div className="notice notice-bad" role="alert">
          {error}
        </div>
      ) : null}

      <Panel title="Recorded actions" id="inst-audit-title" flush>
        <div className="inst-toolbar" style={{ padding: 16, marginBottom: 0 }}>
          <div className="inst-toolbar-grow">
            <label className="form-label" htmlFor="audit-search">
              Search
            </label>
            <div style={{ position: 'relative' }}>
              <Search
                size={16}
                aria-hidden="true"
                style={{ position: 'absolute', left: 12, top: 12, color: 'var(--rg-muted)' }}
              />
              <input
                id="audit-search"
                type="search"
                className="form-control"
                style={{ paddingLeft: 34 }}
                placeholder="Action or target"
                value={query}
                onChange={(event) => {
                  setQuery(event.target.value);
                  setPage(1);
                }}
              />
            </div>
          </div>
          <div>
            <label className="form-label" htmlFor="audit-actor">
              Actor
            </label>
            <select
              id="audit-actor"
              className="form-select"
              value={actor}
              onChange={(event) => {
                setActor(event.target.value);
                setPage(1);
              }}
            >
              <option value="">Everyone</option>
              {actors.map((role) => (
                <option key={role} value={role}>
                  {role}
                </option>
              ))}
            </select>
          </div>
        </div>

        {loading ? (
          <div style={{ padding: 16 }}>
            <LoadingRows rows={4} />
          </div>
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={History}
            title={entries.length === 0 ? 'Nothing recorded yet' : 'No match'}
            text={
              entries.length === 0
                ? 'When an admin deletes a paper, unenrols a student or changes a batch, the action is written here.'
                : 'Try a different action or clear the actor filter.'
            }
          />
        ) : (
          <>
            <div className="table-scroll sc-mob-card-table">
              <table className="table-data">
                <caption className="visually-hidden">Admin activity</caption>
                <thead>
                  <tr>
                    <th scope="col">When</th>
                    <th scope="col">Action</th>
                    <th scope="col">Target</th>
                    <th scope="col">Actor</th>
                    <th scope="col">Detail</th>
                  </tr>
                </thead>
                <tbody>
                  {pageRows.rows.map((entry) => {
                    const detail =
                      entry.afterData && typeof (entry.afterData as { detail?: unknown }).detail === 'string'
                        ? (entry.afterData as { detail: string }).detail
                        : '';
                    return (
                      <tr key={entry.id}>
                        <td data-label="When" className="num-muted">
                          {formatAppDateTime(entry.createdAt)}
                        </td>
                        <td data-label="Action" className="sc-mob-td-primary">
                          <span className="person-name">{entry.action || 'action'}</span>
                        </td>
                        <td data-label="Target">
                          {entry.targetTable || '—'}
                          {entry.targetId ? <span className="person-meta">{entry.targetId}</span> : null}
                        </td>
                        <td data-label="Actor">{entry.actorRole || '—'}</td>
                        <td data-label="Detail" className="num-muted">{detail || '—'}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <Pager
              page={pageRows.page}
              pages={pageRows.pages}
              total={pageRows.total}
              from={pageRows.from}
              to={pageRows.to}
              onPage={setPage}
              label="entries"
            />
          </>
        )}
      </Panel>
    </div></DesktopShell></>);
};

export default InstitutionAudit;
