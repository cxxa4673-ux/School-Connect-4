import React, { useMemo, useRef, useState } from 'react';
import { saveCsv, toCsv } from '../../lib/csv';
import { useIsMobileViewport } from '../mobile/useIsMobileViewport';
import { MobileShell, DesktopShell, MobileCard, MobileButton, MobileInput, MobileRowCard, MobileKpiGrid, MobileKpi, MobileBadge, MOBILE_TONES, MobileSearch, MobileMiniStat, MobileTap } from '../mobile/MobileLayout';
import { useEscapeClose } from '../../lib/useEscapeClose';
import { Award, Search, Trash2, Users } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { Test } from '../../types';
import { hasCampusCap } from '../../lib/designations';
import { ClientPager, EmptyState, InstitutionPageHead, Panel } from './InstitutionUi';
import { useClientPage } from '../../lib/useClientPage';
import { PAGE_SIZE } from '../../lib/pageSizes';

interface RankRow {
  attemptId: string;
  userName: string;
  studentId: string;
  score: number;
  maxScore: number;
  accuracy: number;
  completedAt: string;
}

const statusTone = (status: Test['status']): string => {
  if (status === 'published') return 'badge-good';
  if (status === 'closed') return 'badge-soft';
  return 'badge-warn';
};

/**
 * Campus papers and their results.
 *
 * Two columns, one screen: the paper list on the left, and — once a paper is
 * picked — who sat it and where they placed. Assignment to a batch writes
 * straight onto `batch.assignedTests`, which is the field the learner side
 * already reads, so this screen does not invent a second audience model.
 */
const InstitutionTests: React.FC<{ studentId?: string | null; onClearScope?: () => void }> = ({
  studentId,
  onClearScope,
}) => {
  const {
    tests,
    testAttempts,
    institution,
    currentUser,
    updateInstitution,
    deleteTest,
    logInstitutionEvent,
    setCurrentView,
  } = useApp();
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const resultsRef = useRef<HTMLDivElement>(null);
  const [confirmDelete, setConfirmDelete] = useState<Test | null>(null);
  // Escape dismisses the delete confirmation instead of forcing a mouse hunt.
  useEscapeClose(Boolean(confirmDelete), () => setConfirmDelete(null));
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const isMobileViewport = useIsMobileViewport();
  const t = MOBILE_TONES.institution;


  const canManage = hasCampusCap(currentUser, 'C3');
  const batches = institution.batches || [];

  // Papers reach students through a batch, so "no batches" is the one empty
  // state on this screen that can be acted on. One element, two panels: the
  // audience picker and the paper list both need it, and the button budget
  // counts markup, not renders.
  const createBatchAction = (
    <button
      type="button"
      className="btn btn-primary btn-sm"
      onClick={() => setCurrentView('institution-batches')}
    >
      Create a batch
    </button>
  );

  /**
   * One child's papers.
   *
   * The office usually asks "what did this kid sit?" rather than "who topped
   * this paper", so the same screen answers both: arriving from a student's
   * sheet narrows the paper list to the batches they are in (plus anything they
   * have already attempted) and the results column to their own attempts.
   */
  const scopeKey = (studentId || '').toUpperCase();
  const scopedRow = scopeKey
    ? (institution.enrolledStudents || []).find((row) => String(row.studentId || '').toUpperCase() === scopeKey)
    : undefined;
  const scopedBatchIds = new Set(
    (institution.batches || [])
      .filter((batch) => String(batch.id) === String(scopedRow?.batchId || ''))
      .map((batch) => String(batch.id)),
  );
  const scopedTestIds = useMemo(() => {
    if (!scopeKey) return null;
    const ids = new Set<string>();
    for (const attempt of testAttempts || []) {
      if (String(attempt.userSchoolConnectId || '').toUpperCase() === scopeKey) ids.add(attempt.testId);
    }
    for (const batch of batches) {
      if (!scopedBatchIds.has(String(batch.id))) continue;
      for (const id of batch.assignedTests || []) ids.add(id);
    }
    return ids;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scopeKey, testAttempts, batches, scopedRow?.batchId]);

  /**
   * Everything this view may show, before the search box narrows it.
   *
   * The page header counts from HERE, not from the global `tests` array: the
   * header used to say "8 papers available" over a scoped or filtered panel
   * that had four rows in it, which is exactly the mismatch the user reported
   * ("8 dikha rha hai baki sb khali"). The header states the campus total, the
   * footer states the page range, and both are computed from this list.
   */
  const campusAll = useMemo(
    () =>
      (tests || [])
        .filter((test) => (scopedTestIds ? scopedTestIds.has(test.id) : true))
        .sort((a, b) => String(b.scheduledAt || '').localeCompare(String(a.scheduledAt || ''))),
    [tests, scopedTestIds],
  );

  const campusTests = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return campusAll;
    return campusAll.filter((test) =>
      `${test.title} ${test.subject || ''} ${test.targetExam} ${test.authorName || ''}`
        .toLowerCase()
        .includes(needle),
    );
  }, [campusAll, query]);

  const campusAttemptCount = useMemo(() => {
    const ids = new Set(campusAll.map((test) => test.id));
    return (testAttempts || []).filter((attempt) => ids.has(attempt.testId)).length;
  }, [campusAll, testAttempts]);

  /**
   * Papers and results are PAGED, not cropped.
   *
   * Both lists used to render inside `.table-scroll`, which capped the panel at
   * 262px — four rows and an inner scrollbar. A campus with a term of papers
   * (and 60 attempts on the selected one) could not be read at all.
   */
  const paperPages = useClientPage(campusTests, PAGE_SIZE.papers, `${query}|${scopeKey}`);
  const pagedTests = paperPages.visible;

  const selected = useMemo(
    () => campusTests.find((test) => test.id === selectedId) || campusTests[0] || null,
    [campusTests, selectedId],
  );

  const ranks = useMemo<RankRow[]>(() => {
    if (!selected) return [];
    const rows = (testAttempts || [])
      .filter((attempt) => attempt.testId === selected.id)
      .filter((attempt) => (scopeKey ? String(attempt.userSchoolConnectId || '').toUpperCase() === scopeKey : true))
      .map((attempt) => ({
        attemptId: attempt.id,
        userName: attempt.userName,
        studentId: attempt.userSchoolConnectId || '',
        score: attempt.score,
        maxScore: attempt.maxScore,
        accuracy: attempt.accuracy,
        completedAt: attempt.completedAt,
      }));
    // A rank is only a rank if a score produced it: sort by score, then by
    // accuracy so two 40/50 papers are not announced in arbitrary order.
    return rows.sort((a, b) => b.score - a.score || b.accuracy - a.accuracy);
  }, [selected, testAttempts, scopeKey]);

  const rankPages = useClientPage(ranks, PAGE_SIZE.results, selected?.id || '');

  const assignedBatches = useMemo(() => {
    if (!selected) return new Set<string>();
    return new Set(
      batches.filter((batch) => (batch.assignedTests || []).includes(selected.id)).map((batch) => String(batch.id)),
    );
  }, [batches, selected]);

  const toggleAssignment = (batchId: string, test: Test | null = selected) => {
    if (!test) return;
    const wasAssigned = batches.some((batch) => String(batch.id) === batchId && (batch.assignedTests || []).includes(test.id));
    updateInstitution({
      batches: batches.map((batch) => {
        if (String(batch.id) !== batchId) return batch;
        const assigned = new Set(batch.assignedTests || []);
        if (wasAssigned) assigned.delete(test.id);
        else assigned.add(test.id);
        return { ...batch, assignedTests: [...assigned] };
      }),
    });
    logInstitutionEvent(wasAssigned ? 'unassign_test' : 'assign_test', test.id, { batchId }, { batchId });
  };

  const remove = (test: Test) => {
    if (!canManage) return;
    deleteTest(test.id);
    logInstitutionEvent('delete_test', test.id, test, undefined);
    setConfirmDelete(null);
    setMessage({ ok: true, text: `"${test.title}" deleted.` });
    if (selectedId === test.id) setSelectedId(null);
  };

  return (<>{isMobileViewport && <MobileShell tone="institution">
      {message && <div role={message.ok?'status':'alert'} className={`sc-text-11 rounded-xl border p-2 ${message.ok?'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400':'border-rose-500/40 bg-rose-500/10 text-rose-700 dark:text-rose-400'}`}>{message.text}</div>}
      {scopeKey && <MobileCard className="flex items-center justify-between gap-2 p-2.5"><span className="sc-text-11 truncate">Filtered: {(scopedRow?.studentName || studentId) as string} ({scopeKey})</span><MobileButton variant="ghost" onClick={() => onClearScope?.()}>Clear</MobileButton></MobileCard>}
      <MobileSearch aria-label="Search tests" placeholder="Search papers..." value={query} onChange={e=>setQuery(e.target.value)} />
      <p className={`sc-text-10 ${t.muted}`}>{campusTests.length} paper{campusTests.length===1?'':'s'} · {campusAttemptCount} attempt{campusAttemptCount===1?'':'s'}</p>
      {!batches.length && <MobileCard className="flex items-center justify-between gap-2"><p className="sc-text-11">Papers reach students through a batch.</p>{createBatchAction}</MobileCard>}
      <div className="space-y-2.5">
        {pagedTests.map(test=>{const open=selected?.id===test.id;return (
          <MobileCard key={test.id} className={`space-y-2 !p-3 ${open?'!border-[#0e5e61] dark:!border-[#5cc2ba]':''}`}>
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0"><h2 className="text-xs font-bold">{test.title}</h2><p className={`sc-text-10 ${t.muted}`}>{[test.subject, test.targetExam, test.durationMinutes?`${test.durationMinutes} mins`:'', test.totalMarks?`${test.totalMarks} marks`:''].filter(Boolean).join(' · ')}</p></div>
              {test.status && <span className={`shrink-0 rounded-lg px-2 py-0.5 sc-text-10 font-semibold capitalize ${t.accentSoft}`}>{test.status}</span>}
            </div>
            {batches.length > 0 && <div className="flex flex-wrap gap-1">{batches.map(batch=>{const on=(batch.assignedTests||[]).includes(test.id);return (
              <MobileTap key={batch.id} type="button" disabled={!canManage} aria-pressed={on} aria-label={`${on?'Unassign':'Assign'} ${test.title} ${on?'from':'to'} ${batch.name}`} onClick={()=>toggleAssignment(String(batch.id),test)} className={`rounded-lg border px-2 py-0.5 sc-text-10 font-semibold ${on?t.accentSoft:`${t.hairline} ${t.muted}`}`}>{on?'✓ ':''}{batch.name}</MobileTap>);})}</div>}
            <div className={`flex gap-1.5 border-t pt-2 ${t.hairline}`}>
              <MobileButton variant={open?'soft':'ghost'} className={`flex-1 ${open?'':t.text}`} aria-pressed={open} onClick={()=>{setSelectedId(test.id);resultsRef.current?.scrollIntoView?.({behavior:'smooth',block:'nearest'});}}>Results</MobileButton>
              {canManage && <MobileButton variant="danger" className="!bg-transparent" ariaLabel={`Delete ${test.title}`} onClick={()=>setConfirmDelete(test)}>Delete</MobileButton>}
            </div>
            {confirmDelete?.id===test.id && <div role="alertdialog" aria-label={`Delete ${test.title}`} className="space-y-2 rounded-xl border border-rose-500/40 bg-rose-500/10 p-2.5">
              <p className="sc-text-11">Delete this paper for the whole campus?</p>
              <div className="grid grid-cols-2 gap-2"><MobileButton variant="ghost" onClick={()=>setConfirmDelete(null)}>Cancel</MobileButton><MobileButton variant="danger" onClick={()=>remove(test)}>Confirm</MobileButton></div>
            </div>}
          </MobileCard>);})}
        {!pagedTests.length && <MobileCard><p className={`text-center text-xs ${t.muted}`}>No tests match these filters.</p></MobileCard>}
      </div>
      <ClientPager p={paperPages} label="papers" />
      <div ref={resultsRef}>{selected && <MobileCard className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <h2 className={`min-w-0 text-xs font-bold ${t.accent}`}>{selected.title} — Results</h2>
          <MobileButton variant="ghost" className="shrink-0" disabled={!ranks.length} onClick={()=>saveCsv(`merit-${selected.id}.csv`, toCsv(['Rank','Student','School-Connect ID','Score','Maximum','Accuracy %'], ranks.map((row,i)=>[i+1,row.userName,row.studentId,row.score,row.maxScore,Math.round(row.accuracy)])))}>Merit CSV ↗</MobileButton>
        </div>
        <div className="grid grid-cols-3 gap-2">
          <MobileMiniStat label="Attempts" value={ranks.length} />
          <MobileMiniStat label="Average" value={ranks.length?`${Math.round(ranks.reduce((sum,row)=>sum+(row.maxScore?row.score/row.maxScore*100:0),0)/ranks.length)}%`:'—'} valueClass="text-emerald-600 dark:text-emerald-400" />
          <MobileMiniStat label="Highest" value={ranks[0]?.maxScore?`${Math.round(ranks[0].score/ranks[0].maxScore*100)}%`:'—'} valueClass="text-amber-600 dark:text-amber-400" />
        </div>
        {ranks.length ? <><p className={`border-t pt-2 sc-text-10 font-bold ${t.hairline}`}>Top Scorers</p>
          {rankPages.visible.map((row)=><div key={row.attemptId} className="flex items-center justify-between gap-2 rounded-lg bg-[#edf0f2] p-2 text-xs dark:bg-[#1d292e]"><span className="truncate">#{ranks.indexOf(row)+1} {row.userName}</span><span className={`shrink-0 font-bold ${t.accent}`}>{row.maxScore?`${Math.round(row.score/row.maxScore*100)}% `:''}({row.score}/{row.maxScore})</span></div>)}
          <ClientPager p={rankPages} label="results" /></> : <p className={`sc-text-11 ${t.muted}`}>No attempt on this paper yet.</p>}
      </MobileCard>}</div>
    </MobileShell>}<DesktopShell className="h-full"><div className="inst-stack">
      <InstitutionPageHead
        eyebrow="Campus · Academics"
        title="Examinations"
        sub={`${campusAll.length} paper${campusAll.length === 1 ? '' : 's'} available · ${campusAttemptCount} attempts recorded`}
      />

      {message ? (
        <div className="notice notice-ok" role="status">
          {message.text}
        </div>
      ) : null}

      {scopeKey ? (
        <div className="notice" role="status">
          <span>
            Showing {(scopedRow?.studentName || studentId) as string} ({scopeKey}) only
          </span>
          <button type="button" className="btn btn-sm btn-outline-secondary" onClick={() => onClearScope?.()}>
            Clear filter
          </button>
        </div>
      ) : null}

      <div className="inst-split">
        <Panel
          title="Papers"
          id="inst-tests-title"
          tools={
            <div style={{ position: 'relative' }}>
              <Search
                size={15}
                aria-hidden="true"
                style={{ position: 'absolute', left: 10, top: 10, color: 'var(--rg-muted)' }}
              />
              <input
                type="search"
                className="form-control form-control-sm"
                style={{ paddingLeft: 30, minWidth: 200 }}
                placeholder="Search papers"
                aria-label="Search papers"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
              />
            </div>
          }
        >
          {campusTests.length === 0 ? (
            <EmptyState
              icon={Award}
              title={scopeKey ? 'No papers for this student yet' : 'No papers yet'}
              text={
                scopeKey
                  ? 'This student has not been set a paper and has not attempted one. Their batch assignments appear here as soon as a paper is published.'
                  : 'Papers authored by your faculty — and the platform papers your batches sit — appear here with their attempts.'
              }
              // A campus with no batch can never see a paper: papers reach
              // students through batches. Saying so without a way to act left
              // the principal on a screen with nothing to click.
              action={batches.length === 0 ? createBatchAction : null}
            />
          ) : (
            <div className="table-scroll inst-paper-table-scroll sc-mob-card-table">
              <table className="table-data">
                <caption className="visually-hidden">Campus papers</caption>
                <thead>
                  <tr>
                    <th scope="col">Paper</th>
                    <th scope="col">Subject</th>
                    <th scope="col">Status</th>
                    <th scope="col" className="text-end">
                      Marks
                    </th>
                    <th scope="col" className="text-end">
                      Attempts
                    </th>
                    <th scope="col">
                      <span className="visually-hidden">Actions</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {pagedTests.map((test) => {
                    const attemptCount = (testAttempts || []).filter((attempt) => attempt.testId === test.id).length;
                    return (
                      <tr key={test.id} aria-selected={selected?.id === test.id}>
                        <td data-label="Paper" className="sc-mob-td-primary">
                          <button type="button" className="inst-row-link" onClick={() => setSelectedId(test.id)}>
                            <span className="person-name">{test.title}</span>
                            <span className="person-meta">
                              {test.authorName || 'School-Connect'} · {test.targetExam}
                            </span>
                          </button>
                        </td>
                        <td data-label="Subject">{test.subject || '—'}</td>
                        <td data-label="Status">
                          <span className={`badge ${statusTone(test.status)}`}>{test.status || 'draft'}</span>
                        </td>
                        <td data-label="Marks" className="num">{test.totalMarks}</td>
                        <td data-label="Attempts" className="num">{attemptCount}</td>
                        <td data-label="Actions" className="cell-actions sc-mob-td-actions">
                          <button
                            type="button"
                            className="btn btn-sm btn-outline-secondary"
                            onClick={() => setSelectedId(test.id)}
                          >
                            Results
                          </button>
                          {canManage ? (
                            <button
                              type="button"
                              className="btn btn-sm btn-outline-danger"
                              onClick={() => setConfirmDelete(test)}
                              aria-label={`Delete ${test.title}`}
                            >
                              <Trash2 size={14} aria-hidden="true" />
                            </button>
                          ) : null}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
          {campusTests.length > 0 ? (
            <ClientPager p={paperPages} label="papers" />
          ) : null}
        </Panel>

        <div className="inst-stack">
          <Panel
            title={selected ? `Results · ${selected.title}` : 'Results'}
            id="inst-results-title"
            sub={selected ? `${ranks.length} attempt${ranks.length === 1 ? '' : 's'}` : 'Pick a paper to see who sat it.'}
          >
            {!selected ? (
              <EmptyState icon={Award} title="Nothing selected" text="Choose a paper from the list." />
            ) : ranks.length === 0 ? (
              <EmptyState
                icon={Award}
                title="Nobody has sat this paper"
                text="Attempts, scores and ranks appear here as soon as a student submits."
              />
            ) : (
              <div className="table-scroll">
                <table className="table-data table-compact">
                  <caption className="visually-hidden">Attempts for {selected.title}</caption>
                  <thead>
                    <tr>
                      <th scope="col">#</th>
                      <th scope="col">Student</th>
                      <th scope="col" className="text-end">
                        Score
                      </th>
                      <th scope="col" className="text-end">
                        Accuracy
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {rankPages.visible.map((row, index) => (
                      <tr key={row.attemptId}>
                        <td className="num">{rankPages.page * rankPages.pageSize + index + 1}</td>
                        <td>
                          <span className="person-name">{row.userName}</span>
                          {row.studentId ? <span className="person-meta">{row.studentId}</span> : null}
                        </td>
                        <td className="num">
                          {row.score} / {row.maxScore}
                        </td>
                        <td className="num">{Math.round(row.accuracy)}%</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            {ranks.length > 0 ? (
              <ClientPager p={rankPages} label="attempts" />
            ) : null}
          </Panel>

          {selected ? (
            <Panel
              title="Set for batches"
              id="inst-test-audience-title"
              sub={
                assignedBatches.size
                  ? `Assigned to ${assignedBatches.size} batch${assignedBatches.size === 1 ? '' : 'es'}`
                  : 'Not assigned — visible to the whole class.'
              }
            >
              {batches.length === 0 ? (
                <EmptyState
                  icon={Users}
                  title="No batches yet"
                  text="Create a batch before assigning papers."
                  action={createBatchAction}
                />
              ) : (
                <div className="inst-stack" style={{ gap: 8 }}>
                  {batches.map((batch) => {
                    const on = assignedBatches.has(String(batch.id));
                    return (
                      <label key={batch.id} className="form-check" style={{ display: 'flex', gap: 10 }}>
                        <input
                          type="checkbox"
                          className="form-check-input"
                          checked={on}
                          onChange={() => toggleAssignment(String(batch.id))}
                          disabled={!canManage}
                          aria-label={`${on ? 'Unassign' : 'Assign'} ${selected.title} to ${batch.name}`}
                        />
                        <span>
                          <span className="person-name">{batch.name}</span>
                          <span className="person-meta">
                            {batch.standardClass} · {batch.studentCount || 0} students
                          </span>
                        </span>
                      </label>
                    );
                  })}
                </div>
              )}
            </Panel>
          ) : null}
        </div>
      </div>

      {confirmDelete ? (
        <div className="modal fade show" style={{ display: 'block' }} role="dialog" aria-modal="true" aria-labelledby="inst-delete-test-title">
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content">
              <div className="modal-header">
                <h2 className="modal-title" id="inst-delete-test-title">
                  Delete this paper?
                </h2>
              </div>
              <div className="modal-body">
                <p>
                  <strong>{confirmDelete.title}</strong> and the attempts recorded against it will leave the campus
                  bank. This is appended to the activity log.
                </p>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-outline-secondary" onClick={() => setConfirmDelete(null)}>
                  Keep it
                </button>
                <button type="button" className="btn btn-danger" onClick={() => remove(confirmDelete)}>
                  Delete paper
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </div></DesktopShell></>);
};

export default InstitutionTests;
