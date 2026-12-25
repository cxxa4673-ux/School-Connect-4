import { MobileTopbar } from '../mobile/MobileTopbar';
import { TemplateButton } from '../ui/TemplateButton';
import React, {useEffect,useMemo,useState} from 'react';
import {BarChart3,CalendarDays,Check,ChevronDown,ClipboardCheck,Flame,HelpCircle,Menu,MessageCircle,Minus,Plus,Save,Sparkles,Target,Trash2,Users,X,Zap} from 'lucide-react';
import {useApp,type AppView} from '../../context/AppContext';
import {usePreparation} from '../../context/PreparationContext';
import {StudentHistorySidebar} from '../history/StudentTestHistory';
import {PrepSyncNotice} from '../preparation/PrepUI';
import {buildActivitySummary,chunkWeeks} from '../../lib/activity';
import {currentStreakDays,goalStepSize,localDayKey,todaysGoals} from '../../lib/dailyGoals';
import {dailyActivity,ownAttempts} from '../../lib/preparation';
import {isSchoolOnly} from '../../lib/trackRules';
import {avatarSrc} from '../../lib/avatar';
import {formatAppDate} from '../../lib/appDate';
import {useEscapeClose} from '../../lib/useEscapeClose';
import type {DailyGoal} from '../../types';
import { useIsMobileViewport } from '../mobile/useIsMobileViewport';
import { MobileShell, DesktopShell, MobileCard, MobileButton, MobileKpiGrid, MobileKpi, MobileField, MobileInput, MobileSelect, MobileSectionTitle, MobileBar, MobilePillStrip, MobileRing, MOBILE_TONES } from '../mobile/MobileLayout';
import './StudentDailyGoals.css';

function bestGoalStreak(goals:DailyGoal[]){
 const days=[...new Set(goals.filter(g=>g.isDone&&/^\d{4}-\d{2}-\d{2}/.test(g.date||'')&&g.date.slice(0,10)<=localDayKey()).map(g=>g.date.slice(0,10)))].sort();
 let best=0,run=0,prev:number|null=null;
 for(const day of days){const stamp=Date.parse(`${day}T00:00:00Z`);if(!Number.isFinite(stamp))continue;run=prev!==null&&stamp-prev===86400000?run+1:1;best=Math.max(best,run);prev=stamp;}return best;
}
const targetPercent=(value:number,max:number)=>max>0?Math.min(100,Math.max(0,Math.round(value/max*100))):0;
const displayDate=(day:string)=>{const [y,m,d]=day.split('-').map(Number);return new Date(y,m-1,d).toLocaleDateString(undefined,{day:'numeric',month:'short',year:'numeric'});};

type GoalFilter='All'|'Pending'|'Done';
/** One-tap goals. Each is an ordinary goal the learner can count up, finish or delete. */
const QUICK_GOALS:{label:string;title:string;target:number;unit:string;category:DailyGoal['category']}[]=[
 {label:'+25 PYQs',title:'Solve 25 PYQs',target:25,unit:'Questions',category:'PYQs'},
 {label:'+1 Mock',title:'Take 1 mock test',target:1,unit:'Test',category:'Mock Test'},
 {label:'+1 NCERT',title:'Read 1 NCERT chapter',target:1,unit:'Chapter',category:'NCERT Reading'},
 {label:'+30 min revision',title:'Revise for 30 minutes',target:30,unit:'Minutes',category:'Revision'},
];
const GOAL_TINT:Record<DailyGoal['category'],string>={
 PYQs:'border-sky-500/40 bg-sky-500/10 text-sky-600 dark:text-sky-400',
 Revision:'border-purple-500/40 bg-purple-500/10 text-purple-600 dark:text-purple-400',
 'Mock Test':'border-emerald-500/40 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
 'NCERT Reading':'border-amber-500/40 bg-amber-500/10 text-amber-600 dark:text-amber-400',
 'Formula Practice':'border-rose-500/40 bg-rose-500/10 text-rose-600 dark:text-rose-400',
};

export function StudentDailyGoals(){
 const {currentUser,currentExam,dailyGoals,testAttempts,addDailyGoal,toggleGoal,stepDailyGoal,deleteDailyGoal,setCurrentView,setIsProfileModalOpen}=useApp();
 const {rows,events,put}=usePreparation();
 const [day,setDay]=useState(localDayKey),[menu,setMenu]=useState(false),[adding,setAdding]=useState(false),[editing,setEditing]=useState(false),[goalFilter,setGoalFilter]=useState<GoalFilter>('All');
 const [title,setTitle]=useState(''),[quantity,setQuantity]=useState(20),[unit,setUnit]=useState('Questions'),[category,setCategory]=useState<DailyGoal['category']>('PYQs');
 const isMobileViewport=useIsMobileViewport();
 const [questions,setQuestions]=useState(30),[tests,setTests]=useState(1),[notice,setNotice]=useState('');
 useEscapeClose(adding,()=>setAdding(false));
 useEffect(()=>{const timer=window.setInterval(()=>setDay(localDayKey()),30000);return()=>clearInterval(timer)},[]);
 const ownGoals=useMemo(()=>dailyGoals.filter(g=>g.userId===currentUser.id),[dailyGoals,currentUser.id]);
 const goals=todaysGoals(ownGoals,day),done=goals.filter(g=>g.isDone).length,manualPct=goals.length?Math.round(done/goals.length*100):0;
 const shownGoals=goals.filter(g=>goalFilter==='All'||(goalFilter==='Done')===g.isDone);
 const attempts=useMemo(()=>ownAttempts(testAttempts,currentUser.id),[testAttempts,currentUser.id]);
 const saved=rows.find(r=>r.kind==='goal'&&r.data.exam===currentExam);
 useEffect(()=>{setQuestions(Number(saved?.data.questions??30));setTests(Number(saved?.data.tests??1));setNotice('')},[saved?.updatedAt,currentExam]);
 const progress=dailyActivity(events,attempts,day,currentExam);
 const auto=[{key:'questions' as const,label:'Daily Questions',value:progress.questions,max:Number(saved?.data.questions)||0,icon:HelpCircle},{key:'tests' as const,label:'Submitted Tests',value:progress.tests,max:Number(saved?.data.tests)||0,icon:ClipboardCheck}];
 const configured=auto.filter(a=>a.max>0),autoDone=configured.filter(a=>a.value>=a.max).length,total=goals.length+configured.length,completed=done+autoDone,pct=total?Math.round(completed/total*100):0;
 const streak=currentStreakDays(ownGoals),best=bestGoalStreak(ownGoals);
 const weeks=useMemo(()=>chunkWeeks(buildActivitySummary(ownGoals,attempts.filter(a=>Boolean(a.completedAt)),24).days),[ownGoals,attempts,day]);
 let lastMonth=-1;const monthLabels=weeks.map(week=>{const date=week[0]?.date;if(!date)return '';const month=date.getMonth();if(month===lastMonth)return '';lastMonth=month;return date.toLocaleDateString(undefined,{month:'short'});});
 const photo=avatarSrc(currentUser.avatar);
 const profile=<TemplateButton className="dg-profile" onClick={()=>setIsProfileModalOpen(true)} aria-label="Open profile"><span>{photo?<img src={photo} alt=""/>:(currentUser.name||'S').slice(0,1).toUpperCase()}</span><span><strong>{currentUser.name||'Student'}</strong><small>Student</small>{currentUser.schoolConnectId&&<em>{currentUser.schoolConnectId}</em>}</span><ChevronDown size={15}/></TemplateButton>;
 const extras:{label:string;view:AppView;icon:typeof Target;group?:string}[]=[{label:'Daily Goals & Targets',view:'daily-goals',icon:Target,group:'TOOLS & PERFORMANCE'},{label:'Analytics & Readiness',view:'analytics',icon:BarChart3},{label:'AI Tools',view:'ai-tools',icon:Sparkles},{label:'Friends',view:'friends',icon:Users,group:'COMMUNITY'},{label:'Study Groups',view:'study-groups',icon:Users},{label:'Discussion Forum',view:'forum',icon:MessageCircle}];
 const extraNav=<>{extras.map(({label,view,icon:Icon,group})=><React.Fragment key={view}>{group&&<span className="dg-nav-heading">{group}</span>}<TemplateButton className={view==='daily-goals'?'active':''} aria-current={view==='daily-goals'?'page':undefined} onClick={()=>{setMenu(false);setCurrentView(view)}}><Icon size={18}/>{label}</TemplateButton></React.Fragment>)}</>;
 const addGoal=(e:React.FormEvent)=>{e.preventDefault();if(!title.trim()||!Number.isInteger(quantity)||quantity<1||quantity>10000||!unit.trim())return;addDailyGoal({title:title.trim(),targetCount:quantity,completedCount:0,unit:unit.trim(),category,isDone:false,date:localDayKey()});setTitle('');setAdding(false)};
 const saveTargets=(e:React.FormEvent)=>{e.preventDefault();if(!Number.isInteger(questions)||questions<1||questions>1000||!Number.isInteger(tests)||tests<1||tests>20){setNotice('Enter 1–1000 questions and 1–20 tests.');return}put('goal',currentExam,{exam:currentExam,questions,tests});setNotice('Automatic targets saved.');setEditing(false)};
 return <>{isMobileViewport && <MobileShell tone="student">
      <MobileTopbar title="Daily Goals &amp; Targets" backHome />
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <h2 className="truncate text-xs font-bold">{formatAppDate(new Date().toISOString())}{currentExam ? ` · ${currentExam}` : ''}</h2>
          <p className={`sc-text-10 ${MOBILE_TONES.student.muted}`}>Auto-tracked &amp; personal daily targets</p>
        </div>
        <MobileButton tone="student" className="shrink-0" onClick={()=>setAdding(true)}><Plus size={14}/> New Goal</MobileButton>
      </div>
      <MobileCard tone="student" className="sc-mob-hero space-y-3">
        <div className="flex items-center gap-3">
          <MobileRing tone="student" percent={total?pct:null} size={60} label={`${pct}% of today's targets completed`} />
          <div className="min-w-0 flex-1">
            <div className={`sc-text-10 font-bold uppercase tracking-wider ${MOBILE_TONES.student.accent}`}>Today's readiness</div>
            <div className="text-lg font-bold leading-tight">{total?`${completed} of ${total} Done`:'No targets yet'}</div>
            <div className={`sc-text-11 ${MOBILE_TONES.student.muted}`}>{total?(completed>=total?'Everything for today is complete':`${total-completed} target${total-completed===1?'':'s'} remaining today`):'Add a goal or set automatic targets'}</div>
          </div>
          <div className="shrink-0 rounded-2xl border border-amber-500/40 bg-amber-500/10 px-2.5 py-1.5 text-center">
            <div className="sc-text-10 font-bold uppercase text-amber-600 dark:text-amber-400">Streak</div>
            <div className="flex items-center justify-center gap-1 text-sm font-bold text-amber-600 dark:text-amber-400"><Flame size={14}/>{streak}d</div>
            <div className={`sc-text-10 ${MOBILE_TONES.student.muted}`}>Best {best}d</div>
          </div>
        </div>
        <div className={`flex items-center justify-between gap-2 px-3 py-2 ${MOBILE_TONES.student.cardSoft}`}>
          <div className="min-w-0">
            <div className="sc-text-10 font-bold uppercase text-amber-600 dark:text-amber-400">Keep going</div>
            <div className="truncate sc-text-11 font-semibold">Checked PYQs count by themselves</div>
          </div>
          <div className="flex shrink-0 gap-1.5">
            <MobileButton tone="student" variant="soft" className="!px-2.5 !py-1.5 sc-text-11" onClick={()=>setCurrentView('pyq')}>PYQs</MobileButton>
            <MobileButton tone="student" className="!px-2.5 !py-1.5 sc-text-11" onClick={()=>setCurrentView('test-series')}>Mock →</MobileButton>
          </div>
        </div>
      </MobileCard>
      <MobileKpiGrid>
        <MobileKpi tone="student" label="Auto Targets" value={`${autoDone} / ${configured.length}`} sub="Questions & Tests" valueClass="text-sky-600 dark:text-sky-400" />
        <MobileKpi tone="student" label="My Goals" value={`${done} / ${goals.length}`} sub={`${manualPct}% completed`} valueClass="text-amber-600 dark:text-amber-400" />
        {auto.map(({key,label,value,max})=>(
          <MobileKpi key={key} tone="student" label={key==='questions'?'Questions Today':'Tests Today'} valueClass={key==='questions'?'text-indigo-600 dark:text-indigo-400':'text-emerald-600 dark:text-emerald-400'} value={<>{value}<span className={`text-xs ${MOBILE_TONES.student.muted}`}>{max?` / ${max}`:''}</span></>} sub={max?(value>=max?'Target met ✓':`${targetPercent(value,max)}% of target`):`${label}: no target set`} />
        ))}
      </MobileKpiGrid>
      <MobileCard tone="student">
        <MobileSectionTitle tone="student" action={<MobileButton variant="soft" className="!border-amber-500/40 !bg-amber-500/10 !text-amber-700 dark:!text-amber-400" onClick={()=>setAdding(true)}><Plus size={14}/> Add</MobileButton>}>My Daily Goals</MobileSectionTitle>
        <div className="no-scrollbar mt-2 flex items-center gap-1.5 overflow-x-auto pr-4">
          <span className={`shrink-0 sc-text-10 font-semibold ${MOBILE_TONES.student.muted}`}>Quick add:</span>
          {QUICK_GOALS.map(preset=>(
            <MobileButton key={preset.label} tone="student" variant="ghost" ariaLabel={`Add goal: ${preset.title}`} onClick={()=>addDailyGoal({title:preset.title,targetCount:preset.target,completedCount:0,unit:preset.unit,category:preset.category,isDone:false,date:localDayKey()})} className="shrink-0 !rounded-full !px-2.5 !py-1 sc-text-11">{preset.label}</MobileButton>
          ))}
        </div>
        {goals.length>1 && <MobilePillStrip tone="student" className="mt-2" items={(['All','Pending','Done'] as const).map(id=>({id,label:id==='All'?`All (${goals.length})`:id==='Done'?`Done (${done})`:`Pending (${goals.length-done})`,active:goalFilter===id}))} onSelect={id=>setGoalFilter(id as GoalFilter)} />}
        <div className="mt-2.5 space-y-2">
          {goals.length ? shownGoals.map(goal=>{const step=goalStepSize(goal.targetCount);return (
            <div key={goal.id} className={`space-y-2 p-2.5 ${MOBILE_TONES.student.cardSoft}`}>
              <div className="flex items-start gap-2.5">
                <MobileButton variant="ghost" onClick={()=>toggleGoal(goal.id)} aria-label={`${goal.isDone?'Mark incomplete':'Mark complete'}: ${goal.title}`} className="mt-0.5 shrink-0 !h-auto !rounded-md !border-0 !bg-transparent !p-0">
                  <span className={`grid h-5 w-5 place-items-center rounded-md border ${goal.isDone?'border-emerald-500 bg-emerald-500 text-white':'border-slate-400'}`}>{goal.isDone&&<Check size={13}/>}</span>
                </MobileButton>
                <div className="min-w-0 flex-1">
                  <div className={`text-xs font-semibold leading-snug ${goal.isDone?'opacity-60 line-through':''}`}>{goal.title}</div>
                  <div className="mt-1 flex flex-wrap items-center gap-1.5">
                    <span className={`rounded-full border px-2 py-px sc-text-10 font-semibold ${GOAL_TINT[goal.category]||GOAL_TINT.PYQs}`}>{goal.category}</span>
                    <span className={`font-mono sc-text-10 ${MOBILE_TONES.student.muted}`}>{goal.completedCount}/{goal.targetCount} {goal.unit}</span>
                  </div>
                </div>
                <div className="flex shrink-0 gap-1">
                  <MobileButton variant="ghost" ariaLabel={`Take ${step} off ${goal.title}`} disabled={goal.completedCount<=0} onClick={()=>stepDailyGoal(goal.id,-step)} className="h-8 w-8 !p-0"><Minus size={14}/></MobileButton>
                  <MobileButton variant="soft" ariaLabel={`Add ${step} to ${goal.title}`} disabled={goal.completedCount>=goal.targetCount} onClick={()=>stepDailyGoal(goal.id,step)} className="h-8 w-8 !p-0"><Plus size={14}/></MobileButton>
                  <MobileButton variant="ghost" aria-label={`Delete goal ${goal.title}`} onClick={()=>{if(window.confirm(`Delete “${goal.title}”?`))deleteDailyGoal(goal.id)}} className="h-8 w-8 !p-0 !text-rose-500"><Trash2 size={14}/></MobileButton>
                </div>
              </div>
              <MobileBar percent={targetPercent(goal.completedCount,goal.targetCount)} color={goal.isDone?'#10b981':'#f59e0b'} />
            </div>
          );}) : <p className={`sc-text-11 py-1 text-center ${MOBILE_TONES.student.muted}`}>No personal goals for today. Add one to get started.</p>}
          {goals.length>0 && !shownGoals.length && <p className={`sc-text-11 py-1 text-center ${MOBILE_TONES.student.muted}`}>{goalFilter==='Done'?'Nothing finished yet today.':'No goal is pending.'}</p>}
        </div>
        {adding && <form className="mt-3 space-y-2 border-t border-slate-200 pt-3 dark:border-slate-800" onSubmit={addGoal}>
          <MobileField tone="student" label="Goal description"><MobileInput tone="student" required maxLength={140} value={title} onChange={e=>setTitle(e.target.value)} placeholder="e.g. Solve 25 practice questions" /></MobileField>
          <MobileField tone="student" label="Category"><MobileSelect tone="student" value={category} onChange={e=>setCategory(e.target.value as DailyGoal['category'])}><option value="PYQs">PYQs</option><option value="Revision">Revision</option><option value="Mock Test">Mock Test</option><option value="NCERT Reading">NCERT Reading</option><option value="Formula Practice">Formula Practice</option></MobileSelect></MobileField>
          <div className="grid grid-cols-2 gap-2">
            <MobileField tone="student" label="Target quantity"><MobileInput tone="student" type="number" min={1} max={10000} required value={quantity} onChange={e=>setQuantity(Number(e.target.value))} /></MobileField>
            <MobileField tone="student" label="Unit"><MobileInput tone="student" required maxLength={24} value={unit} onChange={e=>setUnit(e.target.value)} /></MobileField>
          </div>
          <div className="flex gap-2"><MobileButton tone="student" type="submit" full>Save Goal</MobileButton><MobileButton tone="student" variant="ghost" onClick={()=>setAdding(false)}>Cancel</MobileButton></div>
        </form>}
      </MobileCard>
      <MobileCard tone="student">
        <MobileSectionTitle tone="student" action={<MobileButton variant="ghost" onClick={()=>setEditing(!editing)}>{editing?'Cancel':'✎ Edit'}</MobileButton>}>Automatic Targets</MobileSectionTitle>
        <div className="mt-2 space-y-2">
          {auto.map(({key,label,value,max,icon:Icon})=>(
            <div key={key} className="space-y-1.5">
              <div className="flex items-center gap-2">
                <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-full border ${key==='tests'?'border-emerald-500/40 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400':'border-sky-500/40 bg-sky-500/10 text-sky-600 dark:text-sky-400'}`}><Icon size={16}/></span>
                <div className="min-w-0 flex-1">
                  <div className="sc-text-11 font-semibold">{label}</div>
                  <div className={`sc-text-10 ${MOBILE_TONES.student.muted}`}>{value} / {max||'Not set'}</div>
                </div>
                <b className={`font-mono sc-text-11 ${key==='tests'?'text-emerald-600 dark:text-emerald-400':'text-sky-600 dark:text-sky-400'}`}>{max?`${targetPercent(value,max)}%`:'—'}</b>
              </div>
              <MobileBar percent={targetPercent(value,max)} color={key==='tests'?'#10b981':'#0ea5e9'} />
            </div>
          ))}
        </div>
        {editing && <form className="mt-3 grid grid-cols-2 gap-2 border-t border-slate-200 pt-3 dark:border-slate-800" onSubmit={saveTargets}>
          <MobileField tone="student" label="Questions per day"><MobileInput tone="student" type="number" min={1} max={1000} required value={questions} onChange={e=>setQuestions(Number(e.target.value))} /></MobileField>
          <MobileField tone="student" label="Tests per day"><MobileInput tone="student" type="number" min={1} max={20} required value={tests} onChange={e=>setTests(Number(e.target.value))} /></MobileField>
          <MobileButton tone="student" type="submit" full className="col-span-2"><Save size={14}/> Save targets</MobileButton>
        </form>}
        {notice && <p role="status" className="sc-text-11 mt-2 text-cyan-600 dark:text-cyan-300">{notice}</p>}
      </MobileCard>
      <MobileCard tone="student">
        <MobileSectionTitle tone="student">Consistency Heatmap</MobileSectionTitle>
        <p className={`sc-text-10 mt-0.5 ${MOBILE_TONES.student.muted}`}>Last 24 weeks · completed goals &amp; submitted tests</p>
        <div className="no-scrollbar mt-2 overflow-x-auto">
          <div className="flex min-w-max gap-1">
            {weeks.map((week,i)=>(<div key={i} className="grid grid-rows-7 gap-0.5">{[1,2,3,4,5,6,0].map(index=>{const d=week[index];if(!d)return <i key={index} className="h-2.5 w-2.5 rounded-[2px] bg-slate-100 dark:bg-slate-900"/>;return <i key={d.key} title={`${d.key}: ${d.goals} completed goals, ${d.tests} submitted tests`} aria-label={`${d.key}: ${d.goals} completed goals, ${d.tests} submitted tests`} className={`h-2.5 w-2.5 rounded-[2px] ${d.isFuture?'bg-transparent':d.level>=3?'bg-emerald-500':d.level===2?'bg-emerald-700':d.level===1?'bg-emerald-900':'bg-slate-200 dark:bg-slate-800'}`}/>})}</div>))}
          </div>
        </div>
      </MobileCard>
    </MobileShell>}<DesktopShell className="h-full"><div className="th-page dg-page">{menu&&<TemplateButton className="th-backdrop" aria-label="Close navigation" onClick={()=>setMenu(false)}/>}<StudentHistorySidebar active="daily-goals" menuOpen={menu} close={()=>setMenu(false)} header={profile} footer={<span/>} extraNavigation={extraNav}/><main className="dg-workspace"><TemplateButton className="dg-menu" aria-label="Open navigation" onClick={()=>setMenu(true)}><Menu size={22}/></TemplateButton><div className="dg-content"><header className="dg-header"><div><h1>Daily Goals &amp; Targets</h1><p>Auto-tracked targets and personal daily study goals in one unified view</p></div><div className="dg-header-controls"><span><CalendarDays size={16}/>{displayDate(day)}</span>{!isSchoolOnly(currentUser)&&<span><Target size={16}/>{currentExam}</span>}<TemplateButton onClick={()=>setAdding(true)}><Plus size={16}/> New Goal</TemplateButton></div></header>
 <section className="dg-overview" aria-label="Today's overview"><article className="dg-card dg-overview-card"><h2>Today's Overview</h2><div className="dg-metric"><div className="dg-ring" style={{background:`conic-gradient(#0ea5e9 ${pct*3.6}deg,#172842 0deg)`}} role="img" aria-label={`${pct}% of today's targets completed`}><span>{pct}%</span></div><div><strong>{completed} of {total}</strong><p>completed</p><small>{total?`${total-completed} items left today`:'No targets set today'}</small></div></div></article><article className="dg-card dg-overview-card"><h2>Auto Targets</h2><div className="dg-metric"><span className="dg-icon blue"><Zap size={30}/></span><div><strong className="dg-blue">{autoDone} <i>/ {configured.length}</i></strong><p>Questions &amp; Tests</p><small>{configured.length?'Auto-tracked':'Not configured'}</small></div></div></article><article className="dg-card dg-overview-card"><h2>My Goals</h2><div className="dg-metric"><span className="dg-icon amber"><Target size={30}/></span><div><strong className="dg-amber">{done} <i>/ {goals.length}</i></strong><p>{manualPct}% done</p></div></div></article><article className="dg-card dg-overview-card"><h2>Study Streak</h2><div className="dg-metric"><span className="dg-icon green"><Flame size={30}/></span><div><strong className="dg-green">{streak} {streak===1?'Day':'Days'}</strong><p>Best: {best} {best===1?'day':'days'}</p><small>Completed-goal streak</small></div></div></article></section>
 <div className="dg-middle"><section className="dg-card dg-goals"><div className="dg-card-heading"><h2><Target size={19}/> My Daily Goals</h2><div><span>{done} of {goals.length} completed ({manualPct}%)</span><i className="dg-mini"><em style={{width:`${manualPct}%`}}/></i></div></div><div className="dg-list">{goals.length?goals.map(goal=><div className="dg-goal" key={goal.id}><TemplateButton className="dg-goal-toggle" onClick={()=>toggleGoal(goal.id)} aria-label={`${goal.isDone?'Mark incomplete':'Mark complete'}: ${goal.title}`} aria-pressed={goal.isDone}><span className={goal.isDone?'checked':''}>{goal.isDone&&<Check size={14}/>}</span><span><strong>{goal.title}</strong><small>{goal.completedCount}/{goal.targetCount} {goal.unit}</small></span></TemplateButton><span className="dg-category">{goal.category}</span><TemplateButton className="dg-delete" aria-label={`Delete goal ${goal.title}`} onClick={()=>{if(window.confirm(`Delete “${goal.title}”?`))deleteDailyGoal(goal.id)}}><Trash2 size={16}/></TemplateButton></div>):<p className="dg-empty">No personal goals for today. Add one to get started.</p>}</div><TemplateButton className="dg-add-link" onClick={()=>setAdding(true)}><Plus size={16}/> Add Goal</TemplateButton></section>
 <section className="dg-card dg-auto"><div className="dg-card-heading"><h2>Automatic Targets <span>Auto-tracked</span></h2><TemplateButton onClick={()=>setEditing(!editing)}>{editing?'Cancel':'✎ Edit'}</TemplateButton></div><div className="dg-auto-rows">{auto.map(({key,label,value,max,icon:Icon})=><div className={`dg-auto-row ${key}`} key={key}><div><span className="dg-auto-icon"><Icon size={23}/></span><div><strong>{label}</strong><p>{value} <span>/ {max||'Not set'}</span></p></div><b>{max?`${targetPercent(value,max)}%`:'—'}</b></div><i className="dg-bar"><em style={{width:`${targetPercent(value,max)}%`}}/></i></div>)}</div>{editing&&<form className="dg-auto-form" onSubmit={saveTargets}><label>Questions per day<input type="number" min="1" max="1000" required value={questions} onChange={e=>setQuestions(Number(e.target.value))}/></label><label>Tests per day<input type="number" min="1" max="20" required value={tests} onChange={e=>setTests(Number(e.target.value))}/></label><TemplateButton type="submit"><Save size={15}/> Save targets</TemplateButton></form>}{notice&&<p role="status" className="dg-notice">{notice}</p>}<p className="dg-auto-note">Unique checked questions and submitted tests are counted automatically.</p><PrepSyncNotice/></section></div>
 <section className="dg-card dg-heatmap"><div className="dg-heat-head"><div><h2><Flame size={19}/> Consistency Heatmap</h2><p>Last 24 weeks · completed goals &amp; submitted tests</p></div><div className="dg-legend">Less <i/><i/><i/><i/> More</div></div><div className="dg-heat-scroll"><div className="dg-heat-inner"><div className="dg-months"><span/>{monthLabels.map((m,i)=><span key={i}>{m}</span>)}</div><div className="dg-heat-body"><div className="dg-week-labels"><span>M</span><span></span><span>W</span><span></span><span>F</span><span></span><span></span></div><div className="dg-weeks">{weeks.map((week,i)=><div className="dg-week" key={i}>{[1,2,3,4,5,6,0].map(index=>{const d=week[index];if(!d)return <i key={index}/>;return <i key={d.key} className={d.isFuture?'future':`level-${Math.min(3,d.level)}`} title={`${d.key}: ${d.goals} completed goals, ${d.tests} submitted tests`} aria-label={`${d.key}: ${d.goals} completed goals, ${d.tests} submitted tests`}/>})}</div>)}</div></div></div></div></section>
 </div></main>{adding&&<div className="dg-overlay" onClick={()=>setAdding(false)}><form className="dg-dialog" role="dialog" aria-modal="true" aria-labelledby="dg-dialog-title" onClick={e=>e.stopPropagation()} onSubmit={addGoal}><div><h2 id="dg-dialog-title">New Goal</h2><TemplateButton type="button" aria-label="Close" onClick={()=>setAdding(false)}><X size={21}/></TemplateButton></div><label>Goal description<input autoFocus required maxLength={140} value={title} onChange={e=>setTitle(e.target.value)} placeholder="e.g. Solve 25 practice questions"/></label><label>Category<select value={category} onChange={e=>setCategory(e.target.value as DailyGoal['category'])}><option value="PYQs">PYQs</option><option value="Revision">Revision</option><option value="Mock Test">Mock Test</option><option value="NCERT Reading">NCERT Reading</option><option value="Formula Practice">Formula Practice</option></select></label><div className="dg-dialog-fields"><label>Target quantity<input type="number" min="1" max="10000" required value={quantity} onChange={e=>setQuantity(Number(e.target.value))}/></label><label>Unit<input required maxLength={24} value={unit} onChange={e=>setUnit(e.target.value)}/></label></div><TemplateButton type="submit" className="dg-save">Save Goal</TemplateButton></form></div>}</div></DesktopShell></>;
}
