import { TemplateButton } from '../ui/TemplateButton';
import { Button } from '../ui/Button';
import React, { useLayoutEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  Bell,
  BookOpen,
  Camera,
  Check,
  Image as ImageIcon,
  Menu,
  Moon,
  Sun,
  ShieldCheck,
  Target,
} from "lucide-react";
import type { ExamType, TestAttempt, UserProfile } from "../../types";
import { avatarSrc } from "../../lib/avatar";
import { canSelectExam } from "../../lib/trackRules";
import {
  notificationService,
  type NotificationPreferences,
  type SchedulerNotificationType,
} from "../../services/notificationService";
import { StudentNavigationFrame } from "../layout/StudentNavigationFrame";
import { useIsMobileViewport } from "../mobile/useIsMobileViewport";
import { MobileInput, MobileShell, DesktopShell, MobileCard, MobileButton, MobilePillStrip, MobileSelect, MobileField, MobileTap, MobileTextArea, MOBILE_TONES } from "../mobile/MobileLayout";
import { MobileTopbarFrame } from "../mobile/MobileTopbar";
import { PhoneThemeCards } from "./RoleProfilePhone";
import "./StudentProfileSettings.css";

type Tab =
  | "Profile & Exam Track"
  | "Notifications"
  | "Appearance & Theme"
  | "Account";
type Props = {
  profile: UserProfile;
  draft: UserProfile;
  theme: "light" | "dark";
  setTheme: (theme: "light" | "dark") => void;
  classes: string[];
  exams: ExamType[];
  selectedExams: ExamType[];
  onNameChange: (value: string) => void;
  onClassChange: (value: string) => void;
  onToggleExam: (value: ExamType) => void;
  onClearExams: () => void;
  onPhoto: (file: File | undefined) => void;
  uploadBusy: boolean;
  photoMessage?: string;
  dirty: boolean;
  onSave: () => void;
  savedMessage?: string;
  retrySync?: () => void;
  onClose: () => void;
  onField: <K extends keyof UserProfile>(key: K, value: UserProfile[K]) => void;
  onPhoneBlur: () => void;
  phoneError?: string;
  bloodGroups: string[];
  attemptYears: string[];
  onCopyId: () => void;
  copied: boolean;
  contactContent: React.ReactNode;
  campusContent: React.ReactNode;
  onAdvanced: () => void;
  onInstitution: () => void;
  securityContent: React.ReactNode;
  deleteContent: React.ReactNode;
  onHistory: () => void;
  onAdminConsole?: () => void;
  onLogout: () => void;
  attempts: TestAttempt[];
};
const TABS: Tab[] = [
  "Profile & Exam Track",
  "Notifications",
  "Appearance & Theme",
  "Account",
];
const ALERTS: {
  key: SchedulerNotificationType;
  label: string;
  description: string;
}[] = [
  {
    key: "daily_reminder",
    label: "Daily study reminder",
    description: "8 PM, while the app is open",
  },
  {
    key: "streak_warning",
    label: "Streak warning",
    description: "From 9:30 PM; bypasses quiet hours",
  },
  {
    key: "daily_challenge",
    label: "Daily challenge",
    description: "9 AM, while the app is open",
  },
  {
    key: "achievements",
    label: "Achievements & badges",
    description: "When supported by the app",
  },
  {
    key: "study_time",
    label: "Focus timer complete",
    description: "When supported by the app",
  },
];

export function StudentProfileSettings({
  profile,
  draft,
  theme,
  setTheme,
  classes,
  exams,
  selectedExams,
  onNameChange,
  onClassChange,
  onToggleExam,
  onClearExams,
  onPhoto,
  uploadBusy,
  photoMessage,
  dirty,
  onSave,
  savedMessage,
  retrySync,
  onClose,
  onField,
  onPhoneBlur,
  phoneError,
  bloodGroups,
  attemptYears,
  onCopyId,
  copied,
  contactContent,
  campusContent,
  onAdvanced,
  onInstitution,
  securityContent,
  deleteContent,
  onHistory,
  onAdminConsole,
  onLogout,
  attempts,
}: Props) {
  const [tab, setTab] = useState<Tab>("Profile & Exam Track");
  const isMobileViewport = useIsMobileViewport();
  const [phonePage, setPhonePage] = useState<"settings" | "details" | "campus">("settings");
  const [securityOpen, setSecurityOpen] = useState(false);
  const [prefs, setPrefs] = useState<NotificationPreferences>(() =>
    notificationService.getPreferences(),
  );
  const [permission, setPermission] = useState<NotificationPermission>(() =>
    notificationService.permission(),
  );
  const root = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const element = root.current;
    if (!element?.parentElement) return;
    const opener = document.activeElement as HTMLElement | null;
    const siblings = Array.from(element.parentElement.children).filter(
      (item): item is HTMLElement =>
        item instanceof HTMLElement && item !== element,
    );
    const old = siblings.map((item) => item.inert);
    siblings.forEach((item) => {
      item.inert = true;
    });
    element.querySelector<HTMLElement>("h1")?.focus({ preventScroll: true });
    return () => {
      siblings.forEach((item, index) => {
        item.inert = old[index];
      });
      if (opener?.isConnected) opener.focus({ preventScroll: true });
    };
  }, []);
  const update = (patch: Partial<NotificationPreferences>) =>
    setPrefs(notificationService.updatePreferences(patch));
  const ownAttempts = attempts.filter(
    (a) => a.userId === profile.id && !a.isSample,
  );
  const attempted = ownAttempts.reduce(
    (n, a) => n + (a.attemptedQuestions || 0),
    0,
  );
  const correct = ownAttempts.reduce((n, a) => n + (a.correctAnswers || 0), 0);
  const modes = (
    <div className="sps-modes">
      {(
        [
          ["dark", "Night Mode", Moon],
          ["light", "Day Mode", Sun],
        ] as const
      ).map(([value, label, Icon]) => (
        <TemplateButton
          key={value}
          type="button"
          aria-pressed={theme === value}
          className={`sps-mode sps-mode-${value}`}
          onClick={() => setTheme(value)}
        >
          <span>
            <Icon size={18} />
            {label}
            {theme === value && <Check size={16} />}
          </span>
          <div className="sps-mode-preview">
            <Icon size={22} />
            <i>
              <b />
              <b />
            </i>
          </div>
          <small>
            {value === "dark"
              ? "A calm dark workspace"
              : "A bright, high-clarity workspace"}
          </small>
        </TemplateButton>
      ))}
    </div>
  );
  const alertRows = (items: typeof ALERTS) =>
    items.map((item) => (
      <div className="sps-alert" key={item.key}>
        <span className="sps-alert-icon">
          <Bell size={18} />
        </span>
        <span>
          <strong>{item.label}</strong>
          <small>{item.description}</small>
        </span>
        <TemplateButton
          type="button"
          role="switch"
          aria-label={item.label}
          aria-checked={prefs[item.key]}
          className="sps-switch"
          onClick={() => update({ [item.key]: !prefs[item.key] })}
        >
          <span className="sps-switch-text" aria-hidden="true">{prefs[item.key] ? "On" : "Off"}</span>
          <span className="sps-switch-thumb" aria-hidden="true" />
        </TemplateButton>
      </div>
    ));
  const tone = MOBILE_TONES.student;
  const nameMissing = !(draft.name || "").trim();
  const saveButton = (
    <MobileButton className="flex-1" disabled={!dirty || nameMissing || uploadBusy} onClick={onSave}>Save Profile Changes</MobileButton>
  );
  const backToSettings = (label: string) => (
    <div className="flex items-center justify-between gap-2">
      <MobileTap onClick={() => setPhonePage("settings")} className={`inline-flex items-center gap-1.5 text-xs font-semibold ${tone.accent}`}><ArrowLeft size={14} aria-hidden="true" /> Back to Settings</MobileTap>
      <span className={`sc-text-10 ${tone.muted}`}>{label}</span>
    </div>
  );
  return (<>{isMobileViewport && <div role="dialog" aria-modal="true" aria-label="Profile and settings" className="fixed inset-0 z-[70] overflow-y-auto bg-[#f8fafc] md:hidden dark:bg-[#020617]">
    <MobileShell tone="student" className="!pb-8">
      <MobileTopbarFrame tone="student" className="-mx-3.5" title="Profile & Settings" onBack={onClose} backLabel="Close profile" menu={null} quick={null} initials="" trailing={profile.schoolConnectId ? (
        <MobileTap onClick={onCopyId} aria-label={copied ? "School-Connect ID copied" : "Copy School-Connect ID"} className={`rounded-full border px-2.5 py-1 font-mono sc-text-10 font-bold ${tone.cardSoft} !rounded-full ${tone.accent}`}>{copied ? "Copied" : profile.schoolConnectId}</MobileTap>
      ) : <span />} />
      <section className="sc-mob-idcard flex items-center gap-3 rounded-2xl border border-slate-200 p-3.5 dark:border-slate-700">
        <label className="relative grid h-14 w-14 shrink-0 cursor-pointer place-items-center rounded-2xl text-lg font-bold">
          <span className="sc-mob-idcard-photo grid h-full w-full place-items-center overflow-hidden rounded-2xl">
            {avatarSrc(draft.avatar) ? <img src={avatarSrc(draft.avatar)} alt="" className="h-full w-full object-cover" /> : (draft.name || "S").slice(0, 1).toUpperCase()}
          </span>
          <span className="sc-mob-idcard-cam absolute -bottom-1 -right-1 grid h-6 w-6 place-items-center rounded-full"><Camera size={12} aria-hidden="true" /></span>
          <input type="file" accept="image/png,image/jpeg,image/webp" aria-label={uploadBusy ? "Uploading photo" : "Change photo"} className="sr-only" disabled={uploadBusy} onChange={(e) => { onPhoto(e.target.files?.[0]); e.target.value = ""; }} />
        </label>
        <div className="min-w-0 flex-1">
          <div className="flex min-w-0 items-center gap-1.5">
            <h1 className="truncate text-sm font-extrabold">{draft.name || "Your profile"}</h1>
            <span className="sc-mob-idcard-role shrink-0 rounded-full px-2 py-0.5 sc-text-10 font-bold">Student</span>
          </div>
          <p className="mt-0.5 truncate sc-text-11 sc-mob-idcard-sub">{[draft.standardClass, selectedExams[0], profile.institutionName].filter(Boolean).join(" · ") || "Class not set"}</p>
          <div className="mt-1.5 flex flex-wrap gap-1.5 sc-text-10 font-bold">
            <span className="sc-mob-idcard-tests rounded-full px-2 py-0.5">{ownAttempts.length} tests taken</span>
            <span className="sc-mob-idcard-acc rounded-full px-2 py-0.5">{attempted ? `${Math.round((correct / attempted) * 100)}% accuracy` : "No accuracy yet"}</span>
          </div>
        </div>
      </section>
      {photoMessage && <p role="status" className={`sc-text-11 ${tone.muted}`}>{photoMessage}</p>}
      {savedMessage && !dirty && <div role="status" className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-2.5 sc-text-11 text-emerald-600 dark:text-emerald-400">{savedMessage}</div>}
      {retrySync && <MobileButton variant="danger" full onClick={retrySync}>Not saved to the server. Retry</MobileButton>}
      {phonePage === "settings" && <MobilePillStrip items={TABS.map(t=>({id:t,label:t,active:tab===t}))} onSelect={id=>setTab(id as Tab)} />}

      {phonePage === "settings" && tab === "Profile & Exam Track" && <><MobileCard className="space-y-2.5">
        <h2 className="text-sm font-bold">Academic Profile</h2>
        <MobileField label="Full name"><MobileInput maxLength={100} value={draft.name || ""} onChange={e=>onNameChange(e.target.value)} /></MobileField>
        {nameMissing && <p role="alert" className="sc-text-11 text-rose-600 dark:text-rose-400">Please enter your name before saving.</p>}
        <MobileField label="Sign-in email"><MobileInput readOnly value={profile.email || "Not added"} className={tone.muted} /></MobileField>
        <MobileField label="Current class">
          <MobileSelect value={draft.standardClass || ""} onChange={e=>onClassChange(e.target.value)}>{!classes.includes(draft.standardClass || "") && <option value={draft.standardClass || ""}>{draft.standardClass || "Select class"}</option>}{classes.map(name=><option key={name} value={name}>{name}</option>)}</MobileSelect>
        </MobileField>
        <div>
          <div className={`mb-1.5 sc-text-10 ${tone.muted}`}>Exam prep (optional, pick any)</div>
          {canSelectExam(draft.standardClass) ? <div className="flex flex-wrap gap-1.5">
            {exams.map(exam=>(
              <MobileTap key={exam} aria-pressed={selectedExams.includes(exam)} onClick={()=>onToggleExam(exam)} className={`rounded-lg border px-2.5 py-1 sc-text-11 font-medium ${selectedExams.includes(exam) ? tone.accentSoft : `${tone.cardSoft} !rounded-lg ${tone.muted}`}`}>{exam}</MobileTap>
            ))}
            {selectedExams.length>0 && <MobileTap onClick={onClearExams} className={`px-2 py-1 sc-text-11 font-semibold ${tone.accent}`}>Clear</MobileTap>}
          </div> : <p className={`sc-text-11 ${tone.muted}`}>Exam tracks open from Class 9.</p>}
        </div>
        <div className="flex">{saveButton}</div>
        <div className={`flex flex-wrap gap-x-4 gap-y-2 border-t pt-2.5 text-xs font-semibold ${tone.hairline} ${tone.accent}`}>
          <MobileTap onClick={()=>setPhonePage("details")}>More profile details →</MobileTap>
          <MobileTap onClick={()=>setPhonePage("campus")}>Institution &amp; invitations →</MobileTap>
        </div>
      </MobileCard>
      <MobileCard className="space-y-2.5"><h2 className="text-sm font-bold">Appearance &amp; Theme</h2><PhoneThemeCards theme={theme} setTheme={setTheme} /></MobileCard></>}

      {phonePage === "details" && <>{backToSettings("Extended details")}<MobileCard className="space-y-2.5">
        <h2 className="text-sm font-bold">Personal &amp; Attempt Details</h2>
        <div className="grid grid-cols-2 gap-2">
          <MobileField label="Phone"><MobileInput inputMode="tel" placeholder="+91 98765 43210" value={draft.phone || ""} onBlur={onPhoneBlur} onChange={e=>onField("phone", e.target.value)} /></MobileField>
          <MobileField label="City"><MobileInput value={draft.city || ""} onChange={e=>onField("city", e.target.value)} /></MobileField>
          {phoneError && <p role="alert" className="col-span-2 sc-text-11 text-rose-600 dark:text-rose-400">{phoneError}</p>}
          <MobileField label="Blood group"><MobileSelect value={draft.bloodGroup || ""} onChange={e=>onField("bloodGroup", e.target.value)}><option value="">Not set</option>{bloodGroups.map(b=><option key={b} value={b}>{b}</option>)}</MobileSelect></MobileField>
          <MobileField label="Attempt year"><MobileSelect value={draft.attemptYear || ""} onChange={e=>onField("attemptYear", e.target.value)}><option value="">Not set</option>{draft.attemptYear && !attemptYears.includes(draft.attemptYear) && <option value={draft.attemptYear}>{draft.attemptYear}</option>}{attemptYears.map(y=><option key={y} value={y}>{y}</option>)}</MobileSelect></MobileField>
        </div>
        <div>
          <div className={`mb-1.5 sc-text-10 ${tone.muted}`}>Attempt status (optional)</div>
          <div className="grid grid-cols-3 gap-1.5">{["First attempt", "Repeat attempt", "Dropper"].map(status=>(
            <MobileTap key={status} aria-pressed={draft.attemptStatus === status} onClick={()=>onField("attemptStatus", draft.attemptStatus === status ? "" : status)} className={`rounded-xl border py-1.5 sc-text-11 font-semibold ${draft.attemptStatus === status ? tone.accentSoft : `${tone.cardSoft} ${tone.muted}`}`}>{status}</MobileTap>
          ))}</div>
        </div>
        <MobileField label="Bio / study motto"><MobileTextArea rows={2} maxLength={300} value={draft.bio || ""} onChange={e=>onField("bio", e.target.value)} /></MobileField>
        <div className="flex">{saveButton}</div>
      </MobileCard></>}

      {phonePage === "campus" && <>{backToSettings("Institution & Invitations")}<div className="sc-mob-account space-y-3 text-xs">{campusContent}</div></>}

      {phonePage === "settings" && tab === "Notifications" && <>
        <MobileCard className="text-xs">
          <h2 className="text-sm font-bold">Study &amp; Exam Alerts</h2>
          <p className={`mt-0.5 sc-text-10 ${tone.muted}`}>Saved on this device. They run while the app is open.</p>
          {ALERTS.map(item=>(
            <div key={item.key} className={`flex items-center justify-between gap-2 border-b py-2 last:border-0 ${tone.hairline}`}>
              <div className="min-w-0"><div className="font-semibold">{item.label}</div><div className={`sc-text-10 ${tone.muted}`}>{item.description}</div></div>
              <MobileTap role="switch" aria-label={item.label} aria-checked={Boolean(prefs[item.key])} onClick={()=>update({ [item.key]: !prefs[item.key] })} className={`shrink-0 rounded-full border px-3 py-1 sc-text-10 font-bold ${prefs[item.key] ? `${tone.accentSolid} border-transparent` : `${tone.cardSoft} !rounded-full ${tone.muted}`}`}>{prefs[item.key] ? "On" : "Off"}</MobileTap>
            </div>
          ))}
        </MobileCard>
        <MobileCard className="space-y-2 text-xs">
          <h2 className="text-sm font-bold">Browser Notifications</h2>
          {permission === "default" ? <MobileButton onClick={()=>void notificationService.requestPermission().then(setPermission)}>Enable browser notifications</MobileButton> : <p className={tone.muted}>{permission === "granted" ? "Browser notifications are on." : "Blocked or unavailable. Check your browser settings."}</p>}
        </MobileCard>
        <MobileCard className="space-y-2">
          <h2 className="text-sm font-bold">Quiet Hours</h2>
          <div className="grid grid-cols-2 gap-2">
            <MobileField label="Start"><MobileInput type="time" value={prefs.quiet_hours_start} onChange={e=>e.target.value && update({ quiet_hours_start: e.target.value })} /></MobileField>
            <MobileField label="End"><MobileInput type="time" value={prefs.quiet_hours_end} onChange={e=>e.target.value && update({ quiet_hours_end: e.target.value })} /></MobileField>
          </div>
          <p className={`sc-text-10 ${tone.muted}`}>Set both times equal to turn quiet hours off.</p>
        </MobileCard>
      </>}

      {phonePage === "settings" && tab === "Appearance & Theme" && <MobileCard className="space-y-2.5">
        <h2 className="text-sm font-bold">Theme Mode</h2>
        <p className={`sc-text-11 ${tone.muted}`}>Your choice applies immediately and is saved on this device.</p>
        <PhoneThemeCards theme={theme} setTheme={setTheme} />
      </MobileCard>}

      {phonePage === "settings" && tab === "Account" && <div className="sc-mob-account space-y-3 text-xs">
        <MobileCard className="space-y-2">
          <h2 className="text-sm font-bold">Test history export</h2>
          <p className={tone.muted}>Export your available test history as CSV from My Tests History.</p>
          <MobileButton onClick={onHistory}>Go to Test History</MobileButton>
        </MobileCard>
        {contactContent}
        {securityContent}
        {deleteContent}
        <MobileCard className="space-y-2">
          <h2 className="text-sm font-bold">Session</h2>
          {onAdminConsole && <MobileButton variant="ghost" full onClick={onAdminConsole}>Admin console</MobileButton>}
          <MobileButton variant="danger" full onClick={onLogout}>Sign Out</MobileButton>
        </MobileCard>
      </div>}
    </MobileShell></div>}<DesktopShell className="h-full"><div ref={root} className="sps-overlay">
      <StudentNavigationFrame sidebarId="profile-navigation-sidebar">
        <main className="sps-workspace sc-mob-sps-sheet">
          <div className="sc-mob-sps-sticky-top">
            <TemplateButton
              type="button"
              className="sps-menu"
              aria-label="Open navigation"
            >
              <Menu size={22} />
            </TemplateButton>
            <TemplateButton type="button" className="sps-back" onClick={onClose}>
              <ArrowLeft size={15} /> Back
            </TemplateButton>
          </div>
          <div className="sps-content">
            <header className="sps-hero">
              <div className="sps-person">
                {avatarSrc(draft.avatar) ? (
                  <img src={avatarSrc(draft.avatar)} alt="" />
                ) : (
                  <span className="sps-avatar-fallback" aria-hidden="true">
                    {(draft.name || "S").slice(0, 1).toUpperCase()}
                  </span>
                )}
                <div>
                  <div className="sps-name">
                    <h1 tabIndex={-1}>{draft.name || "Your profile"}</h1>
                    <span>Student</span>
                  </div>
                  {profile.schoolConnectId && (
                    <code>{profile.schoolConnectId}</code>
                  )}
                  <div className="sps-badges">
                    <span>
                      <BookOpen size={14} /> {ownAttempts.length} tests taken
                    </span>
                    <span>
                      <Target size={14} />{" "}
                      {attempted
                        ? `${Math.round((correct / attempted) * 100)}% accuracy`
                        : "Accuracy not available"}
                    </span>
                  </div>
                </div>
              </div>
              <div className="sps-hero-actions">
                <label className="sps-secondary sps-upload">
                  <ImageIcon size={16} />
                  {uploadBusy ? "Uploading…" : "Edit Photo"}
                  <input
                    type="file"
                    accept="image/*"
                    disabled={uploadBusy}
                    onChange={(e) => {
                      onPhoto(e.target.files?.[0]);
                      e.target.value = "";
                    }}
                  />
                </label>
                <TemplateButton
                  type="button"
                  className="sps-primary"
                  disabled={!dirty || !draft.name.trim() || uploadBusy}
                  onClick={onSave}
                >
                  <Check size={16} /> Save Changes
                </TemplateButton>
              </div>
            </header>
            {photoMessage && (
              <p className="sps-feedback" role="status">
                {photoMessage}
              </p>
            )}
            {savedMessage && (
              <div className="sps-feedback" role="status">
                {savedMessage}
                {retrySync && (
                  <TemplateButton
                    type="button"
                    className="sps-link"
                    onClick={retrySync}
                  >
                    Retry cloud sync
                  </TemplateButton>
                )}
              </div>
            )}
            {dirty && !draft.name.trim() && (
              <p className="sps-error" role="status">
                Please enter your name before saving.
              </p>
            )}
            <nav className="sps-tabs no-scrollbar sc-mob-sps-tabs" aria-label="Profile settings">
              {TABS.map((t) => (
                <TemplateButton
                  type="button"
                  key={t}
                  aria-current={tab === t ? "page" : undefined}
                  onClick={() => setTab(t)}
                >
                  {t}
                </TemplateButton>
              ))}
            </nav>
            {tab === "Profile & Exam Track" && (
              <div className="sps-grid">
                <section>
                  <h2>Academic Profile</h2>
                  <div className="sps-card">
                    <label className="sps-field">
                      Full Name
                      <input
                        value={draft.name || ""}
                        maxLength={100}
                        onChange={(e) => onNameChange(e.target.value)}
                      />
                    </label>
                    <label className="sps-field">
                      Email
                      <input
                        value={profile.email || "Not added"}
                        readOnly
                        aria-describedby="sps-email-help"
                      />
                    </label>
                    <p id="sps-email-help" className="sps-help">
                      Contact details can be managed in account security.
                    </p>
                    <label className="sps-field">
                      Current Class
                      <select
                        value={draft.standardClass || ""}
                        onChange={(e) => onClassChange(e.target.value)}
                      >
                        <option value="">Not set</option>
                        {classes.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    </label>
                    <div className="sps-field">
                      <span>Exam prep — optional, pick any</span>
                      {canSelectExam(draft.standardClass) ? (
                        <div className="sps-exams">
                          {exams.map((exam) => (
                            <TemplateButton
                              type="button"
                              key={exam}
                              aria-pressed={selectedExams.includes(exam)}
                              onClick={() => onToggleExam(exam)}
                            >
                              {exam}
                            </TemplateButton>
                          ))}
                          <TemplateButton
                            type="button"
                            aria-pressed={!selectedExams.length}
                            onClick={onClearExams}
                          >
                            School / class only
                          </TemplateButton>
                        </div>
                      ) : (
                        <p className="sps-help">
                          Class 1–8 uses the school / board track.
                        </p>
                      )}
                    </div>
                    <TemplateButton
                      type="button"
                      className="sps-link"
                      onClick={onAdvanced}
                    >
                      More profile details &amp; security →
                    </TemplateButton>
                    <TemplateButton type="button" className="sps-link" onClick={onInstitution}>
                      Institution &amp; invitations{profile.incomingInstitutionInvites?.some(invite => invite.status === 'pending') ? ' · Action needed' : ''} →
                    </TemplateButton>
                  </div>
                </section>
                <div className="sps-column">
                  <section>
                    <h2>Appearance &amp; Theme</h2>
                    <div className="sps-card">{modes}</div>
                  </section>
                  <section>
                    <h2>Notification Preferences</h2>
                    <div className="sps-card">
                      {alertRows(ALERTS.slice(0, 3))}
                      <TemplateButton
                        type="button"
                        className="sps-link"
                        onClick={() => setTab("Notifications")}
                      >
                        All notification settings →
                      </TemplateButton>
                    </div>
                  </section>
                </div>
              </div>
            )}
            {tab === "Notifications" && (
              <div className="sps-grid">
                <section className="sps-card">
                  <h2>Study &amp; Exam Alerts</h2>
                  <p className="sps-help">
                    These reminders use this browser and are stored on this
                    device. Scheduled reminders run while the app is open.
                  </p>
                  {alertRows(ALERTS)}
                  <p className="sps-help">
                    Classroom test alerts are not currently available here.
                  </p>
                </section>
                <div className="sps-column">
                  <section className="sps-card">
                    <h2>Browser Notifications</h2>
                    <p className="sps-help">
                      {permission === "granted"
                        ? "Browser notifications enabled."
                        : permission === "denied"
                          ? "Browser notifications are blocked or unavailable. Check your browser settings."
                          : "Browser permission is needed for system notifications."}
                    </p>
                    {permission === "default" && (
                      <TemplateButton
                        type="button"
                        className="sps-primary"
                        onClick={() =>
                          void notificationService
                            .requestPermission()
                            .then(setPermission)
                        }
                      >
                        Enable browser notifications
                      </TemplateButton>
                    )}
                  </section>
                  <section className="sps-card">
                    <h2>Quiet Hours</h2>
                    <p className="sps-help">
                      Set both times equal to turn quiet hours off. Streak
                      warnings and some important alerts can bypass quiet hours.
                    </p>
                    <div className="sps-times">
                      <label>
                        Start
                        <input
                          type="time"
                          value={prefs.quiet_hours_start}
                          onChange={(e) =>
                            e.target.value &&
                            update({ quiet_hours_start: e.target.value })
                          }
                        />
                      </label>
                      <label>
                        End
                        <input
                          type="time"
                          value={prefs.quiet_hours_end}
                          onChange={(e) =>
                            e.target.value &&
                            update({ quiet_hours_end: e.target.value })
                          }
                        />
                      </label>
                    </div>
                  </section>
                </div>
              </div>
            )}
            {tab === "Appearance & Theme" && (
              <section className="sps-card">
                <h2>Theme Mode</h2>
                <p className="sps-help">
                  Your choice applies immediately and is saved on this device.
                </p>
                {modes}
              </section>
            )}
            {tab === "Account" && (
              <div className="sps-grid">
                <div className="sps-column">
                  <section className="sps-card">
                    <h2>Account details</h2>
                    <div className="sps-account-row">
                      <span>Email</span>
                      <strong>{profile.email || "Not added"}</strong>
                    </div>
                    <div className="sps-account-row">
                      <span>Phone</span>
                      <strong>{profile.phone || "Not added"}</strong>
                    </div>
                    <p className="sps-help">
                      Change your password here. Contact verification is available in more profile details.
                    </p>
                    <TemplateButton
                      type="button"
                      className="sps-secondary"
                      aria-expanded={securityOpen}
                      aria-controls="sps-account-security"
                      onClick={() => setSecurityOpen(!securityOpen)}
                    >
                      <ShieldCheck size={16} /> {securityOpen ? "Close account security" : "Open account security"}
                    </TemplateButton>
                    {securityOpen && <div id="sps-account-security" className="sps-secure-flow">{securityContent}</div>}
                    <TemplateButton type="button" className="sps-link sps-contact-link" onClick={onAdvanced}>More profile details &amp; contact verification →</TemplateButton>
                  </section>
                  {onAdminConsole && (
                    <section className="sps-card">
                      <h2>Platform Admin</h2>
                      <p className="sps-help">
                        Access platform-wide analytics, content moderation, and governance tools.
                      </p>
                      <Button variant="secondary" size="sm" type="button" onClick={onAdminConsole}>
                        <ShieldCheck size={16} /> Open Admin Console
                      </Button>
                    </section>
                  )}
                  <section className="sps-card">
                    <h2>Sessions</h2>
                    <p className="sps-help">
                      Other device sessions are not available here.
                    </p>
                  </section>
                </div>
                <div className="sps-column">
                  <section className="sps-card">
                    <h2>Test history export</h2>
                    <p className="sps-help">
                      Export your available test history as CSV from My Tests
                      History.
                    </p>
                    <TemplateButton
                      type="button"
                      className="sps-primary"
                      onClick={onHistory}
                    >
                      Go to Test History
                    </TemplateButton>
                  </section>
                  <section className="sps-card sps-danger">
                    <h2>Session &amp; Account</h2>
                    <p className="sps-help">
                      Sign out of this account on this device.
                    </p>
                    <TemplateButton
                      type="button"
                      className="sps-secondary"
                      onClick={onLogout}
                    >
                      Sign Out
                    </TemplateButton>
                  </section>
                  <section className="sps-card sps-delete-card" aria-label="Delete account">
                    <h2>Delete account</h2>
                    <p className="sps-help">Permanently delete your account after verifying your identity. This cannot be undone.</p>
                    <div className="sps-secure-flow">{deleteContent}</div>
                  </section>
                </div>
              </div>
            )}
          </div>
        </main>
      </StudentNavigationFrame>
    </div>
  </DesktopShell></>);
}
