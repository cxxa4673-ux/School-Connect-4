import React, { useEffect, useRef, useState } from 'react';
import { useIsMobileViewport } from '../mobile/useIsMobileViewport';
import { DesktopShell, MobileShell, MobileCard, MobileRowCard, MobileButton, MobileBadge, MobileSectionTitle, MobilePillStrip } from '../mobile/MobileLayout';
import { Database, Download, RefreshCw, CheckCircle2, AlertTriangle, ShieldAlert } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { getStorageMode } from '../../lib/config';
import {
  listQuestionBanks,
  installQuestionBank,
  deactivateQuestionBank,
  QUESTION_BANK_CHANGED_EVENT,
  type QuestionBankSummary,
} from '../../services/questionBankService';
import { Button } from '../ui/Button';
import { Chip } from '../ui/Chip';

/**
 * Staff panel: install the question banks that ship with School-Connect
 * (JEE Main and WBJEE PYQ papers, plus the NEET-UG / AIPMT PYQ bank).
 *
 * Nothing is fetched until the panel is opened — the dashboards render this on
 * every visit and the list is only interesting when someone wants to install.
 *
 * Supabase mode: the server writes the rows (service role) and we re-hydrate,
 * so the papers show up in the Test Series / PYQ Explorer for everyone.
 * Local/demo mode: the server returns the papers and they are stored on this
 * device through AppContext.importQuestionBank.
 */
/**
 * Tell the rest of the screen that the bank changed — the 📚 Question Bank
 * panel re-reads its taxonomy, so an exam that was sitting at "(0 — install
 * nahi hua)" gets its questions the moment the install finishes.
 */
const announceBankChange = () => {
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(QUESTION_BANK_CHANGED_EVENT));
};

export const QuestionBankManager: React.FC = () => {
  const isMobileViewport = useIsMobileViewport();
  const { importQuestionBank, refreshSyncErrors, currentUser, platformAdmin = false } = useApp();
  const isStaff =
    currentUser?.role === 'teacher' ||
    currentUser?.role === 'institution_admin' ||
    Boolean(platformAdmin);

  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [banks, setBanks] = useState<QuestionBankSummary[] | null>(null);
  const [serverCanInstall, setServerCanInstall] = useState(true);
  const [installing, setInstalling] = useState<string | null>(null);
  const [deactivating, setDeactivating] = useState<string | null>(null);
  const [confirmDeactivate, setConfirmDeactivate] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  useEffect(() => {
    if (!confirmDeactivate) return undefined;
    const timer = window.setTimeout(() => setConfirmDeactivate(null), 5000);
    return () => window.clearTimeout(timer);
  }, [confirmDeactivate]);

  const load = async (showStatus = false) => {
    setLoading(true);
    setMsg(showStatus ? { ok: true, text: 'Refreshing question bank status…' } : null);
    let result: Awaited<ReturnType<typeof listQuestionBanks>>;
    try {
      result = await listQuestionBanks();
    } catch {
      if (!alive.current) return;
      setBanks([]);
      setMsg({ ok: false, text: 'Could not load the question banks. Retry.' });
      return;
    } finally {
      if (alive.current) setLoading(false);
    }
    if (!alive.current) return;
    if (!result.ok) {
      setBanks([]);
      setMsg({ ok: false, text: result.message || 'Could not load the question banks.' });
      return;
    }
    setBanks(result.banks);
    setServerCanInstall(result.serverCanInstall);
    if (showStatus) setMsg({ ok: true, text: 'Question bank status refreshed.' });
  };

  const toggle = () => {
    const next = !open;
    setOpen(next);
    if (next && banks === null) void load();
  };

  const install = async (bank: QuestionBankSummary) => {
    setInstalling(bank.id);
    setMsg(null);
    let result: Awaited<ReturnType<typeof installQuestionBank>>;
    try {
      result = await installQuestionBank(bank.id);
    } catch {
      if (!alive.current) return;
      setMsg({ ok: false, text: 'Install did not reach the server. Retry.' });
      return;
    } finally {
      // Left `setInstalling(null)` unsaid, the Install button for this bank
      // stayed disabled after a throw while the panel showed nothing.
      if (alive.current) setInstalling(null);
    }
    if (!alive.current) return;
    if (!result.ok) {
      setMsg({ ok: false, text: result.message });
      return;
    }
    if (result.mode === 'local') {
      importQuestionBank({ tests: result.tests || [], questions: result.questions || [] });
      setMsg({ ok: true, text: `${result.message} Open the Test Series or PYQ Explorer to use them.` });
      announceBankChange();
      return;
    }
    // The rows are in the database; pull them into this session and update the
    // installed counters without a second round trip.
    refreshSyncErrors();
    setBanks((prev) =>
      (prev || []).map((b) =>
        b.id === bank.id && result.installed
          ? { ...b, installed: { tests: result.installed.tests, questions: result.installed.questions } }
          : b
      )
    );
    setMsg({ ok: true, text: `${result.message} Students can find these papers under ${bank.exam} in the Test Series and PYQ Explorer.` });
    announceBankChange();
  };

  const deactivate = async (bank: QuestionBankSummary) => {
    setDeactivating(bank.id);
    setConfirmDeactivate(null);
    setMsg(null);
    let result: Awaited<ReturnType<typeof deactivateQuestionBank>>;
    try {
      result = await deactivateQuestionBank(bank.id);
    } catch {
      if (!alive.current) return;
      setMsg({ ok: false, text: 'Deactivate did not reach the server. Retry.' });
      setDeactivating(null);
      return;
    } finally {
      if (alive.current) setDeactivating(null);
    }
    if (!alive.current) return;
    if (!result.ok) {
      setMsg({ ok: false, text: result.message });
      return;
    }
    refreshSyncErrors();
    setBanks((prev) =>
      (prev || []).map((b) => (b.id === bank.id ? { ...b, installed: { tests: 0, questions: 0 } } : b))
    );
    setMsg({ ok: true, text: result.message });
    announceBankChange();
  };

  const localMode = getStorageMode() !== 'supabase';

  // Exam filter. The manager lists banks from several exams (5 JEE Main, 1
  // NEET UG here), and "install/update the exam I am working on" is the normal
  // job — scanning a mixed list for it was the papercut. The chips are built
  // from the banks actually returned, so a new exam shows up with no code
  // change; with a single exam in the list the row is noise and is not shown.
  const [examFilter, setExamFilter] = useState('');
  const examTabs = React.useMemo(() => {
    const counts = new Map<string, number>();
    for (const bank of banks || []) counts.set(bank.exam, (counts.get(bank.exam) || 0) + 1);
    return [...counts.entries()].sort((a, b) => a[0].localeCompare(b[0], 'en', { sensitivity: 'base' }));
  }, [banks]);
  // A reload can drop the filtered exam (bank removed from the bundle); fall
  // back to All rather than leaving the list inexplicably empty.
  React.useEffect(() => {
    if (examFilter && !examTabs.some(([exam]) => exam === examFilter)) setExamFilter('');
  }, [examFilter, examTabs]);
  const visibleBanks = examFilter ? (banks || []).filter((b) => b.exam === examFilter) : banks || [];

  const isInstalledAll = (bank: QuestionBankSummary) =>
    !!bank.installed && bank.installed.tests === bank.tests.length && bank.installed.questions >= bank.questionCount;
  /** ~5k-question ExamGOAL banks cannot be stored on-device in local/demo mode.
   * Repository-backed banks need the server-side activation store as well. */
  const isLocalBlocked = (bank: QuestionBankSummary) => localMode && (Boolean(bank.supabaseOnly) || Boolean(bank.repositoryBacked));
  const pendingBanks = visibleBanks.filter((b) => !isInstalledAll(b) && !isLocalBlocked(b));
  const [installingAll, setInstallingAll] = useState(false);
  const installAll = async () => {
    if (!pendingBanks.length) return;
    setInstallingAll(true);
    let done = 0;
    let failed = 0;
    const catalogWarnings = new Set<string>();
    for (const bank of pendingBanks) {
      let result: Awaited<ReturnType<typeof installQuestionBank>>;
      try {
        result = await installQuestionBank(bank.id);
      } catch {
        // One rejected install used to abort the whole loop with the flag still
        // set: the button stayed disabled and the remaining banks were skipped
        // without a word. Count it as a failure and carry on.
        failed += 1;
        continue;
      }
      if (!alive.current) return;
      if (!result.ok) {
        failed += 1;
        continue;
      }
      done += 1;
      if (result.mode === 'supabase' && result.catalogReady === false) catalogWarnings.add(bank.exam);
      if (result.mode === 'local') importQuestionBank({ tests: result.tests || [], questions: result.questions || [] });
      else {
        setBanks((prev) =>
          (prev || []).map((b) =>
            b.id === bank.id && result.installed ? { ...b, installed: { tests: result.installed.tests, questions: result.installed.questions } } : b
          )
        );
      }
    }
    if (!localMode) refreshSyncErrors();
    if (done > 0) announceBankChange();
    setInstallingAll(false);
    setMsg({
      ok: failed === 0,
      text: (failed === 0
        ? `${done} bank${done === 1 ? '' : 's'} installed. Students can find installed papers by selecting the matching exam${localMode ? ' on this device' : ''}.`
        : `${done} installed, ${failed} failed — try the failed banks individually.`)
        + (catalogWarnings.size ? ` Exam selector could not be updated; add ${[...catalogWarnings].join(', ')} in Exams & Classes.` : ''),
    });
  };

  return (
    <>
      {isMobileViewport && (
        <MobileShell tone="admin">
          <MobileCard tone="admin" className="space-y-2">
            <h2 className="text-sm font-bold">Ready-made question banks{banks ? ` (${banks.length})` : ''}</h2>
            <p className="sc-text-11 opacity-80 leading-relaxed">Installing adds ready-made papers to the Test Series and their questions to the PYQ Explorer{localMode ? ' on this device' : ' for students who select the matching exam'}. Installing again refreshes a bank in place.</p>
            {!isStaff && <p className="mt-2 sc-text-11 text-amber-400">Only teachers and institution admins can install question banks.</p>}
          </MobileCard>
          {msg && <MobileCard tone="admin"><p className={`sc-text-11 ${msg.ok ? 'text-emerald-500' : 'text-rose-500'}`}>{msg.text}</p></MobileCard>}
          {loading && <MobileCard tone="admin"><p className="sc-text-11 opacity-70">Loading available banks...</p></MobileCard>}
          {!loading && banks && banks.length === 0 && !msg && <MobileCard tone="admin"><p className="sc-text-11 opacity-70">No question banks are available yet.</p></MobileCard>}
          {!loading && banks && banks.length > 0 && !serverCanInstall && !localMode && (
            <MobileCard tone="admin"><p className="sc-text-11 text-amber-400">This server cannot write to the database right now, so installs will not work until the site finishes its setup.</p></MobileCard>
          )}
          {!loading && banks && examTabs.length > 1 && (
            <MobilePillStrip
              tone="admin"
              items={[{ id: '', label: `All (${banks.length})`, active: !examFilter }, ...examTabs.map(([exam, count]) => ({ id: exam, label: `${exam} (${count})`, active: examFilter === exam }))]}
              onSelect={(id) => setExamFilter(id)}
            />
          )}
          {!loading && banks && banks.length > 1 && (
            <MobileCard tone="admin">
              <div className="flex items-center justify-between gap-2">
                <p className="sc-text-11 opacity-80">{pendingBanks.length === 0 ? (examFilter ? `${examFilter} ke sab banks installed hain.` : 'Every bundled bank is installed.') : `${pendingBanks.length} of ${visibleBanks.length} bank(s) pending`}</p>
                <MobileButton tone="admin" variant="solid" disabled={!isStaff || installingAll || installing !== null || pendingBanks.length === 0} onClick={() => void installAll()}>
                  {installingAll ? 'Installing...' : pendingBanks.length === 0 ? 'All installed' : 'Install / update all'}
                </MobileButton>
              </div>
            </MobileCard>
          )}
          {visibleBanks.length > 0 && <MobileCard tone="admin" className="space-y-2">
          {visibleBanks.map((bank) => {
            const installedAll = !!bank.installed && bank.installed.tests === bank.tests.length && bank.installed.questions >= bank.questionCount;
            const updateAvailable = !!bank.installed && bank.installed.tests === bank.tests.length && bank.installed.questions > 0 && bank.installed.questions < bank.questionCount;
            const busy = installing === bank.id;
            const localBlocked = isLocalBlocked(bank);
            return (
              <MobileRowCard
                key={bank.id}
                tone="admin"
                title={bank.title}
                sub={<span className="opacity-70">{bank.tests.length} papers · {bank.questionCount} questions{installedAll ? ' · installed' : updateAvailable ? ` · update ${bank.installed?.questions} → ${bank.questionCount}` : bank.installed ? ' · partly installed' : ''}</span>}
                right={<MobileBadge tone="admin">{bank.exam}</MobileBadge>}
              >
                <div className="flex flex-wrap gap-2">
                  <MobileButton tone="admin" variant="solid" disabled={!isStaff || busy || installing !== null || deactivating !== null || localBlocked} onClick={() => void install(bank)}>
                    {bank.repositoryBacked ? (busy ? 'Activating...' : installedAll ? 'Re-activate' : 'Activate') : busy ? 'Installing...' : installedAll ? 'Reinstall / update' : updateAvailable ? 'Update' : 'Install'}
                  </MobileButton>
                  {bank.repositoryBacked && installedAll && (
                    <MobileButton tone="admin" variant="ghost" disabled={!isStaff || deactivating === bank.id || busy || installing !== null || installingAll} onClick={() => (confirmDeactivate === bank.id ? void deactivate(bank) : setConfirmDeactivate(bank.id))}>
                      {deactivating === bank.id ? 'Deactivating...' : confirmDeactivate === bank.id ? 'Confirm deactivate' : 'Deactivate'}
                    </MobileButton>
                  )}
                </div>
              </MobileRowCard>
            );
          })}
          </MobileCard>}
        </MobileShell>
      )}
      <DesktopShell className="h-full">
    <section className="rounded-xl border border-slate-800 bg-slate-900/70" aria-label="Question banks">
      <Button variant="ghost"
        type="button"
        onClick={toggle}
        aria-expanded={open}
        className="w-full flex items-center justify-between gap-3 px-4 py-3 text-left"
      >
        <span className="flex items-center gap-2 text-sm font-bold text-white">
          <Database className="w-4 h-4 text-cyan-400" />
          Question banks
          <span className="hidden sm:inline text-xs font-medium text-slate-400">
            Install available PYQ banks by exam
          </span>
        </span>
        <span className="text-xs font-semibold text-cyan-300">{open ? 'Hide' : 'Install / update'}</span>
      </Button>

      {open && (
        <div className="px-4 pb-4 space-y-3 border-t border-slate-800 pt-3">
          <p className="text-xs text-slate-400 leading-relaxed">
            Installing adds ready-made papers to the Test Series and their questions to the PYQ Explorer
            {localMode ? ' on this device.' : ' for students who select the matching exam.'} Installing again refreshes a bank in place. Community banks may be incomplete or unverified; review their source and answers before use.
            Banks marked REPOSITORY-BACKED work differently: activation is a single server-side flag — the papers and questions are served from this application and NOTHING is copied into the database. Deactivating takes them offline again instantly; the activation row is kept for the audit trail.
          </p>

          {!isStaff && (
            <div className="flex items-start gap-2 text-xs text-amber-200 bg-amber-500/10 border border-amber-500/30 rounded-lg p-2.5">
              <ShieldAlert className="w-3.5 h-3.5 mt-0.5 shrink-0" />
              Only teachers and institution admins can install question banks.
            </div>
          )}

          {msg && (
            <div
              role="status"
              className={`py-2 px-3 rounded-lg text-xs border ${
                msg.ok ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-300' : 'bg-rose-500/10 border-rose-500/40 text-rose-200'
              }`}
            >
              {msg.text}
            </div>
          )}

          {loading && <p className="text-xs text-slate-400">Loading available banks…</p>}

          {!loading && banks && examTabs.length > 1 && (
            <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter question banks by exam">
              <Chip selected={!examFilter} onClick={() => setExamFilter('')}>
                Sab ({banks.length})
              </Chip>
              {examTabs.map(([exam, count]) => (
                <Chip key={exam} selected={examFilter === exam} onClick={() => setExamFilter(exam)}>
                  {exam} ({count})
                </Chip>
              ))}
            </div>
          )}

          {!loading && banks && banks.length > 1 && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-cyan-500/30 bg-cyan-500/5 p-2.5">
              <span className="text-xs text-slate-300">
                {pendingBanks.length === 0
                  ? examFilter
                    ? `${examFilter} ke sab banks installed hain.`
                    : 'Every bundled bank is installed.'
                  : `${pendingBanks.length} of ${visibleBanks.length} ${examFilter ? `${examFilter} ` : ''}bank${visibleBanks.length === 1 ? '' : 's'} still to install — one click sets up everything students need.`}
              </span>
              <Button variant="ghost"
                type="button"
                disabled={!isStaff || installingAll || installing !== null || pendingBanks.length === 0}
                onClick={() => void installAll()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-bold transition"
                data-testid="install-all-banks"
              >
                {installingAll ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
                {installingAll ? 'Installing…' : pendingBanks.length === 0 ? 'All installed' : `Install / update${examFilter ? ` ${examFilter}` : ' all'} (${pendingBanks.reduce((n, b) => n + b.questionCount, 0)} questions)`}
              </Button>
            </div>
          )}

          {!loading && banks && banks.length === 0 && !msg && (
            <p className="text-xs text-slate-400">No question banks are available yet.</p>
          )}

          {!loading && banks && banks.length > 0 && !serverCanInstall && !localMode && (
            <div className="flex items-start gap-2 text-xs text-amber-200 bg-amber-500/10 border border-amber-500/30 rounded-lg p-2.5">
              <AlertTriangle className="w-3.5 h-3.5 mt-0.5 shrink-0" />
              This server cannot write to the database right now, so installs will not work until whoever runs the site finishes its setup.
            </div>
          )}

          <ul className="space-y-2" aria-label="Available question banks">
            {visibleBanks.map((bank) => {
              const installedAll = bank.installed && bank.installed.tests === bank.tests.length && bank.installed.questions >= bank.questionCount;
              /** Every paper is already installed but the server carries MORE
               *  questions than what is installed (e.g. the ExamGOAL bank
               *  gained restored questions in a newer deploy) — this is an
               *  in-place refresh, not a partial install. */
              const updateAvailable =
                bank.installed &&
                bank.installed.tests === bank.tests.length &&
                bank.installed.questions > 0 &&
                bank.installed.questions < bank.questionCount;
              const partly = bank.installed && !installedAll && !updateAvailable && bank.installed.tests > 0;
              const busy = installing === bank.id;
              const localBlocked = isLocalBlocked(bank);
              return (
                <li key={bank.id} className="rounded-lg border border-slate-800 bg-slate-950/60 p-3">
                  <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-sm font-bold text-white">{bank.title}</h3>
                        <span className="text-xs font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-blue-500/15 text-blue-300 border border-blue-500/30">
                          {bank.exam}
                        </span>
                        {bank.repositoryBacked && (
                          <span
                            className="text-xs font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-indigo-500/15 text-indigo-300 border border-indigo-500/30"
                            title="Served from this application — activation is a single server-side flag; nothing is copied into the database"
                          >
                            Repository-backed
                          </span>
                        )}
                        {!bank.installed && serverCanInstall && !localMode && (
                          <span className="text-xs font-semibold text-amber-300">Install status unavailable — refresh to check</span>
                        )}
                        {installedAll && (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-300">
                            <CheckCircle2 className="w-3.5 h-3.5" /> {bank.repositoryBacked ? 'Activated' : 'Installed'}
                          </span>
                        )}
                        {updateAvailable && (
                          <span className="text-xs font-semibold text-cyan-300">
                            Update available — {bank.installed?.questions} → {bank.questionCount} questions
                          </span>
                        )}
                        {partly && (
                          <span className="text-xs font-semibold text-amber-300">
                            Partly installed ({bank.installed?.tests}/{bank.tests.length} papers)
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-400 mt-1 leading-relaxed">{bank.description}</p>
                      <p className="text-xs text-slate-300 mt-1">
                        {bank.tests.length} paper{bank.tests.length === 1 ? '' : 's'} · {bank.questionCount} questions
                      </p>
                      <ul className="mt-1 text-xs text-slate-500 space-y-0.5">
                        {bank.tests.slice(0, 6).map((t) => (
                          <li key={t.id}>
                            • {t.title} <span className="text-slate-600">({t.questionCount} Q)</span>
                          </li>
                        ))}
                        {bank.tests.length > 6 && (
                          <li className="text-slate-600">
                            … + {bank.tests.length - 6} more papers
                          </li>
                        )}
                      </ul>
                      {localBlocked && (
                        <p className="mt-1.5 flex items-start gap-1.5 text-xs text-amber-300">
                          <AlertTriangle className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                          {bank.repositoryBacked
                            ? 'Activation needs this site’s database backend — there is nothing to install on this device.'
                            : "Too large for on-device storage — install needs this site's database backend."}
                        </p>
                      )}
                      <p className="text-xs text-slate-500 mt-1.5">Licence: {bank.licence}</p>
                    </div>
                    <div className="shrink-0 flex flex-col items-stretch gap-1.5">
                      <Button variant="ghost"
                        type="button"
                        disabled={!isStaff || busy || installing !== null || deactivating !== null || localBlocked}
                        onClick={() => install(bank)}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-cyan-600 hover:bg-cyan-500 disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-bold transition"
                      >
                        {busy ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
                        {bank.repositoryBacked
                          ? busy
                            ? 'Activating…'
                            : installedAll
                              ? 'Re-activate'
                              : 'Activate'
                          : busy
                            ? 'Installing…'
                            : installedAll
                              ? 'Reinstall / update'
                              : updateAvailable
                                ? 'Update'
                                : 'Install'}
                      </Button>
                      {bank.repositoryBacked && installedAll && (
                        <Button variant="ghost"
                          type="button"
                          disabled={!isStaff || deactivating === bank.id || busy || installing !== null || installingAll}
                          onClick={() =>
                            confirmDeactivate === bank.id ? void deactivate(bank) : setConfirmDeactivate(bank.id)
                          }
                          className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg border border-rose-500/40 text-rose-300 hover:bg-rose-500/10 disabled:opacity-50 disabled:cursor-not-allowed text-xs font-bold transition"
                        >
                          {deactivating === bank.id && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
                          {confirmDeactivate === bank.id ? 'Confirm deactivate' : 'Deactivate'}
                        </Button>
                      )}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>

          {banks && (
            <Button variant="ghost" type="button" onClick={() => void load(true)} disabled={loading} className="text-xs font-semibold text-slate-400 hover:text-slate-200 inline-flex items-center gap-1">
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              {loading ? 'Refreshing status…' : 'Refresh status'}
            </Button>
          )}
        </div>
      )}
    </section>
      </DesktopShell>
    </>
  );
};
