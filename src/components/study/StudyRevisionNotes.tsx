import { TemplateButton } from '../ui/TemplateButton';
import { useIsMobileViewport } from '../mobile/useIsMobileViewport';
import { MobileShell, DesktopShell, MobileCard, MobileRowCard, MobileButton, MobileBadge, MobileInput, MobileSelect, MobilePillStrip, MobileSectionTitle, MOBILE_TONES } from '../mobile/MobileLayout';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Bookmark, FileText, Search, Sparkles, X } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { usePreparation } from '../../context/PreparationContext';
import { useEscapeClose } from '../../lib/useEscapeClose';
import { userFacingMessage } from '../../lib/userFacingError';
import { contentUrlFor, loadOrders, ownedItemIds } from '../../services/storeService';
import type { ResourceItem, SubjectName } from '../../types';
import './StudyRevisionNotes.css';

type Props = {
  items: ResourceItem[];
  allItems?: ResourceItem[];
  ready: boolean;
  initialSubject?: SubjectName | 'All';
  initialQuery?: string;
  examCovered: boolean;
  showGeneral: boolean;
  onToggleGeneral: () => void;
  onBrowseAll: () => void;
  onBack: () => void;
};

function readTime(item: ResourceItem): string | null {
  const text = [item.description, ...(item.sections || []).flatMap(s => [s.heading, s.body, ...(s.points || [])])].filter(Boolean).join(' ').trim();
  if (!text) return null;
  return `≈ ${Math.max(1, Math.ceil(text.split(/\s+/).length / 180))} min read`;
}

export function StudyRevisionNotes({ items, allItems = items, ready, initialSubject = 'All', initialQuery = '', examCovered, showGeneral, onToggleGeneral, onBrowseAll, onBack }: Props) {
  const { currentUser, currentExam, triggerAIQuickPrompt } = useApp();
  const { rows, put } = usePreparation();
  const [subject, setSubject] = useState<SubjectName | 'All'>(initialSubject);
  const [query, setQuery] = useState(initialQuery);
  const [bookmarkedOnly, setBookmarkedOnly] = useState(false);
  const [mineOnly, setMineOnly] = useState(false);
  const [classFilter, setClassFilter] = useState('All');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const isMobileViewport = useIsMobileViewport();
  const [fileNote, setFileNote] = useState('');
  const closeRef = useRef<HTMLButtonElement>(null);
  const owned = useMemo(() => new Set(ownedItemIds(currentUser.purchasedItems, loadOrders(currentUser.id))), [currentUser.id, currentUser.purchasedItems]);
  const notes = useMemo(() => (mineOnly ? allItems : items).filter(item => item.contentType === 'Notes' && (!mineOnly || owned.has(item.id))), [items, allItems, mineOnly, owned]);
  const bookmarks = useMemo(() => new Set(rows.filter(r => r.kind === 'note' && r.data.scope === 'study-note-bookmark' && r.data.bookmarked === true && typeof r.data.itemId === 'string').map(r => r.data.itemId as string)), [rows]);
  const toggleBookmark = (id: string) => put('note', `study-note-bookmark:${id}`, { scope:'study-note-bookmark', itemId:id, bookmarked:!bookmarks.has(id) });
  const subjects = Array.from(new Set(notes.map(n => n.subject).filter((s): s is SubjectName => Boolean(s))));
  if (subject !== 'All' && !subjects.includes(subject)) subjects.push(subject);
  const classes = Array.from(new Set(notes.map(n => n.classLevel).filter((s): s is string => Boolean(s)))).sort();
  const q = query.trim().toLowerCase();
  const visible = notes.filter(item => (subject === 'All' || item.subject === subject) && (!bookmarkedOnly || bookmarks.has(item.id)) && (classFilter === 'All' || !item.classLevel || item.classLevel === classFilter) && (!q || [item.title, item.subject, item.chapter, item.description, item.authorName, ...(item.topics || []), ...(item.sections || []).flatMap(s => [s.heading, s.body, ...(s.points || [])])].filter(Boolean).join(' ').toLowerCase().includes(q)));
  const selected = notes.find(item => item.id === selectedId) || null;
  useEscapeClose(Boolean(selected), () => setSelectedId(null));
  useEffect(() => { if (ready && selectedId && !selected) setSelectedId(null); }, [ready, selectedId, selected]);
  useEffect(() => {
    if (!selected) return;
    const previous = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    return () => { if (previous?.isConnected) previous.focus(); };
  }, [Boolean(selected)]);
  const openFile = async (item: ResourceItem) => {
    setFileNote('');
    try {
      const url = await contentUrlFor(item);
      if (url) window.open(url, '_blank', 'noopener,noreferrer');
      else setFileNote('This note does not have a file link yet.');
    } catch (error) {
      setFileNote(userFacingMessage(String((error as Error)?.message || error), 'Could not open the file. Please try again.'));
    }
  };
  const meta = (item: ResourceItem) => [item.sections?.length ? `${item.sections.length} ${item.sections.length === 1 ? 'section' : 'sections'}` : 'No written sections', readTime(item), item.classLevel].filter(Boolean).join(' · ') || 'No written sections available';
    return (<>
    {isMobileViewport && (
      <MobileShell tone="student">
        <div className="flex items-center gap-2">
          <MobileButton tone="student" variant="ghost" onClick={onBack}>Back</MobileButton>
          <MobileSectionTitle tone="student">Revision Notes</MobileSectionTitle>
        </div>
        <MobilePillStrip items={[{ id: 'All', label: 'All', active: subject === 'All' }, ...subjects.map((sub) => ({ id: sub, label: sub, active: subject === sub }))]} onSelect={(id) => setSubject(id as typeof subject)} />
        <MobileSelect aria-label="Class" value={classFilter} onChange={(e) => setClassFilter(e.target.value)}>
          {['All', '6', '7', '8', '9', '10', '11', '12'].map((c) => <option key={c} value={c}>{c === 'All' ? 'All classes' : `Class ${c}`}</option>)}
        </MobileSelect>
        <div className="flex flex-wrap gap-2">
          <MobileButton tone="student" variant={bookmarkedOnly ? 'solid' : 'ghost'} onClick={() => setBookmarkedOnly(!bookmarkedOnly)}>Bookmarked{bookmarkedOnly ? ' ✓' : ''}</MobileButton>
          <MobileButton tone="student" variant={mineOnly ? 'solid' : 'ghost'} onClick={() => setMineOnly(!mineOnly)}>Only mine{mineOnly ? ' ✓' : ''}</MobileButton>
        </div>
        {!ready ? <p className="sc-text-11" role="status">Loading revision notes…</p> : visible.length === 0 ? (
          <MobileCard tone="student"><p className={`sc-text-11 ${MOBILE_TONES.student.muted}`}>Koi note nahi mila.</p></MobileCard>
        ) : visible.map((item) => (
          <MobileRowCard key={item.id} tone="student" title={item.title} sub={`${item.subject || 'General'} · ${meta(item)}`} right={bookmarks.has(item.id) ? <MobileBadge tone="student">Saved</MobileBadge> : undefined} onClick={() => setSelectedId(item.id)} />
        ))}
        {selected && (
          <MobileCard tone="student" className="space-y-2">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="sc-text-11 font-bold">{selected.subject || 'General'} · {meta(selected)}</p>
                <h2 className="text-sm font-bold">{selected.title}</h2>
                <p className={`sc-text-10 ${MOBILE_TONES.student.muted}`}>{selected.authorName || 'School Connect'}{selected.chapter ? ` · ${selected.chapter}` : ''}</p>
              </div>
              <MobileButton tone="student" variant="ghost" onClick={() => setSelectedId(null)}>X</MobileButton>
            </div>
            {selected.description && <p className={`sc-text-11 ${MOBILE_TONES.student.muted}`}>{selected.description}</p>}
            <div className="flex flex-wrap gap-2">
              <MobileButton tone="student" variant="solid" onClick={() => void openFile(selected)}>Open note</MobileButton>
              <MobileButton tone="student" variant="ghost" onClick={() => toggleBookmark(selected.id)}>{bookmarks.has(selected.id) ? 'Bookmarked ✓' : 'Bookmark'}</MobileButton>
              <MobileButton tone="student" variant="ghost" onClick={() => { setSelectedId(null); triggerAIQuickPrompt(`Quiz me on this revision note: ${selected.title}`); }}>AI quiz</MobileButton>
            </div>
            {fileNote && <p className="sc-text-11">{fileNote}</p>}
          </MobileCard>
        )}
      </MobileShell>
    )}
    <DesktopShell className="h-full">
    return <div className="study-notes" data-testid="study-revision-notes">
    <div className="study-notes-breadcrumb"><TemplateButton type="button" onClick={onBack}><ArrowLeft size={15}/> Study overview</TemplateButton><span>/</span> Revision Notes</div>
    <header className="study-notes-header"><div><h1>Revision Notes</h1><p>{ready ? `${notes.length} notes and study materials available` : 'Loading your notes…'}</p></div><div className="study-notes-controls"><label className="study-notes-search"><Search size={17}/><input aria-label="Search revision notes" placeholder="Search revision notes..." value={query} onChange={e => setQuery(e.target.value)}/></label><TemplateButton className="study-notes-switch" type="button" role="switch" aria-checked={bookmarkedOnly} onClick={() => setBookmarkedOnly(!bookmarkedOnly)}><span>Bookmarked Only</span><span className="study-notes-switch-track" aria-hidden="true"><span/></span></TemplateButton></div></header>
    {!examCovered && <div className="study-notes-notice">{showGeneral ? `Showing general chapter notes, not ${currentExam}-specific material.` : `No bundled chapter notes for ${currentExam} yet.`} <TemplateButton type="button" onClick={onToggleGeneral}>{showGeneral ? 'Hide general material' : 'Show general material'}</TemplateButton></div>}
    <div className="study-notes-filters" aria-label="Revision notes subject filters">{(['All', ...subjects] as (SubjectName | 'All')[]).map(s => <TemplateButton type="button" key={s} aria-pressed={subject===s} onClick={() => setSubject(s)}>{s} ({s === 'All' ? notes.length : notes.filter(n => n.subject === s).length})</TemplateButton>)}</div>
    <div className="study-notes-extra"><div className="study-notes-class"><label htmlFor="study-notes-class">Class</label><select id="study-notes-class" value={classFilter} onChange={e=>setClassFilter(e.target.value)}><option value="All">All classes</option>{classes.map(c=><option key={c} value={c}>{c}</option>)}</select></div><TemplateButton type="button" aria-pressed={mineOnly} onClick={()=>setMineOnly(!mineOnly)}>{mineOnly ? 'Show all notes' : 'My notes'}</TemplateButton><TemplateButton type="button" onClick={onBrowseAll}>Browse all materials</TemplateButton><span>{visible.length} shown</span></div>
    {!ready ? <div className="study-notes-empty" role="status">Loading revision notes…</div> : visible.length ? <section className="study-notes-grid" aria-label="Revision notes">{visible.map(item => <article className="study-notes-card" key={item.id}><div><h2>{item.title}</h2><span className={`study-notes-subject ${item.subject?.toLowerCase() || 'general'}`}>{item.subject || 'General'}</span><p><FileText size={15}/>{meta(item)}</p></div><div className="study-notes-card-actions">{bookmarks.has(item.id) && <Bookmark size={16} aria-label="Bookmarked" fill="currentColor"/>}<TemplateButton type="button" onClick={()=>{setSelectedId(item.id);setFileNote('')}}>Read Notes <ArrowRight size={15}/></TemplateButton></div></article>)}</section> : <div className="study-notes-empty">No revision notes match your current filter.</div>}
    {selected && <div className="study-notes-overlay" onMouseDown={e=>{if(e.target === e.currentTarget)setSelectedId(null)}}><section className="study-notes-dialog" role="dialog" aria-modal="true" aria-labelledby="study-note-title" onKeyDown={e=>{if(e.key !== 'Tab')return;const nodes=Array.from(e.currentTarget.querySelectorAll<HTMLElement>('button:not(:disabled),a[href],input:not(:disabled),[tabindex]:not([tabindex="-1"])'));if(!nodes.length)return;const first=nodes[0],last=nodes[nodes.length-1];if(e.shiftKey && document.activeElement===first){e.preventDefault();last.focus()}else if(!e.shiftKey && document.activeElement===last){e.preventDefault();first.focus()}}}>
      <header className="study-notes-dialog-header"><div><h2 id="study-note-title">{selected.title}</h2><div><span className={`study-notes-subject ${selected.subject?.toLowerCase() || 'general'}`}>{selected.subject || 'General'}</span><span>{meta(selected)}</span></div><p>{selected.authorName || 'School Connect'}{selected.chapter ? ` · ${selected.chapter}` : ''}</p></div><TemplateButton type="button" ref={closeRef} aria-label="Close note" onClick={()=>setSelectedId(null)}><X size={20}/></TemplateButton></header>
      <div className="study-notes-dialog-body" tabIndex={0} aria-label="Note content">{selected.description && <p>{selected.description}</p>}{(selected.sections || []).map((section,index)=><section key={`${section.heading}-${index}`}><h3>{section.heading}</h3>{section.body && <p>{section.body}</p>}{section.points?.length ? <ul>{section.points.map((point,i)=><li key={i}>{point}</li>)}</ul> : null}</section>)}{!selected.description && !selected.sections?.length && <p>No written content is available for this note.</p>}{fileNote && <p role="status">{fileNote}</p>}</div>
      <div className="study-notes-dialog-tools"><TemplateButton type="button" onClick={()=>{setSelectedId(null);triggerAIQuickPrompt(`Generate 5 challenging practice questions with full explanations based on: ${selected.title}`)}}><Sparkles size={15}/> Practice with AI</TemplateButton>{(selected.url || owned.has(selected.id)) && <TemplateButton type="button" onClick={()=>void openFile(selected)}>Open PDF / file ↗</TemplateButton>}</div>
      <footer className="study-notes-dialog-footer"><TemplateButton type="button" aria-pressed={bookmarks.has(selected.id)} onClick={()=>toggleBookmark(selected.id)}><Bookmark size={15} fill={bookmarks.has(selected.id)?'currentColor':'none'}/>{bookmarks.has(selected.id)?'Bookmarked':'Bookmark Note'}</TemplateButton><TemplateButton type="button" className="primary" onClick={()=>setSelectedId(null)}>Done</TemplateButton></footer>
    </section></div>}
  </div>
    </DesktopShell>
  </>);
}
