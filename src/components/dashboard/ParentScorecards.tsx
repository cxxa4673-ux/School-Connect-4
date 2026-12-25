import React, { useMemo, useState } from 'react';
import { useIsMobileViewport } from '../mobile/useIsMobileViewport';
import { MobileShell, DesktopShell, MobileCard, MobileButton, MobilePillStrip, MobileRowCard, MobileSelect, MOBILE_TONES, MobileSearch } from '../mobile/MobileLayout';
import { ArrowRight, Bell, FileText, Menu, Moon, Plus, Search, Sun, Target, Trophy } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useOptionalTheme } from '../../context/ThemeContext';
import { formatAppDate } from '../../lib/appDate';
import { saveCsv, toCsv } from '../../lib/csv';
import type { Test, TestAttempt } from '../../types';
import { NotificationSettings } from '../settings/NotificationSettings';
import { Button } from '../ui/Button';
import './ParentOverview.css';
import './ParentScorecards.css';

type Props = {
  linkedId: string | null;
  childName: string;
  roster: string[];
  nameForChild: (code: string) => string;
  onChildChange: (code: string) => void;
  attempts: TestAttempt[];
  tests: Test[];
  syncLabel: string;
  onOverview: () => void;
  onReport: () => void;
  onTests: () => void;
  onLink: () => void;
  onResult: (attempt: TestAttempt) => void;
};

export function ParentScorecards(props: Props) {
  const { currentUser, toggleSidebar, setIsProfileModalOpen } = useApp();
  const theme = useOptionalTheme();
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('All Tests');
  const [notifications, setNotifications] = useState(false);
  const isMobileViewport = useIsMobileViewport();
  // Only use the test catalogue's recorded type. Older or inaccessible tests
  // remain unclassified rather than being guessed from their titles.
  const types = useMemo(() => new Map(props.tests.map(test => [test.id, test.testType])), [props.tests]);
  const availableTypes = useMemo(() => [...new Set(props.attempts.map(a => types.get(a.testId) || 'Type unavailable'))].sort(), [props.attempts, types]);
  const query = search.trim().toLowerCase();
  const visible = props.attempts.filter(a => {
    const type = types.get(a.testId) || 'Type unavailable';
    return (filter === 'All Tests' || type === filter) && (!query || [a.testTitle, type, a.targetExam, formatAppDate(a.completedAt || a.startedAt)].some(value => (value || '').toLowerCase().includes(query)));
  });
  const accuracies = props.attempts.map(a => a.accuracy).filter(n => Number.isFinite(n));
  const average = accuracies.length ? Math.round(accuracies.reduce((sum, n) => sum + n, 0) / accuracies.length) : null;
  // Percentages allow different maximum marks to be compared fairly.
  const best = props.attempts.filter(a => Number.isFinite(a.score) && Number.isFinite(a.maxScore) && a.maxScore > 0)
    .reduce<TestAttempt | null>((top, a) => !top || a.score / a.maxScore > top.score / top.maxScore ? a : top, null);
  const stats = [
    { label: 'Tests Taken', value: props.linkedId ? String(props.attempts.length) : '—', icon: FileText, tone: 'blue' },
    { label: 'Avg Accuracy', value: average === null ? '—' : `${average}%`, icon: Target, tone: 'green' },
    { label: 'Best Score', value: best ? `${best.score}/${best.maxScore}` : '—', icon: Trophy, tone: 'orange' },
  ];
  return <>{isMobileViewport && <MobileShell tone="parent">
      {props.linkedId ? <>
        <div className="grid grid-cols-3 gap-2 text-center">
          {[['Tests Taken', stats[0].value, ''], ['Avg Accuracy', stats[1].value, 'text-emerald-600 dark:text-emerald-400'], ['Best Score', stats[2].value, MOBILE_TONES.parent.accent]].map(([label, value, color]) => (
            <div key={label} className={`${MOBILE_TONES.parent.card} p-2.5`}><div className={`sc-text-10 ${MOBILE_TONES.parent.muted}`}>{label}</div><div className={`text-sm font-bold ${color}`}>{value}</div></div>
          ))}
        </div>
        {props.roster.length > 1 && <MobileSelect tone="parent" aria-label="Choose child" value={props.linkedId} onChange={e=>{props.onChildChange(e.target.value);setFilter('All Tests');}}>{props.roster.map(code=><option key={code} value={code}>{props.nameForChild(code)}</option>)}</MobileSelect>}
        <MobileSearch aria-label="Search tests" placeholder="Search tests..." value={search} onChange={e=>setSearch(e.target.value)} action={<MobileButton tone="parent" variant="ghost" className="!py-2" disabled={!visible.length} onClick={()=>saveCsv(`scorecards-${props.linkedId}.csv`, toCsv(['Test','Type','Exam','Date','Score','Maximum','Accuracy %'], visible.map(a=>[a.testTitle||'Test', types.get(a.testId)||'', a.targetExam||'', formatAppDate(a.completedAt||a.startedAt), a.score, a.maxScore, Number.isFinite(a.accuracy)?Math.round(a.accuracy):''])))}>CSV ↗</MobileButton>} />
        {availableTypes.length > 1 && <MobilePillStrip items={['All Tests',...availableTypes].map(type=>({id:type,label:type,active:filter===type}))} onSelect={id=>setFilter(id)} />}
        {visible.length ? visible.map(a=>(
          <MobileRowCard key={a.id} tone="parent" onClick={()=>props.onResult(a)} title={a.testTitle||'Test'} sub={`${a.completedAt?`${formatAppDate(a.completedAt)} · `:''}${Number.isFinite(a.accuracy)?`${Math.round(a.accuracy)}% acc · `:''}Tap for breakdown`} right={<span className={`text-xs font-bold ${MOBILE_TONES.parent.accent}`}>{a.score}/{a.maxScore}</span>} />
        )) : <MobileCard tone="parent"><p className={`text-center text-xs ${MOBILE_TONES.parent.muted}`}>{props.attempts.length ? 'No attempts match these filters.' : `No test results for ${props.childName} yet.`}</p></MobileCard>}
      </> : <MobileCard tone="parent" className="space-y-2"><p className={`text-center text-xs ${MOBILE_TONES.parent.muted}`}>Link a child to see their results.</p><MobileButton tone="parent" full onClick={props.onLink}>Link a Child</MobileButton></MobileCard>}
    </MobileShell>}<div className="max-md:hidden parent-overview parent-scorecards" data-testid="parent-scorecards">
    <div className="po-top sc-mob-par-topbar">
      <div className="po-top-left"><Button variant="ghost" aria-label="Open navigation" onClick={toggleSidebar} className="po-menu"><Menu size={20}/></Button><span className="sc-mob-only sc-mob-par-page-title">CBT Scorecards</span></div>
      <div className="po-controls"><Button variant="secondary" onClick={props.onLink} className="sc-mob-hide"><Plus size={16}/> Link Child</Button>
        {theme && <Button variant="ghost" aria-label={`Switch to ${theme.theme === 'dark' ? 'light' : 'dark'} theme`} onClick={theme.toggleTheme} className="sc-mob-par-icon"><Sun size={16}/><Moon size={16}/></Button>}
        <Button variant="ghost" aria-label="Notification settings" aria-expanded={notifications} onClick={() => setNotifications(!notifications)} className="sc-mob-par-icon"><Bell size={18}/></Button>
        <Button variant="ghost" aria-label="Open profile" onClick={() => setIsProfileModalOpen(true)} className="sc-mob-only sc-mob-par-avatar"><span>{(currentUser.name || 'P').slice(0, 1).toUpperCase()}</span></Button>
      </div>
    </div>
    <div className="ps-breadcrumb"><span>Parent Portal <ArrowRight size={12}/> <strong>CBT Test Scorecards</strong></span><span className="ps-sync">{props.linkedId ? props.syncLabel : 'No child linked'}</span></div>
    <header className="ps-heading"><div><h1>CBT Test Scorecards</h1><p>{props.linkedId ? `${props.childName}’s recorded results` : 'Link a child to see their results.'}</p></div>
      <div className="ps-tools">{props.linkedId && props.roster.length > 1 ? <label className="ps-child"><span className="po-avatar">{props.childName.slice(0, 1).toUpperCase()}</span><select aria-label="Choose child" value={props.linkedId} onChange={e => { props.onChildChange(e.target.value); setFilter('All Tests'); }}>{props.roster.map(code => <option key={code} value={code}>{props.nameForChild(code)} · {code}</option>)}</select></label> : <div className="ps-child"><span className="po-avatar">{props.linkedId ? props.childName.slice(0, 1).toUpperCase() : '∗'}</span><span><strong>{props.childName}</strong>{props.linkedId && <small>{props.linkedId}</small>}</span></div>}
      <label className="ps-search"><Search size={16}/><input aria-label="Search tests" type="search" placeholder="Search tests..." value={search} onChange={e => setSearch(e.target.value)}/></label></div>
    </header>
    <div className="hidden md:block"><nav className="po-tabs no-scrollbar sc-mob-par-tabs" aria-label="Parent dashboard sections"><Button variant="ghost" aria-label="Open Overview" onClick={props.onOverview}>Overview</Button><Button variant="ghost" aria-label="Open AI reports" onClick={props.onReport}>AI reports</Button><Button variant="ghost" aria-label="Open Scorecards" aria-current="page" onClick={props.onTests}>Scorecards</Button><Button variant="ghost" aria-label="Open Link child" onClick={props.onLink}>Link child</Button></nav></div>
    {notifications && <aside className="po-notifications" aria-label="Notification settings"><NotificationSettings /></aside>}
    <section className="ps-stats" aria-label="Scorecard summary">{stats.map(({label,value,icon:Icon,tone}) => <article className={`ps-stat po-${tone}`} key={label}><span><Icon size={21}/></span><div><strong>{value}</strong><h2>{label}</h2>{label === 'Best Score' && best && <small>Highest percentage of maximum marks</small>}</div></article>)}</section>
    <div className="ps-filters" role="group" aria-label="Filter tests">{['All Tests', ...availableTypes].map(type => <Button variant="ghost" key={type} aria-pressed={filter === type} onClick={() => setFilter(type)}>{type}</Button>)}</div>
    <section className="ps-table-wrap" aria-label="Test scorecards">
      {!props.linkedId ? <div className="ps-empty"><p>Link a child to see their results.</p><Button variant="primary" onClick={props.onLink}>Link a child</Button></div> : !props.attempts.length ? <p className="ps-empty">No test results for {props.childName} yet.</p> : !visible.length ? <p className="ps-empty">No scorecards found matching your search or filter.</p> : <><p className="ps-swipe sc-mob-hide">Swipe horizontally to see all result details.</p><div className="ps-table-scroll" tabIndex={0} role="region" aria-label="Scrollable scorecards table"><table><thead><tr><th>Test Name</th><th>Type</th><th>Date</th><th>Score</th><th>Accuracy</th><th>Percentile</th><th>AI focus</th><th aria-label="Result" /></tr></thead><tbody>{visible.map(a => <tr key={a.id}><td data-label="Test"><div className="ps-test-name"><span><FileText size={17}/></span><strong>{a.testTitle || 'Untitled test'}</strong></div></td><td data-label="Type">{types.get(a.testId) || 'Type unavailable'}</td><td data-label="Date">{formatAppDate(a.completedAt || a.startedAt)}</td><td data-label="Score"><strong>{a.score} / {a.maxScore}</strong></td><td data-label="Accuracy">{Number.isFinite(a.accuracy) ? `${a.accuracy}%` : '—'}</td><td data-label="Percentile">{a.percentile != null ? `${a.percentile} %ile` : '—'}</td><td data-label="AI focus">{a.aiAnalysis?.weakTopics?.[0] || 'Not available'}</td><td data-label="Action" className="sc-mob-td-actions"><Button variant="secondary" aria-label={`Open full result for ${a.testTitle}`} onClick={() => props.onResult(a)}>View Result <ArrowRight size={14}/></Button></td></tr>)}</tbody></table></div></>}
    </section>
  </div></>;
}
