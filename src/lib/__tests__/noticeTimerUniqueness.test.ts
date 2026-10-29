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
];

describe('status banners re-arm one timer instead of stacking them', () => {
  for (const [label, path] of PANELS) {
    it(`${label}: the dismiss timer is cleared before it is re-armed`, () => {
      const src = read(path);
      expect(src, `${label} must guard its timer`).toMatch(/clearTimeout\(/);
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
