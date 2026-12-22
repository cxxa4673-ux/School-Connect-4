import { logger } from '../../lib/logger';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { getProgressReport, ProgressReportResponse } from '../../services/aiService';
import { getStorageMode } from '../../lib/config';
import { exportProgressReport, ProgressReportInput } from '../../utils/pdfExport';
import { shareToWhatsApp } from '../../utils/whatsappShare';
import { displayError, forViewer, userFacingMessage } from '../../lib/userFacingError';
import { isDemoUser } from '../../lib/userScope';
import { currentDemoSchool } from '../../lib/demoLocalStore';
import { appToday } from '../../lib/appDate';
import { buildDemoProgressReport } from '../../lib/demoParentReport';
import { ParentOverview } from './ParentOverview';
import { ParentScorecards } from './ParentScorecards';
import { ParentProgressGuard } from './ParentProgressGuard';
import { ParentLink } from './ParentLink';
import { getParentChild, rememberParentChild } from '../../lib/parentActiveChild';
import { requestParentSyllabusChild } from '../../lib/parentSyllabusHandoff';
import { MOBILE_HOME_RESET_EVENT, MOBILE_NAV_SELECT_EVENT } from '../layout/MobileBottomNavigation';
import { useIsMobileViewport } from '../mobile/useIsMobileViewport';
import { RoleMobilePillStrip } from '../mobile/RoleMobilePillStrip';

type ParentTab = 'overview' | 'reports' | 'link' | 'tests';

const PARENT_TAB_VIEW: Record<ParentTab, 'parent-mirror' | 'parent-reports' | 'parent-link' | 'parent-tests'> = {
  overview: 'parent-mirror',
  reports: 'parent-reports',
  link: 'parent-link',
  tests: 'parent-tests',
};

interface ParentDashboardProps {
  initialTab?: ParentTab;
}

export const ParentDashboard: React.FC<ParentDashboardProps> = ({ initialTab = 'overview' }) => {
  const {
    currentUser,
    sendChildLinkRequest,
    cancelChildLinkRequest,
    unlinkChild,
    refreshLinkStatus,
    testAttempts,
    tests,
    studentSyllabusRecords,
    childMirror,
    viewAttemptResult,
    setCurrentView,
    openDirectChat,
    childDisplayName,
  } = useApp();
  const isSupabase = getStorageMode() === 'supabase';

  const [activeTab, setActiveTab] = useState<ParentTab>(initialTab);
  const [inputChildId, setInputChildId] = useState('');
  const [linkSuccess, setLinkSuccess] = useState<string | null>(null);
  const [linkSuccessIsError, setLinkSuccessIsError] = useState(false);
  const [isGeneratingReport, setIsGeneratingReport] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);
  const [aiReport, setAiReport] = useState<ProgressReportResponse | null>(null);
  /**
   * Why the last report generation failed. It used to be logger.error() only,
   * so a parent pressed the button, watched the spinner stop, and got nothing —
   * indistinguishable from "still working".
   */
  const [reportError, setReportError] = useState<string | null>(null);
  const reportRequest = useRef(0);
  const reportOwner = useRef<{ parent: string; child: string } | null>(null);
  const reportIdentity = useRef({ parent: currentUser.id, child: '' as string | null });

  React.useEffect(() => {
    if (initialTab) {
      setActiveTab(initialTab);
    }
  }, [initialTab]);

  React.useEffect(() => {
    const onMobileHomeReset = (event: Event) => {
      const detail = (event as CustomEvent<{ view?: string }>).detail;
      if (!detail?.view || detail.view === 'parent-mirror') {
        setActiveTab('overview');
      }
    };
    const onMobileNavSelect = (event: Event) => {
      const detail = (event as CustomEvent<{ view?: string | null; kind?: string }>).detail;
      if (!detail || detail.kind !== 'tab' || !detail.view) return;
      if (detail.view === 'parent-mirror') setActiveTab('overview');
      else if (detail.view === 'parent-reports') setActiveTab('reports');
      else if (detail.view === 'parent-link') setActiveTab('link');
      else if (detail.view === 'parent-tests') setActiveTab('tests');
    };
    window.addEventListener(MOBILE_HOME_RESET_EVENT, onMobileHomeReset);
    window.addEventListener(MOBILE_NAV_SELECT_EVENT, onMobileNavSelect);
    return () => {
      window.removeEventListener(MOBILE_HOME_RESET_EVENT, onMobileHomeReset);
      window.removeEventListener(MOBILE_NAV_SELECT_EVENT, onMobileNavSelect);
    };
  }, []);

  const navigateToTab = (tab: ParentTab) => {
    setActiveTab(tab);
    setCurrentView(PARENT_TAB_VIEW[tab]);
  };

  const isMobileViewport = useIsMobileViewport();
  // Keep all four real parent destinations one tap away on phones. The desktop
  // parent tabs remain in their existing desktop-only navigation.
  const mobilePillStrip = isMobileViewport ? (
    <RoleMobilePillStrip
      role="parent"
      label="Parent sections"
      tabs={[
        { id: 'overview', label: 'Overview' },
        { id: 'reports', label: 'AI Progress Guard' },
        { id: 'tests', label: 'CBT Scorecards' },
        { id: 'link', label: 'Link Child' },
      ]}
      activeTab={activeTab}
      onSelect={(id) => navigateToTab(id as ParentTab)}
    />
  ) : null;

  // ---- Linked-child roster + active child (H19) ----
  // "Link Another Student" can link several children, but the dashboard used
  // to render `linkedChildIds[0]` everywhere with no way to look at the rest.
  const roster = useMemo(() => {
    const codes = new Set<string>();
    for (const c of currentUser.linkedChildIds || []) {
      const clean = (c || '').trim().toUpperCase();
      if (/^SC-STU-\d+$/.test(clean)) codes.add(clean);
    }
    for (const r of currentUser.sentChildRequests || []) {
      if (r.status !== 'accepted') continue;
      for (const v of [r.studentSchoolConnectId, r.childId]) {
        const clean = (v || '').trim().toUpperCase();
        if (/^SC-STU-\d+$/.test(clean)) codes.add(clean);
      }
    }
    return [...codes];
  }, [currentUser.linkedChildIds, currentUser.sentChildRequests]);
  const [activeChildId, setActiveChildId] = useState<string | null>(() => getParentChild(currentUser.id, roster));
  const selectChild = (code: string) => {
    if (!roster.includes(code)) return;
    if (code !== linkedId) { reportRequest.current += 1; setIsGeneratingReport(false); setAiReport(null); setReportError(null); }
    rememberParentChild(currentUser.id, code);
    setActiveChildId(code);
  };
  useEffect(() => {
    setActiveChildId((prev) => (prev && roster.includes(prev) ? prev : roster[0] || null));
  }, [roster]);
  const linkedId = activeChildId && roster.includes(activeChildId) ? activeChildId : roster[0] || null;
  reportIdentity.current = { parent: currentUser.id, child: linkedId };

  /**
   * The demo school's student names, by School-Connect ID.
   *
   * A demo persona's children exist only inside the demo school: no accepted
   * link request names them and no on-device account row does either, so the
   * dashboard printed the raw `SC-STU-…` code for every child. The roster in
   * the demo school IS the source of truth here.
   */
  const demoChildNames = useMemo(() => {
    const map = new Map<string, string>();
    if (!isDemoUser(currentUser)) return map;
    for (const profile of currentDemoSchool()?.profiles || []) {
      if (profile.role === 'student' && profile.schoolConnectId) {
        map.set(profile.schoolConnectId.toUpperCase(), profile.name);
      }
    }
    return map;
  }, [currentUser.id, currentUser.email]);

  /** Accepted sent-entries carry the server-stamped child name (H17). */
  const nameForChild = (code: string): string => {
    const fromLink = (currentUser.sentChildRequests || []).find(
      (r) =>
        r.status === 'accepted' &&
        ((r.studentSchoolConnectId || r.childId || '').trim().toUpperCase() === code)
    )?.childName;
    if (fromLink) return fromLink;
    if (demoChildNames.has(code)) return demoChildNames.get(code) as string;
    // A scorecard carries its author's name — a linked child who has sat a test
    // is named even when nothing else on this device knows them.
    const fromAttempt = (testAttempts || []).find(
      (a) => (a.userSchoolConnectId || '').trim().toUpperCase() === code
    )?.userName;
    if (fromAttempt) return fromAttempt;
    if (code === currentUser.linkedChildIds?.[0]) return childDisplayName;
    return code;
  };
  // B3: the real linked child's name, never a hardcoded demo student.
  const childName = linkedId ? nameForChild(linkedId) : 'No child linked yet';

  // A generated report belongs to one child. Never leave a sibling's report on
  // screen after the parent changes the active child.
  useEffect(() => {
    setAiReport(null);
    setReportError(null);
    setChatError(null);
    setIsGeneratingReport(false);
    return () => { reportRequest.current += 1; };
  }, [linkedId, currentUser.id]);

  // ---- The ACTIVE child's data (C1/C2/C6) ----
  // Supabase mode: `testAttempts` / `studentSyllabusRecords` already arrive
  // child-scoped through RLS (attempt_select_parent / ssr_select_parent).
  // Local mode: buckets are per-account, so the child's own rows come from
  // `childMirror` (their on-device buckets) — the parent's own rows must
  // never render under the child's name again.
  const attempts = useMemo(() => {
    if (!linkedId) return [];
    if (isSupabase) {
      const all = testAttempts || [];
      const mine = all.filter((a) => (a.userSchoolConnectId || '').trim().toUpperCase() === linkedId);
      if (mine.length || roster.length > 1) return mine;
      // Legacy rows predate the author-code column: with a single linked
      // child they can only be that child's.
      return all.filter((a) => !a.userSchoolConnectId);
    }
    const localAttempts = childMirror[linkedId]?.testAttempts || [];
    /**
     * A DEMO parent reads the demo CHILD's scorecards.
     *
     * The device mirror is empty for a persona (the child never signed in on
     * this device), and the old fallback was gated on `import.meta.env.DEV` —
     * so in the deployed build the parent lens said "no test results yet" while
     * the demo student it is linked to had a dozen attempts. The demo school's
     * attempts arrive in `testAttempts` already (AppContext hydrates them), and
     * every row carries the author's SC-ID, which is exactly the link.
     */
    if (localAttempts.length === 0 && isDemoUser(currentUser)) {
      return (testAttempts || []).filter(
        (a) => (a.userSchoolConnectId || '').trim().toUpperCase() === linkedId
      );
    }
    return localAttempts;
  }, [linkedId, isSupabase, testAttempts, childMirror, roster.length, currentUser]);
  const childSyllabus = useMemo(() => {
    if (!linkedId) return [];
    if (isSupabase) {
      const rec = (studentSyllabusRecords || []).find(
        (r) => (r.schoolConnectId || '').trim().toUpperCase() === linkedId
      );
      return rec?.chapters || [];
    }
    const localSyllabus = childMirror[linkedId]?.syllabus || [];
    if (localSyllabus.length === 0 && isDemoUser(currentUser)) {
      const seeded = (studentSyllabusRecords || []).find(
        (r) => (r.schoolConnectId || '').trim().toUpperCase() === linkedId
      );
      return seeded?.chapters || [];
    }
    return localSyllabus;
  }, [linkedId, isSupabase, studentSyllabusRecords, childMirror, currentUser]);
  const sortedAttempts = useMemo(
    () =>
      [...attempts].sort((a, b) => {
        const aDate = Date.parse(a.completedAt || a.startedAt || '');
        const bDate = Date.parse(b.completedAt || b.startedAt || '');
        return (Number.isFinite(bDate) ? bDate : 0) - (Number.isFinite(aDate) ? aDate : 0);
      }),
    [attempts],
  );
  const avgAccuracy = attempts.length
    ? Math.round(attempts.reduce((s, a) => s + (a.accuracy || 0), 0) / attempts.length)
    : 0;
  /**
   * The CHILD's exam, read off the child's OWN scorecards.
   *
   * The progress report used to print `currentUser.targetExam` — the PARENT's
   * profile field, which every parent account carries as a leftover sign-up
   * default ("JEE Main"). So a parent of a Class 8 school student could export a
   * report crediting their child with a JEE Main target. The parent's profile
   * has no idea what the child studies; their attempts do. No attempts → no
   * label, and the report simply omits the row.
   */
  const childExamLabel = useMemo(() => {
    const counts = new Map<string, number>();
    for (const a of attempts) {
      const label = (a.targetExam || '').trim();
      if (label) counts.set(label, (counts.get(label) ?? 0) + 1);
    }
    return [...counts.entries()].sort((x, y) => y[1] - x[1])[0]?.[0] || '';
  }, [attempts]);

  const [isLinking, setIsLinking] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const flashLinkMsg = (message: string, isError: boolean) => {
    setLinkSuccess(message);
    setLinkSuccessIsError(isError);
    setTimeout(() => { setLinkSuccess(null); setLinkSuccessIsError(false); }, 5000);
  };

  // Pull fresh link state without a logout-login (C8/H20): an accept on the
  // child's device lands here instead of staying "pending" forever.
  const handleRefreshLinks = async () => {
    if (isRefreshing) return;
    setIsRefreshing(true);
    try {
      const res = await refreshLinkStatus();
      flashLinkMsg(res.message, !res.ok);
    } catch (err) {
      // "Refresh" is how a parent finds out their child accepted the link. A
      // throw left the button idle with nothing said, so the stale "pending"
      // stayed on screen and looked like the child had not answered.
      flashLinkMsg(
        displayError(String((err as Error)?.message || err), 'Link status refresh nahi hua. Dobara try karein.'),
        true,
      );
    } finally {
      setIsRefreshing(false);
    }
  };

  const handleCancelRequest = async (requestId: string) => {
    const res = await cancelChildLinkRequest(requestId);
    flashLinkMsg(res.message, !res.ok);
  };

  const handleResend = async (code: string) => {
    const res = await sendChildLinkRequest(code);
    flashLinkMsg(res.message, !res.ok);
  };

  const handleUnlink = async (code: string) => {
    if (!window.confirm(`Unlink ${nameForChild(code)} (${code})? Their progress will leave your dashboard (chat history stays).`)) return;
    const res = await unlinkChild(code);
    flashLinkMsg(res.message, !res.ok);
  };

  // If the parent typed a child ID during signup/onboarding, it was stashed
  // (no signed-in account existed yet to send from) — pre-fill it here.
  React.useEffect(() => {
    try {
      const stashed = localStorage.getItem('sc_pending_child_link');
      if (stashed) {
        localStorage.removeItem('sc_pending_child_link');
        setInputChildId(stashed);
        navigateToTab('link');
        setLinkSuccess('We kept the ID you entered at signup — press Send link request to send it.');
        setLinkSuccessIsError(false);
        setTimeout(() => { setLinkSuccess(null); }, 6000);
      }
    } catch { /* private mode: skip the pre-fill */ }
  }, []);

  const handleLinkChild = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputChildId.trim() || isLinking) return;
    setIsLinking(true);
    try {
      const res = await sendChildLinkRequest(inputChildId);
      // Show the request status (sent / pending / error) instead of a fake "linked".
      setLinkSuccess(res.message);
      setLinkSuccessIsError(!res.ok);
      if (res.ok) setInputChildId('');
      setTimeout(() => { setLinkSuccess(null); setLinkSuccessIsError(false); }, 5000);
    } catch (err) {
      // A thrown request used to leave the parent with no message at all after
      // they pressed "Send link request".
      setLinkSuccess(
        displayError(String((err as Error)?.message || err), 'The link request could not be sent. Please try again.'),
      );
      setLinkSuccessIsError(true);
    } finally {
      setIsLinking(false);
    }
  };

  const pendingSentRequests = (currentUser.sentChildRequests || []).filter((r) => r.status !== 'accepted' && r.status !== 'rejected');

  // Aggregate stats for PDF export / WhatsApp share (M10) — derived only from
  // the active child's real rows (attempt dates give a genuine activity count;
  // there is no attendance source, so none is claimed).
  const shareStats = useMemo(() => {
    let totalTopics = 0;
    let doneTopics = 0;
    for (const ch of childSyllabus) {
      for (const t of ch.topics || []) {
        totalTopics += 1;
        if (t.completed) doneTopics += 1;
      }
    }
    const daySet = new Set<string>();
    for (const a of attempts) {
      const d = Date.parse(a.completedAt || '');
      if (Number.isFinite(d)) daySet.add(new Date(d).toDateString());
    }
    const bestPercentile = attempts.reduce<number | null>(
      (best, a) => (a.percentile != null ? Math.max(best ?? a.percentile, a.percentile) : best),
      null
    );
    return {
      syllabusPercent: totalTopics ? Math.round((doneTopics / totalTopics) * 100) : 0,
      totalTopics,
      doneTopics,
      activeDays: daySet.size,
      bestPercentile,
    };
  }, [childSyllabus, attempts]);

  const buildPdfInput = (): ProgressReportInput => ({
    targetExam: childExamLabel || undefined,
    totalTests: attempts.length,
    // `undefined` when there are no attempts, so the report says "not measured
    // yet" instead of handing a parent a 0 their child never scored.
    avgScore: attempts.length
      ? Math.round(attempts.reduce((s, a) => s + (a.score || 0), 0) / attempts.length)
      : undefined,
    avgAccuracy: attempts.length ? avgAccuracy : undefined,
    bestPercentile: shareStats.bestPercentile ?? undefined,
    syllabusPercent: shareStats.totalTopics ? shareStats.syllabusPercent : undefined,
    completedTopics: shareStats.doneTopics,
    totalTopics: shareStats.totalTopics,
  });

  /** The demo starts with a clearly labelled on-device preview. An explicit
   * AI request uses the same authenticated API and budgets as real accounts. */
  const demoReport = () =>
    buildDemoProgressReport({
      studentName: childName,
      attempts,
      syllabus: childSyllabus,
      today: appToday(),
    });

  // A demo parent lands on Reports with the report already written from the
  // child's real rows, rather than an empty card telling them to press a button.
  useEffect(() => {
    if (!isDemoUser(currentUser) || !linkedId) return;
    reportOwner.current = { parent: currentUser.id, child: linkedId };
    setAiReport(previous => previous?.source === 'ai' ? previous : demoReport());
    // `demoReport` closes over the same values its dependencies name.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentUser.id, currentUser.email, linkedId, attempts.length, childSyllabus.length]);

  const generateAIProgressGuard = async () => {
    if (isGeneratingReport) return;
    // Keep the result visible even when the parent launches this from another
    // section; the previous action could finish off-screen and look unwired.
    navigateToTab('reports');
    // A report needs a child: unlinked, the old code reported on the
    // PARENT's own syllabus under the child's name (C3).
    if (!linkedId) {
      setReportError('Link your child first — there is no student data to analyse yet.');
      return;
    }
    const request = ++reportRequest.current;
    const parentId = currentUser.id;
    const childId = linkedId;
    const isCurrent = () => request === reportRequest.current && reportIdentity.current.parent === parentId && reportIdentity.current.child === childId;
    setIsGeneratingReport(true);
    setReportError(null);
    try {
      // C3: the CHILD's attempts + the CHILD's syllabus — never the parent's.
      const res = await getProgressReport(childName, attempts, childSyllabus, 'parent');
      if (isCurrent()) { reportOwner.current = { parent: parentId, child: childId }; setAiReport(res); }
    } catch (err) {
      if (!isCurrent()) return;
      logger.error(err);
      // Rendered verbatim inside a role="alert" ("Report nahi ban paya — …"), so
      // a provider/credential failure used to be read aloud to the parent.
      const rawReportErr = String((err as Error)?.message || err || 'unknown error');
      setReportError(
        forViewer(rawReportErr, userFacingMessage(rawReportErr, 'report service se jawab nahi aaya.'))
      );
    } finally {
      if (isCurrent()) setIsGeneratingReport(false);
    }
  };

  // Keep the existing report, linking and scorecard tabs intact; the redesigned
  // overview uses the very same child-scoped data and actions.
  if (String(activeTab) === 'overview') {
    return <>{mobilePillStrip}<ParentOverview
      key={linkedId || 'unlinked'} linkedId={linkedId} childName={childName}
      roster={roster} nameForChild={nameForChild} onChildChange={selectChild}
      attempts={sortedAttempts} avgAccuracy={avgAccuracy} testDays={shareStats.activeDays}
      syllabusPercent={shareStats.syllabusPercent} totalTopics={shareStats.totalTopics} doneTopics={shareStats.doneTopics}
      syncLabel={isSupabase ? 'Cloud-synced data' : 'Same-device mirror'}
      onOverview={() => navigateToTab('overview')} onLink={() => navigateToTab('link')}
      onTests={() => navigateToTab('tests')} onReport={() => navigateToTab('reports')}
      onGenerateReport={() => void generateAIProgressGuard()} pendingRequests={pendingSentRequests.length}
      onSyllabus={() => { if (!linkedId) { navigateToTab('link'); return; } requestParentSyllabusChild(currentUser.id, linkedId); setCurrentView('syllabus'); }}
      onResult={viewAttemptResult} reportBusy={isGeneratingReport} chatError={chatError}
      onChat={() => { void (async () => {
        setChatError(null);
        if (!linkedId) { navigateToTab('link'); return; }
        try {
          const result = await openDirectChat(linkedId, childName);
          if (!result.ok) setChatError(result.message);
        } catch (err) {
          setChatError(userFacingMessage(String((err as Error)?.message || err), 'Chat could not be opened. Please try again.'));
        }
      })(); }}
    /></>;
  }

  if (activeTab === 'link') {
    return <>{mobilePillStrip}<ParentLink roster={roster} linkedId={linkedId} nameForChild={nameForChild} onChildChange={selectChild}
      onOverview={() => navigateToTab('overview')} onReport={() => navigateToTab('reports')}
      onTests={() => navigateToTab('tests')} onLink={() => navigateToTab('link')}
      input={inputChildId} onInput={setInputChildId} onSubmit={handleLinkChild}
      pending={pendingSentRequests} rejected={(currentUser.sentChildRequests || []).filter(r => r.status === 'rejected')}
      onRefresh={() => void handleRefreshLinks()} onCancel={id => void handleCancelRequest(id)}
      onResend={code => void handleResend(code)} onUnlink={code => void handleUnlink(code)}
      isLinking={isLinking} isRefreshing={isRefreshing} message={linkSuccess} messageError={linkSuccessIsError} /></>;
  }

  if (activeTab === 'tests') {
    return <>{mobilePillStrip}<ParentScorecards linkedId={linkedId} childName={childName} roster={roster}
      nameForChild={nameForChild} onChildChange={selectChild} attempts={sortedAttempts}
      tests={tests || []} syncLabel={isSupabase ? 'Cloud-synced data' : 'Same-device mirror'}
      onOverview={() => navigateToTab('overview')} onReport={() => navigateToTab('reports')}
      onTests={() => navigateToTab('tests')} onLink={() => navigateToTab('link')}
      onResult={viewAttemptResult} /></>;
  }

  return <>{mobilePillStrip}<ParentProgressGuard attempts={attempts} syllabus={childSyllabus} linkedId={linkedId} childName={childName} roster={roster} nameForChild={nameForChild} onChildChange={selectChild}
    onOverview={() => navigateToTab('overview')} onReport={() => navigateToTab('reports')} onTests={() => navigateToTab('tests')} onLink={() => navigateToTab('link')}
    report={reportOwner.current?.parent === currentUser.id && reportOwner.current?.child === linkedId ? aiReport : null} error={reportError} busy={isGeneratingReport} onGenerate={() => void generateAIProgressGuard()}
    onPdf={() => exportProgressReport(buildPdfInput(), childName)}
    onShare={() => shareToWhatsApp({ type: 'progress', studentName: childName, customMessage: [
      `Progress summary for ${childName}`,
      `Tests completed: ${attempts.length}`,
      `Average accuracy: ${attempts.length ? `${avgAccuracy}%` : 'not measured yet'}`,
      `Syllabus completion: ${shareStats.totalTopics ? `${shareStats.syllabusPercent}% (${shareStats.doneTopics}/${shareStats.totalTopics} topics)` : 'not tracked yet'}`,
      'This is a statistics summary, not the generated report.',
    ].join('\n') })} /></>;
};
