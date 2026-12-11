import React, { useState } from 'react';
import { useIsMobileViewport } from '../mobile/useIsMobileViewport';
import { MobileShell, DesktopShell, MobileCard, MobileButton, MobileRowCard, MobileBadge, MOBILE_TONES } from '../mobile/MobileLayout';
import { AlertTriangle, Bell, Download, FileText, Menu, Moon, Plus, RotateCcw, Share2, Sparkles, Sun, Target } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useOptionalTheme } from '../../context/ThemeContext';
import { parentSubjectProgress } from '../../lib/parentSubjectProgress';
import type { TestAttempt, SyllabusChapter } from '../../types';
import type { ProgressReportResponse } from '../../services/aiService';
import { NotificationSettings } from '../settings/NotificationSettings';
import { Button } from '../ui/Button';
import './ParentOverview.css';
import './ParentProgressGuard.css';

type Props = {
  linkedId: string | null; childName: string; roster: string[]; nameForChild: (code: string) => string;
  onChildChange: (code: string) => void; onOverview: () => void; onReport: () => void; onTests: () => void; onLink: () => void;
  attempts: TestAttempt[]; syllabus: SyllabusChapter[];
  report: ProgressReportResponse | null; error: string | null; busy: boolean;
  onGenerate: () => void; onPdf: () => void; onShare: () => void;
};

export function ParentProgressGuard(p: Props) {
  const { currentUser, toggleSidebar, setIsProfileModalOpen } = useApp();
  const theme = useOptionalTheme();
  const [notifications, setNotifications] = useState(false);
  const isMobileViewport = useIsMobileViewport();
  const report = p.report;
  const subjectRows = parentSubjectProgress(p.attempts, p.syllabus);
  return <>{isMobileViewport && <MobileShell tone="parent">
      <header className="space-y-1">
        <h1 className="text-lg font-bold">Progress Guard</h1>
        <p className={`text-xs ${MOBILE_TONES.parent.muted}`}>{p.linkedId ? `Weekly insights for ${p.childName}` : 'Link a child to see weekly insights.'}</p>
      </header>
      {p.error && <div role="alert" className="sc-text-11 rounded-xl border border-rose-500/40 bg-rose-500/10 p-2 text-rose-600 dark:text-rose-400">{p.error}</div>}
      {!p.report ? <MobileCard tone="parent" className="space-y-2">
        <h2 className="text-sm font-bold">Weekly Learning Insight</h2>
        <p className={`sc-text-11 ${MOBILE_TONES.parent.muted}`}>Generate a report from real attempts and syllabus progress.</p>
        <MobileButton tone="parent" full onClick={p.onGenerate} disabled={p.busy||!p.linkedId}>{p.busy?'Generating…':'Generate Report'}</MobileButton>
      </MobileCard> : <>
        <MobileCard tone="parent" className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-bold">{p.report.reportTitle}</h2>
            {p.report.source==='ai'&&<MobileBadge tone="parent">AI</MobileBadge>}
          </div>
          <div className="grid grid-cols-2 gap-2">
            <MobileButton tone="parent" variant="ghost" onClick={p.onPdf}>PDF</MobileButton>
            <MobileButton tone="parent" variant="ghost" onClick={p.onShare}>Share</MobileButton>
          </div>
          <MobileButton tone="parent" variant="soft" full onClick={p.onGenerate} disabled={p.busy}>{p.busy?'Generating…':'Regenerate'}</MobileButton>
        </MobileCard>
        {subjectRows.length ? <div className="space-y-2.5">
          {subjectRows.map(row=>(
            <MobileCard key={row.subject} tone="parent">
              <h4 className="text-sm font-bold">{row.subject}</h4>
              <div className="mt-1.5 grid grid-cols-2 gap-2">
                <div className="rounded-xl border border-slate-200 p-2 dark:border-slate-800"><div className={`sc-text-10 ${MOBILE_TONES.parent.muted}`}>Test accuracy</div><strong className="text-xs">{row.attempted?`${Math.round(row.correct/row.attempted*100)}%`:'Not recorded'}</strong></div>
                <div className="rounded-xl border border-slate-200 p-2 dark:border-slate-800"><div className={`sc-text-10 ${MOBILE_TONES.parent.muted}`}>Topics complete</div><strong className="text-xs">{row.topics?`${Math.round(row.completed/row.topics*100)}%`:'Not tracked'}</strong></div>
              </div>
            </MobileCard>
          ))}
        </div> : <MobileCard tone="parent"><p className={`text-center text-xs ${MOBILE_TONES.parent.muted}`}>No subject data yet.</p></MobileCard>}
        {p.report.keyStrengths?.length ? <MobileCard tone="parent">
          <h3 className="text-sm font-bold">Key Strengths</h3>
          <div className="mt-2 space-y-1.5">{p.report.keyStrengths.map((item,i)=>(<MobileRowCard key={i} tone="parent" title={item} />))}</div>
        </MobileCard> : null}
        {p.report.areasNeedingSupport?.length ? <MobileCard tone="parent">
          <h3 className="text-sm font-bold">Areas Needing Support</h3>
          <div className="mt-2 space-y-1.5">{p.report.areasNeedingSupport.map((item,i)=>(<MobileRowCard key={i} tone="parent" title={item} />))}</div>
        </MobileCard> : null}
      </>}
    </MobileShell>}<div className="parent-overview pg-page" data-testid="parent-progress-guard">
    <div className="po-top sc-mob-par-topbar"><div className="po-top-left"><Button variant="ghost" className="po-menu" aria-label="Open navigation" onClick={toggleSidebar}><Menu size={20}/></Button>
      {p.linkedId && p.roster.length > 1 ? <label className="po-child"><span className="po-avatar">{p.childName.slice(0,1).toUpperCase()}</span><span><strong>{p.childName}</strong><small>{p.linkedId}</small><select aria-label="Choose child" value={p.linkedId} onChange={e => p.onChildChange(e.target.value)}>{p.roster.map(code => <option key={code} value={code}>{p.nameForChild(code)} · {code}</option>)}</select></span></label> : <div className="po-child"><span className="po-avatar">{p.linkedId ? p.childName.slice(0,1).toUpperCase() : '∗'}</span><span><strong>{p.childName}</strong><small>{p.linkedId || 'No child linked'}</small></span></div>}
    </div><div className="po-controls"><Button variant="secondary" onClick={p.onLink} className="sc-mob-hide"><Plus size={16}/> Link Child</Button>{theme && <Button variant="ghost" aria-label={`Switch to ${theme.theme === 'dark' ? 'light' : 'dark'} theme`} onClick={theme.toggleTheme} className="sc-mob-par-icon"><Sun size={16}/><Moon size={16}/></Button>}<Button variant="ghost" aria-label="Notification settings" aria-expanded={notifications} onClick={() => setNotifications(!notifications)} className="sc-mob-par-icon"><Bell size={18}/></Button><Button variant="ghost" aria-label="Open profile" onClick={() => setIsProfileModalOpen(true)} className="sc-mob-only sc-mob-par-avatar"><span>{(currentUser.name || 'P').slice(0, 1).toUpperCase()}</span></Button></div></div>
    <header className="po-heading"><div><h1>AI Progress Guard</h1><p>Insights based on your linked child’s recorded progress.</p></div></header>
    <div className="hidden md:block"><nav className="po-tabs no-scrollbar sc-mob-par-tabs" aria-label="Parent dashboard sections"><Button variant="ghost" aria-label="Open Overview" onClick={p.onOverview}>Overview</Button><Button variant="ghost" aria-label="Open AI reports" aria-current="page" onClick={p.onReport}>AI reports</Button><Button variant="ghost" aria-label="Open Scorecards" onClick={p.onTests}>Scorecards</Button><Button variant="ghost" aria-label="Open Link child" onClick={p.onLink}>Link child</Button></nav></div>
    {notifications && <aside className="po-notifications" aria-label="Notification settings"><NotificationSettings /></aside>}
    <div className={`pg-stage${report ? ' pg-stage-ready' : ''}`}>
      {!report ? <><section className="pg-intro"><span className="pg-icon"><Sparkles size={30}/></span><p className="pg-overline">AI Progress Guard</p><h2>Turn progress data into a helpful next step</h2><p>{p.linkedId ? `Build a report from ${p.childName}’s recorded CBT tests and syllabus progress. The report uses only the linked student’s data.` : 'Link your child’s account first. Reports use the linked student’s data, not the parent account’s activity.'}</p><p>Requesting AI analysis sends the child’s name, recent test results and syllabus progress to the AI service. Attendance is not included.</p><div className="pg-intro-actions">{!p.linkedId && <Button variant="secondary" onClick={p.onLink}>Link a child</Button>}<Button variant="success" className="pg-generate" disabled={p.busy || !p.linkedId} loading={p.busy} onClick={p.onGenerate}><Sparkles size={16}/> {p.busy ? `Analyzing ${p.childName}’s data…` : p.error ? 'Try again' : 'Generate Report'}</Button></div>{p.error && <p role="alert" className="pg-error">Report could not be generated — {p.error}</p>}</section>
        <div className="pg-features"><span><Target size={15}/> Strengths &amp; Focus</span><span><AlertTriangle size={15}/> Areas Needing Support</span><span><FileText size={15}/> PDF &amp; WhatsApp Share</span></div></> :
      <section className="pg-report" aria-label="Generated progress report">
        <div className="pg-report-header">
          <div className="pg-report-identity">
            <span className="pg-icon pg-small"><Sparkles size={21}/></span>
            <div className="pg-report-title">
              <div className="pg-title-line"><h2>{report.reportTitle}</h2>{report.source === 'ai' && <span className="pg-source">AI-written</span>}{report.source === 'local' && <span className="pg-source">Offline estimate</span>}</div>
              <p>{report.generatedDate}</p>
            </div>
          </div>
          <div className="pg-report-actions">
            <Button variant="secondary" onClick={p.onGenerate} disabled={p.busy} loading={p.busy}><RotateCcw size={15}/> {p.busy ? 'Analyzing…' : report.source === 'local' ? 'Analyze with AI' : 'Regenerate'}</Button>
            <Button variant="secondary" onClick={p.onPdf}><Download size={15}/> Download progress PDF</Button>
            <Button variant="success" onClick={p.onShare}><Share2 size={15}/> Share on WhatsApp</Button>
          </div>
        </div>
        <p className="pg-disclaimer">Requesting AI analysis sends the child’s name, recent test results and syllabus progress to the AI service. Attendance is not included.</p>
        <p className="pg-disclaimer">PDF and WhatsApp share a summary of recorded statistics, not the generated report text.</p>
        {p.error && <p role="alert" className="pg-error">Report could not be regenerated — {p.error}</p>}
        {report.note && <p className="pg-note">{report.note}</p>}
        <div className="pg-summary"><h3>Executive Guard Summary</h3><p>{report.executiveSummary}</p></div>
        <section className="pg-section pg-subject-section" aria-label="Recorded subject-wise progress">
          <h3>Subject-wise recorded progress</h3>
          <p>Current records for this child · {p.attempts.length} test attempt{p.attempts.length === 1 ? '' : 's'}. AI analysis uses at most the 10 most recent attempts; these figures include all available attempts.</p>
          {subjectRows.length ? <div className="pg-subject-grid">{subjectRows.map(row => <article className="pg-subject" key={row.subject}>
            <h4>{row.subject}</h4>
            <div className="pg-subject-metrics"><div><span>Test accuracy</span><strong>{row.attempted ? `${Math.round(row.correct / row.attempted * 100)}%` : 'Not recorded'}</strong><small>{row.attempted ? `${row.correct} correct / ${row.attempted} attempted · ${row.tests} test${row.tests === 1 ? '' : 's'}` : 'No valid subject split yet'}</small></div>
            <div><span>Topics marked complete</span><strong>{row.topics ? `${Math.round(row.completed / row.topics * 100)}%` : 'Not tracked'}</strong><small>{row.topics ? `${row.completed} / ${row.topics} topics · ${row.chapters} chapter${row.chapters === 1 ? '' : 's'}` : 'No topics recorded'}</small></div></div>
            {report.source === 'ai' && report.subjectInsights?.filter(insight => insight.subject.trim().toLowerCase() === row.subject.trim().toLowerCase()).slice(0, 1).map(insight => <div className="pg-subject-insight" key={insight.subject}><strong>AI observations</strong>{insight.strengths && <p><b>Strength:</b> {insight.strengths}</p>}{insight.focus && <p><b>Focus:</b> {insight.focus}</p>}{insight.nextStep && <p><b>Next step:</b> {insight.nextStep}</p>}</div>)}
            <p>{row.revision ? `${row.revision} chapter${row.revision === 1 ? '' : 's'} marked for revision.` : row.chapters ? 'No chapters marked for revision.' : 'No syllabus chapters recorded.'}</p>
          </article>)}</div> : <p>No subject-level test or syllabus records are available yet.</p>}
          <p className="pg-disclaimer">Topic completion is a tracker marker, not a measure of mastery. Test accuracy reflects recorded attempted questions, not a trend or rank.</p>
        </section>
        <div className="pg-insights">
          <article className="pg-insight-card pg-strengths"><h3><span className="pg-card-icon"><Target size={17}/></span> {report.source === 'ai' ? 'AI-identified strengths' : 'Recorded strengths'}</h3>
            {report.keyStrengths?.length ? <ul>{report.keyStrengths.map((item,i)=><li key={i}><span className="pg-row-icon"><Target size={16}/></span><span>{item}</span></li>)}</ul> : <p>No strengths were provided.</p>}
          </article>
          <article className="pg-insight-card pg-support"><h3><span className="pg-card-icon"><AlertTriangle size={17}/></span> {report.source === 'ai' ? 'AI-identified focus areas' : 'Recorded focus areas'}</h3>
            {report.areasNeedingSupport?.length ? <ul>{report.areasNeedingSupport.map((item,i)=><li key={i}><span className="pg-row-icon"><AlertTriangle size={16}/></span><span>{item}</span></li>)}</ul> : <p>No support areas were provided.</p>}
          </article>
        </div>
        {report.parentActionableAdvice && <div className="pg-section pg-advice"><h3>Recommended Parent Support</h3><p>{report.parentActionableAdvice}</p></div>}
        {report.syllabusNote && <div className="pg-section"><h3>Syllabus Coverage{report.syllabusTotal ? ` (${report.syllabusDone ?? 0}/${report.syllabusTotal} topics)` : ''}</h3><p>{report.syllabusNote}</p></div>}
        {report.attendanceAndEffort && <div className="pg-section"><h3>Report note on attendance &amp; effort</h3><p>{report.attendanceAndEffort}</p><p className="pg-disclaimer">Attendance data was not supplied; any attendance claims in this note cannot be verified from the report inputs.</p></div>}
        {report.institutionRating && <div className="pg-section"><h3>Additional report note</h3><p>{report.institutionRating}</p></div>}
        <p className="pg-disclaimer">Attendance is not supplied to the report service. Generated insights should be reviewed against the recorded data.</p>
      </section>}
    </div>
  </div></>;
}
