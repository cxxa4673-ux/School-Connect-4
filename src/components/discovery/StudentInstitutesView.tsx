import { TemplateButton } from '../ui/TemplateButton';
import { Button } from '../ui/Button';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { BadgeCheck, Bell, ChevronLeft, ChevronRight, CircleHelp, GraduationCap, Map, MapPin, Menu, Monitor, RefreshCw, School, Search, Users } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { demoInstituteListings } from '../../lib/demoInstitutes';
import { useSEOMeta } from '../../lib/seo';
import { fetchPublicInstitutions } from '../../services/discoveryService';
import type { PublicInstitutionListing } from '../../types';
import { StudentHistorySidebar } from '../history/StudentTestHistory';
import { collectExams, feesLine, locationLine, openInstituteProfile } from './discoveryHelpers';
import { useIsMobileViewport } from '../mobile/useIsMobileViewport';
import { roleToMobileTone, MobileShell, DesktopShell, MobileCard, MobileButton, MobilePillStrip, MobileBadge, MobileInput, MobileSelect, MOBILE_TONES, MobileIconButton } from '../mobile/MobileLayout';
import './StudentInstitutesView.css';
import './SharedInstitutesView.css';

type Filter = 'All' | 'Coaching' | 'School' | 'Online';
const filters: { label: Filter; icon?: typeof GraduationCap }[] = [{ label: 'All' }, { label: 'Coaching', icon: GraduationCap }, { label: 'School', icon: School }, { label: 'Online', icon: Monitor }];
function matchesType(listing: PublicInstitutionListing, type: Filter) {
  const value = (listing.type || '').toLowerCase();
  if (type === 'All') return true;
  if (type === 'Coaching') return /coaching|tuition/.test(value);
  if (type === 'School') return /school/.test(value);
  return /online/.test(value);
}
const stickyHeaderCanvas: Record<ReturnType<typeof roleToMobileTone>, string> = {
  student: 'bg-white/95 dark:bg-[#020617]/95',
  teacher: 'bg-[#f3ede1]/95 dark:bg-[#111714]/95',
  parent: 'bg-[#faf6f0]/95 dark:bg-[#101921]/95',
  institution: 'bg-[#f2f5f6]/95 dark:bg-[#0c1316]/95',
  admin: 'bg-[#f8fafc]/95 dark:bg-[#020617]/95',
};

export function StudentInstitutesView({ embedded = false }: { embedded?: boolean }) {
  const { setCurrentView, currentUser } = useApp();
  const [listings, setListings] = useState<PublicInstitutionListing[]>([]);
  const [loading, setLoading] = useState(true), [error, setError] = useState(''), [query, setQuery] = useState('');
  const [type, setType] = useState<Filter>('All'), [location, setLocation] = useState(''), [exam, setExam] = useState('');
  const [page, setPage] = useState(1), [menuOpen, setMenuOpen] = useState(false);
  const isMobileViewport = useIsMobileViewport();
  const tone = roleToMobileTone(currentUser?.role);
  useSEOMeta({ title: 'Explore Institutes | School-Connect', description: 'Find and connect with coaching institutes and schools on School-Connect.' });
  const load = useCallback(async () => {
    setLoading(true); setError('');
    const demo = demoInstituteListings();
    if (demo) { setListings(demo); setLoading(false); return; }
    try { const res = await fetchPublicInstitutions(); if (res.ok && res.data) setListings(res.data.institutions); else setError(res.message || 'Directory could not be loaded.'); }
    catch { setError('Directory could not be loaded. Please check your connection.'); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { void load(); }, [load]);
  const locations = useMemo(() => [...new Set(listings.map(l => l.city).filter(Boolean))].sort((a,b) => a.localeCompare(b)), [listings]);
  const exams = useMemo(() => collectExams(listings), [listings]);
  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return listings.filter(l => matchesType(l, type) && (!location || l.city === location) && (!exam || (l.batches || []).some(b => b.targetExam === exam)) && (!q || [l.name,l.city,l.district,l.state,l.type,l.about,...(l.batches || []).flatMap(b => [b.name,b.targetExam])].some(v => String(v || '').toLowerCase().includes(q))))
      .sort((a,b) => Number(Boolean(b.featured)) - Number(Boolean(a.featured)) || a.name.localeCompare(b.name));
  }, [listings, query, type, location, exam]);
  const pages = Math.max(1, Math.ceil(visible.length / 8)), active = Math.min(page,pages), shown = visible.slice((active-1)*8, active*8);
  const open = (id: string) => openInstituteProfile(id, setCurrentView as never);
  return <>{isMobileViewport && <MobileShell tone={tone}>
      <header className={`sticky top-0 z-30 -mx-3 flex items-center justify-between gap-2 border-b ${MOBILE_TONES[tone].hairline} ${stickyHeaderCanvas[tone]} px-3 py-2.5 backdrop-blur-md`}>
        <div className="flex min-w-0 flex-1 items-center gap-2">
          {!embedded && (<MobileIconButton tone={tone} ariaLabel="Open mobile menu" data-open-student-drawer=""><Menu size={18} /></MobileIconButton>)}
          <div className="min-w-0">
            <h1 className="truncate text-sm font-bold">Explore Institutes</h1>
            <p className={`truncate sc-text-10 ${MOBILE_TONES[tone].muted}`}>Find and connect with coaching institutes and schools</p>
          </div>
        </div>
      </header>
      <MobileInput aria-label="Search institutes" placeholder="Search institutes..." value={query} onChange={e => { setQuery(e.target.value); setPage(1); }} />
      <MobilePillStrip items={filters.map(({ label }) => ({ id: label, label, active: type === label }))} onSelect={id => { setType(id as Filter); setPage(1); }} />
      <div className="grid grid-cols-1 min-[480px]:grid-cols-2 gap-2">
        <MobileSelect aria-label="Location" value={location} onChange={e => { setLocation(e.target.value); setPage(1); }}>
          <option value="">All Locations</option>
          {locations.map(l => <option key={l}>{l}</option>)}
        </MobileSelect>
        {exams.length > 0 && <MobileSelect aria-label="Filter by exam" value={exam} onChange={e => { setExam(e.target.value); setPage(1); }}>
          <option value="">All exams</option>
          {exams.map(e => <option key={e}>{e}</option>)}
        </MobileSelect>}
      </div>
      {loading ? <div className="p-4 text-center text-xs" role="status">Loading institutes…</div>
        : error ? <MobileCard tone={tone}><div role="alert" className="space-y-2"><strong className="text-sm">Directory is currently unavailable</strong><p className="text-xs">{error}</p><MobileButton variant="soft" onClick={load}>Try again</MobileButton></div></MobileCard>
        : !shown.length ? <MobileCard tone={tone}><strong className="text-sm">{listings.length ? 'No institutes match your filters' : 'No institutes listed yet'}</strong><p className={`mt-1 text-xs ${MOBILE_TONES[tone].muted}`}>{listings.length ? 'Try changing your search or filters.' : 'Approved and self-listed institutes will appear here.'}</p></MobileCard>
        : <>{shown.map(l => {
          const courses = [...new Set((l.batches || []).map(b => b.targetExam || b.name).filter(Boolean))];
          const place = locationLine([l.city, l.district && l.district !== l.city ? l.district : undefined, l.state]);
          return <MobileCard key={l.id} tone={tone} className="space-y-2">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <h2 className="truncate text-sm font-bold">{l.name}</h2>
                  {l.verified && <BadgeCheck size={15} className={`shrink-0 ${MOBILE_TONES[tone].accent}`} aria-label="Platform verified" />}
                </div>
                <div className={`sc-text-11 ${MOBILE_TONES[tone].muted}`}>{l.verified ? 'Platform verified' : 'Self-listed'}</div>
              </div>
              {l.featured && <MobileBadge tone={tone}>Featured</MobileBadge>}
            </div>
            <p className={`sc-text-11 flex items-center gap-1 ${MOBILE_TONES[tone].muted}`}><MapPin size={13} />{place || 'Location not provided'}</p>
            <div>
              <div className={`sc-text-10 font-semibold uppercase tracking-wider ${MOBILE_TONES[tone].muted}`}>Courses Offered</div>
              <p className="sc-text-11">{courses.length ? courses.join(', ') : 'Courses not provided'}</p>
            </div>
            <div className={`flex items-center justify-between gap-2 border-t ${MOBILE_TONES[tone].hairline} pt-2`}>
              <span className={`sc-text-11 flex items-center gap-1 ${MOBILE_TONES[tone].muted}`}><Users size={13} />{typeof l.totalStudents === 'number' ? `${l.totalStudents.toLocaleString('en-IN')} Students` : 'Student count not provided'}</span>
              <MobileButton tone={tone} variant="soft" onClick={() => open(l.id)}>Connect</MobileButton>
            </div>
          </MobileCard>;
        })}
        <div className="flex items-center justify-between gap-2 px-1">
          <MobileButton variant="ghost" disabled={active === 1} onClick={() => setPage(active - 1)}>Previous</MobileButton>
          <span className={`sc-text-10 ${MOBILE_TONES[tone].muted}`}>Page {active} of {pages} · {visible.length} institutes</span>
          <MobileButton variant="ghost" disabled={active === pages} onClick={() => setPage(active + 1)}>Next</MobileButton>
        </div>
        </>}
    </MobileShell>}<DesktopShell className="h-full"><div className={`th-page ei-page ${embedded ? `ei-shared ei-role-${currentUser.role}` : ''}`}>{!embedded && menuOpen && <TemplateButton className="th-backdrop" aria-label="Close navigation" onClick={() => setMenuOpen(false)}/>}{!embedded && <StudentHistorySidebar active="institutes" menuOpen={menuOpen} close={() => setMenuOpen(false)}/>}
    <main className="ei-workspace"><header className="ei-header"><div className="ei-header-title">{!embedded && <TemplateButton className="ei-menu" aria-label="Open navigation" onClick={() => setMenuOpen(true)}><Menu size={24}/></TemplateButton>}<div><h1>Explore Institutes</h1><p>Find and connect with coaching institutes and schools</p></div></div><div className="ei-actions">{embedded && <Button variant="secondary" aria-label="Refresh institutes" onClick={() => void load()} disabled={loading}><RefreshCw size={17}/> Refresh</Button>}<TemplateButton disabled title="Map view is not available"><Map size={17}/> Map View</TemplateButton>{!embedded && <span className="ei-utility" aria-label="Notifications"><Bell size={17}/></span>}<span className="ei-utility" title="Select an institute to view its profile"><CircleHelp size={17}/></span></div></header>
      <div className="ei-filters"><div className="ei-types">{filters.map(({label,icon:Icon}) => <TemplateButton key={label} className={type === label ? 'active' : ''} aria-pressed={type === label} onClick={() => { setType(label); setPage(1); }}>{Icon && <Icon size={17}/>} {label}</TemplateButton>)}</div><div className="ei-search-filters"><label className="ei-select"><MapPin size={17}/><select aria-label="Location" value={location} onChange={e => { setLocation(e.target.value); setPage(1); }}><option value="">All Locations</option>{locations.map(l => <option key={l}>{l}</option>)}</select></label><label className="ei-search"><Search size={17}/><input aria-label="Search institutes" placeholder="Search institutes..." value={query} onChange={e => { setQuery(e.target.value); setPage(1); }}/></label></div></div>
      {exams.length > 0 && <div className="ei-exam"><label>Exam <select value={exam} onChange={e => { setExam(e.target.value); setPage(1); }} aria-label="Filter by exam"><option value="">All exams</option>{exams.map(e => <option key={e}>{e}</option>)}</select></label></div>}
      {loading ? <div className="ei-message" role="status">Loading institutes…</div> : error ? <div className="ei-message" role="alert"><strong>Directory is currently unavailable</strong><p>{error}</p><TemplateButton onClick={load}><RefreshCw size={16}/> Try again</TemplateButton></div> : !shown.length ? <div className="ei-message"><strong>{listings.length ? 'No institutes match your filters' : 'No institutes listed yet'}</strong><p>{listings.length ? 'Try changing your search or filters.' : 'Approved and self-listed institutes will appear here.'}</p></div> : <><div className="ei-grid">{shown.map(l => {
        const courses = [...new Set((l.batches || []).map(b => b.targetExam || b.name).filter(Boolean))];
        const place = locationLine([l.city, l.district && l.district !== l.city ? l.district : undefined, l.state]);
        return <article className="ei-card" key={l.id}><div className="ei-card-top"><div className="ei-logo">{l.logo ? <img src={l.logo} alt={`${l.name} logo`} loading="lazy"/> : <span>{(l.name || '?').slice(0,2).toUpperCase()}</span>}{l.verified && <BadgeCheck className="ei-verified" size={23} fill="#227aff" color="white" aria-label="Platform verified"/>}</div><div className="ei-card-actions">{l.featured && <span className="ei-featured">Featured</span>}<TemplateButton disabled title="Following institutes is not available yet">Follow</TemplateButton></div></div><h2>{l.name}</h2><div className="ei-rating">{l.verified ? 'Platform verified' : 'Self-listed'}</div><p className="ei-location"><MapPin size={15}/>{place || 'Location not provided'}</p><div className="ei-courses"><span>Courses Offered</span><p>{courses.length ? courses.join(', ') : 'Courses not provided'}</p></div>{embedded && <p className="ei-extra-info">{feesLine((l.batches || []).find(b => b.fees)?.fees)}{l.contactPhone ? ` · ${l.contactPhone.slice(0,5)}…` : ''}</p>}<div className="ei-card-bottom"><span><Users size={14}/> {typeof l.totalStudents === 'number' ? `${l.totalStudents.toLocaleString('en-IN')} Students` : 'Student count not provided'}</span><TemplateButton onClick={() => open(l.id)}><Users size={16}/> Connect</TemplateButton></div></article>;
      })}</div><div className="ei-pagination"><span>Showing {(active-1)*8+1} to {Math.min(active*8, visible.length)} of {visible.length} institutes</span><div><TemplateButton aria-label="Previous page" disabled={active === 1} onClick={() => setPage(active-1)}><ChevronLeft size={17}/></TemplateButton>{Array.from({length: pages},(_,i)=>i+1).filter(n => pages <= 7 || n === 1 || n === pages || Math.abs(n-active) <= 1).map((n,i,arr) => <React.Fragment key={n}>{i>0 && n-arr[i-1]>1 && <span>…</span>}<TemplateButton className={n === active ? 'active' : ''} aria-current={n === active ? 'page' : undefined} aria-label={`Page ${n}`} onClick={() => setPage(n)}>{n}</TemplateButton></React.Fragment>)}<TemplateButton aria-label="Next page" disabled={active === pages} onClick={() => setPage(active+1)}><ChevronRight size={17}/></TemplateButton></div></div></>}
    </main></div></DesktopShell></>;
}
