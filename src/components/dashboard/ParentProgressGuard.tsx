import React, { useState } from 'react';
import { AlertTriangle, Bell, Download, FileText, Menu, Moon, Plus, RotateCcw, Share2, Sparkles, Sun, Target } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useOptionalTheme } from '../../context/ThemeContext';
import type { ProgressReportResponse } from '../../services/aiService';
import { NotificationSettings } from '../settings/NotificationSettings';
import { Button } from '../ui/Button';
import './ParentOverview.css';
import './ParentProgressGuard.css';

type Props = {
  linkedId: string | null; childName: string; roster: string[]; nameForChild: (code: string) => string;
  onChildChange: (code: string) => void; onOverview: () => void; onReport: () => void; onTests: () => void; onLink: () => void;
  report: ProgressReportResponse | null; error: string | null; busy: boolean;
  onGenerate: () => void; onPdf: () => void; onShare: () => void;
};

export function ParentProgressGuard(p: Props) {
  const { toggleSidebar } = useApp();
  const theme = useOptionalTheme();
  const [notifications, setNotifications] = useState(false);
  const report = p.report;
  return <div className="parent-overview pg-page" data-testid="parent-progress-guard">
    <div className="po-top"><div className="po-top-left"><Button variant="ghost" className="po-menu" aria-label="Open navigation" onClick={toggleSidebar}><Menu size={20}/></Button>
      {p.linkedId && p.roster.length > 1 ? <label className="po-child"><span className="po-avatar">{p.childName.slice(0,1).toUpperCase()}</span><span><strong>{p.childName}</strong><small>{p.linkedId}</small><select aria-label="Choose child" value={p.linkedId} onChange={e => p.onChildChange(e.target.value)}>{p.roster.map(code => <option key={code} value={code}>{p.nameForChild(code)} · {code}</option>)}</select></span></label> : <div className="po-child"><span className="po-avatar">{p.linkedId ? p.childName.slice(0,1).toUpperCase() : '∗'}</span><span><strong>{p.childName}</strong><small>{p.linkedId || 'No child linked'}</small></span></div>}
    </div><div className="po-controls"><Button variant="secondary" onClick={p.onLink}><Plus size={16}/> Link Child</Button>{theme && <Button variant="ghost" aria-label={`Switch to ${theme.theme === 'dark' ? 'light' : 'dark'} theme`} onClick={theme.toggleTheme}><Sun size={16}/><Moon size={16}/></Button>}<Button variant="ghost" aria-label="Notification settings" aria-expanded={notifications} onClick={() => setNotifications(!notifications)}><Bell size={18}/></Button></div></div>
    <header className="po-heading"><div><h1>AI Progress Guard</h1><p>Insights based on your linked child’s recorded progress.</p></div></header>
    <nav className="po-tabs" aria-label="Parent dashboard sections"><Button variant="ghost" aria-label="Open Overview" onClick={p.onOverview}>Overview</Button><Button variant="ghost" aria-label="Open AI reports" aria-current="page" onClick={p.onReport}>AI reports</Button><Button variant="ghost" aria-label="Open Scorecards" onClick={p.onTests}>Scorecards</Button><Button variant="ghost" aria-label="Open Link child" onClick={p.onLink}>Link child</Button></nav>
    {notifications && <aside className="po-notifications" aria-label="Notification settings"><NotificationSettings /></aside>}
    <div className={`pg-stage${report ? ' pg-stage-ready' : ''}`}>
      {!report ? <><section className="pg-intro"><span className="pg-icon"><Sparkles size={30}/></span><p className="pg-overline">AI Progress Guard</p><h2>Turn progress data into a helpful next step</h2><p>{p.linkedId ? `Build a report from ${p.childName}’s recorded CBT tests and syllabus progress. The report uses only the linked student’s data.` : 'Link your child’s account first. Reports use the linked student’s data, not the parent account’s activity.'}</p><p>Requesting AI analysis sends the child’s name, recent test results and syllabus progress to the AI service. Attendance is not included.</p><div className="pg-intro-actions">{!p.linkedId && <Button variant="secondary" onClick={p.onLink}>Link a child</Button>}<Button variant="success" className="pg-generate" disabled={p.busy || !p.linkedId} loading={p.busy} onClick={p.onGenerate}><Sparkles size={16}/> {p.busy ? `Analyzing ${p.childName}’s data…` : p.error ? 'Try again' : 'Generate Report'}</Button></div>{p.error && <p role="alert" className="pg-error">Report could not be generated — {p.error}</p>}</section>
        <div className="pg-features"><span><Target size={15}/> Strengths &amp; Mastery</span><span><AlertTriangle size={15}/> Areas Needing Support</span><span><FileText size={15}/> PDF &amp; WhatsApp Share</span></div></> :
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
        <div className="pg-insights">
          <article className="pg-insight-card pg-strengths"><h3><span className="pg-card-icon"><Target size={17}/></span> Key Academic Strengths</h3>
            {report.keyStrengths?.length ? <ul>{report.keyStrengths.map((item,i)=><li key={i}><span className="pg-row-icon"><Target size={16}/></span><span>{item}</span></li>)}</ul> : <p>No strengths were provided.</p>}
          </article>
          <article className="pg-insight-card pg-support"><h3><span className="pg-card-icon"><AlertTriangle size={17}/></span> Guard Alerts &amp; Focus Areas</h3>
            {report.areasNeedingSupport?.length ? <ul>{report.areasNeedingSupport.map((item,i)=><li key={i}><span className="pg-row-icon"><AlertTriangle size={16}/></span><span>{item}</span></li>)}</ul> : <p>No support areas were provided.</p>}
          </article>
        </div>
        {report.parentActionableAdvice && <div className="pg-section pg-advice"><h3>Recommended Parent Support</h3><p>{report.parentActionableAdvice}</p></div>}
        {report.syllabusNote && <div className="pg-section"><h3>Syllabus Coverage{report.syllabusTotal ? ` (${report.syllabusDone ?? 0}/${report.syllabusTotal} topics)` : ''}</h3><p>{report.syllabusNote}</p></div>}
        {report.attendanceAndEffort && <div className="pg-section"><h3>Report note on attendance &amp; effort</h3><p>{report.attendanceAndEffort}</p><p className="pg-disclaimer">Attendance data was not supplied; any attendance claims in this note cannot be verified from the report inputs.</p></div>}
        {report.institutionRating && <div className="pg-section"><h3>Institution Fit</h3><p>{report.institutionRating}</p></div>}
        <p className="pg-disclaimer">Attendance is not supplied to the report service. Generated insights should be reviewed against the recorded data.</p>
      </section>}
    </div>
  </div>;
}
