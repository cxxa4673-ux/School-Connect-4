import React, { useState } from 'react';
import { Bell, Link2, Menu, Moon, RefreshCw, RotateCcw, Sun, UserPlus, X } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { ParentLinkExtras } from './ParentLinkExtras';
import { useOptionalTheme } from '../../context/ThemeContext';
import { NotificationSettings } from '../settings/NotificationSettings';
import { formatAppDate } from '../../lib/appDate';
import type { ChildLinkRequest } from '../../types';
import { Button } from '../ui/Button';
import { useIsMobileViewport } from '../mobile/useIsMobileViewport';
import { MobileInput, MobileShell, DesktopShell, MobileCard, MobileButton, MobileRowCard, MobileField, MOBILE_TONES, MobileTap } from '../mobile/MobileLayout';
import './ParentOverview.css';
import './ParentPortalPages.css';

type Props = {
  roster: string[]; nameForChild: (code: string) => string; linkedId: string | null;
  onChildChange: (code: string) => void; onOverview: () => void; onReport: () => void; onTests: () => void; onLink: () => void;
  input: string; onInput: (value: string) => void; onSubmit: (event: React.FormEvent) => void;
  pending: ChildLinkRequest[]; rejected: ChildLinkRequest[];
  onRefresh: () => void; onCancel: (id: string) => void; onResend: (code: string) => void; onUnlink: (code: string) => void;
  isLinking: boolean; isRefreshing: boolean; message: string | null; messageError: boolean;
};
export function ParentLink(p: Props) {
  const { currentUser, toggleSidebar, setIsProfileModalOpen, updateUserProfile } = useApp();
  const theme = useOptionalTheme();
  const [notifications, setNotifications] = useState(false);
  const isMobileViewport = useIsMobileViewport();
  return <>{isMobileViewport && <MobileShell tone="parent">
      {p.message && <div role={p.messageError?'alert':'status'} className={`sc-text-11 rounded-xl border p-2 ${p.messageError?'border-rose-500/40 bg-rose-500/10 text-rose-600 dark:text-rose-400':'border-emerald-500/40 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'}`}>{p.message}</div>}
      <MobileCard tone="parent" className="space-y-2">
        <div className="flex items-center justify-between gap-2 text-xs font-bold"><h1>Linked Children &amp; Family Access</h1><MobileButton tone="parent" variant="ghost" disabled={p.isRefreshing} onClick={p.onRefresh}>{p.isRefreshing?'Refreshing…':'Refresh'}</MobileButton></div>
        {p.roster.length > 1 && <p className={`sc-text-10 ${MOBILE_TONES.parent.muted}`}>Tap a child to switch</p>}
        {p.roster.length ? p.roster.map(code=>(
          <div key={code} className={`flex items-center justify-between gap-2 rounded-xl border p-2.5 ${code===p.linkedId?'border-[#a66a19] bg-[#fbead2] dark:border-[#f4c26f]/60 dark:bg-[#f4c26f]/10':MOBILE_TONES.parent.cardSoft}`}>
            <MobileTap aria-label={`Select ${p.nameForChild(code)}`} aria-pressed={code===p.linkedId} onClick={()=>p.onChildChange(code)} className="min-w-0 flex-1 text-left"><span className="block truncate text-xs font-bold">{p.nameForChild(code)}</span><span className={`block truncate font-mono sc-text-10 ${MOBILE_TONES.parent.muted}`}>{code}</span></MobileTap>
            {code===p.linkedId && <span className={`shrink-0 sc-text-10 font-bold ${MOBILE_TONES.parent.accent}`}>● Active</span>}
            <MobileButton tone="parent" variant="ghost" ariaLabel={`Unlink ${p.nameForChild(code)}`} onClick={()=>p.onUnlink(code)}>Unlink</MobileButton>
          </div>
        )) : <p className={`sc-text-11 ${MOBILE_TONES.parent.muted}`}>No children linked yet.</p>}
      </MobileCard>
      {p.pending.length>0 && <MobileCard tone="parent">
        <div className="text-xs font-bold">Pending requests ({p.pending.length})</div>
        <div className="mt-2 space-y-2">
          {p.pending.length ? p.pending.map(r=>{const code=(r.studentSchoolConnectId||r.childId||'').trim().toUpperCase();return (
            <MobileRowCard key={r.id} tone="parent" title={code||'Unknown ID'} sub={r.requestedAt?formatAppDate(r.requestedAt):''} right={<MobileButton tone="parent" variant="ghost" onClick={()=>p.onCancel(r.id)}>Cancel</MobileButton>} />
          );}) : <p className={`sc-text-11 text-center ${MOBILE_TONES.parent.muted}`}>No pending requests.</p>}
        </div>
      </MobileCard>}
      {p.rejected.length>0 && <MobileCard tone="parent">
        <div className="text-xs font-bold">Declined requests</div>
        <div className="mt-2 space-y-2">
          {p.rejected.map(r=>{const code=(r.studentSchoolConnectId||r.childId||'').trim().toUpperCase();return (
            <MobileRowCard key={r.id} tone="parent" title={code||'Unknown ID'} sub="Declined" right={<MobileButton tone="parent" variant="soft" onClick={()=>p.onResend(code)}>Resend</MobileButton>} />
          );})}
        </div>
      </MobileCard>}
      <MobileCard tone="parent">
        <h2 className="text-sm font-bold">{p.roster.length ? 'Link Another Child' : 'Link a Child'}</h2>
        <p className={`sc-text-11 mt-1 ${MOBILE_TONES.parent.muted}`}>Enter the student’s ID and ask your child to approve the request on their dashboard.</p>
        <form className="mt-2 space-y-2" onSubmit={p.onSubmit}>
            <MobileInput id="parent-child-id" type="text" required value={p.input} onChange={e=>p.onInput(e.target.value)} placeholder="SC-STU-XXXXXX" aria-label="Child’s School-Connect ID" className="w-full font-mono text-xs" />
          <MobileButton tone="parent" full type="submit" disabled={p.isLinking}>{p.isLinking?'Sending request…':'Send link request'}</MobileButton>
        </form>
      </MobileCard>
      <ParentLinkExtras user={currentUser} childId={p.linkedId} childName={p.linkedId ? p.nameForChild(p.linkedId) : ''} onUpdateProfile={updateUserProfile} />
    </MobileShell>}<div className="max-md:hidden parent-overview pp-link" data-testid="parent-link-page">
    <div className="po-top sc-mob-par-topbar"><div className="po-top-left"><Button variant="ghost" className="po-menu" aria-label="Open navigation" onClick={toggleSidebar}><Menu size={20}/></Button><span className="sc-mob-only sc-mob-par-page-title">Family Access</span></div><div className="po-controls">{theme && <Button variant="ghost" aria-label={`Switch to ${theme.theme === 'dark' ? 'light' : 'dark'} theme`} onClick={theme.toggleTheme} className="sc-mob-par-icon"><Sun size={16}/><Moon size={16}/></Button>}<Button variant="ghost" aria-label="Notification settings" aria-expanded={notifications} onClick={() => setNotifications(!notifications)} className="sc-mob-par-icon"><Bell size={18}/></Button><Button variant="ghost" aria-label="Open profile" onClick={() => setIsProfileModalOpen(true)} className="sc-mob-only sc-mob-par-avatar"><span>{(currentUser.name || 'P').slice(0, 1).toUpperCase()}</span></Button></div></div>{notifications && <aside className="po-notifications" aria-label="Notification settings"><NotificationSettings /></aside>}
    <header className="po-heading"><div><h1>Linked Children &amp; Family Access</h1><p>Connect your child’s School-Connect ID to view their shared progress.</p></div></header>
    <div className="hidden md:block"><nav className="po-tabs no-scrollbar sc-mob-par-tabs" aria-label="Parent dashboard sections"><Button variant="ghost" aria-label="Open Overview" onClick={p.onOverview}>Overview</Button><Button variant="ghost" aria-label="Open AI reports" onClick={p.onReport}>AI reports</Button><Button variant="ghost" aria-label="Open Scorecards" onClick={p.onTests}>Scorecards</Button><Button variant="ghost" aria-label="Open Link child" aria-current="page" onClick={p.onLink}>Link child</Button></nav></div>
    {p.message && <div className={`pp-link-message ${p.messageError ? 'error' : ''}`} role={p.messageError ? 'alert' : 'status'}>{p.message}</div>}
    <div className="pp-link-grid"><div className="pp-link-list">
      <section className="po-card"><div className="po-card-title"><h2>Linked Children ({p.roster.length})</h2><Button variant="secondary" aria-label="Refresh the linked children" disabled={p.isRefreshing} loading={p.isRefreshing} onClick={p.onRefresh}><RefreshCw size={14}/> {p.isRefreshing ? 'Checking…' : 'Refresh status'}</Button></div>
        {p.roster.length ? p.roster.map(code => <div className="pp-person" key={code}><span className="po-avatar">{p.nameForChild(code).slice(0,1).toUpperCase()}</span><div><strong>{p.nameForChild(code)}</strong><small>{code}</small>{code === p.linkedId && <small>Selected child</small>}</div><div className="pp-person-actions"><Button variant="secondary" onClick={() => {p.onChildChange(code); p.onOverview();}}>View overview</Button><Button variant="danger" aria-label={`Unlink ${p.nameForChild(code)}`} onClick={() => p.onUnlink(code)}><X size={14}/> Unlink</Button></div></div>) : <p className="po-empty">No children linked yet. Send a request to get started.</p>}
      </section>
      <section className="po-card"><div className="po-card-title"><h2>Pending child-link requests ({p.pending.length})</h2>{p.pending.length > 0 && <Button variant="secondary" onClick={p.onRefresh} disabled={p.isRefreshing} loading={p.isRefreshing} aria-label="Refresh the link requests"><RefreshCw size={14}/> Refresh status</Button>}</div>{p.pending.length ? p.pending.map(r => <div className="pp-person" key={r.id}><span className="po-avatar">∗</span><div><strong>{r.studentSchoolConnectId || r.childId}</strong><small>Awaiting student approval{r.requestedAt ? ` · Sent ${formatAppDate(r.requestedAt)}` : ''}</small></div><div className="pp-person-actions"><Button variant="danger" aria-label={`Cancel the request to ${r.studentSchoolConnectId || r.childId}`} onClick={() => p.onCancel(r.id)}>Cancel request</Button></div></div>) : <p className="po-empty">No pending requests.</p>}</section>
      {p.rejected.length > 0 && <section className="po-card"><div className="po-card-title"><h2>Declined requests</h2></div><p>You can send a declined request again.</p>{p.rejected.map(r => { const code = (r.studentSchoolConnectId || r.childId || '').trim().toUpperCase(); return <div className="pp-person" key={r.id}><strong>{code || 'Unknown ID'}</strong><div className="pp-person-actions"><Button variant="secondary" disabled={!code} aria-label={`Send the link request to ${code || 'this student'} again`} onClick={() => p.onResend(code)}><RotateCcw size={14}/> Send again</Button></div></div> })}</section>}
    </div><aside className="po-card pp-link-form"><span className="pp-link-icon"><Link2 size={24}/></span><h2>{p.roster.length ? 'Link Another Child' : 'Link a Child'}</h2><p>Enter the student’s ID and ask your child to approve the request on their dashboard.</p><form onSubmit={p.onSubmit}><label htmlFor="parent-child-id">Child’s School-Connect ID</label><input id="parent-child-id" type="text" autoComplete="off" placeholder="e.g. SC-STU-4821" value={p.input} onChange={e => p.onInput(e.target.value)} /><Button type="submit" variant="primary" disabled={p.isLinking} loading={p.isLinking}><UserPlus size={16}/> {p.isLinking ? 'Sending request…' : 'Send link request'}</Button></form></aside></div>
    <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
      <ParentLinkExtras user={currentUser} childId={p.linkedId} childName={p.linkedId ? p.nameForChild(p.linkedId) : ''} onUpdateProfile={updateUserProfile} desktop />
    </div>
  </div></>;
}
