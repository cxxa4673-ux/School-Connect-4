import React, { useMemo, useState } from 'react';
import { ArrowRight, Bell, BookOpen, Copy, IdCard, MessageCircle, Phone, Search, Video } from 'lucide-react';
import { useApp, type AppView } from '../../context/AppContext';
import { useCalls } from '../../context/CallContext';
import { filterScopedChannels } from '../../lib/userScope';
import { seesPYQ, seesClassroomTests } from '../../lib/trackRules';
import { requestPyqOpen } from '../../lib/studyHandoff';
import { setLibraryFocus } from '../../lib/libraryFocus';
import { libraryClassesFor, visibleLibraryItems } from '../../lib/libraryScope';
import { copyText } from '../../lib/clipboard';
import { Button } from '../ui/Button';
import { NotificationSettings } from '../settings/NotificationSettings';
import type { ChatChannel } from '../../types';
import './StudentUtilities.css';

type Tab = 'search' | 'reminders' | 'id';
const places: { title: string; detail: string; view: AppView; keywords: string }[] = [
  {title:'Dashboard',detail:'Your learning overview',view:'dashboard',keywords:'home overview'},
  {title:'Study',detail:'Notes, worksheets and lessons',view:'study',keywords:'notes lessons worksheets videos'},
  {title:'Library',detail:'NCERT, school material and reference books',view:'ncert',keywords:'ncert school books teacher uploads'},
  {title:'Syllabus',detail:'Track chapters and topics',view:'syllabus',keywords:'chapters topics progress'},
  {title:'Revise',detail:'Revision tools and due topics',view:'revise',keywords:'revision flashcards formulas'},
  {title:'Daily goals',detail:'Your study targets',view:'daily-goals',keywords:'goals targets'},
  {title:'Bookmarks',detail:'Saved questions',view:'bookmarks',keywords:'saved questions'},
  {title:'Test history',detail:'Your previous attempts',view:'history',keywords:'score results attempts'},
  {title:'Friends',detail:'Your connections',view:'friends',keywords:'people'},
  {title:'Chat',detail:'Conversations with your contacts',view:'doubt-chat',keywords:'messages call teacher parent'},
  {title:'Book Store',detail:'Browse books',view:'book-store',keywords:'books purchase'},
  {title:'Explore institutes',detail:'Find schools and institutes',view:'institutes',keywords:'school institute'},
  {title:'Study groups',detail:'Your study community',view:'study-groups',keywords:'groups community'},
  {title:'Forum',detail:'Discussions and questions',view:'forum',keywords:'community discussion'},
  {title:'Analytics',detail:'Learning progress and readiness',view:'analytics',keywords:'performance progress'},
  {title:'AI tools',detail:'Learning assistance',view:'ai-tools',keywords:'assistant tutor'},
  {title:'Classroom tests',detail:'Available tests',view:'test-series',keywords:'test exam'},
  {title:'PYQ Explorer',detail:'Previous year questions',view:'pyq',keywords:'questions practice exam'},
];

export function StudentUtilities() {
  const { currentUser, channels, dailyGoals, bookmarks, marketplaceItems, setCurrentView, setActiveChannelId } = useApp();
  const { callsAvailable, startCall, error, clearError } = useCalls();
  const [tab, setTab] = useState<Tab>('search');
  const [query, setQuery] = useState('');
  const [notice, setNotice] = useState('');
  const q = query.trim().toLowerCase();
  const matches = places.filter(p => (p.view !== 'pyq' || seesPYQ(currentUser)) && (p.view !== 'test-series' || seesClassroomTests(currentUser)) && (!q || `${p.title} ${p.detail} ${p.keywords}`.toLowerCase().includes(q)));
  const goals = q ? (dailyGoals || []).filter(g => g.userId === currentUser.id && g.title.toLowerCase().includes(q)).slice(0, 8) : [];
  const saved = q ? (bookmarks || []).filter(b => b.userId === currentUser.id && [b.question?.questionText, b.question?.chapter, b.note, b.tag].filter(Boolean).join(' ').toLowerCase().includes(q)).slice(0, 8) : [];
  const classes = new Set(libraryClassesFor(currentUser).map(c => c.value));
  const materials = q ? visibleLibraryItems(marketplaceItems || [], currentUser).filter(i => {
    const cls = Number(String(i.classLevel || '').replace(/\D/g, ''));
    return classes.has(cls) && i.subject && i.chapter && [i.title, i.authorName, i.chapter, i.description, ...(i.topics || [])].filter(Boolean).join(' ').toLowerCase().includes(q);
  }).slice(0, 8) : [];
  const contacts = useMemo(() => filterScopedChannels(channels || [], currentUser).filter(c => c.type !== 'class_group' && c.participantIds?.includes(currentUser.id) && new Set(c.participantIds.filter(Boolean)).size === 2 && c.participantIds.some(id => id && id !== currentUser.id)), [channels, currentUser]);
  const call = (channel: ChatChannel, kind: 'audio' | 'video') => {
    clearError(); setNotice('');
    if (!callsAvailable) { setNotice('Calls need a signed-in server account and a connection. Open a chat to continue messaging.'); return; }
    const calleeIds = [...new Set(channel.participantIds.filter(id => id && id !== currentUser.id))];
    if (!calleeIds.length) { setNotice('This conversation has no other account to call.'); return; }
    void startCall({channelId: channel.id, kind, calleeIds, peerName: channel.title, peerAvatar: channel.avatar, institutionId: channel.institutionId});
  };
  return <div className="student-tools">
    <header className="student-tools-hero"><div className="student-tools-icon"><Search size={24}/></div><div><p>YOUR SPACE</p><h1>Search &amp; connections</h1><span>Find your study spaces, manage reminders and connect with people you know.</span></div></header>
    <nav className="student-tools-tabs" aria-label="Student tools">{([['search','Search'],['reminders','Reminders'],['id','Connect ID & calls']] as const).map(([id,label]) => <Button key={id} variant="ghost" aria-current={tab === id ? 'page' : undefined} onClick={() => {setTab(id);setNotice('');clearError();}}>{label}</Button>)}</nav>
    {tab === 'search' && <section className="student-tools-section"><h2>Search School-Connect</h2><p>Search study spaces, your goals and bookmarks, and accessible school materials. PYQ search opens the question explorer.</p><label className="student-tools-search"><Search size={20}/><input aria-label="Search School-Connect" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Try library, revision or a goal…" /></label>
      {q && seesPYQ(currentUser) && <Button variant="secondary" className="student-tools-pyq" onClick={() => {requestPyqOpen({search:query.trim()});setCurrentView('pyq');}}>Search PYQ questions for “{query.trim()}” <ArrowRight size={16}/></Button>}
      {goals.length > 0 && <><h3>Your matching goals</h3><div className="student-tools-list">{goals.map(g=><Button key={g.id} variant="ghost" className="student-tools-result" onClick={()=>setCurrentView('daily-goals')}><span><strong>{g.title}</strong><small>{g.isDone ? 'Completed goal' : 'Goal'} · {g.date}</small></span><ArrowRight size={17}/></Button>)}</div></>}
      {saved.length > 0 && <><h3>Your matching bookmarks</h3><div className="student-tools-list">{saved.map(b=><Button key={b.id} variant="ghost" className="student-tools-result" onClick={()=>setCurrentView('bookmarks')}><span><strong>{b.question?.questionText || 'Saved question'}</strong><small>{b.question?.chapter || b.tag || 'Bookmark'}</small></span><ArrowRight size={17}/></Button>)}</div></>}
      {materials.length > 0 && <><h3>School library materials</h3><div className="student-tools-list">{materials.map(item=><Button key={item.id} variant="ghost" className="student-tools-result" onClick={()=>{setLibraryFocus({classLevel:Number(String(item.classLevel).replace(/\D/g,'')),subject:item.subject!,chapter:item.chapter!});setCurrentView('ncert');}}><span><strong>{item.title}</strong><small>{item.classLevel} · {item.subject} · {item.chapter}</small></span><ArrowRight size={17}/></Button>)}</div></>}
      <h3>{q ? 'Matching spaces' : 'Explore spaces'}</h3>{matches.length ? <div className="student-tools-list">{matches.map(p=><Button key={p.view} variant="ghost" className="student-tools-result" onClick={()=>setCurrentView(p.view)}><BookOpen size={18}/><span><strong>{p.title}</strong><small>{p.detail}</small></span><ArrowRight size={17}/></Button>)}</div> : <p className="student-tools-empty">No matching spaces. Try another search.</p>}
    </section>}
    {tab === 'reminders' && <section className="student-tools-section"><div className="student-tools-section-heading"><Bell size={22}/><div><h2>Reminders</h2><p>Choose what this browser can notify you about.</p></div></div><p className="student-tools-note">Preferences are saved on this device. Scheduled reminders run while the app is open; browser permission is required for notifications.</p><NotificationSettings /></section>}
    {tab === 'id' && <section className="student-tools-section"><div className="student-id-card"><div><span>YOUR SCHOOL-CONNECT ID</span><h2>{currentUser.name || 'Student'}</h2><p>{currentUser.standardClass || 'Student account'}</p><strong>{currentUser.schoolConnectId || 'ID unavailable'}</strong></div><IdCard size={48}/>{currentUser.schoolConnectId && <Button variant="secondary" onClick={async()=>setNotice(await copyText(currentUser.schoolConnectId) ? 'ID copied.' : 'Could not copy. Select and copy your ID manually.')}><Copy size={16}/> Copy ID</Button>}</div><h2>Call a chat contact</h2><p>Only people in your existing one-to-one conversations appear here. Calls require a server connection.</p>{(notice || error) && <p role="status" className="student-tools-note">{notice || error}</p>}{contacts.length ? <div className="student-tools-list">{contacts.map(c=><article className="student-contact" key={c.id}><div className="student-contact-avatar">{(c.title || '?').slice(0,1).toUpperCase()}</div><div className="student-contact-name"><strong>{c.title}</strong><small>{c.peerSchoolConnectId || c.subtitle || 'Chat contact'}</small></div><div className="student-contact-actions"><Button variant="secondary" aria-label={`Message ${c.title}`} onClick={()=>{setActiveChannelId(c.id);setCurrentView('doubt-chat');}}><MessageCircle size={16}/></Button><Button variant="secondary" aria-label={`Audio call ${c.title}`} onClick={()=>call(c,'audio')}><Phone size={16}/></Button><Button variant="secondary" aria-label={`Video call ${c.title}`} onClick={()=>call(c,'video')}><Video size={16}/></Button></div></article>)}</div> : <div className="student-tools-empty">No one-to-one contacts yet. <Button variant="secondary" onClick={()=>setCurrentView('doubt-chat')}>Open chat</Button></div>}</section>}
  </div>;
}
