import { TemplateButton } from '../ui/TemplateButton';
import { useIsMobileViewport } from '../mobile/useIsMobileViewport';
import { MobileShell, DesktopShell, MobileCard, MobileRowCard, MobileButton, MobileBadge, MobileInput, MobileSelect, MobilePillStrip, MobileSectionTitle, MOBILE_TONES, MobileSearch } from '../mobile/MobileLayout';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, BookOpen, Download, Play, Search, Video, X } from 'lucide-react';
import { contentUrlFor } from '../../services/storeService';
import { useEscapeClose } from '../../lib/useEscapeClose';
import { userFacingMessage } from '../../lib/userFacingError';
import type { ResourceItem, SubjectName } from '../../types';
import './StudyRevisionNotes.css';
import './StudyVideoLectures.css';

/** Only explicit video links count: a course, notes or a title alone is not evidence of a lecture. */
export function videoLinkKind(value?: string | null): 'file' | 'external' | null {
  if (!value) return null;
  try {
    const url = new URL(value, window.location.origin);
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
    const host = url.hostname.toLowerCase();
    if ((host === 'youtu.be' && url.pathname.length > 1) || ((host === 'youtube.com' || host === 'www.youtube.com' || host === 'm.youtube.com') && ((url.pathname === '/watch' && !!url.searchParams.get('v')) || /^\/(embed|shorts)\/[^/]+/.test(url.pathname))) || ((host === 'vimeo.com' || host === 'www.vimeo.com') && /^\/\d+/.test(url.pathname))) return 'external';
    if (/\.(mp4|webm|ogv|ogg|mov|m4v)$/i.test(url.pathname)) return 'file';
  } catch { /* malformed or unavailable URL */ }
  return null;
}
/**
 * Demo/local mode (koi storage backend nahi): upload ka preview `blob:` URL
 * banta hai — na extension, na http(s). Ise sirf tab maana jata hai jab item
 * saaf-shudh 'Video Lecture' ke roop me publish hua ho; warna chat ki koi
 * blob image/PDF lecture ban kar player me chali jaati.
 */
const isLocalVideoPreview = (
  item: Pick<ResourceItem, 'contentType'>,
  url?: string | null,
): boolean => item.contentType === 'Video Lecture' && !!url && /^blob:/i.test(url);

export const isVideoLecture = (item: ResourceItem): boolean =>
  videoLinkKind(item.url) !== null || isLocalVideoPreview(item, item.url);

/** Player ke liye chalane-layak URL: real video file, ya isi item ka blob preview. */
const playableVideoUrl = (
  item: Pick<ResourceItem, 'contentType'>,
  url?: string | null,
): boolean => videoLinkKind(url) === 'file' || isLocalVideoPreview(item, url);

/**
 * Recognized external lecture (YouTube/Vimeo) ka in-app player URL.
 *
 * Pehle external link par sirf "opens on an external video site" card dikhta
 * tha — user ne maanga ki video seedha app ke andar hi chale. Video ID
 * nikaal kar official embed player banate hain; koi bhi anjaan host ya
 * malformed ID embed nahi banta (null → purana link-card fallback).
 */
export function externalPlayerUrl(value?: string | null): string | null {
  if (!value) return null;
  try {
    const url = new URL(value, window.location.origin);
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
    const host = url.hostname.toLowerCase();
    const ytId = /^[A-Za-z0-9_-]{6,20}$/;
    if (host === 'youtu.be') {
      const id = url.pathname.slice(1).split('/')[0];
      return ytId.test(id) ? `https://www.youtube.com/embed/${id}` : null;
    }
    if (host === 'youtube.com' || host === 'www.youtube.com' || host === 'm.youtube.com') {
      if (url.pathname === '/watch') {
        const id = url.searchParams.get('v') || '';
        return ytId.test(id) ? `https://www.youtube.com/embed/${id}` : null;
      }
      const m = url.pathname.match(/^\/(embed|shorts)\/([A-Za-z0-9_-]{6,20})/);
      return m ? `https://www.youtube.com/embed/${m[2]}` : null;
    }
    if (host === 'vimeo.com' || host === 'www.vimeo.com') {
      const m = url.pathname.match(/^\/(\d+)/);
      return m ? `https://player.vimeo.com/video/${m[1]}` : null;
    }
  } catch { /* malformed or unavailable URL */ }
  return null;
}

type Props = {
  items: ResourceItem[];
  ready: boolean;
  initialSubject?: SubjectName | 'All';
  initialQuery?: string;
  onBack: () => void;
  onBrowseAll: () => void;
};

export function StudyVideoLectures({ items, ready, initialSubject = 'All', initialQuery = '', onBack, onBrowseAll }: Props) {
  const [subject, setSubject] = useState<SubjectName | 'All'>(initialSubject);
  const [query, setQuery] = useState(initialQuery);
  const [chapterQuery, setChapterQuery] = useState('');
  const [chapter, setChapter] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const isMobileViewport = useIsMobileViewport();
  const [resolved, setResolved] = useState<string | null>(null);
  const [resolving, setResolving] = useState(false);
  const [error, setError] = useState('');
  const closeRef = useRef<HTMLButtonElement>(null);
  const lectures = useMemo(() => items.filter(isVideoLecture), [items]);
  const subjects = Array.from(new Set(lectures.map(item => item.subject).filter((s): s is SubjectName => !!s)));
  if (subject !== 'All' && !subjects.includes(subject)) subjects.push(subject);
  const subjectLectures = lectures.filter(item => subject === 'All' || item.subject === subject);
  const chapters = Array.from(new Set(subjectLectures.map(item => item.chapter?.trim()).filter((s): s is string => !!s))).sort((a,b)=>a.localeCompare(b));
  useEffect(() => { if (chapter && !chapters.includes(chapter)) setChapter(''); }, [chapter, chapters.join('\u0000')]);
  const visible = subjectLectures.filter(item => (!chapter || item.chapter?.trim() === chapter) && (!query.trim() || [item.title,item.authorName,item.subject,item.chapter,item.description,...(item.topics || [])].filter(Boolean).join(' ').toLowerCase().includes(query.trim().toLowerCase())));
  const selected = lectures.find(item => item.id === selectedId) || null;
  useEscapeClose(Boolean(selected), () => setSelectedId(null));
  useEffect(() => { if (ready && selectedId && !selected) setSelectedId(null); }, [ready, selectedId, selected]);
  useEffect(() => {
    if (!selected) return;
    const previous = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    let cancelled = false;
    setResolved(null); setError(''); setResolving(true);
    void contentUrlFor(selected).then(url => {
      if (cancelled) return;
      // `videoLinkKind` http(s) links pehchanta hai; demo/local mode ka blob
      // preview sirf Video Lecture item par chalta hai (isLocalVideoPreview).
      if (url && (videoLinkKind(url) || isLocalVideoPreview(selected, url))) setResolved(url);
      else setError('A playable video link is not available for this material.');
    }).catch(err => { if (!cancelled) setError(userFacingMessage(String((err as Error)?.message || err), 'Could not open this video. Please try again.')); }).finally(() => { if (!cancelled) setResolving(false); });
    return () => { cancelled = true; if (previous?.isConnected) previous.focus(); };
  }, [selectedId]);
  const subjectCount = (s: SubjectName | 'All') => s === 'All' ? lectures.length : lectures.filter(item => item.subject === s).length;
    return (<>
    {isMobileViewport && (
      <MobileShell tone="student">
        <div className="flex items-center gap-2">
          <MobileButton tone="student" variant="ghost" onClick={onBack}>Back</MobileButton>
          <MobileSectionTitle tone="student">Video Lectures</MobileSectionTitle>
        </div>
        <MobilePillStrip items={[{ id: 'All', label: 'All', active: subject === 'All' }, ...subjects.map((sub) => ({ id: sub, label: sub, active: subject === sub }))]} onSelect={(id) => setSubject(id as typeof subject)} />
        <MobilePillStrip items={[{ id: '', label: 'All chapters', active: !chapter }, ...Array.from(new Set(lectures.map((l) => l.chapter).filter(Boolean))).map((c) => ({ id: c!, label: c!, active: chapter === c }))]} onSelect={(id) => setChapter(id)} />
        <MobileSearch aria-label="Search videos" placeholder="Search videos..." value={query} onChange={(e) => setQuery(e.target.value)} />
        {!ready ? <p className="sc-text-11" role="status">Loading study material…</p> : visible.length === 0 ? (
          <MobileCard tone="student"><p className={`sc-text-11 ${MOBILE_TONES.student.muted}`}>Koi video lecture nahi mila.</p></MobileCard>
        ) : visible.map((item) => (
          <MobileRowCard key={item.id} tone="student" title={item.title} sub={`${[item.authorName, item.subject, item.chapter].filter(Boolean).join(' · ')}`} onClick={() => setSelectedId(item.id)} />
        ))}
        {selected && (
          <MobileCard tone="student" className="space-y-2">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <h2 className="text-sm font-bold">{selected.title}</h2>
                <p className={`sc-text-10 ${MOBILE_TONES.student.muted}`}>{[selected.authorName, selected.subject, selected.chapter].filter(Boolean).join(' · ')}</p>
              </div>
              <MobileButton tone="student" variant="ghost" onClick={() => setSelectedId(null)}>X</MobileButton>
            </div>
            {resolving ? <p className="sc-text-11" role="status">Loading video link…</p> : error ? <p className="sc-text-11" role="status">{error}</p> : resolved && playableVideoUrl(selected, resolved) ? (
              <video controls playsInline src={resolved} onError={() => setError('The video could not be played. The link may have expired or the format may not be supported.')} className="w-full rounded-xl">Your browser does not support video playback.</video>
            ) : resolved && externalPlayerUrl(resolved) ? (
              <iframe src={externalPlayerUrl(resolved) || undefined} title={selected.title} className="aspect-video w-full rounded-xl border-0" allowFullScreen />
            ) : null}
            {selected.description && <p className={`sc-text-11 ${MOBILE_TONES.student.muted}`}>{selected.description}</p>}
          </MobileCard>
        )}
      </MobileShell>
    )}
    <DesktopShell className="h-full">
    <div className="study-notes study-videos" data-testid="study-video-lectures">
    <div className="videos-top"><div className="study-notes-breadcrumb"><TemplateButton type="button" onClick={onBack}><ArrowLeft size={15}/> Study overview</TemplateButton><span>/</span> Video Lectures</div><TemplateButton type="button" className="videos-continue" disabled title="Watching progress is not tracked">Continue Watching</TemplateButton></div>
    <header className="videos-header"><div><h1>Video Lectures</h1><p>Find recognized video links in your available study materials</p></div><div className="videos-header-controls"><label className="study-notes-search"><Search size={17}/><input aria-label="Search video lectures" placeholder="Search lectures, chapters, teachers..." value={query} onChange={e=>setQuery(e.target.value)}/></label><TemplateButton className="videos-download" type="button" disabled title="Bulk download is not available"><Download size={16}/> Download All</TemplateButton></div></header>
    <div className="study-notes-filters" aria-label="Video lecture subject filters">{(['All',...subjects] as (SubjectName | 'All')[]).map(s=><TemplateButton type="button" key={s} aria-pressed={subject===s} onClick={()=>setSubject(s)}>{s} ({subjectCount(s)})</TemplateButton>)}</div>
    <div className="videos-layout"><aside className="videos-chapters" aria-label="Lecture chapters"><h2>Chapters</h2><label className="study-notes-search"><Search size={15}/><input aria-label="Search chapters" placeholder="Search chapters..." value={chapterQuery} onChange={e=>setChapterQuery(e.target.value)}/></label><nav aria-label="Filter lectures by chapter"><TemplateButton type="button" aria-pressed={!chapter} onClick={()=>setChapter('')}><BookOpen size={16}/><span>All Chapters</span><small> ({subjectLectures.length})</small></TemplateButton>{chapters.filter(c=>c.toLowerCase().includes(chapterQuery.trim().toLowerCase())).map(c=><TemplateButton type="button" key={c} aria-label={`${c} (${subjectLectures.filter(item=>item.chapter?.trim()===c).length})`} aria-pressed={chapter===c} onClick={()=>setChapter(c)}><BookOpen size={16}/><span>{c}</span><small> ({subjectLectures.filter(item=>item.chapter?.trim()===c).length})</small></TemplateButton>)}</nav>{chapters.length === 0 && <p>No chapters listed.</p>}</aside>
      <div className="videos-content">{!ready ? <div className="study-notes-empty" role="status">Loading study materials…</div> : visible.length ? <section className="videos-grid" aria-label="Video lectures">{visible.map(item=><article className="video-card" key={item.id}><TemplateButton type="button" className={`video-card-art ${item.subject?.toLowerCase() || 'general'}`} onClick={()=>setSelectedId(item.id)} aria-label={`Open ${item.title}`}><span className="video-play"><Play size={20} fill="currentColor"/></span><span><strong>{item.title}</strong><small>{item.authorName || 'Study material'}</small></span></TemplateButton><div className="video-card-info"><div><h2>{item.title}</h2><p>{item.authorName || 'Study material'}{item.subject ? ` · ${item.subject}` : ''}{item.chapter ? ` · ${item.chapter}` : ''}</p></div><div className="video-card-action"><span>Progress not tracked</span><TemplateButton type="button" aria-label={`Watch ${item.title}`} onClick={()=>setSelectedId(item.id)}>Watch</TemplateButton></div></div></article>)}</section> : <div className="study-notes-empty"><Video size={26} aria-hidden="true"/><p>{lectures.length ? 'No video lectures match your search or filter.' : 'No recognized video links found in your available study materials yet.'}</p><TemplateButton type="button" className="videos-browse" onClick={onBrowseAll}>Browse all study materials</TemplateButton></div>}</div>
    </div>
    {selected && <div className="study-notes-overlay" onMouseDown={e=>{if(e.target===e.currentTarget)setSelectedId(null)}}><section className="study-notes-dialog video-dialog" role="dialog" aria-modal="true" aria-labelledby="video-dialog-title" onKeyDown={e=>{if(e.key!=='Tab')return;const nodes=Array.from(e.currentTarget.querySelectorAll<HTMLElement>('button:not(:disabled),a[href],video[controls]'));if(!nodes.length)return;const first=nodes[0],last=nodes[nodes.length-1];if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus()}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus()}}}><header className="study-notes-dialog-header"><div><h2 id="video-dialog-title">{selected.title}</h2><p>{[selected.authorName,selected.subject,selected.chapter].filter(Boolean).join(' · ')}</p></div><TemplateButton type="button" ref={closeRef} aria-label="Close video" onClick={()=>setSelectedId(null)}><X size={20}/></TemplateButton></header><div className="video-player">{resolving ? <p role="status">Loading video link…</p> : error ? <p role="status">{error}</p> : resolved && playableVideoUrl(selected, resolved) ? <video controls playsInline src={resolved} onError={()=>setError('The video could not be played. The link may have expired or the format may not be supported.')}>Your browser does not support video playback.</video> : resolved && externalPlayerUrl(resolved) ? <div className="video-external"><div className="video-embed"><iframe src={externalPlayerUrl(resolved) as string} title={`${selected.title} — video player`} allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" sandbox="allow-scripts allow-same-origin allow-presentation"/></div><a href={resolved} target="_blank" rel="noopener noreferrer">Open video ↗</a></div> : resolved ? <div><Video size={32}/><p>This lecture opens on an external video site.</p><a href={resolved} target="_blank" rel="noopener noreferrer">Open video ↗</a></div> : null}</div><footer className="study-notes-dialog-footer"><span>Watching progress is not tracked.</span><TemplateButton type="button" className="primary" onClick={()=>setSelectedId(null)}>Close player</TemplateButton></footer></section></div>}
  </div>
    </DesktopShell>
  </>);
}
