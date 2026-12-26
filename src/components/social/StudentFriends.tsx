import { MobileTopbar, mobileInitials } from '../mobile/MobileTopbar';
import { TemplateButton } from '../ui/TemplateButton';
import React, {useEffect, useMemo, useRef, useState} from 'react';
import {Activity, ArrowLeft, ArrowRight, Menu, MessageCircle, Plus, Search, Trash2, UserPlus, Users, X} from 'lucide-react';
import {useApp} from '../../context/AppContext';
import {useIsMobileViewport} from '../mobile/useIsMobileViewport';
import {MobileInput, MobileShell, DesktopShell, MobileCard, MobileRowCard, MobileButton, MobileBadge, MobileSectionTitle, MOBILE_TONES, MobileSearch, MobileKpi, MobileKpiGrid} from '../mobile/MobileLayout';
import {MobileSheet} from '../mobile/MobileSheet';
import {useStudy} from '../../context/StudyContext';
import {StudentHistorySidebar} from '../history/StudentTestHistory';
import {FriendsView} from './FriendsView';
import {CLASSMATE_DIRECTORY} from '../../data/mockData';
import {isDemoUser} from '../../lib/userScope';
import {avatarSrc} from '../../lib/avatar';
import {formatAppDate} from '../../lib/appDate';
import {userFacingMessage} from '../../lib/userFacingError';
import {useEscapeClose} from '../../lib/useEscapeClose';
import type {FriendEntry} from '../../types';
import './StudentFriends.css';

function Avatar({name,image,size='friend'}:{name:string;image?:string;size?:'friend'|'request'|'suggestion'|'small'}) {
  const src=avatarSrc(image);
  return <span className={`fr-avatar ${size}`}>{src?<img src={src} alt=""/>:(name||'?').trim().slice(0,1).toUpperCase()}</span>;
}
function PersonRow({name,sub,online=false,children}:{name:string;sub:string;online?:boolean;children:React.ReactNode}){
  return <MobileCard tone="student" className="flex items-center gap-2.5 !py-2.5">
    <span className={`relative grid h-9 w-9 shrink-0 place-items-center rounded-full border text-xs font-bold ${MOBILE_TONES.student.accentSoft}`} aria-hidden="true">{mobileInitials(name)}{online && <span className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full border-2 border-white bg-emerald-500 dark:border-[#0b1120]"/>}</span>
    <div className="min-w-0 flex-1"><div className="truncate text-xs font-semibold">{name}{online && <span className="sr-only"> (online)</span>}</div><div className={`truncate sc-text-10 ${MOBILE_TONES.student.muted}`}>{sub}</div></div>
    <span className="flex shrink-0 items-center gap-1.5">{children}</span>
  </MobileCard>;
}
export function StudentFriends(){
  const {onlineUserIds,currentUser,setCurrentView,setIsProfileModalOpen}=useApp();
  const {friends,incomingRequests,outgoingRequests,friendRows,sendFriendRequest,acceptFriendRequest,declineFriendRequest,removeFriend,messageFriend,cardsHydrated}=useStudy();
  const [query,setQuery]=useState(''),[menuOpen,setMenuOpen]=useState(false),[adding,setAdding]=useState(false),[tools,setTools]=useState(false),[showAllFriends,setShowAllFriends]=useState(false),[showAllRequests,setShowAllRequests]=useState(false),[showAllSuggestions,setShowAllSuggestions]=useState(false),[showSent,setShowSent]=useState(false),[hidden,setHidden]=useState<string[]>([]),[idInput,setIdInput]=useState(''),[nameInput,setNameInput]=useState(''),[busy,setBusy]=useState(false),[chatBusy,setChatBusy]=useState<string|null>(null),[feedback,setFeedback]=useState<{ok:boolean;text:string}|null>(null);
  const isMobileViewport = useIsMobileViewport();
  const [collapsed,setCollapsed]=useState(false);
  const searchRef=useRef<HTMLInputElement>(null);
  useEscapeClose(adding,()=>setAdding(false));
  useEffect(()=>{const focusSearch=(event:KeyboardEvent)=>{if((event.metaKey || event.ctrlKey) && event.key.toLowerCase()==='k' && !adding && !tools){event.preventDefault();searchRef.current?.focus();}};window.addEventListener('keydown',focusSearch);return ()=>window.removeEventListener('keydown',focusSearch);},[adding,tools]);
  const q=query.trim().toLowerCase();
  const filteredFriends=useMemo(()=>friends.filter(f=>!q || [f.friendName,f.friendSchoolConnectId,f.friendRole].filter(Boolean).join(' ').toLowerCase().includes(q)),[friends,q]);
  const isOnline=(f:FriendEntry)=>(onlineUserIds||[]).includes(f.friendId);
  const online=friends.filter(isOnline).length;
  const demo=isDemoUser(currentUser);
  const suggestions=useMemo(()=>{if(!demo)return [];const known=new Set(friendRows.map(r=>r.friendSchoolConnectId.toUpperCase()));return CLASSMATE_DIRECTORY.filter(c=>!known.has(c.schoolConnectId.toUpperCase()) && !hidden.includes(c.id) && (!q || [c.name,c.schoolConnectId,c.standardClass,c.batchName].join(' ').toLowerCase().includes(q)));},[demo,friendRows,hidden,q]);
  const submit=async(id:string,name?:string)=>{if(busy)return;setBusy(true);try{const result=await sendFriendRequest(id,name);setFeedback({ok:result.ok,text:result.message});if(result.ok){setIdInput('');setNameInput('');setAdding(false);}}catch(err){setFeedback({ok:false,text:userFacingMessage(String((err as Error)?.message||err),'Could not send the request. Please try again.')});}finally{setBusy(false);}};
  const chat=async(friend:FriendEntry)=>{if(chatBusy)return;setChatBusy(friend.id);try{const channel=await messageFriend(friend.id);if(!channel)setFeedback({ok:false,text:'Could not open this chat. Please try again.'});}catch{setFeedback({ok:false,text:'Could not open this chat. Please try again.'});}finally{setChatBusy(null);}};
  const nav=<><span className="fr-nav-label">COMMUNITY</span><TemplateButton className="active" aria-current="page" onClick={()=>setMenuOpen(false)}><Users size={22}/>Friends</TemplateButton><TemplateButton onClick={()=>{setMenuOpen(false);setCurrentView('study-groups')}}><Users size={22}/>Study Groups</TemplateButton><TemplateButton onClick={()=>{setMenuOpen(false);setCurrentView('forum')}}><MessageCircle size={22}/>Discussion Forum</TemplateButton></>;
  return (<>
    {isMobileViewport && (
      <MobileShell tone="student">
        <MobileTopbar title="Friends" backHome />
        <MobileSearch value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search friends or SC-ID..." aria-label="Search friends" action={<MobileButton tone="student" onClick={()=>setAdding(true)}>+ Add</MobileButton>} />
        <MobileKpiGrid>
          <MobileKpi tone="student" plain label="Total Friends" value={friends.length} />
          <MobileKpi tone="student" plain label="Online Now" value={online} valueClass="text-emerald-600 dark:text-emerald-400" />
        </MobileKpiGrid>
        {feedback && <p className={`sc-text-11 ${feedback.ok?'text-emerald-500':'text-rose-500'}`} role="status">{feedback.text}</p>}
        {incomingRequests.length>0 && <MobileCard tone="student" className="space-y-2.5">
          <h2 className="text-xs font-bold">Incoming Friend Requests ({incomingRequests.length})</h2>
          {(showAllRequests ? incomingRequests : incomingRequests.slice(0,3)).map(r => (
            <div key={r.id} className="flex items-center justify-between gap-2">
              <div className="min-w-0"><div className="truncate text-xs font-semibold">{r.friendName || 'Request'}</div><div className={`truncate sc-text-10 ${MOBILE_TONES.student.muted}`}>{r.friendSchoolConnectId || ''}</div></div>
              <span className="flex shrink-0 gap-1.5">
                <MobileButton tone="student" onClick={()=>void acceptFriendRequest(r.id)}>Accept</MobileButton>
                <MobileButton tone="student" variant="ghost" onClick={()=>void declineFriendRequest(r.id)}>Decline</MobileButton>
              </span>
            </div>
          ))}
          {incomingRequests.length>3 && <MobileButton tone="student" variant="ghost" onClick={()=>setShowAllRequests(!showAllRequests)}>{showAllRequests?'Show fewer':'Show all requests'}</MobileButton>}
        </MobileCard>}
        <MobileSectionTitle tone="student">Friends List ({filteredFriends.length})</MobileSectionTitle>
        {filteredFriends.length ? (showAllFriends ? filteredFriends : filteredFriends.slice(0,6)).map(f => (
          <PersonRow key={f.id} name={f.friendName || 'Friend'} sub={`${f.friendSchoolConnectId || ''}${f.friendRole ? ` · ${f.friendRole}` : ''}`} online={isOnline(f)}>
            <MobileButton tone="student" variant="soft" onClick={()=>void chat(f)}>Chat</MobileButton>
            <MobileButton tone="student" variant="ghost" ariaLabel={`Remove ${f.friendName || 'friend'}`} onClick={()=>void removeFriend(f.id)} className="!px-2"><X size={13}/></MobileButton>
          </PersonRow>
        )) : <MobileCard tone="student"><p className={`text-center text-xs ${MOBILE_TONES.student.muted}`}>{friends.length ? 'No friends match.' : 'No friends yet. Add a classmate with their School-Connect ID.'}</p></MobileCard>}
        {filteredFriends.length > 6 && <MobileButton tone="student" variant="ghost" onClick={()=>setShowAllFriends(!showAllFriends)}>{showAllFriends ? 'Show fewer' : 'Show all friends'}</MobileButton>}
        <MobileSectionTitle tone="student">Suggested Friends</MobileSectionTitle>
        {demo && <p className={`sc-text-10 ${MOBILE_TONES.student.muted}`}>Demo directory suggestions</p>}
        {suggestions.length ? (showAllSuggestions ? suggestions : suggestions.slice(0,3)).map(person => (
          <PersonRow key={person.id} name={person.name} sub={person.id}>
            <MobileButton tone="student" onClick={()=>void submit(person.id, person.name)}>Add</MobileButton>
          </PersonRow>
        )) : <p className={`sc-text-11 ${MOBILE_TONES.student.muted}`}>Discover people to connect and study together.</p>}
        <div className="flex flex-wrap gap-2">
        {suggestions.length>3 && <MobileButton tone="student" variant="ghost" onClick={()=>setShowAllSuggestions(!showAllSuggestions)}>{showAllSuggestions?'Show fewer':'Show all suggestions'}</MobileButton>}
        <MobileButton tone="student" variant="ghost" onClick={()=>setShowSent(!showSent)}>{showSent?'Hide sent requests':'View sent requests'}</MobileButton>
        </div>
        {showSent && (outgoingRequests.length ? outgoingRequests.map(r => (
          <MobileRowCard key={r.id} tone="student" title={r.friendName || 'Sent'} sub={r.friendSchoolConnectId || ''} right={<MobileBadge tone="student">Pending</MobileBadge>} />
        )) : <p className="sc-text-11">No sent requests.</p>)}
        {adding && (
          <MobileSheet tone="student" title="Add Friend" onClose={()=>setAdding(false)}><div className="space-y-2">
            <p className="sc-text-11">Ask your classmate for the School-Connect ID on their profile.</p>
            <label className="block"><span className="sc-text-11">School-Connect ID</span>
              <MobileInput required placeholder="SC-STU-1234" value={idInput} onChange={e=>setIdInput(e.target.value.toUpperCase())} className="mt-1 w-full sc-text-11" />
            </label>
            <label className="block"><span className="sc-text-11">Name (optional)</span>
              <MobileInput placeholder="Their name" value={nameInput} onChange={e=>setNameInput(e.target.value)} className="mt-1 w-full sc-text-11" />
            </label>
            <p className="sc-text-11">Your ID: <strong>{currentUser.schoolConnectId || 'Not set'}</strong></p>
            <div className="flex gap-2">
              <MobileButton tone="student" variant="ghost" onClick={()=>setAdding(false)}>Cancel</MobileButton>
              <MobileButton tone="student" variant="solid" disabled={busy || !idInput.trim()} onClick={()=>{void submit(idInput,nameInput);}}>{busy?'Sending…':'Send request'}</MobileButton>
            </div>
          </div></MobileSheet>
        )}
      </MobileShell>
    )}
    <DesktopShell className="h-full">
  <div className={`th-page fr-page ${collapsed?'fr-collapsed':''}`}>{menuOpen && <TemplateButton className="th-backdrop" aria-label="Close navigation" onClick={()=>setMenuOpen(false)}/>}<StudentHistorySidebar active="friends" onCollapse={()=>setCollapsed(true)} menuOpen={menuOpen} close={()=>setMenuOpen(false)} header={<span className="fr-nav-label fr-main-label">MAIN</span>} extraNavigation={nav} footer={<TemplateButton className="fr-profile" aria-label="Open profile" onClick={()=>setIsProfileModalOpen(true)}><Avatar name={currentUser.name||'Student'} image={currentUser.avatar} size="small"/>{currentUser.name||'Student'}</TemplateButton>}/>
    <main className="fr-workspace"><TemplateButton className="fr-menu" aria-label="Open navigation" onClick={()=>{if(collapsed)setCollapsed(false);else setMenuOpen(true)}}><Menu size={23}/></TemplateButton>{tools?<div className="fr-tools student-nested"><TemplateButton className="fr-back" onClick={()=>setTools(false)}><ArrowLeft size={16}/> Friends overview</TemplateButton><FriendsView/></div>:<div className="fr-content">
      <div className="fr-top"><label className="fr-search"><Search size={23}/><input ref={searchRef} aria-label="Search friends" placeholder="Search friends by name or ID..." value={query} onChange={e=>setQuery(e.target.value)}/><kbd aria-hidden="true">⌘ K</kbd></label><TemplateButton className="fr-primary fr-add" onClick={()=>{setFeedback(null);setAdding(true)}}><Plus size={17}/> Add Friend</TemplateButton><TemplateButton className="fr-top-profile" aria-label="Open profile" onClick={()=>setIsProfileModalOpen(true)}><Avatar name={currentUser.name||'Student'} image={currentUser.avatar} size="small"/></TemplateButton></div>
      <header className="fr-heading"><span><Users size={27}/></span><div><h1>Friends</h1><p>Connect with classmates and study partners</p></div></header>
      <section className="fr-stats" aria-label="Friend statistics"><div className="fr-stat"><span><Users size={27}/></span><div><small>Total Friends</small><strong>{friends.length}</strong><p>Across your network</p></div></div><div className="fr-stat"><span className="fr-online-icon"><Activity size={27}/></span><div><small>Online Now</small><strong>—</strong><p>Presence unavailable</p></div></div></section>
      {feedback && <div role="status" className={`fr-feedback ${feedback.ok?'ok':'error'}`}><span>{feedback.text}</span><TemplateButton aria-label="Dismiss notification" onClick={()=>setFeedback(null)}><X size={16}/></TemplateButton></div>}
      <div className="fr-panels"><section className="fr-panel fr-friends"><div className="fr-panel-heading"><h2>Friends List</h2><span className="fr-count">{friends.length}</span>{filteredFriends.length>6 && <TemplateButton onClick={()=>setShowAllFriends(!showAllFriends)}>{showAllFriends?'Show less':'View all'} <ArrowRight size={15}/></TemplateButton>}</div>
        {filteredFriends.length?(showAllFriends?filteredFriends:filteredFriends.slice(0,6)).map(f=><article className="fr-friend" key={f.id}><Avatar name={f.friendName} image={f.friendAvatar}/><div className="fr-person"><strong>{f.friendName}</strong><small>{f.friendSchoolConnectId || 'ID unavailable'}</small><small>{f.since?`Friends since ${formatAppDate(f.since)}`:'Friend'}</small></div><div className="fr-friend-meta"><small>Study subjects</small><span>Not available</span></div><div className="fr-friend-actions"><TemplateButton className="fr-chat" disabled={!!chatBusy} onClick={()=>void chat(f)} aria-label={`Chat with ${f.friendName}`}><MessageCircle size={17}/>{chatBusy===f.id?'Opening…':'Chat'}</TemplateButton><TemplateButton className="fr-remove" aria-label={`Remove ${f.friendName}`} title="Remove friend" onClick={()=>{if(window.confirm(`Remove ${f.friendName} from your friends?`))removeFriend(f.id)}}><Trash2 size={17}/></TemplateButton></div></article>):<div className="fr-empty">{!cardsHydrated?'Loading friends…':friends.length?'No friends match that search.':'No friends yet. Add someone using their School-Connect ID.'}</div>}
        <TemplateButton className="fr-link fr-extra-tools" onClick={()=>setTools(true)}>Study pacts &amp; more friend tools <ArrowRight size={15}/></TemplateButton>
      </section><div className="fr-side"><section className="fr-panel fr-requests"><div className="fr-panel-heading"><h2>Friend Requests</h2><span className="fr-count">{incomingRequests.length}</span>{incomingRequests.length>3 && <TemplateButton onClick={()=>setShowAllRequests(!showAllRequests)}>{showAllRequests?'Show less':'View all'} <ArrowRight size={15}/></TemplateButton>}</div>
        {incomingRequests.length?(showAllRequests?incomingRequests:incomingRequests.slice(0,3)).map(r=><article className="fr-request" key={r.id}><Avatar name={r.friendName} image={r.friendAvatar} size="request"/><div className="fr-person"><strong>{r.friendName}</strong><small>{r.friendSchoolConnectId || 'ID unavailable'}</small><small>Friend request</small></div><div className="fr-request-actions"><TemplateButton className="fr-primary" aria-label={`Accept friend request from ${r.friendName}`} onClick={()=>{acceptFriendRequest(r.id);setFeedback({ok:true,text:`You and ${r.friendName} are now friends.`})}}>Accept</TemplateButton><TemplateButton className="fr-secondary" aria-label={`Decline friend request from ${r.friendName}`} onClick={()=>declineFriendRequest(r.id)}>Decline</TemplateButton></div></article>):<div className="fr-empty fr-compact">{cardsHydrated?'No incoming friend requests.':'Loading requests…'}</div>}
        {incomingRequests.length>3 && <TemplateButton className="fr-link" onClick={()=>setShowAllRequests(!showAllRequests)}>{showAllRequests?'Show fewer requests':'View all requests'} <ArrowRight size={15}/></TemplateButton>}
        <TemplateButton className="fr-link" aria-expanded={showSent} onClick={()=>setShowSent(!showSent)}>{showSent?'Hide':'View'} sent requests ({outgoingRequests.length}) <ArrowRight size={15}/></TemplateButton>
        {showSent && <div className="fr-sent">{outgoingRequests.length?outgoingRequests.map(r=><div key={r.id}><span>{r.friendName} <small>· Pending</small></span><TemplateButton onClick={()=>removeFriend(r.id)} aria-label={`Cancel friend request to ${r.friendName}`}>Cancel</TemplateButton></div>):<p>No pending sent requests.</p>}</div>}
      </section><section className="fr-panel fr-suggestions"><div className="fr-panel-heading"><h2>Suggested Friends</h2>{suggestions.length>3 && <TemplateButton onClick={()=>setShowAllSuggestions(!showAllSuggestions)}>{showAllSuggestions?'Show less':'View all'} <ArrowRight size={15}/></TemplateButton>}</div>
        {demo && <p className="fr-demo-label">Demo directory suggestions</p>}
        {suggestions.length?(showAllSuggestions?suggestions:suggestions.slice(0,3)).map(person=><article className="fr-suggestion" key={person.id}><Avatar name={person.name} image={person.avatar} size="suggestion"/><div className="fr-person"><strong>{person.name}</strong><small>{person.schoolConnectId}</small><small>{person.standardClass}</small></div><TemplateButton className="fr-primary" disabled={busy} aria-label={`Add ${person.name}`} onClick={()=>void submit(person.schoolConnectId,person.name)}>Add</TemplateButton><TemplateButton className="fr-dismiss" aria-label={`Dismiss ${person.name}`} onClick={()=>setHidden([...hidden,person.id])}><X size={19}/></TemplateButton></article>):<div className="fr-empty fr-compact">{demo?'No demo suggestions match your search.':'Suggestions are unavailable. Ask a classmate for their School-Connect ID to connect.'}</div>}
        <p className="fr-suggestions-note">Discover people to connect and study together.</p><TemplateButton className="fr-link" onClick={()=>{setFeedback(null);setAdding(true)}}>Add by School-Connect ID <ArrowRight size={15}/></TemplateButton>
      </section></div></div></div>}</main>
    {adding && <div className="fr-overlay" onClick={()=>setAdding(false)}><form role="dialog" aria-modal="true" aria-labelledby="fr-add-title" className="fr-dialog" onClick={e=>e.stopPropagation()} onSubmit={e=>{e.preventDefault();void submit(idInput,nameInput)}}><div><h2 id="fr-add-title">Add Friend</h2><TemplateButton type="button" aria-label="Close" onClick={()=>setAdding(false)}><X size={20}/></TemplateButton></div><p>Ask your classmate for the School-Connect ID on their profile.</p>{feedback && !feedback.ok && <div role="alert" className="fr-dialog-error">{feedback.text}</div>}<label>School-Connect ID<input autoFocus required placeholder="SC-STU-1234" value={idInput} onChange={e=>setIdInput(e.target.value.toUpperCase())}/></label><label>Name (optional)<input placeholder="Their name" value={nameInput} onChange={e=>setNameInput(e.target.value)}/></label><p>Your ID: <strong>{currentUser.schoolConnectId || 'Not set'}</strong></p><div className="fr-dialog-actions"><TemplateButton type="button" className="fr-secondary" onClick={()=>setAdding(false)}>Cancel</TemplateButton><TemplateButton type="submit" className="fr-primary" disabled={busy || !idInput.trim()}><UserPlus size={16}/>{busy?'Sending…':'Send request'}</TemplateButton></div></form></div>}
  </div>
    </DesktopShell>
  </>);
}
