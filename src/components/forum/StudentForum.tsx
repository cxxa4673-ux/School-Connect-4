import { TemplateButton } from '../ui/TemplateButton';
import React, { useMemo, useState } from 'react';
import { Atom, ChevronDown, Clock3, Eye, FlaskConical, Leaf, Menu, MessageCircle, MessageSquare, Pin, Plus, Search, Sigma, SlidersHorizontal, Users } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useStudy } from '../../context/StudyContext';
import { StudentHistorySidebar } from '../history/StudentTestHistory';
import { ForumView } from './ForumView';
import { filterAndSortForumThreads, useForumSearch } from '../../features/forum';
import { timeAgo } from '../../lib/studyKit';
import { avatarSrc } from '../../lib/avatar';
import type { ForumThread } from '../../types';
import { useIsMobileViewport } from '../mobile/useIsMobileViewport';
import { roleToMobileTone, MobileShell, DesktopShell, MobileCard, MobileButton, MobilePillStrip, MobileBadge, MobileInput, MobileSelect, MobileRowCard, MOBILE_TONES, MobileIconButton } from '../mobile/MobileLayout';
import './StudentForum.css';
import './SharedForum.css';

type Category = ForumThread['category'] | 'All';
type Sort = 'Latest' | 'Most Viewed' | 'Most Replied' | 'Top Voted' | 'Recent Activity' | 'Unanswered';
const categories: {name:Category; icon?:typeof Atom}[] = [
  {name:'All'}, {name:'Physics',icon:Atom}, {name:'Chemistry',icon:FlaskConical},
  {name:'Mathematics',icon:Sigma}, {name:'Biology',icon:Leaf}, {name:'General',icon:MessageCircle},
];
const stamp = (value?:string) => { const n=Date.parse(value || ''); return Number.isFinite(n)?n:0; };
function lastReply(thread:ForumThread) {
  return [...(thread.replies || [])].filter(reply=>stamp(reply.createdAt)).sort((a,b)=>stamp(b.createdAt)-stamp(a.createdAt))[0];
}
function ThreadCard({thread, open}:{thread:ForumThread;open:()=>void}) {
  const reply=lastReply(thread), photo=avatarSrc(thread.authorAvatar);
  return <article className="sf-thread">
    <div className="sf-pin-slot">{thread.isPinned && <span className="sf-pin-icon" title="Pinned"><Pin size={22}/></span>}</div>
    <div className="sf-summary"><div className="sf-title-row"><h2><TemplateButton onClick={open} aria-label={`Open thread: ${thread.title}`}>{thread.title}</TemplateButton></h2>{thread.isPinned && <span className="sf-pinned"><Pin size={12}/> PINNED</span>}{thread.isResolved && <span className="sf-resolved">Answered</span>}</div>
      <p>{thread.body || 'No description provided.'}</p><div className="sf-author"><span className="sf-avatar">{photo?<img src={photo} alt=""/>:(thread.authorName || '?').slice(0,1).toUpperCase()}</span><strong>{thread.authorName || 'Unknown author'}</strong><span className={`sf-category sf-category-${thread.category.toLowerCase().replace(/\s+/g,'-')}`}>{thread.category}</span></div></div>
    <div className="sf-metric"><MessageSquare size={22}/><span><strong>{(thread.replies || []).length}</strong><small>Replies</small></span></div>
    <div className="sf-metric"><Eye size={22}/><span><strong>{thread.views || 0}</strong><small>Views</small></span></div>
    <div className="sf-metric sf-activity"><Clock3 size={22}/><span><strong>{reply?timeAgo(reply.createdAt):stamp(thread.createdAt)?timeAgo(thread.createdAt):'—'}</strong><small>{reply?`by ${reply.authorName}`:'No replies yet'}</small></span></div>
  </article>;
}
const stickyHeaderCanvas: Record<ReturnType<typeof roleToMobileTone>, string> = {
  student: 'bg-white/95 dark:bg-[#020617]/95',
  teacher: 'bg-[#f3ede1]/95 dark:bg-[#111714]/95',
  parent: 'bg-[#faf6f0]/95 dark:bg-[#101921]/95',
  institution: 'bg-[#f2f5f6]/95 dark:bg-[#0c1316]/95',
  admin: 'bg-[#f8fafc]/95 dark:bg-[#020617]/95',
};

export function StudentForum({ embedded = false }: { embedded?: boolean }) {
  const {currentUser,setCurrentView,setIsProfileModalOpen}=useApp();
  const {forumThreads,cardsHydrated}=useStudy();
  const readOnly = currentUser.role === 'parent';
  const [category,setCategory]=useState<Category>('All'),[sort,setSort]=useState<Sort>('Latest'),[query,setQuery]=useState(''),[menuOpen,setMenuOpen]=useState(false),[more,setMore]=useState(false);
  const [collapsed,setCollapsed]=useState(false);
  const isMobileViewport=useIsMobileViewport();
  const tone=roleToMobileTone(currentUser.role);
  const [modal,setModal]=useState<{kind:'compose'}|{kind:'thread';id:string}|null>(null);
  const search=useForumSearch(query);
  const threads=useMemo(()=>{
    const mode=sort==='Top Voted'?'top':sort==='Recent Activity'?'active':sort==='Unanswered'?'unanswered':'recent';
    const result=filterAndSortForumThreads(forumThreads,category,search,mode,currentUser.id);
    if(sort==='Most Viewed' || sort==='Most Replied') result.sort((a,b)=>Number(Boolean(b.isPinned))-Number(Boolean(a.isPinned)) || (sort==='Most Viewed'?(b.views||0)-(a.views||0):(b.replies||[]).length-(a.replies||[]).length) || stamp(b.createdAt)-stamp(a.createdAt));
    return result;
  },[forumThreads,category,search,sort,currentUser.id]);
  const nav=<><span className="sf-nav-label">COMMUNITY</span><TemplateButton onClick={()=>{setMenuOpen(false);setCurrentView('friends')}}><Users size={22}/>Friends</TemplateButton><TemplateButton onClick={()=>{setMenuOpen(false);setCurrentView('study-groups')}}><Users size={22}/>Study Groups</TemplateButton><TemplateButton className="active" aria-current="page" onClick={()=>setMenuOpen(false)}><MessageCircle size={22}/>Discussion Forum</TemplateButton></>;
  const profile=avatarSrc(currentUser.avatar);
  return <>{isMobileViewport && <MobileShell tone={tone}>
      <header className={`sticky top-0 z-30 -mx-3 flex items-center justify-between gap-2 border-b ${MOBILE_TONES[tone].hairline} ${stickyHeaderCanvas[tone]} px-3 py-2.5 backdrop-blur-md`}>
        <div className="flex min-w-0 flex-1 items-center gap-2">
          {!embedded && (<MobileIconButton tone={tone} ariaLabel="Open mobile menu" data-open-student-drawer=""><Menu size={18} /></MobileIconButton>)}
          <div className="min-w-0">
            <h1 className="truncate text-sm font-bold">Discussion Forum</h1>
            <p className={`truncate sc-text-10 ${MOBILE_TONES[tone].muted}`}>Ask doubts, share strategies and help peers</p>
          </div>
        </div>
      </header>
      <MobileInput aria-label="Search discussions" placeholder="Search discussions..." value={query} onChange={e=>setQuery(e.target.value)} />
      <MobilePillStrip items={categories.map(c=>({id:c.name,label:c.name,active:category===c.name}))} onSelect={id=>setCategory(id as Category)} />
      <MobileSelect aria-label="Sort discussions" value={sort} onChange={e=>setSort(e.target.value as Sort)}>
        {['Latest','Most Viewed','Most Replied','Top Voted','Recent Activity','Unanswered'].map(o=><option key={o}>{o}</option>)}
      </MobileSelect>
      {!readOnly && <MobileButton tone={tone} full onClick={()=>setModal({kind:'compose'})}><Plus size={15}/> Create Discussion Thread</MobileButton>}
      {!threads.length && <MobileCard tone={tone}><p className={`text-center text-xs ${MOBILE_TONES[tone].muted}`}>No discussions match these filters yet.</p></MobileCard>}
      {threads.map(t=>{const reply=lastReply(t);return (
        <MobileCard key={t.id} tone={tone} className="space-y-1.5">
          <div className="flex items-start justify-between gap-2">
            <MobileButton type="button" variant="ghost" onClick={()=>setModal({kind:'thread',id:t.id})} className="min-w-0 flex-1 !p-0 !h-auto text-left">
              <div className="flex items-center gap-1.5">
                {t.isPinned && <Pin size={13} className={`shrink-0 ${MOBILE_TONES[tone].accent}`} aria-label="Pinned" />}
                <h2 className="text-sm font-bold leading-tight">{t.title}</h2>
              </div>
            </MobileButton>
            {t.isResolved && <MobileBadge tone={tone}>Answered</MobileBadge>}
          </div>
          <p className={`sc-text-11 line-clamp-2 ${MOBILE_TONES[tone].muted}`}>{t.body || 'No description provided.'}</p>
          <div className="flex items-center justify-between gap-2">
            <div className={`sc-text-11 flex min-w-0 items-center gap-1.5 ${MOBILE_TONES[tone].muted}`}>
              <strong className="truncate">{t.authorName || 'Unknown author'}</strong>
              <span>· {t.category}</span>
            </div>
            <div className={`sc-text-10 flex shrink-0 items-center gap-2 ${MOBILE_TONES[tone].muted}`}>
              <span className="inline-flex items-center gap-0.5"><MessageSquare size={12}/>{(t.replies||[]).length}</span>
              <span className="inline-flex items-center gap-0.5"><Eye size={12}/>{t.views||0}</span>
              <span className="inline-flex items-center gap-0.5"><Clock3 size={12}/>{reply?timeAgo(reply.createdAt):stamp(t.createdAt)?timeAgo(t.createdAt):'—'}</span>
            </div>
          </div>
        </MobileCard>
      );})}
    </MobileShell>}<DesktopShell className="h-full"><div className={`th-page sf-page ${embedded ? `sf-shared sf-role-${currentUser.role}` : ''} ${collapsed?'sf-collapsed':''}`}>{!embedded && menuOpen && <TemplateButton className="th-backdrop" aria-label="Close navigation" onClick={()=>setMenuOpen(false)}/>}
    {!embedded && <StudentHistorySidebar active="forum" onCollapse={()=>setCollapsed(true)} menuOpen={menuOpen} close={()=>setMenuOpen(false)} header={<span className="sf-nav-label sf-main-label">MAIN MENU</span>} extraNavigation={nav} footer={<TemplateButton className="sf-profile" onClick={()=>setIsProfileModalOpen(true)} aria-label="Open profile"><span className="sf-avatar">{profile?<img src={profile} alt=""/>:(currentUser.name||'S').slice(0,1).toUpperCase()}</span><span>{currentUser.name || 'Student'}</span></TemplateButton>}/>}
    <main className="sf-workspace">{!embedded && <TemplateButton className="sf-menu" aria-label="Open navigation" onClick={()=>{if(collapsed)setCollapsed(false);else setMenuOpen(true)}}><Menu size={23}/></TemplateButton>}<div className="sf-content">
      <header className="sf-heading"><span className="sf-heading-icon"><MessageCircle size={34}/></span><div><h1>Discussion Forum</h1><p>{readOnly ? 'Read discussions from the community' : 'Ask doubts and discuss with the community'}</p></div>{readOnly ? <span className="sf-readonly">Read-only for parents</span> : <TemplateButton className="sf-create" onClick={()=>setModal({kind:'compose'})}><Plus size={19}/> Create Thread</TemplateButton>}{!embedded && <TemplateButton className="sf-header-profile" aria-label="Open profile" onClick={()=>setIsProfileModalOpen(true)}><span className="sf-avatar">{profile?<img src={profile} alt=""/>:(currentUser.name||'S').slice(0,1).toUpperCase()}</span><ChevronDown size={18}/></TemplateButton>}</header>
      <div className="sf-filters"><div className="sf-categories">{categories.map(({name,icon:Icon})=><TemplateButton key={name} aria-pressed={category===name} className={category===name?'active':''} onClick={()=>setCategory(name)}>{Icon && <Icon size={18}/>} {name}</TemplateButton>)}</div><label className="sf-search"><Search size={22}/><input aria-label="Search threads" placeholder="Search threads..." value={query} onChange={e=>setQuery(e.target.value)}/></label><TemplateButton className="sf-more" aria-label="More forum filters" aria-expanded={more} onClick={()=>setMore(!more)}><SlidersHorizontal size={18}/></TemplateButton></div>
      {more && <div className="sf-extra"><span>More categories</span>{(['Doubts','Exam Strategy'] as Category[]).map(c=><TemplateButton key={c} className={category===c?'active':''} aria-pressed={category===c} onClick={()=>setCategory(c)}>{c}</TemplateButton>)}<span>More sorting</span>{(['Top Voted','Recent Activity','Unanswered'] as Sort[]).map(s=><TemplateButton key={s} className={sort===s?'active':''} aria-pressed={sort===s} onClick={()=>setSort(s)}>{s}</TemplateButton>)}</div>}
      <div className="sf-sort" aria-label="Sort threads">{(['Latest','Most Viewed','Most Replied'] as Sort[]).map(s=><TemplateButton key={s} className={sort===s?'active':''} aria-pressed={sort===s} onClick={()=>setSort(s)}>{s==='Latest' ? <Clock3 size={18}/> : s==='Most Viewed' ? <Eye size={18}/> : <MessageSquare size={18}/>} {s}</TemplateButton>)}</div>
      <section className="sf-thread-list" aria-label="Discussion threads">{threads.length?threads.map(thread=><ThreadCard key={thread.id} thread={thread} open={()=>setModal({kind:'thread',id:thread.id})}/>):<div className="sf-empty"><MessageSquare size={30}/><strong>{!cardsHydrated?'Loading discussions…':forumThreads.length?'No threads match those filters':'The forum is empty'}</strong><p>{!cardsHydrated?'Fetching available discussions.':forumThreads.length?'Try another category or search.':readOnly ? 'There are no discussions to read yet.' : 'Start a discussion and invite the community to help.'}</p>{!readOnly && cardsHydrated && !forumThreads.length && <TemplateButton onClick={()=>setModal({kind:'compose'})}>Start the first thread</TemplateButton>}</div>}</section>
    </div></main></div></DesktopShell>{modal && <ForumView modalOnly initialComposing={modal.kind==='compose'} initialOpenId={modal.kind==='thread'?modal.id:undefined} onDismiss={()=>setModal(null)}/>}</>;
}
