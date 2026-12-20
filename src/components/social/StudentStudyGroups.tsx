import { MobileTopbar } from '../mobile/MobileTopbar';
import { TemplateButton } from '../ui/TemplateButton';
import React, { useEffect, useMemo, useState } from 'react';
import { Activity, ArrowLeft, BookOpen, ChevronRight, Globe, GraduationCap, KeyRound, Lock, Menu, MessageCircle, Plus, Search, Trash2, Users } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useStudy } from '../../context/StudyContext';
import { StudentHistorySidebar } from '../history/StudentTestHistory';
import { StudyGroupsView } from './StudyGroupsView';
import { GroupActivityDialog } from './GroupActivityDialog';
import { Button } from '../ui/Button';
import { getStorageMode } from '../../lib/config';
import { isDemoUser } from '../../lib/userScope';
import { userFacingMessage } from '../../lib/userFacingError';
import { timeAgo } from '../../lib/studyKit';
import { avatarSrc } from '../../lib/avatar';
import type { StudyGroup, SubjectName } from '../../types';
import { useIsMobileViewport } from '../mobile/useIsMobileViewport';
import { roleToMobileTone, MobileShell, DesktopShell, MobileCard, MobileButton, MobilePillStrip, MobileInput, MobileSelect, MobileBadge, MOBILE_TONES } from '../mobile/MobileLayout';
import './StudentStudyGroups.css';
import './SharedStudyGroups.css';

type Category = 'All Categories' | 'Exam Prep' | 'Subject-wise';
type Sort = 'Newest' | 'Most Members' | 'Name';
const count = (g:StudyGroup) => (g.memberIds || []).length;
const member = (g:StudyGroup, id:string) => g.userId===id || (g.memberIds || []).includes(id);
function GroupCard({group, mine, onOpen, onJoin, joining, canOpen = true}:{group:StudyGroup;mine:boolean;onOpen:()=>void;onJoin:()=>void;joining:boolean;canOpen?:boolean}) {
  const latest = [...(group.announcements || [])].filter(a=>Number.isFinite(Date.parse(a.at))).sort((a,b)=>Date.parse(b.at)-Date.parse(a.at))[0];
  return <article className={`sg-group-card ${mine?'mine':''}`}><div className="sg-identity"><span className="sg-emblem"><Users size={25}/></span><div><h3>{group.name}</h3><span className="sg-members"><Users size={14}/> {count(group)} member{count(group)===1?'':'s'}</span>{mine && <div className="sg-tags">{group.targetExam && <span>{group.targetExam}</span>}<span>{group.subject}</span></div>}</div></div>{!mine && <><div className="sg-tags">{group.targetExam && <span>{group.targetExam}</span>}<span>{group.subject}</span></div><p className="sg-description">{group.description || 'No description provided.'}</p></>}<div className="sg-card-bottom"><span>{group.isPrivate?<Lock size={14}/>:<Globe size={14}/>} {group.isPrivate?'Private':'Public'}</span>{latest && <span className="sg-activity">• Update {timeAgo(latest.at)}</span>}<TemplateButton onClick={mine?onOpen:onJoin} disabled={joining || (!mine && !group.joinCode) || (mine && !canOpen)} title={mine && !canOpen ? 'Chat requires group membership' : !mine && !group.joinCode ? 'Join code unavailable' : ''}>{mine?'Open chat':joining?'Joining…':'Join'}</TemplateButton></div></article>;
}
export function StudentStudyGroups({ embedded = false }: { embedded?: boolean }) {
  const {currentUser,setCurrentView,setIsProfileModalOpen} = useApp();
  const {studyGroups,discoverableGroups,createGroup,joinGroupByCode,openGroupChat,leaveGroup,deleteGroup,removeGroupMember} = useStudy();
  const [menuOpen,setMenuOpen]=useState(false), [manage,setManage]=useState(false), [creating,setCreating]=useState(false), [query,setQuery]=useState(''), [category,setCategory]=useState<Category>('All Categories'), [sort,setSort]=useState<Sort>('Newest'), [showMine,setShowMine]=useState(false), [showAll,setShowAll]=useState(false), [joinCode,setJoinCode]=useState(''), [joining,setJoining]=useState<string|null>(null);
  const [selectedGroup,setSelectedGroup]=useState<string|null>(null), [busy,setBusy]=useState(false);
  const [activityId,setActivityId]=useState<string|null>(null);
  const isMobileViewport=useIsMobileViewport();
  const tone=roleToMobileTone(currentUser.role);
  const [message,setMessage]=useState<{ok:boolean;text:string}|null>(null);
  const [draft,setDraft]=useState({name:'',subject:'Physics' as SubjectName|'General',description:'',isPrivate:false});
  const myGroups=useMemo(()=>studyGroups.filter(g=>member(g,currentUser.id)),[studyGroups,currentUser.id]);
  const visible=useMemo(()=>{const map=new Map<string,StudyGroup>(); discoverableGroups.filter(g=>!g.isPrivate).forEach(g=>map.set(g.id,g));myGroups.forEach(g=>map.set(g.id,g));return [...map.values()];},[discoverableGroups,myGroups]);
  const members=useMemo(()=>new Set(visible.flatMap(g=>g.memberIds || [])).size,[visible]);
  const filterSort=(items:StudyGroup[]) => items.filter(g=>{const q=query.trim().toLowerCase();return (!q || `${g.name} ${g.description} ${g.subject} ${g.targetExam || ''}`.toLowerCase().includes(q)) && (category==='All Categories' || (category==='Exam Prep'?Boolean(g.targetExam):g.subject!=='General'));}).sort((a,b)=>sort==='Most Members'?count(b)-count(a)||a.name.localeCompare(b.name):sort==='Name'?a.name.localeCompare(b.name):(Date.parse(b.createdAt)||0)-(Date.parse(a.createdAt)||0));
  const mine=filterSort(myGroups), explore=filterSort(visible.filter(g=>!g.isPrivate && !member(g,currentUser.id)));
  const join = async (code:string, key:string) => { if(joining)return; setJoining(key); try {const r=await joinGroupByCode(code);setMessage({ok:r.ok,text:r.message});if(r.ok && key==='code')setJoinCode('');}catch(err){setMessage({ok:false,text:userFacingMessage(String((err as Error)?.message||err),'Group join nahi hua — connection check karke dobara try karein.')});}finally{setJoining(null);} };
  const create = async (e:React.FormEvent) => {e.preventDefault();if(busy)return;if(!draft.name.trim()){setMessage({ok:false,text:'A group needs a name.'});return;}setBusy(true);try{const g=await createGroup(draft);setMessage({ok:true,text:`“${g.name}” created. Share code ${g.joinCode} to invite people.`});setDraft({name:'',subject:draft.subject,description:'',isPrivate:false});setCreating(false);}catch(error){setMessage({ok:false,text:userFacingMessage(String((error as Error)?.message||error),'Could not create the group. Please try again.')});}finally{setBusy(false);}};
  const selected = myGroups.find(g=>g.id===selectedGroup);
  const activity = myGroups.find(g=>g.id===activityId);
  useEffect(()=>{if(activityId && !activity)setActivityId(null)},[activityId,activity]);
  useEffect(()=>{setActivityId(null);setSelectedGroup(null);setManage(false)},[currentUser.id]);
  const action = async (operation:()=>Promise<void>, success:string) => {
    if(busy) return; setBusy(true);
    try { await operation(); setMessage({ok:true,text:success}); }
    catch(error) { setMessage({ok:false,text:userFacingMessage(String((error as Error)?.message || error),'Could not update the group. Please try again.')}); }
    finally { setBusy(false); }
  };
  const nav=<><span className="sg-nav-label">COMMUNITY</span><TemplateButton onClick={()=>setCurrentView('friends')}><Users size={22}/>Friends</TemplateButton><TemplateButton className="active" aria-current="page"><Users size={22}/>Study Groups</TemplateButton><TemplateButton onClick={()=>setCurrentView('forum')}><MessageCircle size={22}/>Discussion Forum</TemplateButton></>;
  return <>{isMobileViewport && <MobileShell tone={tone}>
      {embedded ? <header className="space-y-1"><h1 className="text-lg font-bold">Study Groups</h1><p className={`text-xs ${MOBILE_TONES[tone].muted}`}>{members} members across {visible.length} groups</p></header> : <MobileTopbar title="Study Groups" tone={tone} subtitle={<span>{members} members across {visible.length} groups</span>} backHome />}
      <MobileInput aria-label="Search groups" placeholder="Search groups..." value={query} onChange={e=>setQuery(e.target.value)} />
      <MobilePillStrip items={['All Categories','Exam Prep','Subject Wise'].map(c=>({id:c,label:c,active:category===c}))} onSelect={id=>setCategory(id as Category)} />
      <MobileSelect aria-label="Sort groups" value={sort} onChange={e=>setSort(e.target.value as Sort)}>
        {['Newest','Most Members','Name'].map(o=><option key={o}>{o}</option>)}
      </MobileSelect>
      <MobileCard tone={tone} className="space-y-2">
        <div className="text-sm font-bold">Join with a code</div>
        <div className="flex gap-2">
          <MobileInput aria-label="Group join code" placeholder="e.g. PHY12A" value={joinCode} onChange={e=>setJoinCode(e.target.value)} className="flex-1" />
          <MobileButton tone={tone} variant="soft" disabled={joining!==null || !joinCode.trim()} onClick={()=>void join(joinCode.trim(),'code')}>{joining==='code'?'Joining…':'Join'}</MobileButton>
        </div>
      </MobileCard>
      {mine.length>0 && <div className="space-y-2.5">
        <h2 className="text-sm font-bold">My Groups</h2>
        {mine.map(g=>(
          <MobileCard key={g.id} tone={tone} className="space-y-1.5">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <h3 className="truncate text-sm font-bold">{g.name}</h3>
                <div className={`sc-text-11 ${MOBILE_TONES[tone].muted}`}><Users size={12} className="inline" /> {count(g)} member{count(g)===1?'':'s'} · {g.subject}{g.targetExam?` · ${g.targetExam}`:''}</div>
              </div>
              <MobileBadge tone={tone}>{g.isPrivate?'Private':'Public'}</MobileBadge>
            </div>
            <div className={`flex items-center justify-between gap-2 border-t ${MOBILE_TONES[tone].hairline} pt-2`}>
              <span className={`sc-text-10 font-mono ${MOBILE_TONES[tone].accent}`}>Code {g.joinCode}</span>
              <MobileButton tone={tone} variant="soft" disabled={joining!==null} onClick={()=>{setSelectedGroup(g.id)}}>Manage</MobileButton>
            </div>
          </MobileCard>
        ))}
      </div>}
      <div className="space-y-2.5">
        <h2 className="text-sm font-bold">Explore Groups</h2>
        {!explore.length && <MobileCard tone={tone}><p className={`text-center text-xs ${MOBILE_TONES[tone].muted}`}>No public groups to explore right now.</p></MobileCard>}
        {explore.map(g=>(
          <MobileCard key={g.id} tone={tone} className="space-y-1.5">
            <h3 className="text-sm font-bold">{g.name}</h3>
            <p className={`sc-text-11 line-clamp-2 ${MOBILE_TONES[tone].muted}`}>{g.description || 'No description provided.'}</p>
            <div className="flex items-center justify-between gap-2">
              <span className={`sc-text-11 ${MOBILE_TONES[tone].muted}`}>{count(g)} members · {g.subject}</span>
              <MobileButton tone={tone} variant="soft" disabled={joining!==null || !g.joinCode} onClick={()=>{if(g.joinCode)void join(g.joinCode,g.id)}}>{joining===g.id?'Joining…':'Join'}</MobileButton>
            </div>
          </MobileCard>
        ))}
      </div>
      <MobileButton tone={tone} full onClick={()=>setCreating(true)}><Plus size={15}/> Create Study Group</MobileButton>
    </MobileShell>}<DesktopShell className="h-full"><div className={`th-page sg-page ${embedded ? `sg-shared sg-role-${currentUser.role}` : ''}`}>{!embedded && menuOpen && <TemplateButton className="th-backdrop" aria-label="Close navigation" onClick={()=>setMenuOpen(false)}/>}{!embedded && <StudentHistorySidebar active="study-groups" menuOpen={menuOpen} close={()=>setMenuOpen(false)} extraNavigation={nav} footer={<TemplateButton className="sg-profile" onClick={()=>setIsProfileModalOpen(true)} aria-label="Open profile"><span>{avatarSrc(currentUser.avatar) ? <img src={avatarSrc(currentUser.avatar)} alt=""/> : (currentUser.name||'S').slice(0,1).toUpperCase()}</span><div><strong>{currentUser.name||'Student'}</strong><small>{[currentUser.standardClass,currentUser.targetExam].filter(Boolean).join(' · ') || 'Student'}</small></div></TemplateButton>}/>}
    <main className="sg-workspace">{!embedded && <TemplateButton className="sg-menu" aria-label="Open navigation" onClick={()=>setMenuOpen(true)}><Menu size={23}/></TemplateButton>}{manage ? <div className="sg-manage student-nested"><TemplateButton className="sg-back" onClick={()=>setManage(false)}><ArrowLeft size={16}/> Groups overview</TemplateButton><StudyGroupsView/></div> : <div className="sg-content"><header className="sg-header"><div><h1>Study Groups</h1><p>{currentUser.role === 'parent' ? 'Groups shown belong to your account, not your child’s account.' : 'Join or create study groups with peers'}</p>{currentUser.role === 'parent' && <p>Linked children’s group memberships and activity aren’t available here.</p>}</div><TemplateButton className="sg-create" onClick={()=>setCreating(!creating)}><Plus size={19}/> Create Group</TemplateButton></header>
    {(getStorageMode() !== 'supabase' || isDemoUser(currentUser)) && <p className="sg-visibility-note">Local/demo mode: groups and invite codes work only on this device.</p>}
    {message && <div role="status" className={`sg-message ${message.ok?'ok':'error'}`}>{message.text}</div>}
    {creating && <form className="sg-form" onSubmit={e=>void create(e)}><label>Group name<input maxLength={60} required value={draft.name} onChange={e=>setDraft({...draft,name:e.target.value})} placeholder="Group name"/></label><label>Subject<select value={draft.subject} onChange={e=>setDraft({...draft,subject:e.target.value as SubjectName|'General'})}>{['Physics','Chemistry','Mathematics','Biology','General'].map(s=><option key={s}>{s}</option>)}</select></label><label className="sg-description-input">Goal / description<textarea rows={2} maxLength={400} value={draft.description} onChange={e=>setDraft({...draft,description:e.target.value})} placeholder="What will your group study?"/></label><fieldset className="sg-visibility"><legend>Who can find and join?</legend><p>Choose the audience when you create the group.</p><div className="sg-visibility-options"><label className={!draft.isPrivate?'selected':''}><input type="radio" name="visibility" checked={!draft.isPrivate} onChange={()=>setDraft({...draft,isPrivate:false})}/><Globe size={19}/><span><strong>Public</strong><small>All signed-in users can discover and join.</small></span></label><label className={draft.isPrivate?'selected':''}><input type="radio" name="visibility" checked={draft.isPrivate} onChange={()=>setDraft({...draft,isPrivate:true})}/><Lock size={19}/><span><strong>Private</strong><small>Hidden from discovery. Anyone with the code can join.</small></span></label><label className="unavailable"><input type="radio" name="visibility" disabled/><GraduationCap size={19}/><span><strong>School only · Not available yet</strong><small>School-restricted access is not supported yet. Private does not restrict access to your school.</small></span></label></div><p>Visibility cannot be changed after creation. Share private codes only with people you trust.</p></fieldset><div className="sg-form-actions"><TemplateButton type="button" onClick={()=>setCreating(false)}>Cancel</TemplateButton><TemplateButton className="sg-create" disabled={busy} type="submit">{busy?'Creating…':'Create group'}</TemplateButton></div></form>}
    <section className="sg-stats" aria-label="Group statistics"><div className="sg-stat"><span className="sg-stat-icon purple"><Users/></span><div><small>Visible Groups</small><strong>{visible.length}</strong><span>Public and your groups</span></div></div><div className="sg-stat"><span className="sg-stat-icon blue"><Users/></span><div><small>Visible Members</small><strong>{members}</strong><span>Unique member IDs</span></div></div><div className="sg-stat"><span className="sg-stat-icon cyan"><Activity/></span><div><small>Active Now</small><strong>—</strong><span>Presence unavailable</span></div></div><label className="sg-search"><Search size={19}/><input aria-label="Search groups" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search groups..."/></label></section>
    <div className="sg-filters"><div>{(['All Categories','Exam Prep','Subject-wise'] as Category[]).map(c=><TemplateButton key={c} className={category===c?'active':''} aria-pressed={category===c} onClick={()=>setCategory(c)}>{c==='Exam Prep'?<GraduationCap size={18}/>:c==='Subject-wise'?<BookOpen size={18}/>:null}{c}</TemplateButton>)}<TemplateButton disabled title="Groups do not have a class field"><Users size={18}/> Class-wise</TemplateButton></div><label>Sort <select aria-label="Sort groups" value={sort} onChange={e=>setSort(e.target.value as Sort)}><option>Newest</option><option>Most Members</option><option>Name</option></select></label></div>
    <section><div className="sg-section-title"><h2>My Groups <span>{mine.length}</span></h2>{mine.length>3 && <TemplateButton onClick={()=>setShowMine(!showMine)}>{showMine?'Show less':'View All'} <ChevronRight size={17}/></TemplateButton>}</div><div className="sg-mine-grid">{mine.length?(showMine?mine:mine.slice(0,3)).map(g=><div key={g.id} className="sg-my-item"><GroupCard group={g} mine canOpen={(g.memberIds || []).includes(currentUser.id)} onOpen={()=>openGroupChat(g.id)} onJoin={()=>{}} joining={false}/><div className="sg-card-actions">{currentUser.role === 'parent' && <Button variant="secondary" onClick={()=>setActivityId(g.id)} aria-label={`View activity for ${g.name}`}>View activity</Button>}<TemplateButton className="sg-manage-card" aria-expanded={selectedGroup===g.id} onClick={()=>setSelectedGroup(selectedGroup===g.id?null:g.id)}>Manage {g.name}</TemplateButton>{g.userId===currentUser.id ? <TemplateButton className="sg-card-delete" disabled={busy} aria-label={`Delete ${g.name}`} onClick={()=>{if(window.confirm(`Delete ${g.name}? Members lose access and its group chat and messages will be deleted.`)) void action(async()=>{await deleteGroup(g.id);if(selectedGroup===g.id)setSelectedGroup(null);},'Group deleted.');}}><Trash2 size={15}/> Delete</TemplateButton> : <span className="sg-member-label">Member · Leave in Manage</span>}</div></div>):<div className="sg-empty">{myGroups.length?'No groups match your filters.':'You haven’t joined any groups yet. Create a group or join with a code.'}</div>}</div></section>
    {selected && <section className="sg-group-settings" aria-label={`Manage ${selected.name}`}>
      <div className="sg-settings-heading"><div><h2>Manage {selected.name}</h2><p>{selected.userId===currentUser.id?'You are the owner.':'You are a member.'} {selected.isPrivate?'Private: only members can see this group; anyone with the code can join.':'Public: signed-in users can discover and join this group.'}</p></div><TemplateButton onClick={()=>setSelectedGroup(null)} aria-label="Close group management">×</TemplateButton></div>
      <p>Invite code: <strong>{selected.joinCode}</strong> <TemplateButton onClick={async()=>{try {await navigator.clipboard.writeText(selected.joinCode);setMessage({ok:true,text:'Invite code copied.'});}catch{setMessage({ok:false,text:'Clipboard unavailable. Copy the code shown above.'});}}}>Copy code</TemplateButton></p>
      <h3>Members ({count(selected)})</h3><ul>{(selected.members || []).map(m=><li key={m.id}><span>{m.name || 'Member'}{m.id===selected.userId?' · Owner':''}{m.id===currentUser.id?' · You':''}</span>{selected.userId===currentUser.id && m.id!==currentUser.id && <TemplateButton disabled={busy} onClick={()=>{if(window.confirm(`Remove ${m.name} from ${selected.name}? They can rejoin if they have the code or the group is public.`)) void action(()=>removeGroupMember(selected.id,m.id),`${m.name} removed. They can rejoin using the code or public listing.`);}}>Remove</TemplateButton>}</li>)}</ul>
      <p className="sg-visibility-note">Removing someone is not a permanent ban: they can rejoin a public group or use its invite code.</p>
      {selected.userId===currentUser.id ? <TemplateButton className="sg-danger" disabled={busy} onClick={()=>{if(window.confirm(`Delete ${selected.name}? Members lose access and its group chat and messages will be deleted.`)) void action(async()=>{await deleteGroup(selected.id);setSelectedGroup(null);},'Group deleted.');}}>Delete group</TemplateButton> : <TemplateButton className="sg-danger" disabled={busy} onClick={()=>{if(window.confirm(`Leave ${selected.name}?`)) void action(async()=>{await leaveGroup(selected.id);setSelectedGroup(null);},'You left the group.');}}>Leave group</TemplateButton>}
    </section>}
    <section><div className="sg-section-title"><h2>Explore Groups <span>{explore.length}</span></h2>{explore.length>4 && <TemplateButton onClick={()=>setShowAll(!showAll)}>{showAll?'Show less':'View All'} <ChevronRight size={17}/></TemplateButton>}</div><div className="sg-explore-grid">{explore.length?(showAll?explore:explore.slice(0,4)).map(g=><GroupCard key={g.id} group={g} mine={false} onOpen={()=>{}} onJoin={()=>void join(g.joinCode,g.id)} joining={joining===g.id}/>):<div className="sg-empty">No public groups match your filters. Private groups are joined by code.</div>}</div></section>
    <div className="sg-bottom-tools"><form onSubmit={e=>{e.preventDefault();void join(joinCode,'code');}}><KeyRound size={18}/><label htmlFor="sg-code">Join with a code</label><input id="sg-code" aria-label="Group join code" placeholder="ABC123" maxLength={6} value={joinCode} onChange={e=>setJoinCode(e.target.value.toUpperCase())}/><TemplateButton disabled={!!joining} type="submit">{joining==='code'?'Joining…':'Join'}</TemplateButton></form><TemplateButton onClick={()=>setManage(true)}>Manage groups, announcements &amp; invitations <ChevronRight size={17}/></TemplateButton></div>
    </div>}</main>{activity && <GroupActivityDialog group={activity} onClose={()=>setActivityId(null)}/>}</div></DesktopShell></>;
}
