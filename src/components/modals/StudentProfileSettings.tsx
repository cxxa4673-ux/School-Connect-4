import { TemplateButton } from '../ui/TemplateButton';
import { Button } from '../ui/Button';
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

import { DesktopShell } from '../layout/DesktopShell';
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
  return (<><DesktopShell className="h-full"><div ref={root} className="sps-overlay">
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
