import React from 'react';
import { Check, Copy, Mail, Moon, Pencil, Phone, ShieldCheck, Sun, UserRound, Users } from 'lucide-react';
import type { UserProfile } from '../../types';
import { Button } from '../ui/Button';
import './parentProfileOverview.css';

export type ParentProfileOverviewProps = {
  profile: UserProfile;
  theme: 'dark' | 'light';
  isEditing: boolean;
  copied: boolean;
  onEdit: () => void;
  onCopyId: () => void | Promise<void>;
  onThemeChange?: (theme: 'dark' | 'light') => void;
  onPreferenceChange?: (key: string, value: boolean) => void;
  onSave?: () => void;
  dirty?: boolean;
  childNameFor?: (code: string) => string;
};

const PROFILE_SECTIONS = [
  { id: 'parent-profile-details', label: 'Profile details', icon: <UserRound size={14} aria-hidden="true" /> },
  { id: 'parent-profile-contact', label: 'Contact', icon: <Mail size={14} aria-hidden="true" /> },
  { id: 'parent-profile-security', label: 'Account security', icon: <ShieldCheck size={14} aria-hidden="true" /> },
] as const;
const preferences = [
  { key: 'testScore', label: 'Test score published' },
  { key: 'linkUpdates', label: 'Link requests accepted / declined' },
  { key: 'doubtRaised', label: 'Child raised a doubt' },
] as const;

const jumpTo = (id: string) => {
  const target = document.getElementById(id);
  if (!target) return;
  target.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
  target.focus?.({ preventScroll: true });
};

export const ParentProfileOverview: React.FC<ParentProfileOverviewProps> = ({ profile, theme, isEditing, copied, onEdit, onCopyId, onThemeChange, onPreferenceChange, onSave, dirty, childNameFor }) => {
  const children = Array.isArray(profile.linkedChildIds) ? profile.linkedChildIds : [];
  const initials = (profile.name || 'Parent').trim().split(/\s+/).slice(0, 2).map(part => part[0]).join('').toUpperCase() || 'P';
  return <section className="parent-profile-overview" data-profile-theme={theme} data-testid="parent-profile-overview" aria-label="Parent profile overview">
    <div className="parent-account-intro"><p>Manage your profile, linked children and notification preferences.</p></div>
    <div className="parent-account-grid">
      <section className="parent-account-card" aria-label="Parent profile card">
        <h3>Parent Profile Card</h3>
        <div className="parent-account-identity"><span className="parent-account-initials" aria-hidden="true">{initials}</span><div><h4>{profile.name || 'Your profile'}</h4><p>Parent Account{profile.relationship ? ` · ${profile.relationship}` : ''}</p></div></div>
        <div className="parent-account-contact"><p><Mail size={16} aria-hidden="true"/><span>{profile.email || 'No email added'}</span></p><p><Phone size={16} aria-hidden="true"/><span>{profile.phone || 'No phone added'}</span></p>{profile.city && <p><UserRound size={16} aria-hidden="true"/><span>{profile.city}</span></p>}</div>
        <div className="parent-account-children"><strong>Linked Children</strong>{children.length ? <ul>{children.map(code => <li key={code}>{childNameFor ? childNameFor(code) : code}{childNameFor && childNameFor(code) !== code ? ` (${code})` : ''}</li>)}</ul> : <p>No linked children yet.</p>}</div>
        {profile.schoolConnectId?.trim() && <div className="parent-account-id"><span>Your School-Connect ID<br/><code>{profile.schoolConnectId}</code></span><Button variant="secondary" onClick={() => void onCopyId()} aria-label={copied ? 'School-Connect ID copied' : 'Copy School-Connect ID'}>{copied ? <Check size={15}/> : <Copy size={15}/>} {copied ? 'Copied' : 'Copy ID'}</Button></div>}
        {!isEditing && <Button className="parent-profile-edit" variant="primary" onClick={() => { onEdit(); window.setTimeout(() => jumpTo('parent-profile-details'), 0); }}><Pencil size={14}/> <span>Edit</span> Profile</Button>}
        {profile.bio?.trim() && <p className="parent-account-bio">{profile.bio}</p>}
      </section>
      <section className="parent-account-card" aria-label="Notification and appearance preferences">
        <h3>Notification Settings</h3><p className="parent-account-note">Parent event alerts. Changes are saved with your profile.</p>
        <div className="parent-account-prefs">{preferences.map(({key,label}) => { const on = profile.notificationPrefs?.[key] !== false; return <div className="parent-account-pref" key={key}><span>{label} <strong>{on ? 'ON' : 'OFF'}</strong></span><Button variant="ghost" role="switch" aria-label={label} aria-checked={on} disabled={!onPreferenceChange} onClick={() => onPreferenceChange?.(key, !on)} className="parent-account-switch" stateful><span aria-hidden="true"/></Button></div>; })}
          <div className="parent-account-pref parent-account-unavailable"><span>Low attendance alert <small>Coming soon</small></span><span>Unavailable</span></div>
        </div>
        {isEditing && <div className="parent-account-unsaved"><p className="parent-account-note">Changes are not saved yet. Profile validation and sync status appear in Profile details below.</p><Button variant="primary" onClick={() => { onSave?.(); jumpTo('parent-profile-details'); }} disabled={!dirty || !onSave}>Save preferences &amp; profile</Button><Button variant="ghost" onClick={() => jumpTo('parent-profile-details')}>Profile details</Button></div>}
        <h3 className="parent-account-appearance">Appearance Theme</h3><div className="parent-account-themes"><Button variant="ghost" aria-pressed={theme === 'light'} disabled={!onThemeChange} onClick={() => onThemeChange?.('light')}><Sun size={16}/> Day Mode — Warm Alabaster</Button><Button variant="ghost" aria-pressed={theme === 'dark'} disabled={!onThemeChange} onClick={() => onThemeChange?.('dark')}><Moon size={16}/> Night Mode — Obsidian</Button></div>
      </section>
    </div>
    <nav className="parent-profile-shortcuts" aria-label="Parent profile sections">{PROFILE_SECTIONS.map(item => <Button key={item.id} variant="ghost" onClick={() => jumpTo(item.id)}>{item.icon}{item.label}</Button>)}</nav>
  </section>;
};
