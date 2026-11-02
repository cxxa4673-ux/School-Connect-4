import { logger } from '../../lib/logger';
import React, { useEffect, useMemo, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { getProgressReport, ProgressReportResponse } from '../../services/aiService';
import { getStorageMode } from '../../lib/config';
import { exportProgressReport, ProgressReportInput } from '../../utils/pdfExport';
import { shareToWhatsApp } from '../../utils/whatsappShare';
import { TrendingUp, Award, CircleCheck as CheckCircle2, TriangleAlert as AlertTriangle, Sparkles, Link2, ChartBar as BarChart2, Heart, MessageSquare, BookOpen, RefreshCw, Download, Share2, RotateCcw, Users, X, LayoutDashboard, Target, CalendarDays, ChevronRight, UserPlus } from 'lucide-react';
import {
  PageLoadFade,
  AnimatedCard,
  StaggerList,
  StaggerItem,
  staggerItemVariants,
} from '../ui/animations';
import { motion } from 'motion/react';
import { displayError, forViewer, userFacingMessage } from '../../lib/userFacingError';
import { NotificationSettings } from '../settings/NotificationSettings';
import { isDemoUser } from '../../lib/userScope';
import { currentDemoSchool } from '../../lib/demoLocalStore';
import { appToday, formatAppDate } from '../../lib/appDate';
import { buildDemoProgressReport } from '../../lib/demoParentReport';
// Shared button vocabulary: five colour variants, one geometry (issue 3).
import { Button } from '../ui/Button';
import { LearnerCampusCard } from './LearnerCampusCard';
import { Chip } from '../ui/Chip';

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

  React.useEffect(() => {
    if (initialTab) {
      setActiveTab(initialTab);
    }
  }, [initialTab]);

  const navigateToTab = (tab: ParentTab) => {
    setActiveTab(tab);
    setCurrentView(PARENT_TAB_VIEW[tab]);
  };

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
  const [activeChildId, setActiveChildId] = useState<string | null>(null);
  useEffect(() => {
    setActiveChildId((prev) => (prev && roster.includes(prev) ? prev : roster[0] || null));
  }, [roster]);
  const linkedId = activeChildId || currentUser.linkedChildIds?.[0] || null;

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
  }, [linkedId]);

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
    const days = [...daySet].map((d) => new Date(d).getTime()).sort((x, y) => y - x);
    let streak = 0;
    if (days.length) {
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      let cursor = today.getTime();
      // A test yesterday still counts as an unbroken streak today.
      if (days[0] < cursor - 24 * 3600 * 1000) cursor = days[0];
      for (const d of days) {
        if (d >= cursor - 24 * 3600 * 1000 && d <= cursor + 24 * 3600 * 1000) {
          streak += 1;
          cursor -= 24 * 3600 * 1000;
        } else break;
      }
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
      streakDays: streak,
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
    syllabusPercent: shareStats.syllabusPercent,
    completedTopics: shareStats.doneTopics,
    totalTopics: shareStats.totalTopics,
    streakDays: shareStats.streakDays,
    activeDays: shareStats.activeDays,
  });

  /**
   * Demo mode has no server session, so `/api/ai/progress-report` can only
   * answer 401 — the Reports tab was a dead end for the one role that demos it.
   * Build the same data-derived report on-device instead; it is tagged
   * `source: 'local'` so nobody reads it as model output.
   */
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
    setAiReport(demoReport());
    // `demoReport` closes over the same values its dependencies name.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentUser.id, currentUser.email, linkedId, attempts.length, childSyllabus.length]);

  const generateAIProgressGuard = async () => {
    // Keep the result visible even when the parent launches this from another
    // section; the previous action could finish off-screen and look unwired.
    navigateToTab('reports');
    // A report needs a child: unlinked, the old code reported on the
    // PARENT's own syllabus under the child's name (C3).
    if (!linkedId) {
      setReportError('Link your child first — there is no student data to analyse yet.');
      return;
    }
    if (isDemoUser(currentUser)) {
      setReportError(null);
      setAiReport(demoReport());
      return;
    }
    setIsGeneratingReport(true);
    setReportError(null);
    try {
      // C3: the CHILD's attempts + the CHILD's syllabus — never the parent's.
      const res = await getProgressReport(childName, attempts, childSyllabus, 'parent');
      setAiReport(res);
    } catch (err) {
      logger.error(err);
      // Rendered verbatim inside a role="alert" ("Report nahi ban paya — …"), so
      // a provider/credential failure used to be read aloud to the parent.
      const rawReportErr = String((err as Error)?.message || err || 'unknown error');
      setReportError(
        forViewer(rawReportErr, userFacingMessage(rawReportErr, 'report service se jawab nahi aaya.'))
      );
    } finally {
      setIsGeneratingReport(false);
    }
  };

  return (
    <PageLoadFade>
    <div className="min-w-0 max-w-7xl mx-auto space-y-5 pb-10">
      {/* Parent dashboard hero — clear status, active child and primary actions. */}
      <section className="relative min-w-0 overflow-hidden rounded-3xl border border-emerald-500/25 bg-gradient-to-br from-emerald-950/80 via-slate-900 to-slate-950 p-4 text-white shadow-xl sm:p-6">
        <div className="relative min-w-0 space-y-5">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full border border-emerald-400/30 bg-emerald-400/10 px-2.5 py-1 text-xs font-bold uppercase tracking-[0.16em] text-emerald-200">
                Parent dashboard
              </span>
              <span
                className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-slate-700 bg-slate-950/50 px-2.5 py-1 text-xs text-slate-300"
                title={isSupabase ? 'Progress syncs from the School-Connect cloud.' : 'Local mirror updates when your child studies on this device.'}
              >
                <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${linkedId ? 'bg-emerald-300' : 'bg-slate-500'}`} />
                {linkedId ? (isSupabase ? 'Cloud sync' : 'Same-device mirror') : 'No child linked yet'}
              </span>
            </div>
            <h1 id="parent-dashboard-title" className="mt-3 break-words text-2xl font-black tracking-tight text-white sm:text-3xl">
              {linkedId ? `${childName}’s learning overview` : 'Your child’s learning hub'}
            </h1>
            <p className="mt-1 max-w-2xl text-xs leading-relaxed text-slate-300 sm:text-sm">
              Test results, syllabus progress and practical next steps — together in one place.
            </p>
            {roster.length > 1 && (
              <div className="mt-4 flex min-w-0 flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-300">
                  <Users className="h-3.5 w-3.5 text-emerald-300" aria-hidden="true" />
                  Switch child
                </span>
                {roster.map((code) => (
                  <Chip
                    key={code}
                    selected={code === linkedId}
                    onClick={() => setActiveChildId(code)}
                    aria-label={`View the dashboard for ${nameForChild(code)}`}
                    className="max-w-full"
                  >
                    <span className="max-w-[10rem] truncate">{nameForChild(code)}</span>
                  </Chip>
                ))}
              </div>
            )}
          </div>

          <div className="grid min-w-0 grid-cols-1 gap-2 sm:grid-cols-3">
            <Button
              variant="secondary"
              wrap
              fullWidth
              align="left"
              onClick={() => linkedId ? setCurrentView('syllabus') : navigateToTab('link')}
              title={linkedId ? 'Open your child’s syllabus progress' : 'Link your child to see syllabus progress'}
            >
              <BookOpen className="h-4 w-4 shrink-0 text-emerald-300" aria-hidden="true" />
              <span>{linkedId ? 'View syllabus' : 'Link child to start'}</span>
            </Button>
            <Button
              variant="primary"
              wrap
              fullWidth
              align="left"
              onClick={async () => {
                setChatError(null);
                if (!linkedId) {
                  navigateToTab('link');
                  return;
                }
                let res: Awaited<ReturnType<typeof openDirectChat>>;
                try {
                  res = await openDirectChat(linkedId, childName);
                } catch (err) {
                  // A throw here left the button doing nothing at all.
                  setChatError(userFacingMessage(String((err as Error)?.message || err), 'Chat khul nahi paya — connection check karke dobara try karein.'));
                  return;
                }
                if (!res.ok) setChatError(res.message);
              }}
            >
              <MessageSquare className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{linkedId ? 'Chat with child' : 'Connect to chat'}</span>
            </Button>
            <Button
              variant="success"
              wrap
              fullWidth
              align="left"
              onClick={generateAIProgressGuard}
              disabled={isGeneratingReport}
            >
              <Sparkles className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{isGeneratingReport ? 'Building report…' : 'Generate AI report'}</span>
            </Button>
          </div>
          {chatError && <p role="alert" className="text-xs text-rose-300">{chatError}</p>}
        </div>
      </section>

      {/* Short, wrapped section navigation: never a horizontal scroller. */}
      <nav aria-label="Parent dashboard sections" className="grid min-w-0 grid-cols-2 gap-2 sm:grid-cols-4">
        {([
          { id: 'overview', label: 'Overview', icon: <LayoutDashboard className="h-3.5 w-3.5" /> },
          { id: 'reports', label: 'AI reports', icon: <Sparkles className="h-3.5 w-3.5" /> },
          { id: 'tests', label: 'Scorecards', icon: <BarChart2 className="h-3.5 w-3.5" /> },
          { id: 'link', label: 'Link child', icon: <Link2 className="h-3.5 w-3.5" /> },
        ] as const).map((item) => (
          <Chip
            key={item.id}
            selected={activeTab === item.id}
            onClick={() => navigateToTab(item.id)}
            aria-label={`Open ${item.label}`}
            className="w-full min-w-0"
          >
            {item.icon}
            <span className="truncate">{item.label}</span>
            {item.id === 'tests' && attempts.length > 0 && (
              <span className="text-xs opacity-80">{attempts.length}</span>
            )}
            {item.id === 'link' && roster.length > 0 && (
              <span className="text-xs opacity-80">{roster.length}</span>
            )}
          </Chip>
        ))}
      </nav>

      {activeTab === 'overview' && linkedId && (
        <section className="flex min-w-0 flex-col gap-3 rounded-2xl border border-slate-800 bg-slate-900/70 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
          <div className="flex min-w-0 items-start gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-emerald-500/25 bg-emerald-500/10 text-emerald-300">
              <Users className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="text-xs font-bold uppercase tracking-[0.14em] text-emerald-300">Family connections</p>
              <h2 className="mt-0.5 break-words text-sm font-bold text-white">{roster.length} linked child{roster.length === 1 ? '' : 'ren'}</h2>
              <p className="mt-0.5 break-words text-xs text-slate-400">Manage requests, switch children or add another student account.</p>
            </div>
          </div>
          <Button variant="secondary" className="shrink-0" onClick={() => navigateToTab('link')}>
            Manage links <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Button>
        </section>
      )}

      {(activeTab === 'link' || (activeTab === 'overview' && !linkedId)) && (
        <section className={`min-w-0 rounded-2xl border p-4 sm:p-5 ${linkedId ? 'border-slate-800 bg-slate-900/70' : 'border-emerald-500/30 bg-gradient-to-br from-emerald-950/35 to-slate-900'}`}>
          <div className="flex min-w-0 items-start gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-emerald-500/25 bg-emerald-500/10 text-emerald-300">
              {linkedId ? <UserPlus className="h-5 w-5" aria-hidden="true" /> : <Link2 className="h-5 w-5" aria-hidden="true" />}
            </span>
            <div className="min-w-0">
              <p className="text-xs font-bold uppercase tracking-[0.14em] text-emerald-300">{linkedId ? 'Add a child' : 'Start here'}</p>
              <h2 className="mt-0.5 break-words text-base font-bold text-white">{linkedId ? 'Link another child' : 'Link your child to get started'}</h2>
              <p className="mt-1 max-w-2xl break-words text-xs leading-relaxed text-slate-400">
                Enter the School-Connect ID shown on your child’s student dashboard. Your child must accept the request before their progress is shared.
              </p>
            </div>
          </div>
          <form onSubmit={handleLinkChild} className="mt-4 grid min-w-0 grid-cols-1 gap-2 sm:grid-cols-[minmax(0,1fr)_auto]">
            <label htmlFor="parent-child-id" className="sr-only">Child’s School-Connect ID</label>
            <input
              id="parent-child-id"
              type="text"
              autoComplete="off"
              placeholder="e.g. SC-STU-4821"
              value={inputChildId}
              onChange={(e) => setInputChildId(e.target.value)}
              className="min-w-0 w-full rounded-xl border border-slate-700 bg-slate-950/70 px-3.5 py-2.5 text-xs font-mono uppercase text-white placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none focus:ring-2 focus:ring-emerald-400/20"
            />
            <Button type="submit" variant="primary" disabled={isLinking} loading={isLinking} className="w-full sm:w-auto">
              {isLinking ? 'Sending request…' : 'Send link request'}
            </Button>
          </form>
        </section>
      )}

      {linkSuccess && (
        <div
          role={linkSuccessIsError ? 'alert' : 'status'}
          className={`flex min-w-0 items-start gap-2 rounded-xl border p-3 text-xs ${linkSuccessIsError ? 'border-rose-500/30 bg-rose-500/10 text-rose-300' : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'}`}
        >
          {linkSuccessIsError ? <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" /> : <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />}
          <span className="min-w-0 break-words">{linkSuccess}</span>
        </div>
      )}

      {pendingSentRequests.length > 0 && (activeTab === 'link' || activeTab === 'overview') && (
        <section className="min-w-0 space-y-3 rounded-2xl border border-amber-500/30 bg-amber-950/25 p-4">
          <div className="flex min-w-0 flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <p className="text-xs font-bold uppercase tracking-[0.14em] text-amber-300">Waiting for approval</p>
              <h2 className="mt-0.5 break-words text-sm font-bold text-white">Pending child-link requests</h2>
            </div>
            <Button variant="secondary" onClick={handleRefreshLinks} disabled={isRefreshing} loading={isRefreshing} aria-label="Refresh the link requests" className="shrink-0">
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              {isRefreshing ? 'Checking…' : 'Refresh status'}
            </Button>
          </div>
          <div className="space-y-2">
            {pendingSentRequests.map((r) => (
              <div key={r.id} className="flex min-w-0 flex-col gap-2 rounded-xl border border-amber-500/20 bg-slate-950/40 p-3 text-xs sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <p className="break-words font-mono font-semibold text-white">{r.studentSchoolConnectId || r.childId}</p>
                  <p className="mt-0.5 break-words text-xs text-amber-200/80">
                    Sent{r.requestedAt ? ` · ${formatAppDate(r.requestedAt)}` : ''} — your child needs to accept on their dashboard.
                  </p>
                </div>
                <Button variant="danger" className="shrink-0" onClick={() => handleCancelRequest(r.id)} aria-label={`Cancel the request to ${r.studentSchoolConnectId || r.childId}`}>
                  <X className="h-3.5 w-3.5" aria-hidden="true" /> Cancel
                </Button>
              </div>
            ))}
          </div>
        </section>
      )}

      {(currentUser.sentChildRequests || []).some((r) => r.status === 'rejected') && (activeTab === 'link' || activeTab === 'overview') && (
        <section className="min-w-0 space-y-3 rounded-2xl border border-rose-500/30 bg-rose-950/20 p-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-rose-300">Action needed</p>
            <h2 className="mt-0.5 text-sm font-bold text-white">Declined requests</h2>
            <p className="mt-0.5 text-xs text-slate-400">You can send a declined link request again.</p>
          </div>
          <div className="space-y-2">
            {(currentUser.sentChildRequests || []).filter((r) => r.status === 'rejected').map((r) => {
              const code = (r.studentSchoolConnectId || r.childId || '').trim().toUpperCase();
              return (
                <div key={r.id} className="flex min-w-0 flex-col gap-2 rounded-xl border border-rose-500/20 bg-slate-950/40 p-3 text-xs sm:flex-row sm:items-center sm:justify-between">
                  <span className="break-words font-mono text-white">{code || 'Unknown ID'}</span>
                  <Button variant="primary" className="shrink-0" onClick={() => code && handleResend(code)} disabled={!code} aria-label={`Send the link request to ${code || 'this student'} again`}>
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" /> Send again
                  </Button>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {roster.length > 0 && activeTab === 'link' && (
        <section className="min-w-0 space-y-3 rounded-2xl border border-emerald-500/25 bg-emerald-950/15 p-4 sm:p-5">
          <div className="flex min-w-0 flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.14em] text-emerald-300">Family</p>
              <h2 className="mt-0.5 text-sm font-bold text-white">Linked children ({roster.length})</h2>
            </div>
            <Button variant="secondary" onClick={handleRefreshLinks} disabled={isRefreshing} loading={isRefreshing} aria-label="Refresh the linked children" className="shrink-0">
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              {isRefreshing ? 'Checking…' : 'Refresh status'}
            </Button>
          </div>
          <div className="space-y-2">
            {roster.map((code) => (
              <div key={code} className="flex min-w-0 flex-col gap-2 rounded-xl border border-emerald-500/15 bg-slate-950/40 p-3 text-xs sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <p className="break-words font-semibold text-white">{nameForChild(code)}</p>
                  <p className="mt-0.5 break-words font-mono text-xs text-slate-400">{code}</p>
                </div>
                <Button variant="danger" className="shrink-0" onClick={() => handleUnlink(code)} aria-label={`Unlink ${nameForChild(code)}`}>
                  <X className="h-3.5 w-3.5" aria-hidden="true" /> Unlink
                </Button>
              </div>
            ))}
          </div>
        </section>
      )}

      {activeTab === 'overview' && (
        <section className="min-w-0 space-y-4" aria-labelledby="parent-overview-heading">
          <div className="flex min-w-0 flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
            <div className="min-w-0">
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-emerald-300">At a glance</p>
              <h2 id="parent-overview-heading" className="mt-0.5 break-words text-lg font-black text-white">Child Live Overview</h2>
              <p className="mt-0.5 text-xs text-slate-400">A truthful snapshot from {childName === 'No child linked yet' ? 'your linked student' : childName}’s recorded activity.</p>
              {/* Which track the numbers come from. Without this the parent read
                  "Test accuracy" without knowing whether those were school
                  papers or entrance-exam mocks — and the exam label on the
                  report used to be the PARENT's own profile default. */}
              {linkedId && (
                <p className="mt-0.5 text-xs text-slate-400">
                  {childExamLabel
                    ? <>Track from {childName}’s own scorecards: <strong className="font-semibold text-slate-200">{childExamLabel}</strong></>
                    : <>No scorecard yet, so no exam track can be claimed for {childName}.</>}
                </p>
              )}
            </div>
            {linkedId && <span className="text-xs text-slate-500">{isSupabase ? 'Cloud-synced data' : 'Same-device mirror'}</span>}
          </div>

          <StaggerList className="grid min-w-0 grid-cols-2 gap-3 xl:grid-cols-4">
            <StaggerItem>
              <AnimatedCard className="h-full rounded-2xl border border-slate-800 bg-slate-900/80 p-4 shadow-sm">
                <div className="flex min-w-0 items-center justify-between gap-2 text-xs text-slate-400">
                  <span className="break-words">Test accuracy</span>
                  <TrendingUp className="h-4 w-4 shrink-0 text-emerald-300" aria-hidden="true" />
                </div>
                <p className="mt-3 text-2xl font-black text-emerald-300">{attempts.length ? `${avgAccuracy}%` : '—'}</p>
                <p className="mt-0.5 break-words text-xs text-slate-400">{attempts.length ? `Average across ${attempts.length} test${attempts.length === 1 ? '' : 's'}` : 'No scorecards recorded yet'}</p>
              </AnimatedCard>
            </StaggerItem>
            <StaggerItem>
              <AnimatedCard className="h-full rounded-2xl border border-slate-800 bg-slate-900/80 p-4 shadow-sm">
                <div className="flex min-w-0 items-center justify-between gap-2 text-xs text-slate-400">
                  <span className="break-words">Tests taken</span>
                  <Award className="h-4 w-4 shrink-0 text-blue-300" aria-hidden="true" />
                </div>
                <p className="mt-3 text-2xl font-black text-blue-300">{linkedId ? attempts.length : '—'}</p>
                <p className="mt-0.5 break-words text-xs text-slate-400">{linkedId ? 'Completed CBT scorecards' : 'Link a child to see results'}</p>
              </AnimatedCard>
            </StaggerItem>
            <StaggerItem>
              <AnimatedCard className="h-full rounded-2xl border border-slate-800 bg-slate-900/80 p-4 shadow-sm">
                <div className="flex min-w-0 items-center justify-between gap-2 text-xs text-slate-400">
                  <span className="break-words">Syllabus progress</span>
                  <Target className="h-4 w-4 shrink-0 text-amber-300" aria-hidden="true" />
                </div>
                <p className="mt-3 text-2xl font-black text-amber-300">{shareStats.totalTopics ? `${shareStats.syllabusPercent}%` : '—'}</p>
                <p className="mt-0.5 break-words text-xs text-slate-400">{shareStats.totalTopics ? `${shareStats.doneTopics} of ${shareStats.totalTopics} topics complete` : 'No syllabus data available yet'}</p>
              </AnimatedCard>
            </StaggerItem>
            <StaggerItem>
              <AnimatedCard className="h-full rounded-2xl border border-slate-800 bg-slate-900/80 p-4 shadow-sm">
                <div className="flex min-w-0 items-center justify-between gap-2 text-xs text-slate-400">
                  <span className="break-words">Test activity</span>
                  <CalendarDays className="h-4 w-4 shrink-0 text-purple-300" aria-hidden="true" />
                </div>
                <p className="mt-3 text-2xl font-black text-purple-300">{linkedId ? shareStats.activeDays : '—'}</p>
                <p className="mt-0.5 break-words text-xs text-slate-400">{linkedId ? `Active test day${shareStats.activeDays === 1 ? '' : 's'} · ${shareStats.streakDays} day streak` : 'Link a child to see activity'}</p>
              </AnimatedCard>
            </StaggerItem>
          </StaggerList>
        </section>
      )}

      {/* AI Progress Guard Report Section */}
      {activeTab === 'reports' && (
        <>
          {!aiReport && activeTab === 'reports' && (
            <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5 text-center sm:p-8">
              <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl border border-emerald-500/25 bg-emerald-500/10 text-emerald-300">
                <Sparkles className="h-6 w-6" aria-hidden="true" />
              </span>
              <p className="mt-4 text-xs font-bold uppercase tracking-[0.16em] text-emerald-300">AI Progress Guard</p>
              <h2 className="mt-1 text-lg font-black text-white">Turn progress data into a helpful next step</h2>
              <p className="mx-auto mt-2 max-w-xl break-words text-xs leading-relaxed text-slate-400">
                {linkedId
                  ? `Build a report from ${childName}’s recorded tests and syllabus progress. If the AI service is unavailable, the report will say so and use an on-device summary where possible.`
                  : 'First link your child’s account. The report uses only the linked student’s data, never a parent account’s activity.'}
              </p>
              <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
                {!linkedId && <Button variant="secondary" onClick={() => navigateToTab('link')}>Link a child</Button>}
                <Button variant="success" onClick={generateAIProgressGuard} disabled={isGeneratingReport} loading={isGeneratingReport}>
                  <Sparkles className="h-4 w-4" aria-hidden="true" />
                  {isGeneratingReport ? 'Building report…' : reportError ? 'Try again' : 'Generate report'}
                </Button>
              </div>
              {reportError && (
                <p role="alert" className="mx-auto mt-4 max-w-xl break-words rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-left text-xs leading-relaxed text-rose-300">
                  Report nahi ban paya — {reportError}
                </p>
              )}
            </section>
          )}

          {aiReport && (
            <div className="p-5 rounded-xl bg-gradient-to-br from-slate-900 to-indigo-950/60 border border-blue-500/40 shadow-xl space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-5 h-5 text-blue-400" />
                  <h2 className="text-sm font-bold text-white uppercase tracking-wide">
                    {aiReport.reportTitle}
                  </h2>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {aiReport.source === 'ai' && (
                    <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-violet-500/20 text-violet-300 border border-violet-500/40" title="A real AI model wrote this report from your child's data.">
                      🤖 AI-written
                    </span>
                  )}
                  {aiReport.source === 'local' && (
                    <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-slate-500/20 text-slate-300 border border-slate-500/40" title="The AI service was unreachable, so this summary was computed on-device from your child's data.">
                      📴 Offline estimate
                    </span>
                  )}
                  <span className="text-xs text-slate-400 font-mono">{aiReport.generatedDate}</span>
                  <Button
                    variant="success"
                    onClick={generateAIProgressGuard}
                    disabled={isGeneratingReport}
                    title="Rebuild this report from the latest data"
                  >
                    <RotateCcw className={`w-3 h-3 ${isGeneratingReport ? 'animate-spin' : ''}`} />
                    {isGeneratingReport ? 'Rebuilding…' : 'Regenerate'}
                  </Button>
                  <Button
                    variant="secondary"
                    onClick={() => exportProgressReport(buildPdfInput(), childName)}
                    title="Download a PDF summary of your child's stats"
                  >
                    <Download className="w-3 h-3" />
                    PDF
                  </Button>
                  <Button
                    variant="success"
                    onClick={() =>
                      shareToWhatsApp({
                        type: 'progress',
                        studentName: childName,
                        data: {
                          syllabusPercent: shareStats.syllabusPercent,
                          totalTests: attempts.length,
                          avgAccuracy,
                          streakDays: shareStats.streakDays,
                        },
                      })
                    }
                    title="Share your child's progress on WhatsApp"
                  >
                    <Share2 className="w-3 h-3" />
                    Share
                  </Button>
                </div>
              </div>
              {aiReport.note && (
                <p className="text-xs leading-relaxed text-amber-300 bg-amber-950/40 border border-amber-500/30 rounded-lg p-2">
                  {aiReport.note}
                </p>
              )}

              <div className="p-3.5 rounded-lg bg-slate-800/80 border border-slate-700/80 text-xs text-slate-200 leading-relaxed">
                <p className="font-semibold text-blue-300 mb-1">Executive Summary:</p>
                {aiReport.executiveSummary}
              </div>

              {aiReport.syllabusNote && (
                <div className="p-3.5 rounded-lg bg-slate-800/80 border border-slate-700/80 text-xs text-slate-200 leading-relaxed">
                  <p className="font-semibold text-emerald-300 mb-1">
                    Syllabus Coverage{aiReport.syllabusTotal ? ` (${aiReport.syllabusDone ?? 0}/${aiReport.syllabusTotal} topics)` : ''}:
                  </p>
                  {aiReport.syllabusNote}
                </div>
              )}

              {aiReport.attendanceAndEffort && (
                <div className="p-3.5 rounded-lg bg-slate-800/80 border border-slate-700/80 text-xs text-slate-200 leading-relaxed">
                  <p className="font-semibold text-amber-300 mb-1">Attendance &amp; Effort:</p>
                  {aiReport.attendanceAndEffort}
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                <div className="p-3.5 rounded-lg bg-emerald-950/30 border border-emerald-500/30 space-y-2">
                  <span className="font-bold text-emerald-300 flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4" />
                    Key Academic Strengths:
                  </span>
                  <ul className="list-disc list-inside text-slate-300 space-y-1">
                    {(aiReport.keyStrengths || []).map((s, idx) => (
                      <li key={idx}>{s}</li>
                    ))}
                  </ul>
                </div>

                <div className="p-3.5 rounded-lg bg-amber-950/30 border border-amber-500/30 space-y-2">
                  <span className="font-bold text-amber-300 flex items-center gap-1.5">
                    <AlertTriangle className="w-4 h-4" />
                    Areas Needing Support:
                  </span>
                  <ul className="list-disc list-inside text-slate-300 space-y-1">
                    {(aiReport.areasNeedingSupport || []).map((a, idx) => (
                      <li key={idx}>{a}</li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="p-3 rounded-lg bg-blue-950/40 border border-blue-500/30 text-xs text-blue-300 flex items-start gap-2.5">
                <Heart className="w-4 h-4 text-rose-300 shrink-0 mt-0.5" />
                <div>
                  <strong className="text-white">Actionable Parent Advice: </strong>
                  {aiReport.parentActionableAdvice}
                </div>
              </div>

              {aiReport.institutionRating && (
                <div className="p-3 rounded-lg bg-purple-950/30 border border-purple-500/30 text-xs text-purple-300 flex items-start gap-2.5">
                  <Award className="w-4 h-4 text-purple-300 shrink-0 mt-0.5" />
                  <div>
                    <strong className="text-white">Institution Fit: </strong>
                    {aiReport.institutionRating}
                  </div>
                </div>
              )}
            </div>
          )}
        </>
      )}

      {(activeTab === 'tests' || activeTab === 'overview') && (
        /*
         * OVERVIEW LAYOUT — the scorecards own the main column and "Meri class"
         * closes it; the notification settings become the right rail, exactly
         * like the student dashboard's right column. The school record used to
         * sit ABOVE the overview stats, full width, which pushed the child's
         * actual numbers below the fold; and the notification panel used to sit
         * full width under everything, where it looked like a footer.
         */
        <div className={activeTab === 'overview' ? 'grid min-w-0 grid-cols-1 items-start gap-4 lg:grid-cols-3' : 'min-w-0'}>
        <div className={activeTab === 'overview' ? 'min-w-0 space-y-4 lg:col-span-2' : 'min-w-0'}>
        <section className="min-w-0 rounded-2xl border border-slate-800 bg-slate-900/70 p-4 sm:p-5">
          <div className="mb-4 flex min-w-0 flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div className="min-w-0">
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-blue-300">Performance</p>
              <h2 className="mt-0.5 break-words text-base font-black text-white">
                {activeTab === 'overview' ? 'Recent CBT scorecards' : 'CBT test scorecards'}
              </h2>
              <p className="mt-0.5 text-xs text-slate-400">
                {attempts.length ? `${attempts.length} recorded test${attempts.length === 1 ? '' : 's'} for ${childName}.` : 'Results appear here after your child completes a test.'}
              </p>
            </div>
            {activeTab === 'overview' && attempts.length > 0 && (
              <Button variant="secondary" className="shrink-0" onClick={() => navigateToTab('tests')}>
                All scorecards <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Button>
            )}
          </div>

          {attempts.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-700 bg-slate-950/40 px-4 py-8 text-center">
              <BarChart2 className="mx-auto h-8 w-8 text-slate-500" aria-hidden="true" />
              <p className="mt-2 text-sm font-semibold text-slate-200">
                {linkedId ? `No test results for ${childName} yet` : 'Link a child to see their results'}
              </p>
              <p className="mx-auto mt-1 max-w-lg break-words text-xs leading-relaxed text-slate-400">
                {linkedId
                  ? 'When your child completes a CBT test, the score, accuracy and available AI diagnostic will appear here.'
                  : 'Send a link request with the student’s School-Connect ID. Your child approves it before any data is shared.'}
              </p>
              {!linkedId && <Button variant="primary" className="mt-4" onClick={() => navigateToTab('link')}>Link a child</Button>}
              {linkedId && activeTab === 'overview' && <Button variant="secondary" className="mt-4" onClick={() => setCurrentView('syllabus')}>View syllabus progress</Button>}
            </div>
          ) : (
            <>
              <StaggerList className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2 xl:hidden">
                {(activeTab === 'overview' ? sortedAttempts.slice(0, 4) : sortedAttempts).map((att) => (
                  <StaggerItem key={att.id}>
                    <Button
                      variant="secondary"
                      fullWidth
                      wrap
                      align="left"
                      className="min-w-0 flex-col items-stretch gap-3 text-left"
                      onClick={() => viewAttemptResult(att)}
                      aria-label={`Open full result for ${att.testTitle}`}
                      title="Open the full result"
                    >
                      <div className="flex min-w-0 items-start justify-between gap-2">
                        <span className="min-w-0 break-words text-sm font-bold text-white">{att.testTitle}</span>
                        <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
                      </div>
                      <div className="grid min-w-0 grid-cols-2 gap-x-3 gap-y-2 text-xs">
                        <span className="min-w-0 text-slate-400">Date <strong className="ml-1 break-words font-mono text-slate-200">{formatAppDate(att.startedAt)}</strong></span>
                        <span className="min-w-0 text-slate-400">Score <strong className="ml-1 break-words text-blue-300">{att.score}/{att.maxScore}</strong></span>
                        <span className="min-w-0 text-slate-400">Accuracy <strong className="ml-1 text-emerald-300">{att.accuracy}%</strong></span>
                        <span className="min-w-0 text-slate-400">Percentile <strong className="ml-1 break-words font-mono text-purple-300">{att.percentile != null ? `${att.percentile} %ile` : '—'}</strong></span>
                      </div>
                      {att.aiAnalysis?.weakTopics?.[0] && (
                        <span className="min-w-0 break-words border-t border-slate-700 pt-2 text-xs text-amber-200">
                          Focus: {att.aiAnalysis.weakTopics[0]}
                        </span>
                      )}
                    </Button>
                  </StaggerItem>
                ))}
              </StaggerList>

              <div className="hidden min-w-0 xl:block">
                <table className="w-full max-w-full table-fixed text-left text-xs">
                  <colgroup>
                    <col className="w-[26%]" />
                    <col className="w-[13%]" />
                    <col className="w-[12%]" />
                    <col className="w-[12%]" />
                    <col className="w-[13%]" />
                    <col className="w-[24%]" />
                  </colgroup>
                  <thead>
                    <tr className="border-b border-slate-800 text-xs uppercase text-slate-400">
                      <th className="break-words px-2 py-2.5">Test</th>
                      <th className="break-words px-2 py-2.5">Date</th>
                      <th className="break-words px-2 py-2.5">Score</th>
                      <th className="break-words px-2 py-2.5">Accuracy</th>
                      <th className="break-words px-2 py-2.5">Percentile</th>
                      <th className="break-words px-2 py-2.5">AI focus</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/70">
                    {(activeTab === 'overview' ? sortedAttempts.slice(0, 4) : sortedAttempts).map((att) => (
                      <motion.tr key={att.id} variants={staggerItemVariants} initial="hidden" animate="show" className="align-top hover:bg-slate-800/30">
                        <td className="min-w-0 px-1 py-2">
                          <Button variant="ghost" wrap align="left" className="min-w-0 max-w-full" onClick={() => viewAttemptResult(att)} aria-label={`Open full result for ${att.testTitle}`} title="Open the full result">
                            <span className="min-w-0 break-words">{att.testTitle}</span>
                          </Button>
                        </td>
                        <td className="break-words px-2 py-3 font-mono text-slate-400">{formatAppDate(att.startedAt)}</td>
                        <td className="break-words px-2 py-3 font-bold text-blue-300">{att.score} / {att.maxScore}</td>
                        <td className="break-words px-2 py-3 font-bold text-emerald-300">{att.accuracy}%</td>
                        <td className="break-words px-2 py-3 font-mono text-purple-300">{att.percentile != null ? `${att.percentile} %ile` : '—'}</td>
                        <td className="break-words px-2 py-3 text-xs text-amber-200">{att.aiAnalysis?.weakTopics?.[0] || 'Not available'}</td>
                      </motion.tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </section>

        {/* The child's own school record — attendance, today's periods,
            homework. Placed under Recent CBT scorecards (not above the
            overview) so the page opens with the child's numbers and the
            day-to-day school record follows them. */}
        {activeTab === 'overview' && <LearnerCampusCard childId={linkedId || undefined} />}
        </div>

        {/* NH3: parent-mirror events (test scores, link updates, child doubts)
            honour quiet-hours, but until now a parent had no path to the
            browser-permission button, quiet-hours editor, or Test alert — the
            panel only existed on the student dashboard. Right rail on the
            overview tab, the same position the student dashboard gives it. */}
        {activeTab === 'overview' && (
          <aside className="min-w-0" aria-label="Notification settings">
            <NotificationSettings />
          </aside>
        )}
        </div>
      )}
    </div>
    </PageLoadFade>
  );
};
