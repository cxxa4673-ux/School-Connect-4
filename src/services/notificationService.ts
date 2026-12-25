/**
 * Notification service (local / browser-first).
 *
 * Engaging reminders WITHOUT a push backend: it uses the browser Notification
 * API for visible alerts and a lightweight on-page toast queue, driven by a
 * periodic scheduler that checks:
 *   - daily study reminder (20:00)
 *   - streak warning (22:00 if no activity that day)
 *   - daily challenge ready (09:00)
 *   - instant events (achievement, new test, timer done)
 *
 * Preferences (per-type toggles + quiet hours) are persisted to localStorage so
 * the feature fully works offline / in demo mode; Supabase sync can be layered
 * on later without changing this API.
 */

export type NotificationType =
  | 'daily_reminder'
  | 'streak_warning'
  | 'new_test'
  | 'achievements'
  | 'daily_challenge'
  | 'study_time'
  // Parent-mirror events (H8): gated by the parent's own profile
  // `notificationPrefs` (testScore/linkUpdates/doubtRaised), not the global
  // scheduler prefs above — `show()` only applies quiet-hours + transport.
  | 'test_score'
  | 'link_update'
  | 'child_doubt'
  | 'attendance_low'
  | 'teacher_alert'
  | 'institution_alert'
  | 'platform_announcement';

/**
 * Scheduler-owned types: the ones with on/off switches in the global
 * `NotificationPreferences` (and the settings UI). Parent-mirror types are
 * deliberately excluded — they are governed per-account by profile prefs.
 */
export type SchedulerNotificationType = Exclude<NotificationType, 'test_score' | 'link_update' | 'child_doubt' | 'attendance_low' | 'teacher_alert' | 'institution_alert' | 'platform_announcement'>;

export interface NotificationPreferences {
  daily_reminder: boolean;
  streak_warning: boolean;
  new_test: boolean;
  achievements: boolean;
  daily_challenge: boolean;
  study_time: boolean;
  quiet_hours_start: string; // "22:00"
  quiet_hours_end: string; // "08:00"
}

const PREFS_KEY = 'sc_notification_prefs';
const FIRED_KEY = 'sc_notifications_fired';

/**
 * QA-STU-10 (2026-09-14 student sweep): both keys above were device-global
 * while every other piece of account state is per-user (`sc_forumThreads_<id>`,
 * `sc_bookmarks_<id>`, …), so on a shared lab machine one student's muting —
 * "achievements off, quiet hours 21:00-08:00" — silently applied to whoever
 * signed in next, and the "already notified today" map was shared too (a
 * notification A dismissed was never shown to B).
 *
 * AppContext calls `setNotificationScope(userId)` whenever the signed-in
 * profile changes. With no scope set (before login, and in tests) the legacy
 * unscoped keys are used, so nothing about the demo experience changes.
 */
let prefsScope = '';
export function setNotificationScope(userId?: string | null): void {
  prefsScope = userId ? String(userId).replace(/[^\w-]/g, '').slice(0, 120) : '';
}
function scopedKey(base: string): string {
  return prefsScope ? `${base}_${prefsScope}` : base;
}
/**
 * Read the scoped bucket, falling back to the legacy device-wide one once.
 * `markFired`/`firedStore` (the "already notified today" map) go through the
 * same helper, so a second student is not silenced by the first one's reads.
 */
function readLegacyAware(base: string): string | null {
  try {
    const own = localStorage.getItem(scopedKey(base));
    if (own) return own;
    return prefsScope ? localStorage.getItem(base) : null;
  } catch {
    return null;
  }
}

export const DEFAULT_PREFS: NotificationPreferences = {
  daily_reminder: true,
  streak_warning: true,
  new_test: true,
  achievements: true,
  daily_challenge: true,
  study_time: true,
  quiet_hours_start: '22:00',
  quiet_hours_end: '08:00',
};

/** In-memory toast subscribers (on-page notifications even without permission). */
type ToastListener = (toast: { title: string; body: string; tag: string }) => void;
const toastListeners = new Set<ToastListener>();

function firedStore(): Record<string, boolean> {
  try {
    return JSON.parse(readLegacyAware(FIRED_KEY) || '{}');
  } catch {
    return {};
  }
}
/**
 * The stamp this process considers "today" (local wall clock, the same clock the
 * reminder windows use).
 */
function localDayStamp(at: Date = new Date()): string {
  return `${at.getFullYear()}-${String(at.getMonth() + 1).padStart(2, '0')}-${String(at.getDate()).padStart(2, '0')}`;
}

/**
 * Mark one alert as fired for today.
 *
 * The store used to keep every day's key forever — one entry per type per day,
 * re-serialised on every write, so after a year a student carried ~1000 dead
 * keys and every `runScheduledChecks()` tick rewrote the whole blob. Only the
 * current day's stamps are kept now.
 */
function markFired(key: string, stamp: string = localDayStamp()) {
  try {
    const store: Record<string, boolean> = {};
    for (const past of Object.keys(firedStore())) {
      // Keys are `<type>-<YYYY-MM-DD>`; anything not stamped today is dead.
      if (past.endsWith(stamp)) store[past] = true;
    }
    store[key] = true;
    localStorage.setItem(scopedKey(FIRED_KEY), JSON.stringify(store));
  } catch {
    /* ignore */
  }
}

export const notificationService = {
  permission(): NotificationPermission {
    if (typeof Notification === 'undefined') return 'denied';
    return Notification.permission;
  },

  /** Request browser permission (resolves to the resulting permission). */
  async requestPermission(): Promise<NotificationPermission> {
    if (typeof Notification === 'undefined') return 'denied';
    if (Notification.permission === 'granted') return 'granted';
    if (Notification.permission === 'denied') return 'denied';
    try {
      return await Notification.requestPermission();
    } catch {
      return Notification.permission;
    }
  },

  getPreferences(): NotificationPreferences {
    try {
      const raw = readLegacyAware(PREFS_KEY);
      if (raw) return { ...DEFAULT_PREFS, ...JSON.parse(raw) };
    } catch {
      /* ignore */
    }
    return { ...DEFAULT_PREFS };
  },

  updatePreferences(patch: Partial<NotificationPreferences>): NotificationPreferences {
    const next = { ...this.getPreferences(), ...patch };
    try {
      localStorage.setItem(scopedKey(PREFS_KEY), JSON.stringify(next));
    } catch {
      /* ignore */
    }
    return next;
  },

  /** Is the current local time within the quiet-hours window? */
  isQuietHours(prefsArg?: NotificationPreferences): boolean {
    const prefs = prefsArg || this.getPreferences();
    const now = new Date();
    const cur = now.getHours() * 60 + now.getMinutes();
    const [sh, sm] = String(prefs.quiet_hours_start || '').split(':').map(Number);
    const [eh, em] = String(prefs.quiet_hours_end || '').split(':').map(Number);
    const start0 = sh * 60 + sm;
    const end0 = eh * 60 + em;
    if (!Number.isFinite(start0) || !Number.isFinite(end0)) return false;
    const start = start0;
    const end = end0;
    // start === end is how a user says "no quiet hours" (e.g. 00:00–00:00);
    // treating it as a window made exactly one minute of the day silent.
    if (start === end) return false;
    if (start > end) return cur >= start || cur <= end; // overnight
    return cur >= start && cur <= end;
  },

  /** Subscribe to on-page toast notifications. Returns an unsubscribe fn. */
  onToast(fn: ToastListener): () => void {
    toastListeners.add(fn);
    return () => toastListeners.delete(fn);
  },

  /**
   * Show a notification. Always queues an on-page toast; also fires a browser
   * Notification when permitted and not during quiet hours.
   */
  show(
    type: NotificationType,
    title: string,
    options?: { body?: string; tag?: string; force?: boolean; url?: string }
  ): void {
    const prefs = this.getPreferences();
    const body = options?.body || '';
    const tag = options?.tag || type;

    // On-page toast always (respects quiet hours unless forced).
    if (options?.force || !this.isQuietHours(prefs)) {
      toastListeners.forEach((fn) => fn({ title, body, tag }));
    }

    // Browser notification (skipped in quiet hours unless forced).
    if (
      typeof Notification !== 'undefined' &&
      Notification.permission === 'granted' &&
      (options?.force || !this.isQuietHours(prefs))
    ) {
      try {
        const notif = new Notification(title, {
          body,
          tag,
          icon: '/icons/icon-192.png',
          badge: '/icons/badge-96.png',
        });
        notif.onclick = () => {
          window.focus();
          notif.close();
          if (options?.url) window.location.href = options.url;
        };
        setTimeout(() => notif.close(), 9000);
      } catch {
        /* notifications can throw in restricted iframes — toast still works */
      }
    }
  },

  /** Instant event helpers (respect their prefs). */
  notifyAchievement(achievementTitle: string): void {
    if (!this.getPreferences().achievements) return;
    this.show('achievements', '🏆 Achievement Unlocked!', {
      body: `Badhai ho! "${achievementTitle}" unlock ho gaya! 💪`,
      tag: 'achievement',
      force: true,
    });
  },

  notifyNewTest(testName: string, subject: string): void {
    if (!this.getPreferences().new_test) return;
    this.show('new_test', '📝 New Test Available!', {
      body: `${subject}: ${testName} — abhi attempt karo! 🎯`,
      tag: 'new-test',
      url: '/?view=test-series',
    });
  },

  notifyTimerDone(): void {
    if (!this.getPreferences().study_time) return;
    this.show('study_time', '⏰ Focus Session Complete!', {
      body: 'Great focus! Take a short break. ☕',
      tag: 'timer',
      force: true,
    });
  },

  /**
   * Scheduled checks — call on app mount and periodically (e.g. every minute).
   * Fires each daily alert at most once per day.
   *
   * WINDOWS: each alert used to fire only inside a 10-minute slot
   * (`20:00 <= hhmm < 20:10`). Background tabs are throttled or suspended, and
   * a student who opens the app at 20:15 never saw that day's reminder at all —
   * a missed minute meant a missed day. Each alert now has a realistic window,
   * and the once-per-day stamp (not the slot) prevents repeats:
   *
   *   • daily challenge  09:00 → 12:00  (still "ready", before the afternoon)
   *   • study reminder   20:00 → 21:59  (before the default quiet hours)
   *   • streak warning   21:30 → 23:59, and it IGNORES quiet hours
   *
   * The streak warning used to be scheduled at 22:00 — exactly when the default
   * quiet hours (22:00–08:00) begin — and `show()` respects quiet hours, so with
   * default settings the one alert with a deadline (a streak dies at midnight)
   * could never appear. It now fires before midnight and is forced through.
   */
  runScheduledChecks(studentName: string, streakDays: number, activeToday: boolean): void {
    const prefs = this.getPreferences();
    const now = new Date();
    const hhmm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    // LOCAL date, not `toISOString()`. The window above is local wall-clock
    // time, so a UTC stamp keyed "already fired today" to a different day for
    // every user east of Greenwich — and around a timezone change (travel,
    // DST) the same local day could map to a stamp that had already been used,
    // silently swallowing that day's reminder. Same rule as
    // `localDayKey()` in src/lib/dailyGoals.ts and the Pomodoro day key.
    const dayStamp = localDayStamp(now);
    const fired = firedStore();
    const between = (from: string, to: string) => hhmm >= from && hhmm < to;

    // 09:00–12:00 daily challenge ready ("fresh today" still true at noon).
    if (prefs.daily_challenge && between('09:00', '12:00') && !fired[`challenge-${dayStamp}`]) {
      markFired(`challenge-${dayStamp}`, dayStamp);
      this.show('daily_challenge', '🎯 Daily Challenge Ready!', {
        body: `${studentName}, aaj ka challenge ready hai. XP aur coins kamao! 🚀`,
        tag: 'daily-challenge',
        url: '/?view=dashboard',
      });
    }

    // 20:00–21:59 study reminder (quiet hours silence it after that, on purpose).
    if (prefs.daily_reminder && !activeToday && between('20:00', '22:00') && !fired[`reminder-${dayStamp}`]) {
      markFired(`reminder-${dayStamp}`, dayStamp);
      this.show('daily_reminder', '📚 School-Connect', {
        body: `${studentName}, aaj ka goal abhi tak complete nahi? Padhai ka time! 🎯`,
        tag: 'daily-reminder',
        url: '/?view=daily-goals',
      });
    }

    // 21:30–23:59 streak warning. Forced: the streak expires at midnight, so a
    // quiet-hours preference must not be the reason the student loses it.
    if (
      prefs.streak_warning &&
      !activeToday &&
      streakDays > 0 &&
      between('21:30', '24:00') &&
      !fired[`streak-${dayStamp}`]
    ) {
      markFired(`streak-${dayStamp}`, dayStamp);
      this.show('streak_warning', '🔥 Streak Alert!', {
        body: `${studentName}, ${streakDays}-day streak tutne wala hai! Abhi thodi padhai kar lo. 📖`,
        tag: 'streak-warning',
        url: '/?view=daily-goals',
        force: true,
      });
    }
  },
};
