import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { getProgressReport, ProgressReportResponse } from '../../services/aiService';
import { TrendingUp, Award, Clock, CircleCheck as CheckCircle2, TriangleAlert as AlertTriangle, Sparkles, Link2, ChartBar as BarChart2, Activity, Heart, MessageSquare, BookOpen } from 'lucide-react';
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

interface ParentDashboardProps {
  initialTab?: 'overview' | 'reports' | 'link' | 'tests';
}

export const ParentDashboard: React.FC<ParentDashboardProps> = ({ initialTab = 'overview' }) => {
  const {
    currentUser,
    sendChildLinkRequest,
    testAttempts,
    syllabus,
    setCurrentView,
    openDirectChat,
    childDisplayName,
  } = useApp();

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

  const linkedId = currentUser.linkedChildIds?.[0] || null;
  // B3: the real linked child's name, never a hardcoded demo student.
  const childName = childDisplayName;

  // Real, dynamic child stats — zero-state when no linked child / no attempts.
  const attempts = testAttempts || [];
  const avgAccuracy = attempts.length
    ? Math.round(attempts.reduce((s, a) => s + (a.accuracy || 0), 0) / attempts.length)
    : 0;
  const avgTimeMin = attempts.length
    ? (attempts.reduce((s, a) => s + (a.timeSpentSeconds || 0), 0) / attempts.length / 60).toFixed(1)
    : '0.0';

  const [isLinking, setIsLinking] = useState(false);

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

  const generateAIProgressGuard = async () => {
    setIsGeneratingReport(true);
    setReportError(null);
    try {
      const res = await getProgressReport(childName, testAttempts, syllabus, 'parent');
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
            <span className="text-xs text-slate-400 font-mono">Linked Child: {linkedId}</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-black tracking-tight text-white flex items-center gap-2">
            <span>Tracking: {childName}</span>
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" title="Live Sync Active" />
          </h1>
          <p className="text-xs sm:text-sm text-slate-300">
            Real-time CBT test logs, active study attendance, and AI-powered progress guard.
          </p>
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
              const childCode = currentUser.linkedChildIds?.[0];
              if (!childCode) {
                setChatError('Link a child first — there is nobody to chat with yet.');
                return;
              }
              const res = await openDirectChat(childCode, childName);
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
          <span>CBT Test Scorecards ({testAttempts.length})</span>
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
          <p className="text-xs font-bold text-amber-300 uppercase tracking-wide">Pending requests — waiting for the student to accept</p>
          {pendingSentRequests.map((r) => (
            <div key={r.id} className="flex items-center justify-between gap-3 text-xs">
              <span className="font-mono text-white">{r.studentSchoolConnectId || r.childId}</span>
              <span className="text-amber-300/80">Sent{r.requestedAt ? ` · ${new Date(r.requestedAt).toLocaleDateString()}` : ''} — ask your child to tap Accept on their dashboard</span>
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
              <p className="text-[10px] text-slate-400 mt-0.5">No attendance data yet</p>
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
              <p className="text-[10px] text-slate-400 mt-0.5">Link child to view details</p>
            </div>
          </AnimatedCard>
          </StaggerItem>
        </StaggerList>
      )}

      {/* AI Progress Guard Report Section */}
      {(activeTab === 'reports' || activeTab === 'overview') && (
        <>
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
              <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-5 h-5 text-blue-400" />
                  <h2 className="text-sm font-bold text-white uppercase tracking-wide">
                    {aiReport.reportTitle}
                  </h2>
                </div>
                <span className="text-xs text-slate-400 font-mono">{aiReport.generatedDate}</span>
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
            <span className="text-xs text-slate-400">Showing last {testAttempts.length} tests</span>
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
                {testAttempts.map((att, idx) => (
                  <motion.tr
                    key={att.id}
                    variants={staggerItemVariants}
                    initial="hidden"
                    animate="show"
                    transition={{ delay: idx * 0.1 }}
                    className="hover:bg-slate-800/40 transition"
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
                      <span className="text-[11px] text-amber-300">
                        {att.aiAnalysis?.weakTopics?.[0] || 'Good balance across sections'}
                      </span>
                    </td>
                  </motion.tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
    </PageLoadFade>
  );
};
