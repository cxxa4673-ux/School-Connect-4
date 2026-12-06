import { TemplateButton } from '../ui/TemplateButton';
import { Button } from '../ui/Button';
import { useIsMobilePortal } from '../layout/studentMobile/useIsMobilePortal';
import React, { useLayoutEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  Bell,
  BookOpen,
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
  onAdvanced: () => void;
  onInstitution: () => void;
  securityContent: React.ReactNode;
  deleteContent: React.ReactNode;
  onHistory: () => void;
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
  onAdvanced,
  onInstitution,
  securityContent,
  deleteContent,
  onHistory,
  onLogout,
  attempts,
}: Props) {
  const [tab, setTab] = useState<Tab>("Profile & Exam Track");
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
  const mobilePortal = useIsMobilePortal();
  if (mobilePortal) {
    /* Phone: the supplied designs (student/mobile/StudentProfileAcademic.tsx +
     * ProfileNotifications.tsx). Same `tab`, `prefs`, `draft`, save and photo
     * handlers as the desktop sheet — only the shell and grouping change. */
    const pill: 'academic' | 'notifications' | 'appearance' =
      tab === 'Notifications' ? 'notifications' : tab === 'Appearance & Theme' ? 'appearance' : 'academic';
    return (
      <div className="fixed inset-0 z-[60] overflow-y-auto bg-smp-canvas" role="dialog" aria-modal="true" aria-label="Profile settings">
        <div className="smp-page">
          <div className="smp-stack flex flex-col">
            <div className="flex items-center gap-2">
              <Button type="button" variant="ghost" className="smp-iconbtn smp-iconbtn--outline" aria-label="Back" onClick={onClose}>
                <ArrowLeft size={15} aria-hidden="true" />
              </Button>
              <div className="min-w-0">
                <h1 className="truncate text-sm font-bold text-smp-ink">
                  {pill === 'notifications' ? 'Profile · Notifications' : pill === 'appearance' ? 'Profile · Appearance & plan' : 'Academic profile'}
                </h1>
                <p className="truncate text-xs text-smp-ink3">
                  {pill === 'notifications' ? 'Study & exam alerts' : pill === 'appearance' ? 'Theme on this device' : draft.name || 'Your details'}
                </p>
              </div>
            </div>

            <div className="smp-tabs" aria-label="Profile sections">
              <Button type="button" variant="ghost" className="smp-tab" aria-pressed={pill === 'academic'} onClick={() => setTab('Profile & Exam Track')}>Academic profile</Button>
              <Button type="button" variant="ghost" className="smp-tab" aria-pressed={pill === 'notifications'} onClick={() => setTab('Notifications')}>Notifications</Button>
              <Button type="button" variant="ghost" className="smp-tab" aria-pressed={pill === 'appearance'} onClick={() => setTab('Appearance & Theme')}>Appearance &amp; plan</Button>
            </div>

            {photoMessage && <p role="status" className="smp-note">{photoMessage}</p>}
            {savedMessage && <p role="status" className="smp-pill smp-pill--emerald self-start">{savedMessage}</p>}

            {pill === 'academic' && (
              <>
                <section className="smp-card smp-card--pad">
                  <div className="flex items-center gap-2.5">
                    {avatarSrc(draft.avatar) ? (
                      <img src={avatarSrc(draft.avatar)} alt="" className="h-12 w-12 rounded-full object-cover" />
                    ) : (
                      <span className="grid h-12 w-12 place-items-center rounded-full bg-smp-brand-tint text-sm font-bold text-smp-brand" aria-hidden="true">
                        {(draft.name || 'S').slice(0, 1).toUpperCase()}
                      </span>
                    )}
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-smp-ink">{draft.name || 'Your profile'}</p>
                      {profile.schoolConnectId && <code className="text-xs text-smp-brand">{profile.schoolConnectId}</code>}
                      <p className="text-xs text-smp-ink3">{ownAttempts.length} tests · {attempted ? `${Math.round((correct / attempted) * 100)}% accuracy` : 'accuracy not available'}</p>
                    </div>
                    <label className="smp-btn smp-btn--outline ml-auto shrink-0 cursor-pointer">
                      {uploadBusy ? 'Uploading…' : 'Photo'}
                      <input type="file" accept="image/*" disabled={uploadBusy} className="sr-only" onChange={(e) => { onPhoto(e.target.files?.[0]); e.target.value = ''; }} />
                    </label>
                  </div>
                  <label className="smp-field mt-2">
                    <span className="smp-label">Full name</span>
                    <input className="smp-input" value={draft.name || ''} maxLength={100} onChange={(e) => onNameChange(e.target.value)} />
                  </label>
                  <label className="smp-field mt-1.5">
                    <span className="smp-label">Current class</span>
                    <select className="smp-select" value={draft.standardClass || ''} onChange={(e) => onClassChange(e.target.value)}>
                      <option value="">Not set</option>
                      {classes.map((c) => <option key={c} value={c}>{c}</option>)}
                    </select>
                  </label>
                  <div className="mt-1.5">
                    <p className="smp-label">Exam prep — optional, pick any</p>
                    {canSelectExam(draft.standardClass) ? (
                      <div className="flex flex-wrap gap-1">
                        {exams.map((exam) => (
                          <Button key={exam} type="button" variant="ghost" className={`smp-pill ${selectedExams.includes(exam) ? 'smp-pill--brand' : 'smp-pill--muted'}`} aria-pressed={selectedExams.includes(exam)} onClick={() => onToggleExam(exam)}>
                            {exam}
                          </Button>
                        ))}
                        <Button type="button" variant="ghost" className={`smp-pill ${!selectedExams.length ? 'smp-pill--brand' : 'smp-pill--muted'}`} aria-pressed={!selectedExams.length} onClick={onClearExams}>
                          School / class only
                        </Button>
                      </div>
                    ) : (
                      <p className="smp-note">Class 1–8 uses the school / board track.</p>
                    )}
                  </div>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    <Button type="button" variant="ghost" className="smp-btn smp-btn--sm text-smp-brand" onClick={onAdvanced}>More details &amp; security →</Button>
                    <Button type="button" variant="ghost" className="smp-btn smp-btn--sm text-smp-brand" onClick={onInstitution}>
                      Institution &amp; invitations{profile.incomingInstitutionInvites?.some(invite => invite.status === 'pending') ? ' · Action needed' : ''} →
                    </Button>
                  </div>
                </section>
                <Button
                  type="button" variant="primary" className="smp-btn smp-btn--primary smp-btn--block"
                  disabled={!dirty || !draft.name.trim() || uploadBusy} onClick={onSave}
                >
                  <Check size={13} aria-hidden="true" /> Save changes
                </Button>
              </>
            )}

            {pill === 'notifications' && (
              <>
                <section className="smp-card smp-card--pad">
                  <p className="smp-eyebrow text-smp-ink3">Study &amp; exam alerts</p>
                  <p className="smp-note">These reminders run on this device while the app is open.</p>
                  <div className="mt-1.5">
                    {ALERTS.map((item) => (
                      <div key={item.key} className="flex items-center justify-between gap-2 border-b border-smp-line2 py-2.5 last:border-0">
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-smp-ink">{item.label}</p>
                          <p className="text-xs text-smp-ink3">{item.description}</p>
                        </div>
                        <Button
                          type="button" variant="ghost" role="switch"
                          aria-label={item.label} aria-checked={prefs[item.key]}
                          className={`smp-switch ${prefs[item.key] ? 'is-on' : ''}`}
                          onClick={() => update({ [item.key]: !prefs[item.key] })}
                        >
                          <span className="smp-switch__thumb" aria-hidden="true" />
                        </Button>
                      </div>
                    ))}
                  </div>
                  <p className="smp-note mt-1">Classroom test alerts are not currently available here.</p>
                </section>

                <section className="smp-card smp-card--pad">
                  <p className="smp-eyebrow text-smp-ink3">Browser notifications</p>
                  <p className={`mt-1 text-xs font-bold ${permission === 'granted' ? 'text-smp-emerald' : permission === 'denied' ? 'text-smp-red' : 'text-smp-ink2'}`}>
                    {permission === 'granted'
                      ? 'Browser notifications enabled'
                      : permission === 'denied'
                        ? 'Blocked in your browser settings'
                        : 'Permission not given yet'}
                  </p>
                  {permission === 'default' && (
                    <Button type="button" variant="secondary" className="smp-btn smp-btn--outline mt-1.5" onClick={() => void notificationService.requestPermission().then(setPermission)}>
                      Enable browser notifications
                    </Button>
                  )}
                  <p className="smp-eyebrow mt-2 text-smp-ink3">Quiet hours</p>
                  <p className="smp-note">Set both times equal to turn quiet hours off.</p>
                  <div className="mt-1 grid grid-cols-2 gap-2">
                    <label className="smp-field">
                      <span className="smp-label">Start</span>
                      <input type="time" className="smp-input" value={prefs.quiet_hours_start} onChange={(e) => e.target.value && update({ quiet_hours_start: e.target.value })} />
                    </label>
                    <label className="smp-field">
                      <span className="smp-label">End</span>
                      <input type="time" className="smp-input" value={prefs.quiet_hours_end} onChange={(e) => e.target.value && update({ quiet_hours_end: e.target.value })} />
                    </label>
                  </div>
                </section>
              </>
            )}

            {pill === 'appearance' && (
              <section className="smp-card smp-card--pad">
                <h2 className="text-xs font-bold text-smp-ink">Theme mode</h2>
                <p className="smp-note">Your choice applies immediately and is saved on this device.</p>
                {/* Phone pills, not the desktop preview tiles: the same `theme`
                    store writes both, so switching here is switching there. */}
                <div className="mt-1.5 grid grid-cols-2 gap-2">
                  {([
                    ['dark', 'Night mode', Moon],
                    ['light', 'Day mode', Sun],
                  ] as const).map(([value, label, Icon]) => (
                    <Button
                      key={value}
                      type="button"
                      variant={theme === value ? 'primary' : 'secondary'}
                      className="smp-btn smp-btn--block justify-center gap-1.5"
                      aria-pressed={theme === value}
                      onClick={() => setTheme(value)}
                    >
                      <Icon size={14} aria-hidden="true" />
                      {label}
                      {theme === value && <Check size={13} aria-hidden="true" />}
                    </Button>
                  ))}
                </div>
              </section>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div ref={root} className="sps-overlay">
      <StudentNavigationFrame sidebarId="profile-navigation-sidebar">
        <main className="sps-workspace">
          <TemplateButton
            type="button"
            className="sps-menu"
            aria-label="Open navigation"
          >
            <Menu size={22} />
          </TemplateButton>
          <div className="sps-content">
            <TemplateButton type="button" className="sps-back" onClick={onClose}>
              <ArrowLeft size={15} /> Back
            </TemplateButton>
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
            <nav className="sps-tabs" aria-label="Profile settings">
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
  );
}
