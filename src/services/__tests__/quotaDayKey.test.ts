/** @vitest-environment jsdom */
/**
 * "Today" in the quota engine must be the student's day, not UTC's.
 *
 * `loadUserSubscription()` and `createDefaultUserSubscription()` keyed the daily
 * counters with `toISOString().slice(0, 10)`, i.e. the UTC date. In India
 * (UTC+05:30) that flips at 05:30, so at 01:00 IST:
 *
 *   • a student who had used their allowance "yesterday" was still blocked —
 *     the UI said a new day had begun, the counter said otherwise; and
 *   • a second allowance could appear at 05:30, mid-morning-study, without the
 *     day ever being shown as changed.
 *
 * The whole app already answers "which day is it?" in one place
 * (`src/lib/appDate.ts`, Asia/Kolkata); the quota engine now asks it too.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { appToday } from '../../lib/appDate';
import {
  checkAndConsumeAiQuota,
  getCommunityKeyPool,
  loadUserSubscription,
  saveUserSubscription,
} from '../monetizationService';
import { createDefaultUserSubscription } from '../../lib/monetization';
import type { UserProfile } from '../../types';

const student = {
  id: 'stu-daykey',
  role: 'student' as const,
  schoolConnectId: 'SC-STU-5555',
  institutionId: undefined,
  standardClass: 'Class 11',
};

const atIst = (iso: string) => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(iso));
};

afterEach(() => {
  vi.useRealTimers();
});

beforeEach(() => {
  window.localStorage.clear();
  vi.stubGlobal('fetch', vi.fn(() => Promise.reject(new Error('offline'))));
});

describe('daily quota resets on the Indian calendar day', () => {
  it('a new IST day starts a fresh allowance after midnight, not at 05:30', () => {
    // 01:00 IST on 26 Oct == 19:30 UTC on 25 Oct.
    atIst('2026-10-26T01:00:00+05:30');
    expect(appToday()).toBe('2026-10-26');

    // Yesterday's counters, stamped with yesterday's IST day.
    const yesterday = { ...createDefaultUserSubscription(student.id) };
    yesterday.dailyUsage = { ...yesterday.dailyUsage, date: '2026-10-25', aiChat: 10 };
    yesterday.monthlyUsage = { ...yesterday.monthlyUsage, month: '2026-10', aiChat: 10 };
    saveUserSubscription(yesterday, true);

    expect(loadUserSubscription(student.id).dailyUsage.aiChat).toBe(0);
    // The month is the same month, so it is NOT reset — only the day is.
    expect(loadUserSubscription(student.id).monthlyUsage.aiChat).toBe(10);
  });

  it('stamps the counter with the IST day it was spent on', () => {
    atIst('2026-10-26T01:00:00+05:30');
    checkAndConsumeAiQuota(student, 'aiChat', null, true);
    const after = loadUserSubscription(student.id);
    expect(after.dailyUsage.date).toBe('2026-10-26');
  });

  it('does not hand out a second allowance at 05:30 IST on the same day', () => {
    atIst('2026-10-26T01:00:00+05:30');
    checkAndConsumeAiQuota(student, 'aiChat', null, true);
    const used = loadUserSubscription(student.id).dailyUsage.aiChat;

    // 05:30 IST is when the UTC date used to roll over.
    atIst('2026-10-26T05:30:00+05:30');
    expect(loadUserSubscription(student.id).dailyUsage.aiChat).toBe(used);
  });
});

describe('community key pool day keys', () => {
  it('resets a contributor key on the IST day, not at 05:30', () => {
    atIst('2026-10-26T01:00:00+05:30');
    window.localStorage.setItem(
      'sc_community_byok_pool_v1',
      JSON.stringify([
        {
          key: 'AIzaCOMMUNITYKEY1234567890ABCDEFGHIJ',
          contributorId: 'stu-x',
          contributorName: 'X',
          dailyLimit: 100,
          dailyUsed: 100,
          dailyResetDate: '2026-10-25',
          status: 'active',
        },
      ]),
    );

    const pool = getCommunityKeyPool();
    expect(pool[0].dailyUsed).toBe(0);
    expect(pool[0].dailyResetDate).toBe('2026-10-26');
  });
});
