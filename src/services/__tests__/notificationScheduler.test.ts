/** @vitest-environment jsdom */
/**
 * The reminder scheduler has three jobs: fire the right alert, fire it once, and
 * not fire it at a time the user asked to be left alone.
 *
 * Three real defects are pinned here:
 *
 *   1. **The streak warning could never appear.** It was scheduled at 22:00 and
 *      `show()` respects quiet hours, whose DEFAULT start is 22:00 — so the one
 *      alert with a deadline (a streak dies at midnight) was always suppressed.
 *   2. **A 10-minute slot meant a missed minute = a missed day.** Background tabs
 *      are throttled/suspended, and a student who opened the app at 20:15 got no
 *      reminder at all, even though nothing else had fired that day.
 *   3. **The "already fired" map grew forever** — one key per type per day,
 *      re-serialised on every tick.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { notificationService, setNotificationScope } from '../notificationService';

let toasts: Array<{ title: string; body: string; tag: string }> = [];
let unsubscribe: (() => void) | null = null;

const at = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number);
  const d = new Date(2026, 9, 25, h, m, 0, 0);
  vi.useFakeTimers();
  vi.setSystemTime(d);
};

beforeEach(() => {
  window.localStorage.clear();
  toasts = [];
  setNotificationScope('stu-reminders');
  unsubscribe = notificationService.onToast((t) => toasts.push(t));
  // jsdom has no Notification API; the toast queue is the observable channel.
  vi.stubGlobal('Notification', undefined);
});

afterEach(() => {
  unsubscribe?.();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  setNotificationScope(null);
});

const defaultPrefs = notificationService.getPreferences();

describe('streak warning vs quiet hours', () => {
  it('is delivered at 22:00 even though default quiet hours start at 22:00', () => {
    expect(defaultPrefs.quiet_hours_start).toBe('22:00');

    // Pin the clock BEFORE asking about quiet hours: the previous version asked
    // at real wall-clock time, so this file failed for everyone between 22:00 and
    // 08:00 — a red `main` every night for a test that had nothing to do with the
    // change being merged.
    at('12:00');
    expect(notificationService.isQuietHours(defaultPrefs)).toBe(false);

    at('22:00');
    notificationService.runScheduledChecks('Aarav', 7, false);

    expect(toasts.map((t) => t.tag)).toContain('streak-warning');
  });

  it('still fires in the last minutes before midnight', () => {
    at('23:45');
    notificationService.runScheduledChecks('Aarav', 3, false);
    expect(toasts.map((t) => t.tag)).toContain('streak-warning');
  });

  it('does not fire before 21:30', () => {
    at('21:00');
    notificationService.runScheduledChecks('Aarav', 3, false);
    expect(toasts.map((t) => t.tag)).not.toContain('streak-warning');
  });
});

describe('missed minutes do not mean a missed day', () => {
  it('delivers the study reminder at 20:30, not only at 20:00–20:10', () => {
    at('20:30');
    notificationService.runScheduledChecks('Aarav', 5, false);
    expect(toasts.map((t) => t.tag)).toContain('daily-reminder');
  });

  it('does not repeat the reminder on the next tick', () => {
    at('20:30');
    notificationService.runScheduledChecks('Aarav', 5, false);
    at('20:45');
    notificationService.runScheduledChecks('Aarav', 5, false);
    expect(toasts.filter((t) => t.tag === 'daily-reminder')).toHaveLength(1);
  });

  it('stays silent after quiet hours begin (the user asked for that)', () => {
    at('22:30');
    notificationService.runScheduledChecks('Aarav', 5, false);
    expect(toasts.map((t) => t.tag)).not.toContain('daily-reminder');
  });

  it('does not nag a student who already finished something today', () => {
    at('20:30');
    notificationService.runScheduledChecks('Aarav', 5, true);
    expect(toasts).toHaveLength(0);
  });

  it('delivers the challenge alert in the morning window only', () => {
    at('09:30');
    notificationService.runScheduledChecks('Aarav', 0, true);
    expect(toasts.map((t) => t.tag)).toContain('daily-challenge');
  });
});

describe('fired-store housekeeping', () => {
  it('keeps only the current day stamps', () => {
    window.localStorage.setItem(
      'sc_notifications_fired_stu-reminders',
      JSON.stringify({ 'reminder-2026-10-20': true, 'streak-2026-10-21': true }),
    );
    at('20:30');
    notificationService.runScheduledChecks('Aarav', 0, false);

    const stored = JSON.parse(
      window.localStorage.getItem('sc_notifications_fired_stu-reminders') || '{}',
    );
    const keys = Object.keys(stored);
    expect(keys).toHaveLength(1);
    expect(keys[0]).toBe('reminder-2026-10-25');
  });

  it('does not re-fire a day whose stamp survived a reload', () => {
    window.localStorage.setItem(
      'sc_notifications_fired_stu-reminders',
      JSON.stringify({ 'reminder-2026-10-25': true }),
    );
    at('20:30');
    notificationService.runScheduledChecks('Aarav', 0, false);
    expect(toasts).toHaveLength(0);
  });
});

describe('quiet hours parsing', () => {
  it('treats start === end as "no quiet hours"', () => {
    at('00:00');
    const prefs = { ...defaultPrefs, quiet_hours_start: '00:00', quiet_hours_end: '00:00' };
    expect(notificationService.isQuietHours(prefs)).toBe(false);
  });

  it('treats unreadable values as "no quiet hours" instead of a silent day', () => {
    const prefs = { ...defaultPrefs, quiet_hours_start: 'soon', quiet_hours_end: '' };
    expect(notificationService.isQuietHours(prefs)).toBe(false);
  });

  it('still understands an overnight window', () => {
    at('23:30');
    const prefs = { ...defaultPrefs, quiet_hours_start: '22:00', quiet_hours_end: '08:00' };
    expect(notificationService.isQuietHours(prefs)).toBe(true);
    at('06:00');
    expect(notificationService.isQuietHours(prefs)).toBe(true);
    at('12:00');
    expect(notificationService.isQuietHours(prefs)).toBe(false);
  });
});
