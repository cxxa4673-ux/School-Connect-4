import { TemplateButton } from '../ui/TemplateButton';
import React, { useMemo, useState } from 'react';
import { Atom, Bookmark, ChevronDown, ChevronLeft, ChevronRight, ExternalLink, FlaskConical, Leaf, Menu, Search, Sigma, Trash2 } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { StudentHistorySidebar } from '../history/StudentTestHistory';
import { BookmarksView } from './BookmarksView';
import { QuestionCard } from '../pyq/QuestionCard';
import { RichText } from '../../utils/mathRenderer';
import { compareBookmarkRecency, formatBookmarkSavedAt } from '../../lib/bookmarkRecency';
import { compareText } from '../../lib/sortText';
import { seesPYQ } from '../../lib/trackRules';
import { avatarSrc } from '../../lib/avatar';
import { useEscapeClose } from '../../lib/useEscapeClose';
import type { BookmarkItem } from '../../types';
import './StudentBookmarks.css';
import { useIsMobilePortal } from '../layout/studentMobile/useIsMobilePortal';
import { StudentBookmarksMobile } from './StudentBookmarksMobile';

type Sort = 'newest' | 'oldest' | 'subject' | 'year';
const icons: Record<string, typeof Atom> = {Physics:Atom,Chemistry:FlaskConical,Mathematics:Sigma,Biology:Leaf};
const topicName = (b:BookmarkItem) => b.question?.topic?.trim() || b.question?.chapter?.trim() || 'Unclassified';
const subjectName = (b:BookmarkItem) => b.question?.subject?.trim() || 'Unknown subject';
const topicKey = (b:BookmarkItem) => JSON.stringify([subjectName(b),topicName(b)]);

export function StudentBookmarks(){
  const {bookmarks,removeBookmark,currentUser,setCurrentView,setIsProfileModalOpen}=useApp();
  const [subject,setSubject]=useState('All'), [query,setQuery]=useState(''), [sort,setSort]=useState<Sort>('newest'), [selectedTopic,setSelectedTopic]=useState(''), [allTopics,setAllTopics]=useState(false), [page,setPage]=useState(1), [menu,setMenu]=useState(false), [collapsed,setCollapsed]=useState(false), [tools,setTools]=useState(false), [openId,setOpenId]=useState<string|null>(null);
  useEscapeClose(Boolean(openId),()=>setOpenId(null));
  const ownBookmarks=useMemo(()=>bookmarks.filter(b=>b.userId===currentUser.id),[bookmarks,currentUser.id]);
  const usable=useMemo(()=>ownBookmarks.filter(b=>b.question),[ownBookmarks]);
  const subjectOptions=useMemo(()=>['All','Physics','Chemistry','Mathematics','Biology',...Array.from(new Set(usable.map(subjectName))).filter(s=>!['Physics','Chemistry','Mathematics','Biology'].includes(s)).sort()],[usable]);
  const base=useMemo(()=>{const q=query.trim().toLowerCase();return usable.filter(b=>(subject==='All'||subjectName(b)===subject) && (!q || [b.question.questionText,b.question.chapter,b.question.topic,b.question.subject,b.note,b.tag].some(v=>String(v||'').toLowerCase().includes(q))));},[usable,subject,query]);
  const topics=useMemo(()=>{const map=new Map<string,{key:string;name:string;subject:string;count:number}>();base.forEach(b=>{const key=topicKey(b),item=map.get(key);if(item)item.count++;else map.set(key,{key,name:topicName(b),subject:subjectName(b),count:1});});return [...map.values()].sort((a,b)=>b.count-a.count || a.name.localeCompare(b.name));},[base]);
  const filtered=useMemo(()=>base.filter(b=>!selectedTopic || topicKey(b)===selectedTopic).sort((a,b)=>sort==='oldest'?compareBookmarkRecency(a,b,'oldest'):sort==='subject'?compareText(a.question?.subject,b.question?.subject)||compareText(a.question?.chapter,b.question?.chapter)||compareBookmarkRecency(a,b,'newest'):sort==='year'?(Number(b.question?.year)||0)-(Number(a.question?.year)||0)||compareBookmarkRecency(a,b,'newest'):compareBookmarkRecency(a,b,'newest')),[base,selectedTopic,sort]);
  const totalPages=Math.max(1,Math.ceil(filtered.length/8)),currentPage=Math.min(page,totalPages), shown=filtered.slice((currentPage-1)*8,currentPage*8);
  const selected=usable.find(b=>b.id===openId);
  const photo=avatarSrc(currentUser.avatar);
  const setFilter=(s:string)=>{setSubject(s);setSelectedTopic('');setPage(1);};
  const remove=(id:string)=>{removeBookmark(id);if(openId===id)setOpenId(null);};
  const clearAll=()=>{if(ownBookmarks.length && window.confirm(`Remove all ${ownBookmarks.length} saved bookmarks? This cannot be undone.`)){ownBookmarks.forEach(b=>removeBookmark(b.id));setSelectedTopic('');setPage(1);}};
  const mobilePortal = useIsMobilePortal();
  const footer=<TemplateButton className="bm-account" aria-label="Open profile" onClick={()=>setIsProfileModalOpen(true)}><span className="bm-avatar">{photo?<img src={photo} alt=""/>:(currentUser.name||'S').slice(0,1).toUpperCase()}</span><span><strong>{currentUser.name||'Student'}</strong><small>{currentUser.standardClass||'Student'}</small></span><ChevronDown size={18}/></TemplateButton>;
  if (mobilePortal) {
    return (
      <StudentBookmarksMobile
        subjectOptions={subjectOptions}
        subject={subject}
        setFilter={setFilter}
        query={query}
        setQuery={(value) => { setQuery(value); setSelectedTopic(''); setPage(1); }}
        sort={sort}
        setSort={(value) => { setSort(value); setPage(1); }}
        topics={topics}
        selectedTopic={selectedTopic}
        onToggleTopic={(key) => { setSelectedTopic(selectedTopic === key ? '' : key); setPage(1); }}
        onClearTopic={() => { setSelectedTopic(''); setPage(1); }}
        shown={shown}
        filteredCount={filtered.length}
        totalPages={totalPages}
        currentPage={currentPage}
        setPage={setPage}
        usableCount={usable.length}
        ownCount={ownBookmarks.length}
        selected={selected}
        onOpen={setOpenId}
        onClose={() => setOpenId(null)}
        onRemove={remove}
        onClearAll={clearAll}
        onFindQuestions={() => setCurrentView(seesPYQ(currentUser) ? 'pyq' : 'test-series')}
        tools={tools}
        onOpenTools={() => setTools(true)}
        onCloseTools={() => setTools(false)}
        toolsPanel={<BookmarksView />}
      />
    );
  }
  return <div className={`th-page bm-page ${collapsed?'bm-collapsed':''}`}>{menu && <TemplateButton className="th-backdrop" aria-label="Close navigation" onClick={()=>setMenu(false)}/>}<StudentHistorySidebar active="bookmarks" menuOpen={menu} close={()=>setMenu(false)} onCollapse={()=>setCollapsed(true)} footer={footer}/><main className="bm-workspace"><TemplateButton className="bm-menu" aria-label="Open navigation" onClick={()=>{if(collapsed)setCollapsed(false);if(!collapsed || window.innerWidth<=1100)setMenu(true)}}><Menu size={22}/></TemplateButton>{tools?<div className="bm-tools"><TemplateButton className="bm-back" onClick={()=>setTools(false)}><ChevronLeft size={17}/> Bookmark overview</TemplateButton><BookmarksView/></div>:<div className="bm-content"><header className="bm-header"><span className="bm-heading-icon"><Bookmark size={27}/></span><div><h1>Bookmark Questions</h1><p>All your saved questions in one place</p></div><TemplateButton className="bm-clear" onClick={clearAll} disabled={!ownBookmarks.length}><Trash2 size={17}/> Clear All</TemplateButton></header>
  <div className="bm-controls"><div className="bm-subjects" aria-label="Filter by subject">{subjectOptions.map(s=>{const Icon=icons[s];return <TemplateButton key={s} aria-pressed={subject===s} className={subject===s?'active':''} onClick={()=>setFilter(s)}>{Icon && <Icon size={18}/>} {s}</TemplateButton>})}</div><label className="bm-sort">Sort by: <select aria-label="Sort bookmarks" value={sort} onChange={e=>{setSort(e.target.value as Sort);setPage(1)}}><option value="newest">Newest</option><option value="oldest">Oldest</option><option value="subject">Subject</option><option value="year">Exam year</option></select></label><label className="bm-search"><Search size={20}/><input aria-label="Search bookmarks" placeholder="Search your bookmarked questions..." value={query} onChange={e=>{setQuery(e.target.value);setSelectedTopic('');setPage(1)}}/></label></div>
  {ownBookmarks.length>usable.length && <p className="bm-warning">{ownBookmarks.length-usable.length} saved bookmark(s) have no question data and cannot be shown.</p>}
  <section className="bm-topics"><div className="bm-section-head"><h2>Topic-wise Bookmark Summary</h2>{topics.length>5 && <TemplateButton onClick={()=>setAllTopics(!allTopics)}>{allTopics?'Show Less':'View All'} <ChevronRight size={16}/></TemplateButton>}</div>{topics.length?<div className="bm-topic-grid">{(allTopics?topics:topics.slice(0,5)).map(t=>{const Icon=icons[t.subject]||Bookmark;return <TemplateButton key={t.key} className={`bm-topic ${selectedTopic===t.key?'active':''}`} aria-label={`${t.name}, ${t.subject}, ${t.count} question${t.count===1?'':'s'}`} aria-pressed={selectedTopic===t.key} onClick={()=>{setSelectedTopic(selectedTopic===t.key?'':t.key);setPage(1)}}><span><Icon size={28}/></span><span><small>{t.name}</small><strong>{t.count}</strong><em>Question{t.count===1?'':'s'}</em></span></TemplateButton>})}</div>:<p className="bm-topic-empty">{usable.length?'No topics match these filters.':'Save a question to see your topic summary.'}</p>}</section>
  {selectedTopic && <TemplateButton className="bm-topic-clear" onClick={()=>{setSelectedTopic('');setPage(1)}}>Clear topic filter ×</TemplateButton>}
  {shown.length ? <section className="bm-grid" aria-label="Saved questions">{shown.map(b=>{const q=b.question,Icon=icons[q.subject]||Bookmark;return <article className="bm-card" key={b.id}><div className="bm-card-top"><span className={`bm-subject bm-${String(q.subject||'').toLowerCase()}`}><Icon size={16}/>{q.subject||'Unknown'}</span><time dateTime={b.savedAt} title={`Saved ${formatBookmarkSavedAt(b.savedAt)}`}>{formatBookmarkSavedAt(b.savedAt)}</time><Bookmark size={20} className="bm-saved" fill="currentColor" aria-label="Saved"/></div><div className="bm-question"><RichText text={q.questionText||'Question text unavailable.'}/></div><p className="bm-chapter">{q.chapter?`Chapter: ${q.chapter}`:'Chapter unavailable'}</p>{q.difficulty && <span className={`bm-difficulty ${q.difficulty.toLowerCase()}`}>{q.difficulty}</span>}<TemplateButton className="bm-view" onClick={()=>setOpenId(b.id)} aria-label={`View question: ${q.questionText || q.id}`}>View Question <ExternalLink size={15}/></TemplateButton><TemplateButton className="bm-remove" onClick={()=>remove(b.id)} aria-label={`Remove bookmark: ${q.questionText || q.id}`}><Trash2 size={16}/> Remove Bookmark</TemplateButton></article>})}</section>:<div className="bm-empty"><Bookmark size={31}/><strong>{usable.length?'No questions match these filters.':'No bookmarks yet'}</strong><p>{usable.length?'Try a different subject, topic or search.':'Save questions from your practice or test solutions to see them here.'}</p>{!usable.length && <TemplateButton onClick={()=>setCurrentView(seesPYQ(currentUser)?'pyq':'test-series')}>Find questions</TemplateButton>}</div>}
  <div className="bm-pagination"><div><TemplateButton aria-label="Previous page" disabled={currentPage===1} onClick={()=>setPage(currentPage-1)}><ChevronLeft size={16}/></TemplateButton>{Array.from({length:totalPages},(_,i)=>i+1).filter(n=>totalPages<=7||n===1||n===totalPages||Math.abs(n-currentPage)<=1).map((n,i,arr)=><React.Fragment key={n}>{i>0&&n-arr[i-1]>1&&<span>…</span>}<TemplateButton aria-label={`Page ${n}`} aria-current={n===currentPage?'page':undefined} className={n===currentPage?'active':''} onClick={()=>setPage(n)}>{n}</TemplateButton></React.Fragment>)}<TemplateButton aria-label="Next page" disabled={currentPage===totalPages} onClick={()=>setPage(currentPage+1)}><ChevronRight size={16}/></TemplateButton></div><span>{filtered.length?`Showing ${(currentPage-1)*8+1} to ${Math.min(currentPage*8,filtered.length)} of ${filtered.length} questions`:'No questions to show'}</span></div><TemplateButton className="bm-manage" onClick={()=>setTools(true)}>More bookmark tools: notes, collections &amp; practice <ChevronRight size={16}/></TemplateButton>
  </div>}</main>{selected && <div className="bm-overlay" onClick={()=>setOpenId(null)}><div role="dialog" aria-modal="true" aria-labelledby="bm-dialog-title" className="bm-dialog" onClick={e=>e.stopPropagation()}><div className="bm-dialog-head"><h2 id="bm-dialog-title">Saved Question</h2><TemplateButton aria-label="Close question" onClick={()=>setOpenId(null)}>×</TemplateButton></div><QuestionCard key={selected.id} q={selected.question} index={0}/></div></div>}</div>;
}
