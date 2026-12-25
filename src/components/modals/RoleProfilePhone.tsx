import React, { useState } from 'react';
import { Camera, Check, ExternalLink, Moon, Sun } from 'lucide-react';
import type { Institution, ParentRelationship, SubjectName, UserProfile } from '../../types';
import { DESIGNATION_HINTS, DESIGNATION_OPTIONS } from '../../lib/designations';
import type { InstituteDesignation } from '../../lib/designations';
import { avatarSrc } from '../../lib/avatar';
import { AccessibleDialog } from '../ui/AccessibleDialog';
import { mobileInitials, MobileTopbarFrame } from '../mobile/MobileTopbar';
import {
  MOBILE_TONES,
  MobileBadge,
  MobileButton,
  MobileCard,
  MobileField,
  MobileInput,
  MobilePillStrip,
  MobileSelect,
  MobileShell,
  MobileTap,
  MobileTextArea,
  useMobileTone,
  type MobileTone,
} from '../mobile/MobileLayout';

type RoleTone = Extract<MobileTone, 'teacher' | 'parent' | 'institution'>;
type Tab = 'profile' | 'children' | 'notifications' | 'appearance' | 'account';

export interface RoleProfilePhoneProps {
  tone: RoleTone;
  profile: UserProfile;
  draft: UserProfile;
  onField: <K extends keyof UserProfile>(key: K, value: UserProfile[K]) => void;
  institution: Institution;
  onInstitutionField: <K extends keyof Institution>(key: K, value: Institution[K]) => void;
  showsField: (field: string) => boolean;
  subjectOptions: SubjectName[];
  bloodGroups: string[];
  relationships: ParentRelationship[];
  institutionTypes: Institution['type'][];
  profileTitles: string[];
  onToggleSubject: (subject: SubjectName) => void;
  onDesignation: (next: InstituteDesignation) => void;
  designationMessage?: { ok: boolean; message: string } | null;
  onPhoneBlur: () => void;
  phoneError?: string;
  error?: string | null;
  onPhoto: (file: File | undefined) => void;
  onBrandImage: (field: 'logo' | 'banner', file: File | undefined) => void;
  uploadBusy: string;
  photoMessage?: { ok: boolean; text: string } | null;
  brandMessage?: { ok: boolean; text: string } | null;
  dirty: boolean;
  onSave: () => void;
  onDiscard: () => void;
  savedMessage?: string;
  retrySync?: () => void;
  dismissible: boolean;
  onClose: () => void;
  onCopyId: () => void;
  copied: boolean;
  theme: 'light' | 'dark';
  setTheme: (theme: 'light' | 'dark') => void;
  childNameFor: (code: string) => string;
  onOpen: (view: string) => void;
  resources?: { uploaded: number; downloads: number };
  contactContent: React.ReactNode;
  securityContent: React.ReactNode;
  deleteContent: React.ReactNode;
  onPersona?: () => void;
  onAdminConsole?: () => void;
  onLogout: () => void;
}

const TITLE: Record<RoleTone, string> = { teacher: 'Faculty Profile', parent: 'Parent Profile', institution: 'Campus Profile' };

const TABS: Record<RoleTone, [Tab, string][]> = {
  teacher: [['profile', 'Faculty Profile'], ['notifications', 'Notifications'], ['appearance', 'Appearance'], ['account', 'Account & Security']],
  parent: [['profile', 'Parent Card'], ['children', 'Linked Children'], ['notifications', 'Notifications'], ['appearance', 'Appearance'], ['account', 'Account']],
  institution: [['profile', 'Campus Profile'], ['notifications', 'Alerts'], ['appearance', 'Appearance'], ['account', 'Account & Security']],
};

const PARENT_ALERTS = [
  ['testScore', 'New CBT scorecard published', 'When a test result is released'],
  ['linkUpdates', 'Link request updates', 'When your child accepts or declines a request'],
  ['doubtRaised', 'Child raised a doubt', 'When a new doubt is posted'],
  ['attendanceLow', 'Low attendance alert', "When your child's attendance drops below 75%"],
] as const;

// Faculty alerts: each one has a real consumer in AppContext (chat triggers,
// test publish, batch register), so they are switchable like the parent list.
const TEACHER_ALERTS = [
  ['doubtRaised', 'A student raised a doubt', 'When a student posts a doubt in your channel'],
  ['parentMessage', 'A parent messaged me', 'When a parent writes to you'],
  ['testPublished', 'My test was published to a batch', 'When one of your tests goes live'],
  ['lowAttendance', 'Low attendance in my batch', 'When a batch is under 75% this month'],
] as const;

// Campus-office alerts: each has a consumer in useInstitutionAlerts.
const INSTITUTION_ALERTS = [
  ['joinRequests', 'New join requests', 'When a student asks to join your campus'],
  ['feeOverdue', 'Fee ledger overdue', 'When students have outstanding dues (once a day)'],
  ['batchAttendance', 'Batch attendance drops', 'When a batch is under 75% this month'],
  ['publicReviews', 'New public reviews', 'When a student or parent reviews your campus'],
] as const;

// Nothing in the app reads these yet, so they are listed, never switchable.
const PLANNED_ALERTS: Record<RoleTone, string[]> = {
  teacher: [],
  parent: [],
  institution: [],
};

/** The phone profile of the faculty, parent and campus roles: one full page with tabs. */
export function RoleProfilePhone(props: RoleProfilePhoneProps) {
  const { tone, profile, draft, institution, onField, onInstitutionField, showsField } = props;
  const t = MOBILE_TONES[tone];
  const [tab, setTab] = useState<Tab>('profile');
  const campus = tone === 'institution';
  const id = campus ? institution.schoolConnectId || profile.schoolConnectId : profile.schoolConnectId;
  const heading = campus ? institution.name || draft.name || 'Your campus' : draft.name || 'Your profile';
  const photo = avatarSrc(campus ? institution.logo || draft.avatar : draft.avatar);
  const children = Array.isArray(profile.linkedChildIds) ? profile.linkedChildIds : [];
  const subjects = draft.subjects || (draft.subject ? [draft.subject] : []);
  const teaches = tone !== 'parent' && ['subject', 'subjects', 'experience', 'qualifications', 'availability'].some(showsField);
  const line = campus
    ? [institution.type, institution.establishedYear ? `Est. ${institution.establishedYear}` : '', institution.city].filter(Boolean).join(' · ')
    : tone === 'parent'
      ? [draft.relationship || 'Parent', draft.city].filter(Boolean).join(' · ')
      : [draft.department || draft.designation || 'Faculty', profile.institutionName || 'Independent'].filter(Boolean).join(' · ');
  const note = (message?: { ok: boolean; text?: string; message?: string } | null) =>
    message ? <p role="status" className={`sc-text-11 ${message.ok ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>{message.text || message.message}</p> : null;
  const heroPhoto = campus ? 'Upload campus logo' : 'Change profile photo';

  const teaching = teaches && (
    <>
      {showsField('subjects') && (
        <div>
          <div className={`mb-1.5 sc-text-10 ${t.muted}`}>Subjects you teach</div>
          <div className="flex flex-wrap gap-1.5">
            {props.subjectOptions.map((subject) => {
              const on = subjects.includes(subject);
              return (
                <MobileTap key={subject} aria-pressed={on} onClick={() => props.onToggleSubject(subject)} className={`rounded-lg border px-2.5 py-1 sc-text-11 font-medium ${on ? t.accentSoft : `${t.cardSoft} !rounded-lg ${t.muted}`}`}>
                  {subject}
                </MobileTap>
              );
            })}
          </div>
        </div>
      )}
      <div className="grid grid-cols-2 gap-2">
        {showsField('subject') && (
          <MobileField label="Department">
            <MobileSelect value={draft.department || ''} onChange={(e) => onField('department', e.target.value as SubjectName)}>
              <option value="">Not set</option>
              {props.subjectOptions.map((s) => <option key={s} value={s}>{s}</option>)}
            </MobileSelect>
          </MobileField>
        )}
        {showsField('experience') && <MobileField label="Experience"><MobileInput value={draft.experience || ''} placeholder="e.g. 6 years" onChange={(e) => onField('experience', e.target.value)} /></MobileField>}
        {showsField('qualifications') && <MobileField label="Qualifications"><MobileInput value={draft.qualifications || ''} placeholder="e.g. M.Sc Physics" onChange={(e) => onField('qualifications', e.target.value)} /></MobileField>}
        {showsField('availability') && <MobileField label="Office hours"><MobileInput value={draft.availability || ''} placeholder="Mon-Fri, 5-7 PM" onChange={(e) => onField('availability', e.target.value)} /></MobileField>}
      </div>
    </>
  );

  return (
    <div className={`fixed inset-0 z-[70] md:hidden ${campus ? 'bg-[#f2f5f6] dark:bg-[#0c1316]' : tone === 'teacher' ? 'bg-[#f3ede1] dark:bg-[#111714]' : 'bg-[#faf6f0] dark:bg-[#101921]'}`}>
      <AccessibleDialog aria-label="My School-Connect Profile" dismissible={props.dismissible} onClose={props.onClose} className="h-full w-full overflow-y-auto">
        <MobileShell tone={tone} className="!pb-8">
          <MobileTopbarFrame
            tone={tone}
            className="-mx-3.5"
            title={TITLE[tone]}
            onBack={props.onClose}
            backLabel="Close profile"
            menu={null}
            quick={null}
            initials=""
            trailing={id ? (
              <MobileTap onClick={props.onCopyId} aria-label={props.copied ? 'School-Connect ID copied' : 'Copy School-Connect ID'} className={`rounded-full border px-2.5 py-1 font-mono sc-text-10 font-bold ${t.cardSoft} !rounded-full ${t.accent}`}>
                {props.copied ? 'Copied' : id}
              </MobileTap>
            ) : <span />}
          />
          <MobilePillStrip items={TABS[tone].map(([key, label]) => ({ id: key, label, active: tab === key }))} onSelect={(next) => setTab(next as Tab)} />
          {props.savedMessage && !props.dirty && (
            <div role="status" className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-2.5 sc-text-11 text-emerald-700 dark:text-emerald-300">
              {props.savedMessage}
              {props.retrySync && <MobileButton variant="ghost" className="mt-2" onClick={props.retrySync}>Retry cloud sync</MobileButton>}
            </div>
          )}

          {tab === 'profile' && (
            <MobileCard className="space-y-2.5 text-xs">
              <div className="flex items-center gap-3">
                <div className={`grid h-12 w-12 shrink-0 place-items-center overflow-hidden rounded-2xl text-sm font-bold ${t.accentSolid}`}>
                  {photo ? <img src={photo} alt="" className="h-full w-full object-cover" /> : mobileInitials(heading)}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex min-w-0 items-center gap-1.5">
                    <h2 className="truncate text-sm font-bold">{heading}</h2>
                    {campus && institution.listingStatus === 'approved' && <MobileBadge>Live</MobileBadge>}
                  </div>
                  <p className={`truncate sc-text-11 ${t.muted}`}>{line}</p>
                  <label className={`mt-1 inline-flex cursor-pointer items-center gap-1 sc-text-10 font-bold ${t.accent}`}>
                    <Camera size={12} aria-hidden="true" />
                    {props.uploadBusy === (campus ? 'logo' : 'avatar') ? 'Uploading…' : heroPhoto}
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      className="sr-only"
                      disabled={Boolean(props.uploadBusy)}
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (campus) props.onBrandImage('logo', file);
                        else props.onPhoto(file);
                        e.target.value = '';
                      }}
                    />
                  </label>
                  {!campus && draft.avatar && <MobileTap onClick={() => onField('avatar', '')} className={`ml-3 sc-text-10 font-semibold ${t.muted}`}>Remove</MobileTap>}
                </div>
              </div>
              {note(campus ? props.brandMessage : props.photoMessage)}

              {campus && (
                <div className="grid grid-cols-2 gap-2">
                  <div className="col-span-2"><MobileField label="Campus name"><MobileInput value={institution.name} onChange={(e) => onInstitutionField('name', e.target.value)} /></MobileField></div>
                  <MobileField label="Type">
                    <MobileSelect value={institution.type} onChange={(e) => onInstitutionField('type', e.target.value as Institution['type'])}>
                      {props.institutionTypes.map((type) => <option key={type} value={type}>{type}</option>)}
                    </MobileSelect>
                  </MobileField>
                  <MobileField label="Established"><MobileInput type="number" value={institution.establishedYear || ''} onChange={(e) => onInstitutionField('establishedYear', Number(e.target.value) || 0)} /></MobileField>
                  <div className="col-span-2"><MobileField label="Official email"><MobileInput type="email" value={institution.contactEmail || ''} onChange={(e) => onInstitutionField('contactEmail', e.target.value)} /></MobileField></div>
                  <MobileField label="Campus phone"><MobileInput inputMode="tel" value={institution.contactPhone || ''} onChange={(e) => onInstitutionField('contactPhone', e.target.value)} /></MobileField>
                  <MobileField label="City"><MobileInput value={institution.city || ''} onChange={(e) => onInstitutionField('city', e.target.value)} /></MobileField>
                  <div className="col-span-2"><MobileField label="Campus address"><MobileInput value={institution.fullAddress || ''} onChange={(e) => onInstitutionField('fullAddress', e.target.value)} /></MobileField></div>
                  <div className="col-span-2"><MobileField label="About the campus"><MobileTextArea rows={2} value={institution.about || ''} onChange={(e) => onInstitutionField('about', e.target.value)} /></MobileField></div>
                  <label className={`col-span-2 flex cursor-pointer items-center justify-between gap-2 px-3 py-2 ${t.cardSoft}`}>
                    <span className="font-semibold">Banner image <span className={`font-normal ${t.muted}`}>{institution.banner ? '· added' : '· not added'}</span></span>
                    <span className={`sc-text-11 font-bold ${t.accent}`}>{props.uploadBusy === 'banner' ? 'Uploading…' : 'Upload'}</span>
                    <input type="file" accept="image/*" className="sr-only" disabled={Boolean(props.uploadBusy)} onChange={(e) => { props.onBrandImage('banner', e.target.files?.[0]); e.target.value = ''; }} />
                  </label>
                </div>
              )}

              {campus && <div className={`border-t pt-2.5 text-xs font-bold ${t.hairline}`}>Your details</div>}
              <div className="grid grid-cols-2 gap-2">
                <MobileField label="Full name"><MobileInput maxLength={80} value={draft.name || ''} onChange={(e) => onField('name', e.target.value)} /></MobileField>
                <MobileField label="Phone"><MobileInput inputMode="tel" placeholder="+91 98765 43210" value={draft.phone || ''} onBlur={props.onPhoneBlur} onChange={(e) => onField('phone', e.target.value)} /></MobileField>
                {props.phoneError && <p role="alert" className="col-span-2 sc-text-11 text-rose-600 dark:text-rose-400">{props.phoneError}</p>}
                <div className="col-span-2"><MobileField label="Sign-in email"><MobileInput readOnly value={profile.email || 'Not added'} /></MobileField></div>
                {tone === 'parent' && (
                  <MobileField label="Relation">
                    <MobileSelect value={draft.relationship || ''} onChange={(e) => onField('relationship', e.target.value as ParentRelationship)}>
                      <option value="">Not set</option>
                      {props.relationships.map((r) => <option key={r} value={r}>{r}</option>)}
                    </MobileSelect>
                  </MobileField>
                )}
                <MobileField label={campus ? 'Your city' : 'City'}><MobileInput value={draft.city || ''} onChange={(e) => onField('city', e.target.value)} /></MobileField>
                {tone === 'parent' && (
                  <MobileField label="Blood group">
                    <MobileSelect value={draft.bloodGroup || ''} onChange={(e) => onField('bloodGroup', e.target.value)}>
                      <option value="">Not set</option>
                      {props.bloodGroups.map((b) => <option key={b} value={b}>{b}</option>)}
                    </MobileSelect>
                  </MobileField>
                )}
                {campus && (
                  <>
                    <MobileField label="Title on profile">
                      <MobileSelect value={draft.designation || ''} onChange={(e) => onField('designation', e.target.value)}>
                        <option value="">Not set</option>
                        {props.profileTitles.map((title) => <option key={title} value={title}>{title}</option>)}
                      </MobileSelect>
                    </MobileField>
                    <div className="col-span-2">
                      <MobileField label="Your role in this institute">
                        <MobileSelect value={profile.instituteDesignation || 'principal'} onChange={(e) => props.onDesignation(e.target.value as InstituteDesignation)}>
                          {DESIGNATION_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                        </MobileSelect>
                      </MobileField>
                      <p className={`mt-1 sc-text-10 ${t.muted}`}>{DESIGNATION_HINTS[(profile.instituteDesignation || 'principal') as InstituteDesignation] || 'Decides which screens you get. Saved as soon as you pick it.'}</p>
                      {note(props.designationMessage)}
                    </div>
                  </>
                )}
              </div>
              {teaching}
              {showsField('bio') && <MobileField label={tone === 'teacher' ? 'Faculty bio / teaching note' : 'Bio'}><MobileTextArea rows={2} maxLength={300} value={draft.bio || ''} onChange={(e) => onField('bio', e.target.value)} /></MobileField>}
              {props.error && <p role="alert" className="sc-text-11 text-rose-600 dark:text-rose-400">{props.error}</p>}
              <div className="flex items-center gap-2">
                {props.dirty ? <MobileButton variant="ghost" onClick={props.onDiscard}>Discard</MobileButton> : campus && <MobileButton variant="ghost" onClick={() => props.onOpen('institution-public-profile')}>Public Profile</MobileButton>}
                <MobileButton className="flex-1" disabled={!props.dirty || Boolean(props.uploadBusy) || !String(draft.name || '').trim()} onClick={props.onSave}>
                  Save {TITLE[tone]}
                </MobileButton>
              </div>
            </MobileCard>
          )}
          {tab === 'profile' && tone === 'teacher' && (
            <MobileCard className="grid grid-cols-3 gap-2 text-center text-xs">
              <div><div className="text-sm font-bold">{profile.rating ? profile.rating.toFixed(1) : '—'}</div><div className={`sc-text-10 ${t.muted}`}>{profile.totalRatings ? `Rating (${profile.totalRatings})` : 'Rating'}</div></div>
              <div><div className="text-sm font-bold">{props.resources?.uploaded ?? 0}</div><div className={`sc-text-10 ${t.muted}`}>Resources</div></div>
              <div><div className="text-sm font-bold">{props.resources?.downloads ?? 0}</div><div className={`sc-text-10 ${t.muted}`}>Downloads</div></div>
            </MobileCard>
          )}

          {tab === 'children' && (
            <>
              <MobileCard className="space-y-2 text-xs">
                <h2 className="text-sm font-bold">Linked Children ({children.length})</h2>
                {!children.length && <p className={t.muted}>No child linked yet. Send a request with your child&apos;s School-Connect ID.</p>}
                {children.map((code) => (
                  <div key={code} className={`flex items-center justify-between gap-2 p-2.5 ${t.cardSoft}`}>
                    <div className="min-w-0"><div className="truncate font-semibold">{props.childNameFor(code)}</div><div className={`truncate font-mono sc-text-10 ${t.muted}`}>{code}</div></div>
                    <MobileButton className="!px-2.5 !py-1.5 sc-text-10" onClick={() => props.onOpen('parent-reports')}>View report</MobileButton>
                  </div>
                ))}
                {Boolean(profile.sentChildRequests?.length || profile.incomingChildRequests?.length) && (
                  <p className={`sc-text-11 ${t.muted}`}>{profile.sentChildRequests?.length || 0} request(s) sent · {profile.incomingChildRequests?.length || 0} waiting for you</p>
                )}
              </MobileCard>
              <MobileButton variant="ghost" full onClick={() => props.onOpen('parent-link')}>+ Link Another Child</MobileButton>
            </>
          )}

          {tab === 'notifications' && (
            <MobileCard className="space-y-1 text-xs">
              <h2 className="pb-1 text-sm font-bold">{tone === 'teacher' ? 'Faculty notification preferences' : campus ? 'Registrar office alerts' : 'Notification settings'}</h2>
              {(tone === 'parent' ? PARENT_ALERTS : tone === 'teacher' ? TEACHER_ALERTS : tone === 'institution' ? INSTITUTION_ALERTS : []).map(([key, title, sub]) => {
                const on = draft.notificationPrefs?.[key] !== false;
                return (
                  <div key={key} className={`flex items-center justify-between gap-2 border-b py-2 ${t.hairline}`}>
                    <div className="min-w-0"><div className="font-semibold">{title}</div><div className={`sc-text-10 ${t.muted}`}>{sub}</div></div>
                    <MobileTap role="switch" aria-checked={on} aria-label={title} onClick={() => onField('notificationPrefs', { ...draft.notificationPrefs, [key]: !on })} className={`shrink-0 rounded-full border px-3 py-1 sc-text-10 font-bold ${on ? `${t.accentSolid} border-transparent` : `${t.cardSoft} !rounded-full ${t.muted}`}`}>{on ? 'On' : 'Off'}</MobileTap>
                  </div>
                );
              })}
              {PLANNED_ALERTS[tone].map((title) => (
                <div key={title} className={`flex items-center justify-between gap-2 border-b py-2 last:border-0 ${t.hairline}`}>
                  <span className={`font-semibold ${t.muted}`}>{title}</span>
                  <span className={`shrink-0 rounded-full border px-2.5 py-1 sc-text-10 ${t.cardSoft} !rounded-full ${t.muted}`}>Coming soon</span>
                </div>
              ))}
              {(tone === 'parent' || tone === 'teacher' || tone === 'institution') && <MobileButton full className="mt-2" disabled={!props.dirty} onClick={props.onSave}>Save alerts</MobileButton>}
            </MobileCard>
          )}

          {tab === 'appearance' && (
            <MobileCard className="space-y-2.5 text-xs">
              <h2 className="text-sm font-bold">Theme</h2>
              <PhoneThemeCards theme={props.theme} setTheme={props.setTheme} />
            </MobileCard>
          )}

          {tab === 'account' && (
            <div className="sc-mob-account space-y-3 text-xs" data-tone={tone}>
              {props.contactContent}
              {props.securityContent}
              {props.deleteContent}
              <MobileCard className="space-y-2">
                <h2 className="text-sm font-bold">Session</h2>
                {props.onAdminConsole && <MobileButton variant="ghost" full onClick={props.onAdminConsole}><ExternalLink size={14} aria-hidden="true" /> Open Admin Console</MobileButton>}
                {props.onPersona && <MobileButton variant="ghost" full onClick={props.onPersona}>Preview another persona</MobileButton>}
                <MobileButton variant="danger" full onClick={props.onLogout}>Sign Out</MobileButton>
              </MobileCard>
            </div>
          )}
        </MobileShell>
      </AccessibleDialog>
    </div>
  );
}

/** Night / Day cards with a small drawing of each workspace. */
export function PhoneThemeCards({ tone, theme, setTheme }: { tone?: MobileTone; theme: 'light' | 'dark'; setTheme: (theme: 'light' | 'dark') => void }) {
  return (
    <div className="grid grid-cols-2 gap-2.5">
      {([['dark', 'Night Mode', 'Calm dark workspace', Moon], ['light', 'Day Mode', 'Bright high-clarity mode', Sun]] as const).map(([mode, label, sub, Icon]) => (
        <ThemeCard key={mode} tone={tone} on={theme === mode} label={label} sub={sub} icon={<Icon size={14} aria-hidden="true" />} night={mode === 'dark'} onClick={() => setTheme(mode)} />
      ))}
    </div>
  );
}

function ThemeCard({ tone, on, label, sub, icon, night, onClick }: { tone?: MobileTone; on: boolean; label: string; sub: string; icon: React.ReactNode; night: boolean; onClick: () => void }) {
  const t = MOBILE_TONES[useMobileTone(tone)];
  return (
    <MobileTap aria-pressed={on} onClick={onClick} className={`block rounded-2xl border p-3 text-left ${on ? t.accentSoft : `${t.cardSoft} !rounded-2xl`}`}>
      <span className="mb-2 flex items-center justify-between text-xs font-semibold"><span className="flex items-center gap-1.5">{icon} {label}</span>{on && <Check size={14} aria-hidden="true" />}</span>
      <span className="block space-y-1 rounded-lg border p-2" style={night ? { background: '#0f172a', borderColor: '#334155' } : { background: '#ffffff', borderColor: '#e2e8f0' }}>
        <span className="block h-1.5 w-10 rounded" style={{ background: night ? '#64748b' : '#94a3b8' }} />
        <span className="block h-1.5 w-16 rounded" style={{ background: night ? '#334155' : '#e2e8f0' }} />
      </span>
      <span className={`mt-1.5 block sc-text-10 ${t.muted}`}>{sub}</span>
    </MobileTap>
  );
}
