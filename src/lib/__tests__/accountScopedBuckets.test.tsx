/**
 * @vitest-environment jsdom
 *
 * QA-STU-07 / QA-STU-10 / QA-STU-11 (2026-09-14 student sweep) — the buckets
 * that used to ignore WHO is signed in:
 *   • `sc_notification_prefs` / `sc_notifications_fired`: one device-wide entry,
 *     so a second student inherited the first one's muting and never got the
 *     notifications the first one had already dismissed;
 *   • `sc_institution`: the demo boot wrote Apex Science Academy into the shared
 *     bucket and only demo profiles ever updated it, so a real account kept
 *     another org's row (logo/banner/contact fields) on the device forever;
 *   • `sc_currentExam` / `sc_activeChannelId`: real-user writes that landed in
 *     the shared keys, so the next person on the device opened the previous
 *     student's chat channel and exam.
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { waitFor, cleanup, act } from '@testing-library/react';
import { notificationService, setNotificationScope } from '../../services/notificationService';

const settle = async (ms = 600) => {
  await act(async () => {
    await new Promise((r) => setTimeout(r, ms));
  });
};

beforeEach(() => {
  localStorage.clear();
  setNotificationScope(null);
});

describe('notification preferences are per account', () => {
  it('student B does not inherit student A’s muting or the dismissed-news map', () => {
    setNotificationScope('user_a');
    notificationService.updatePreferences({ achievements: false, quiet_hours_start: '21:00' });
    expect(notificationService.getPreferences().achievements).toBe(false);

    setNotificationScope('user_b');
    expect(notificationService.getPreferences().achievements).toBe(true);
    expect(notificationService.getPreferences().quiet_hours_start).toBe('22:00');

    // …and A still has their own settings when they come back.
    setNotificationScope('user_a');
    expect(notificationService.getPreferences().achievements).toBe(false);
  });

  it('writes go to the scoped key, and a pre-existing device-wide file still seeds a first account', () => {
    localStorage.setItem('sc_notification_prefs', JSON.stringify({ study_time: false }));
    setNotificationScope('user_c');
    expect(notificationService.getPreferences().study_time).toBe(false); // inherited once
    notificationService.updatePreferences({ study_time: true });
    expect(JSON.parse(localStorage.getItem('sc_notification_prefs_user_c') || '{}').study_time).toBe(true);
    // The legacy entry is left alone — the demo profile (no scope) still reads it.
    setNotificationScope(null);
    expect(notificationService.getPreferences().study_time).toBe(false);
  });

});

describe('no other account’s rows are left in shared buckets', () => {
  it('a signed-in student never inherits the demo org, and scopes their own settings', async () => {
    const { signupConfirmed, boot, completeOnboarding } = await import('./sweepUtils');
    await signupConfirmed('student', 'bucket.stu@local.test', 'Bucket Student');
    await boot();
    await completeOnboarding('student');
    await waitFor(() => expect((document.body.textContent || '').replace(/\s+/g, ' ')).toMatch(/SC-STU-(?:\d{4}|\d{8})/), {
      timeout: 30000,
    });

    // QA-STU-07, as the shipped design handles it: a real account's institution
    // lives in its OWN bucket (`institution_<id>`, AppContext) instead of the
    // shared one. Poison the shared demo row and reload — the student must not
    // pick up Apex Science Academy, and their own row must still be intact.
    const id = JSON.parse(localStorage.getItem('sc_currentUser') || '{}').id as string;
    expect(id, 'no signed-in profile bucket to scope against').toBeTruthy();
    expect(localStorage.getItem(`sc_institution_${id}`), 'the account has no institution bucket of its own').toBeTruthy();

    localStorage.setItem(
      'sc_institution',
      JSON.stringify({ id: 'inst_apex_1', name: 'Apex Science Academy', type: 'Coaching Institute', city: 'Pune' })
    );
    await boot();
    await settle(900);
    const body = (document.body.textContent || '').replace(/\s+/g, ' ');
    expect(body, 'a real student inherited the demo org from the shared bucket').not.toMatch(/Apex Science Academy/);
    expect(localStorage.getItem('sc_institution'), 'the poison must not be written back for a real account').toContain('Apex');
    expect(localStorage.getItem(`sc_institution_${id}`), 'their own row must survive').not.toContain('Apex');

    // QA-STU-11: the same rule now covers the two writes that were left over.
    const scoped = Object.keys(localStorage).filter((k) => /^sc_(currentExam|activeChannelId)_/.test(k));
    expect(scoped.length, 'expected a scoped exam/channel bucket').toBeGreaterThan(0);
  }, 120000);
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});
