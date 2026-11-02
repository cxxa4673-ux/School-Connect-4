/**
 * noticeTimerUniqueness — every status banner must re-arm ONE dismiss timer.
 *
 * The bug this locks down: a panel that calls `setMsg(...)` and then arms a
 * fresh `setTimeout(() => setMsg(null))` for every message. Two messages in a
 * row (very common: "saved" then "could not save") leave the FIRST timer
 * running, and it clears the SECOND message — so the user reads a failure for
 * a couple of seconds and then an empty box, with no idea what happened.
 *
 * These are source-level assertions on purpose: the failure mode is "a new
 * timeout object was created", which a DOM test would have to wait seconds to
 * observe.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const read = (p: string) => readFileSync(resolve(process.cwd(), p), 'utf8');

const PANELS: Array<[string, string]> = [
  ['admin badges', 'src/components/admin/AdminBadgesPanel.tsx'],
  ['admin monetization', 'src/components/admin/AdminMonetizationPanel.tsx'],
  ['institution inbox', 'src/components/institution/InstitutionServerInbox.tsx'],
  ['plan entitlement banner', 'src/components/dashboard/PlanEntitlementBanner.tsx'],
  ['study analytics', 'src/components/analytics/StudyAnalyticsView.tsx'],
  ['bookmarks', 'src/components/bookmarks/BookmarksView.tsx'],
  // Round 28: the same stacked-timer bug in the clipboard ticks, the assistant
  // drawer and the two layout banners.
  ['auth card', 'src/components/auth/AuthCard.tsx'],
  ['login page', 'src/components/auth/LoginPage.tsx'],
  ['google login doctor', 'src/components/auth/GoogleLoginDoctor.tsx'],
  ['profile modal', 'src/components/modals/ProfileModal.tsx'],
  ['profile modal desk', 'src/components/modals/ProfileModalDesk.tsx'],
  ['navbar', 'src/components/layout/Navbar.tsx'],
  ['student dashboard', 'src/components/dashboard/StudentDashboard.tsx'],
  ['notification settings', 'src/components/settings/NotificationSettings.tsx'],
  ['session notice banner', 'src/components/layout/SessionNoticeBanner.tsx'],
  ['sync error banner', 'src/components/layout/SyncErrorBanner.tsx'],
  ['chat', 'src/components/chat/DoubtChatSystem.tsx'],
  ['chat desk', 'src/components/chat/DoubtChatSystemDesk.tsx'],
  ['ai study tools', 'src/components/ai/AIStudyTools.tsx'],
  ['ai study tools desk', 'src/components/ai/AIStudyToolsDesk.tsx'],
  ['ai assistant', 'src/components/ai/ConnectAIAssistant.tsx'],
  ['ai assistant desk', 'src/components/ai/ConnectAIAssistantDesk.tsx'],
];

describe('status banners re-arm one timer instead of stacking them', () => {
  it('the shared helper is the only implementation of "clear it later"', () => {
    const timers = read('src/lib/dismissTimer.ts');
    expect(timers).toMatch(/clearTimeout\(holder\.current\)/);
    // Called before arming, never after.
    expect(timers.indexOf('clearTimeout')).toBeLessThan(timers.indexOf('holder.current = setTimeout'));
  });

  for (const [label, path] of PANELS) {
    it(`${label}: the dismiss timer is cleared before it is re-armed`, () => {
      const src = read(path);
      expect(src, `${label} must guard its timer`).toMatch(/clearTimeout\(|rearmTimer\(/);
    });
  }

  it('the teacher desk arms one timer for delete/edit banners and one for publish', () => {
    const src = read('src/components/dashboard/TeacherDashboard.tsx');
    expect(src).toMatch(/const deleteMsgTimer = React\.useRef<number \| null>\(null\)/);
    expect(src).toMatch(/const createMsgTimer = React\.useRef<number \| null>\(null\)/);
    // Exactly one "clear it later" path per banner — the helper. Any second
    // one is an un-cancellable timer that can wipe a newer message.
    const count = (needle: string) => src.split(needle).length - 1;
    expect(count('setTimeout(() => setTestDeleteMsg(null)')).toBe(1);
    expect(count('setTimeout(() => setCreateTestMsg(null)')).toBe(1);
  });
});
