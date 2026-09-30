import React, { useEffect, useMemo, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { getProgressReport, ProgressReportResponse } from '../../services/aiService';
import { getStorageMode } from '../../lib/config';
import { exportProgressReport, ProgressReportInput } from '../../utils/pdfExport';
import { shareToWhatsApp } from '../../utils/whatsappShare';
import { TrendingUp, Award, Clock, CircleCheck as CheckCircle2, TriangleAlert as AlertTriangle, Sparkles, Link2, ChartBar as BarChart2, Activity, Heart, MessageSquare, BookOpen, RefreshCw, Download, Share2, RotateCcw, Users, X } from 'lucide-react';
// ✨ Animation: shared motion primitives (page fade, spring buttons, lift cards, stagger lists)
import {
  PageLoadFade,
  AnimatedButton,
  AnimatedCard,
  StaggerList,
  StaggerItem,
  staggerItemVariants,
} from '../ui/animations';
// ✨ Animation: motion itself is needed for <motion.tr> table rows
import { motion } from 'motion/react';
import { forViewer, userFacingMessage } from '../../lib/userFacingError';
import { NotificationSettings } from '../settings/NotificationSettings';
import { isDemoUser } from '../../lib/userScope';

interface ParentDashboardProps {
  initialTab?: 'overview' | 'reports' | 'link' | 'tests';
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

  const [activeTab, setActiveTab] = useState<'overview' | 'reports' | 'link' | 'tests'>(initialTab);
  const [inputChildId, setInputChildId] = useState('');
  const [linkSuccess, setLinkSuccess] = useState<string | null>(null);
  const [linkSuccessIsError, setLinkSuccessIsError] = useState(false);
  const [isGeneratingReport, setIsGeneratingReport] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);
  const [aiReport, setAiReport] = useState<ProgressReportResponse | null>(null);
  /**
   * Why the last report generation failed. It used to be console.error() only,
   * so a parent pressed the button, watched the spinner stop, and got nothing —
   * indistinguishable from "still working".
   */
  const [reportError, setReportError] = useState<string | null>(null);

  React.useEffect(() => {
    if (initialTab) {
      setActiveTab(initialTab);
    }
  }, [initialTab]);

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

  /** Accepted sent-entries carry the server-stamped child name (H17). */
  const nameForChild = (code: string): string => {
    const fromLink = (currentUser.sentChildRequests || []).find(
      (r) =>
        r.status === 'accepted' &&
        ((r.studentSchoolConnectId || r.childId || '').trim().toUpperCase() === code)
    )?.childName;
    if (fromLink) return fromLink;
    if (code === currentUser.linkedChildIds?.[0]) return childDisplayName;
    return code;
  };
  // B3: the real linked child's name, never a hardcoded demo student.
  const childName = linkedId ? nameForChild(linkedId) : 'No child linked yet';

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
    // The four development personas are one connected school story. Their
    // shared seed lives in mockData.ts rather than the local account registry,
    // so the parent preview mirrors the linked demo student's seeded rows.
    if (localAttempts.length === 0 && import.meta.env.DEV && isDemoUser(currentUser)) {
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
    if (localSyllabus.length === 0 && import.meta.env.DEV && isDemoUser(currentUser)) {
      const seeded = (studentSyllabusRecords || []).find(
        (r) => (r.schoolConnectId || '').trim().toUpperCase() === linkedId
      );
      return seeded?.chapters || [];
    }
    return localSyllabus;
  }, [linkedId, isSupabase, studentSyllabusRecords, childMirror, currentUser]);
  const avgAccuracy = attempts.length
    ? Math.round(attempts.reduce((s, a) => s + (a.accuracy || 0), 0) / attempts.length)
    : 0;
  const avgTimeMin = attempts.length
    ? (attempts.reduce((s, a) => s + (a.timeSpentSeconds || 0), 0) / attempts.length / 60).toFixed(1)
    : '0.0';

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
        setActiveTab('link');
        setLinkSuccess('We kept the ID you entered at signup — press Link ID to send the request.');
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
    targetExam: currentUser.targetExam,
    totalTests: attempts.length,
    avgScore: attempts.length ? Math.round(attempts.reduce((s, a) => s + (a.score || 0), 0) / attempts.length) : 0,
    avgAccuracy,
    bestPercentile: shareStats.bestPercentile ?? undefined,
    syllabusPercent: shareStats.syllabusPercent,
    completedTopics: shareStats.doneTopics,
    totalTopics: shareStats.totalTopics,
    streakDays: shareStats.streakDays,
    activeDays: shareStats.activeDays,
  });

  const generateAIProgressGuard = async () => {
    // A report needs a child: unlinked, the old code reported on the
    // PARENT's own syllabus under the child's name (C3).
    if (!linkedId) {
      setReportError('Link your child first — there is no student data to analyse yet.');
      setActiveTab('reports');
      return;
    }
    setIsGeneratingReport(true);
    setReportError(null);
    try {
      // C3: the CHILD's attempts + the CHILD's syllabus — never the parent's.
      const res = await getProgressReport(childName, attempts, childSyllabus, 'parent');
      setAiReport(res);
    } catch (err) {
      console.error(err);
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
    // ✨ Animation: page load — fade in + slide up (0.5s)
    <PageLoadFade>
    <div className="space-y-6 max-w-7xl mx-auto pb-10">
      {/* Header Banner */}
      <div className="p-5 rounded-xl bg-gradient-to-r from-emerald-950/70 via-slate-900 to-slate-900 border border-emerald-500/30 text-white shadow-lg flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
              Parent Mirror Portal
            </span>
            <span className="text-xs text-slate-400 font-mono">Linked Child: {linkedId || 'none yet'}</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-black tracking-tight text-white flex items-center gap-2">
            <span>Tracking: {childName}</span>
            {linkedId && (
              <span
                className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse"
                title={isSupabase ? 'Synced from the server' : 'Same-device mirror — updates when your child studies on this device'}
              />
            )}
          </h1>
          <p className="text-xs sm:text-sm text-slate-300">
            CBT test logs, syllabus progress and AI-powered progress guard for your child.
          </p>
          {roster.length > 1 && (
            <div className="flex flex-wrap items-center gap-1.5 pt-1">
              <Users className="w-3.5 h-3.5 text-slate-400" />
              <span className="text-[11px] text-slate-400">Viewing:</span>
              {roster.map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => setActiveChildId(code)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition ${
                    code === linkedId
                      ? 'bg-emerald-600 text-white'
                      : 'bg-slate-800 text-slate-300 hover:bg-slate-700 border border-slate-700'
                  }`}
                >
                  {nameForChild(code)}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* ✨ Animation: spring header buttons (hover 1.05 / tap 0.95, stiffness 400) */}
          <AnimatedButton
            onClick={() => setCurrentView('syllabus')}
            className="flex items-center justify-center gap-2 px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 font-semibold text-xs"
          >
            <BookOpen className="w-4 h-4 text-emerald-400" />
            <span>Live Syllabus</span>
          </AnimatedButton>

          <AnimatedButton
            onClick={async () => {
              setChatError(null);
              if (!linkedId) {
                setChatError('Link a child first — there is nobody to chat with yet.');
                return;
              }
              const res = await openDirectChat(linkedId, childName);
              if (!res.ok) setChatError(res.message);
            }}
            className="flex items-center justify-center gap-2 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-xs shadow-md shadow-indigo-600/30"
          >
            <MessageSquare className="w-4 h-4" />
            <span>Chat with Child</span>
          </AnimatedButton>

          <AnimatedButton
            onClick={generateAIProgressGuard}
            disabled={isGeneratingReport}
            className="flex items-center justify-center gap-2 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs shadow-md shadow-emerald-600/30 disabled:opacity-50"
          >
            <Sparkles className="w-4 h-4 text-emerald-200" />
            <span>{isGeneratingReport ? 'Generating AI Guard...' : 'AI Guard Report'}</span>
          </AnimatedButton>
        </div>
        {chatError && <p className="text-[11px] text-rose-300 mt-1">{chatError}</p>}
      </div>

      {/* Tabs Navigation Bar */}
      <div className="flex items-center gap-2 border-b border-slate-800 pb-2 text-xs font-semibold overflow-x-auto">
        {/* ✨ Animation: spring tab button (hover 1.05 / tap 0.95) */}
        <AnimatedButton
          onClick={() => setActiveTab('overview')}
          className={`px-3.5 py-1.5 rounded-lg flex items-center gap-1.5 ${
            activeTab === 'overview' ? 'bg-emerald-600 text-white' : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <Activity className="w-3.5 h-3.5" />
          <span>Child Live Overview</span>
        </AnimatedButton>
        {/* ✨ Animation: spring tab button (hover 1.05 / tap 0.95) */}
        <AnimatedButton
          onClick={() => setActiveTab('reports')}
          className={`px-3.5 py-1.5 rounded-lg flex items-center gap-1.5 ${
            activeTab === 'reports' ? 'bg-emerald-600 text-white' : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <Sparkles className="w-3.5 h-3.5 text-emerald-300" />
          <span>AI Progress Guard</span>
        </AnimatedButton>
        {/* ✨ Animation: spring tab button (hover 1.05 / tap 0.95) */}
        <AnimatedButton
          onClick={() => setActiveTab('tests')}
          className={`px-3.5 py-1.5 rounded-lg flex items-center gap-1.5 ${
            activeTab === 'tests' ? 'bg-emerald-600 text-white' : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <BarChart2 className="w-3.5 h-3.5" />
          <span>CBT Test Scorecards ({attempts.length})</span>
        </AnimatedButton>
        {/* ✨ Animation: spring tab button (hover 1.05 / tap 0.95) */}
        <AnimatedButton
          onClick={() => setActiveTab('link')}
          className={`px-3.5 py-1.5 rounded-lg flex items-center gap-1.5 ${
            activeTab === 'link' ? 'bg-emerald-600 text-white' : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <Link2 className="w-3.5 h-3.5" />
          <span>Linked Child IDs ({currentUser.linkedChildIds?.length || 0})</span>
        </AnimatedButton>
      </div>

      {/* Tab: Link Child */}
      {(activeTab === 'link' || activeTab === 'overview') && (
        <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-blue-500/10 border border-blue-500/20 flex items-center justify-center text-blue-400 shrink-0">
              <Link2 className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-xs font-bold text-white uppercase tracking-wide">
                Link Another Student / Child Account
              </h2>
              <p className="text-xs text-slate-400">
                Enter the unique School-Connect ID from your child's student dashboard.
              </p>
            </div>
          </div>

          <form onSubmit={handleLinkChild} className="flex items-center gap-2 w-full sm:w-auto">
            <input
              type="text"
              placeholder="e.g. SC-STU-4821"
              value={inputChildId}
              onChange={(e) => setInputChildId(e.target.value)}
              className="px-3 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-xs font-mono text-white placeholder-slate-500 focus:outline-none focus:border-blue-500 uppercase"
            />
            {/* ✨ Animation: spring submit button (hover 1.05 / tap 0.95) */}
            <AnimatedButton
              type="submit"
              disabled={isLinking}
              className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-60 text-white text-xs font-semibold shrink-0"
            >
              {isLinking ? 'Sending…' : 'Link ID'}
            </AnimatedButton>
          </form>
        </div>
      )}

      {!linkedId && (
        <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 text-sm text-slate-300 flex items-center gap-2">
          <Link2 className="w-4 h-4 text-cyan-400 shrink-0" />
          <span>No student linked yet. Enter your child's School-Connect Student ID (e.g. SC-STU-XXXX) to start monitoring.</span>
        </div>
      )}

      {linkSuccess && (
        <div className={`p-3 rounded-lg text-xs flex items-center gap-2 border ${linkSuccessIsError ? 'bg-rose-500/10 border-rose-500/30 text-rose-300' : 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'}`}>
          <CheckCircle2 className="w-4 h-4" />
          <span>{linkSuccess}</span>
        </div>
      )}

      {pendingSentRequests.length > 0 && (activeTab === 'link' || activeTab === 'overview') && (
        <div className="p-4 rounded-xl bg-amber-950/30 border border-amber-500/30 space-y-2">
          <div className="flex items-center justify-between gap-3">
            <p className="text-xs font-bold text-amber-300 uppercase tracking-wide">Pending requests — waiting for the student to accept</p>
            <button
              type="button"
              onClick={handleRefreshLinks}
              disabled={isRefreshing}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 disabled:opacity-50 text-amber-200 text-[11px] font-bold border border-amber-500/30 transition"
            >
              <RefreshCw className={`w-3 h-3 ${isRefreshing ? 'animate-spin' : ''}`} />
              {isRefreshing ? 'Checking…' : 'Refresh status'}
            </button>
          </div>
          {pendingSentRequests.map((r) => (
            <div key={r.id} className="flex items-center justify-between gap-3 text-xs">
              <span className="font-mono text-white">{r.studentSchoolConnectId || r.childId}</span>
              <span className="text-amber-300/80 hidden sm:inline">Sent{r.requestedAt ? ` · ${new Date(r.requestedAt).toLocaleDateString()}` : ''} — ask your child to tap Accept on their dashboard</span>
              <button
                type="button"
                onClick={() => handleCancelRequest(r.id)}
                className="flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-800 hover:bg-rose-600 text-slate-300 hover:text-white text-[11px] font-bold border border-slate-700 transition shrink-0"
              >
                <X className="w-3 h-3" />
                Cancel
              </button>
            </div>
          ))}
        </div>
      )}

      {(currentUser.sentChildRequests || []).some((r) => r.status === 'rejected') && (activeTab === 'link' || activeTab === 'overview') && (
        <div className="p-4 rounded-xl bg-rose-950/20 border border-rose-500/30 space-y-2">
          <p className="text-xs font-bold text-rose-300 uppercase tracking-wide">Declined — you can send these again</p>
          {(currentUser.sentChildRequests || []).filter((r) => r.status === 'rejected').map((r) => {
            const code = (r.studentSchoolConnectId || r.childId || '').trim().toUpperCase();
            return (
              <div key={r.id} className="flex items-center justify-between gap-3 text-xs">
                <span className="font-mono text-white">{code || 'Unknown ID'}</span>
                <button
                  type="button"
                  onClick={() => code && handleResend(code)}
                  disabled={!code}
                  className="flex items-center gap-1 px-2 py-1 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-[11px] font-bold transition shrink-0"
                >
                  <RotateCcw className="w-3 h-3" />
                  Send again
                </button>
              </div>
            );
          })}
        </div>
      )}

      {roster.length > 0 && activeTab === 'link' && (
        <div className="p-4 rounded-xl bg-emerald-950/20 border border-emerald-500/30 space-y-2">
          <div className="flex items-center justify-between gap-3">
            <p className="text-xs font-bold text-emerald-300 uppercase tracking-wide">Linked children ({roster.length})</p>
            <button
              type="button"
              onClick={handleRefreshLinks}
              disabled={isRefreshing}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 disabled:opacity-50 text-emerald-200 text-[11px] font-bold border border-emerald-500/30 transition"
            >
              <RefreshCw className={`w-3 h-3 ${isRefreshing ? 'animate-spin' : ''}`} />
              {isRefreshing ? 'Checking…' : 'Refresh status'}
            </button>
          </div>
          {roster.map((code) => (
            <div key={code} className="flex items-center justify-between gap-3 text-xs">
              <span className="text-white font-semibold">{nameForChild(code)} <span className="font-mono font-normal text-slate-400">· {code}</span></span>
              <button
                type="button"
                onClick={() => handleUnlink(code)}
                className="flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-800 hover:bg-rose-600 text-slate-300 hover:text-white text-[11px] font-bold border border-slate-700 transition shrink-0"
              >
                <X className="w-3 h-3" />
                Unlink
              </button>
            </div>
          ))}
        </div>
      )}

      {/* 4 Performance Indicators */}
      {/* ✨ Animation: stats cards stagger in 0.1s apart and lift on hover (spring 300) */}
      {(activeTab === 'overview' || activeTab === 'reports') && (
        <StaggerList className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
          <StaggerItem>
          <AnimatedCard className="p-4 rounded-xl bg-slate-900 border border-slate-800 shadow-sm">
            <div className="flex items-center justify-between text-slate-400 text-xs">
              <span>Overall Accuracy</span>
              <TrendingUp className="w-4 h-4 text-emerald-400" />
            </div>
            <div className="mt-2.5">
              <span className="text-2xl font-extrabold text-emerald-400">{avgAccuracy}%</span>
              <p className="text-[10px] text-slate-400 mt-0.5">{attempts.length} test{attempts.length === 1 ? '' : 's'} taken</p>
            </div>
          </AnimatedCard>
          </StaggerItem>

          <StaggerItem>
          <AnimatedCard className="p-4 rounded-xl bg-slate-900 border border-slate-800 shadow-sm">
            <div className="flex items-center justify-between text-slate-400 text-xs">
              <span>Study Attendance</span>
              <Activity className="w-4 h-4 text-blue-400" />
            </div>
            <div className="mt-2.5">
              <span className="text-2xl font-extrabold text-blue-400">—</span>
              <p className="text-[10px] text-slate-400 mt-0.5">Attendance tracking isn't available</p>
            </div>
          </AnimatedCard>
          </StaggerItem>

          <StaggerItem>
          <AnimatedCard className="p-4 rounded-xl bg-slate-900 border border-slate-800 shadow-sm">
            <div className="flex items-center justify-between text-slate-400 text-xs">
              <span>Avg Test Time</span>
              <Clock className="w-4 h-4 text-amber-400" />
            </div>
            <div className="mt-2.5">
              <span className="text-2xl font-extrabold text-amber-300">{avgTimeMin} min</span>
              <p className="text-[10px] text-slate-400 mt-0.5">Average pace per test</p>
            </div>
          </AnimatedCard>
          </StaggerItem>

          <StaggerItem>
          <AnimatedCard className="p-4 rounded-xl bg-slate-900 border border-slate-800 shadow-sm">
            <div className="flex items-center justify-between text-slate-400 text-xs">
              <span>Institution Status</span>
              <Award className="w-4 h-4 text-purple-400" />
            </div>
            <div className="mt-2.5">
              <span className="text-base font-extrabold text-purple-300 truncate block">{linkedId ? childName || 'Linked' : 'Not linked'}</span>
              <p className="text-[10px] text-slate-400 mt-0.5">{linkedId ? `Tracking ${childName} · ${linkedId}` : 'Link child to view details'}</p>
            </div>
          </AnimatedCard>
          </StaggerItem>
        </StaggerList>
      )}

      {/* AI Progress Guard Report Section */}
      {(activeTab === 'reports' || activeTab === 'overview') && (
        <>
          {reportError && !aiReport && activeTab === 'overview' && (
            <div role="alert" className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-[11px] text-rose-200 flex items-center justify-between gap-3">
              <span>Report nahi ban paya — {reportError}</span>
              <button
                type="button"
                onClick={generateAIProgressGuard}
                disabled={isGeneratingReport}
                className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 disabled:opacity-50 text-white text-[11px] font-bold shrink-0"
              >
                {isGeneratingReport ? 'Retrying…' : 'Retry'}
              </button>
            </div>
          )}

          {!aiReport && activeTab === 'reports' && (
            <div className="p-8 rounded-xl bg-slate-900 border border-slate-800 text-center space-y-4">
              <div className="w-12 h-12 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center mx-auto">
                <Sparkles className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-base font-bold text-white">AI Progress Guard Academic Prescription</h3>
                <p className="text-xs text-slate-400 max-w-md mx-auto mt-1">
                  Connect AI synthesizes all recent CBT test logs, mistake patterns in Ray Optics, and chapter revision status to produce a tailored action plan for parents.
                </p>
              </div>
              {/* ✨ Animation: spring CTA button (hover 1.05 / tap 0.95) */}
              <AnimatedButton
                onClick={generateAIProgressGuard}
                disabled={isGeneratingReport}
                className="px-5 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-lg"
              >
                {isGeneratingReport ? 'Analyzing Academic Data...' : reportError ? 'Retry Guard Report' : 'Generate Comprehensive Guard Report'}
              </AnimatedButton>

              {reportError && (
                <p role="alert" className="text-[11px] leading-relaxed text-rose-300 bg-rose-500/10 border border-rose-500/30 rounded-lg px-3 py-2 max-w-md mx-auto">
                  Report nahi ban paya — {reportError}
                </p>
              )}
            </div>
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
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-violet-500/20 text-violet-200 border border-violet-500/40" title="A real AI model wrote this report from your child's data.">
                      🤖 AI-written
                    </span>
                  )}
                  {aiReport.source === 'local' && (
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-500/20 text-slate-300 border border-slate-500/40" title="The AI service was unreachable, so this summary was computed on-device from your child's data.">
                      📴 Offline estimate
                    </span>
                  )}
                  <span className="text-xs text-slate-400 font-mono">{aiReport.generatedDate}</span>
                  <button
                    type="button"
                    onClick={generateAIProgressGuard}
                    disabled={isGeneratingReport}
                    className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-[11px] font-bold transition"
                    title="Rebuild this report from the latest data"
                  >
                    <RotateCcw className={`w-3 h-3 ${isGeneratingReport ? 'animate-spin' : ''}`} />
                    {isGeneratingReport ? 'Rebuilding…' : 'Regenerate'}
                  </button>
                  <button
                    type="button"
                    onClick={() => exportProgressReport(buildPdfInput(), childName)}
                    className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] font-bold border border-slate-700 transition"
                    title="Download a PDF summary of your child's stats"
                  >
                    <Download className="w-3 h-3" />
                    PDF
                  </button>
                  <button
                    type="button"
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
                    className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold transition"
                    title="Share your child's progress on WhatsApp"
                  >
                    <Share2 className="w-3 h-3" />
                    Share
                  </button>
                </div>
              </div>
              {aiReport.note && (
                <p className="text-[11px] leading-relaxed text-amber-300 bg-amber-950/40 border border-amber-500/30 rounded-lg p-2">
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
                  <span className="font-bold text-emerald-400 flex items-center gap-1.5">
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
                  <span className="font-bold text-amber-400 flex items-center gap-1.5">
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

              <div className="p-3 rounded-lg bg-blue-950/40 border border-blue-500/30 text-xs text-blue-200 flex items-start gap-2.5">
                <Heart className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                <div>
                  <strong className="text-white">Actionable Parent Advice: </strong>
                  {aiReport.parentActionableAdvice}
                </div>
              </div>

              {aiReport.institutionRating && (
                <div className="p-3 rounded-lg bg-purple-950/30 border border-purple-500/30 text-xs text-purple-200 flex items-start gap-2.5">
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

      {/* Recent CBT Test Logs Table */}
      {(activeTab === 'tests' || activeTab === 'overview') && (
        <div className="p-4 rounded-xl bg-slate-900 border border-slate-800">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <BarChart2 className="w-4 h-4 text-blue-400" />
              <h2 className="text-sm font-bold text-white uppercase tracking-wide">
                Child's Recent CBT Test Scorecards
              </h2>
            </div>
            <span className="text-xs text-slate-400">Showing last {attempts.length} tests</span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400 uppercase text-[10px]">
                  <th className="py-2.5 px-3">Test Title</th>
                  <th className="py-2.5 px-3">Date</th>
                  <th className="py-2.5 px-3">Score</th>
                  <th className="py-2.5 px-3">Accuracy</th>
                  <th className="py-2.5 px-3">Percentile</th>
                  <th className="py-2.5 px-3">AI Diagnostic</th>
                </tr>
              </thead>
              {/* ✨ Animation: scorecard rows stagger in one-by-one (0.1s, slide from left) */}
              <tbody className="divide-y divide-slate-800/60">
                {attempts.length === 0 && (
                  <tr>
                    <td colSpan={6} className="py-6 px-3 text-center text-xs text-slate-400">
                      {linkedId
                        ? `No CBT attempts yet — once ${childName} takes a test, the scorecard appears here.`
                        : 'Link your child to see their CBT scorecards here.'}
                    </td>
                  </tr>
                )}
                {attempts.map((att, idx) => (
                  <motion.tr
                    key={att.id}
                    variants={staggerItemVariants}
                    initial="hidden"
                    animate="show"
                    transition={{ delay: idx * 0.1 }}
                    className="hover:bg-slate-800/40 transition cursor-pointer"
                    title="Open the full result"
                    onClick={() => viewAttemptResult(att)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        viewAttemptResult(att);
                      }
                    }}
                    tabIndex={0}
                  >
                    <td className="py-3 px-3 font-semibold text-white">{att.testTitle}</td>
                    <td className="py-3 px-3 text-slate-400 font-mono">
                      {new Date(att.startedAt).toLocaleDateString()}
                    </td>
                    <td className="py-3 px-3 font-bold text-blue-400">
                      {att.score} / {att.maxScore}
                    </td>
                    <td className="py-3 px-3 font-bold text-emerald-400">{att.accuracy}%</td>
                    <td className="py-3 px-3 font-mono text-purple-400">{att.percentile != null ? `${att.percentile} %ile` : '—'}</td>
                    <td className="py-3 px-3 text-slate-300">
                      <span className="text-[11px] text-amber-300" title={att.aiAnalysis?.weakTopics?.[0] ? undefined : 'AI diagnostic pending'}>
                        {att.aiAnalysis?.weakTopics?.[0] || '—'}
                      </span>
                    </td>
                  </motion.tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* NH3: parent-mirror events (test scores, link updates, child doubts)
          honour quiet-hours, but until now a parent had no path to the
          browser-permission button, quiet-hours editor, or Test alert — the
          panel only existed on the student dashboard. */}
      {activeTab === 'overview' && <NotificationSettings />}
    </div>
    </PageLoadFade>
  );
};
